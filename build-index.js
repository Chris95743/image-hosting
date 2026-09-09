// 扫描仓库内的图片目录，重写 index.html 里 MANIFEST 标记之间的清单。
// 用法：node build-index.js
const fs = require("fs");
const path = require("path");

const root = __dirname;
const target = path.join(root, "index.html");
const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|svg|bmp|ico)$/i;
const SKIP_DIR = new Set([".git", ".github", "node_modules"]);
const DEFAULT_BASE = "https://image.gbkgov.cn/";

// 目录 -> 图片文件名，空目录也保留，方便页面显示占位分类
function scan(dir, rel, out) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  if (rel) out[rel] = [];
  for (const e of entries) {
    if (e.isDirectory()) {
      if (SKIP_DIR.has(e.name)) continue;
      scan(path.join(dir, e.name), rel ? `${rel}/${e.name}` : e.name, out);
    } else if (rel && IMAGE_EXT.test(e.name)) {
      out[rel].push(e.name);
    }
  }
  return out;
}

const natural = (a, b) => a.localeCompare(b, "en", { numeric: true });
const data = scan(root, "", {});
// 丢掉既没有图片、又只是父级容器的目录（如 people 本身）
for (const dir of Object.keys(data)) {
  const hasChildDir = Object.keys(data).some(d => d.startsWith(dir + "/"));
  if (!data[dir].length && hasChildDir) delete data[dir];
  else data[dir].sort(natural);
}

const html = fs.readFileSync(target, "utf8");
const base = (html.match(/const BASE = "([^"]+)"/) || [, DEFAULT_BASE])[1];

const lines = Object.keys(data).sort(natural)
  .map(dir => `  ${JSON.stringify(dir)}: [${data[dir].map(f => JSON.stringify(f)).join(",")}]`)
  .join(",\n");
const block = `/* MANIFEST:BEGIN 由 build-index.js 生成，请勿手改 */
const BASE = ${JSON.stringify(base)};
const DATA = {
${lines}
};
/* MANIFEST:END */`;

const marker = /\/\* MANIFEST:BEGIN[\s\S]*?MANIFEST:END \*\//;
if (!marker.test(html)) {
  console.error("index.html 里找不到 MANIFEST 标记，已中止。");
  process.exit(1);
}
const next = html.replace(marker, () => block);

const total = Object.values(data).reduce((n, a) => n + a.length, 0);
if (next === html) {
  console.log(`清单无变化：${Object.keys(data).length} 个目录 / ${total} 张图片`);
} else {
  fs.writeFileSync(target, next);
  console.log(`已更新 index.html：${Object.keys(data).length} 个目录 / ${total} 张图片`);
}
for (const dir of Object.keys(data).sort(natural)) {
  console.log(`  ${dir}: ${data[dir].length}`);
}

