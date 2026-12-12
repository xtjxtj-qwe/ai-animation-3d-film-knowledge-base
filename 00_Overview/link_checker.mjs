import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}
const files = walk(root);
const broken = [];
let checked = 0;
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file).replace(/\\/g, "/");
  for (const m of text.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const raw = m[1].trim().split(/\s+/)[0];
    if (!raw || raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("mailto:") || raw.startsWith("#")) continue;
    checked++;
    const target = raw.split("#")[0];
    if (!target) continue;
    let decoded;
    try { decoded = decodeURIComponent(target); } catch { decoded = target; }
    const resolved = path.resolve(path.dirname(file), decoded);
    if (!fs.existsSync(resolved)) broken.push({ file: rel, link: raw });
  }
}
const outDir = path.join(root, "artifacts/V1.1");
fs.mkdirSync(outDir, { recursive: true });
const report = { schema: "link-validation/v1", generated: new Date().toISOString(), markdown_files: files.length, links_checked: checked, broken_links: broken.length, issues: broken };
fs.writeFileSync(path.join(outDir, "link-validation.json"), JSON.stringify(report, null, 2) + "\n");
console.log(`md=${files.length} links=${checked} broken=${broken.length}`);
for (const b of broken) console.log(`BROKEN ${b.file}: ${b.link}`);
if (broken.length) process.exit(1);
