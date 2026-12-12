import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const REQUIRED = ["id","title","category","status","evidence_level","project_validated","verification_scope","applicable_tools","applicable_scenarios","principles","exceptions","implementation_methods","acceptance_criteria","common_failures","source","last_reviewed"];
const STATUS = ["DRAFT","REVIEWED","VERIFIED","LIMITED_PRODUCTION","PRODUCTION","DEPRECATED"];
const EVIDENCE = ["E0","E1","E2","E3","E4"];
const RANK = { DRAFT:1, REVIEWED:1, VERIFIED:2, LIMITED_PRODUCTION:3, PRODUCTION:4 };
const ERANK = { E0:0, E1:1, E2:2, E3:3, E4:4 };

function scalar(s) {
  s = s.trim();
  if (!s) return "";
  if (s === "null") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (s.startsWith("[") && s.endsWith("]")) {
    try { return JSON.parse(s); } catch { return s.slice(1, -1).split(",").map((x) => scalar(x)); }
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    try { return JSON.parse(s); } catch { return s.slice(1, -1); }
  }
  return s.replace(/\s+#.*$/, "").trim();
}
function parseFM(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = {};
  let key = null;
  for (const raw of m[1].split(/\r?\n/)) {
    const line = raw.trimEnd();
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && key) { (out[key] ||= []).push(scalar(item[1])); continue; }
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (kv) { key = kv[1]; out[key] = kv[2] === "" ? [] : scalar(kv[2]); }
  }
  return out;
}
function files(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(files(p));
    else if (/^\d{2}_.*\/[A-Z]+-\d{3}_.*\.md$/.test(p.replace(/\\/g, "/").replace(/^.*?\d{2}_/, "$&")) && p.endsWith(".md")) out.push(p);
  }
  return out;
}
function isEntry(p) {
  const rel = path.relative(root, p).replace(/\\/g, "/");
  return /^\d{2}_[^/]+\/[A-Z]+-\d{3}_.+\.md$/.test(rel);
}
function walk(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git","node_modules"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p));
    else if (p.endsWith(".md")) out.push(p);
  }
  return out;
}

const entries = walk(root).filter(isEntry).filter((p) => {
  const fm = parseFM(fs.readFileSync(p, "utf8")) || {};
  return fm.type !== "production_test_case";
});
const byId = new Map();
const issues = [];
const summary = { entries: entries.length, errors: 0, warnings: 0, by_status: {}, by_evidence: {} };

for (const p of entries) {
  const rel = path.relative(root, p).replace(/\\/g, "/");
  const text = fs.readFileSync(p, "utf8");
  const fm = parseFM(text);
  const err = (msg) => issues.push({ file: rel, level: "ERROR", message: msg });
  const warn = (msg) => issues.push({ file: rel, level: "WARN", message: msg });
  if (!fm) { err("缺少 YAML frontmatter"); continue; }
  for (const k of REQUIRED) if (fm[k] === undefined || fm[k] === "" || (Array.isArray(fm[k]) && fm[k].length === 0)) err(`缺少必填字段 ${k}`);
  if (!STATUS.includes(fm.status)) err(`无效 status: ${fm.status}`);
  if (!EVIDENCE.includes(fm.evidence_level)) err(`无效 evidence_level: ${fm.evidence_level}`);
  if (fm.status && fm.evidence_level && STATUS.includes(fm.status) && EVIDENCE.includes(fm.evidence_level) && RANK[fm.status] > ERANK[fm.evidence_level] + 1) err(`status 与 evidence_level 不匹配: ${fm.status}/${fm.evidence_level}`);
  if (fm.project_validated === true && !["LIMITED_PRODUCTION","PRODUCTION"].includes(fm.status)) err(`project_validated=true 但状态为 ${fm.status}`);
  if (fm.project_validated === true && !["E3","E4"].includes(fm.evidence_level)) err(`project_validated=true 但证据等级为 ${fm.evidence_level}`);
  if (["LIMITED_PRODUCTION","PRODUCTION"].includes(fm.status)) {
    if (fm.project_validated !== true) err(`${fm.status} 必须 project_validated=true`);
    const scope = fm.verification_scope;
    if (!scope || (Array.isArray(scope) && scope.length === 0)) err(`${fm.status} 必须填写 verification_scope`);
  }
  if (/未成片验证|未实际验证/.test(text) && ["LIMITED_PRODUCTION","PRODUCTION"].includes(fm.status)) err("正文含“未成片验证/未实际验证”，与状态冲突");
  if (fm.status === "DEPRECATED" && !fm.supersedes) err("DEPRECATED 必须填写 supersedes");
  if (fm.id && !/^[A-Z]+-\d{3}$/.test(fm.id)) err(`ID 格式错误: ${fm.id}`);
  if (fm.id) {
    if (byId.has(fm.id)) err(`ID 重复: ${fm.id}（另一文件 ${byId.get(fm.id)}）`);
    else byId.set(fm.id, rel);
  }
  const dir = rel.split("/")[0];
  if (fm.category && fm.category !== dir) warn(`category=${fm.category} 与目录 ${dir} 不一致`);
  if (fm.last_reviewed && !/^\d{4}-\d{2}-\d{2}$/.test(String(fm.last_reviewed))) err(`last_reviewed 格式错误: ${fm.last_reviewed}`);
  if (!fm.source || (Array.isArray(fm.source) && fm.source.length === 0)) err("source 为空");
  summary.by_status[fm.status || "UNKNOWN"] = (summary.by_status[fm.status || "UNKNOWN"] || 0) + 1;
  summary.by_evidence[fm.evidence_level || "UNKNOWN"] = (summary.by_evidence[fm.evidence_level || "UNKNOWN"] || 0) + 1;
}

for (const p of entries) {
  const fm = parseFM(fs.readFileSync(p, "utf8"));
  if (!fm?.related) continue;
  const rel = path.relative(root, p).replace(/\\/g, "/");
  const arr = Array.isArray(fm.related) ? fm.related : [fm.related];
  for (const id of arr) if (id && !byId.has(String(id))) issues.push({ file: rel, level: "ERROR", message: `related 指向不存在的条目: ${id}` });
}

summary.errors = issues.filter((i) => i.level === "ERROR").length;
summary.warnings = issues.filter((i) => i.level === "WARN").length;
const outDir = path.join(root, "artifacts/V1.1");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "metadata-validation.json"), JSON.stringify({ schema: "metadata-validation/v1", generated: new Date().toISOString(), summary, issues }, null, 2) + "\n");
console.log(`entries=${summary.entries} errors=${summary.errors} warnings=${summary.warnings}`);
console.log("status:", JSON.stringify(summary.by_status), "evidence:", JSON.stringify(summary.by_evidence));
for (const i of issues) console.log(`${i.level} ${i.file}: ${i.message}`);
if (summary.errors) process.exit(1);
