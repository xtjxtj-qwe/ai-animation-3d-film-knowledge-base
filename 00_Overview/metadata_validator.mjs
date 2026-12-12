import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Metadata validator (V1.2)
 * - Strict status <-> evidence_level mapping (no rank-based comparison).
 * - Cross-reference validation (related / supersedes) after all IDs are known.
 * - Importable pure functions for automated tests; CLI behavior unchanged.
 */

const REQUIRED = ["id","title","category","status","evidence_level","project_validated","verification_scope","applicable_tools","applicable_scenarios","principles","exceptions","implementation_methods","acceptance_criteria","common_failures","source","last_reviewed"];
const STATUS = ["DRAFT","REVIEWED","VERIFIED","LIMITED_PRODUCTION","PRODUCTION","DEPRECATED"];
const EVIDENCE = ["E0","E1","E2","E3","E4"];

// V1.2: exact mapping. DEPRECATED is independent (historical evidence level allowed).
export const STATUS_EVIDENCE = Object.freeze({
  DRAFT: "E0",
  REVIEWED: "E1",
  VERIFIED: "E2",
  LIMITED_PRODUCTION: "E3",
  PRODUCTION: "E4"
});
const PRODUCTION_STATUSES = ["LIMITED_PRODUCTION", "PRODUCTION"];
const PLACEHOLDER_SOURCE = /^(?:tbd|todo|n\/a|na|none|null|unknown|placeholder|example\.com|待补充|待验证|待定|暂无|无|占位|个人经验)$/iu;
const ID_RE = /^[A-Z]+-\d{3}$/;

export function scalar(s) {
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

export function parseFM(text) {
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

function meaningful(v) {
  if (v == null) return false;
  if (typeof v === "string") {
    const s = v.trim();
    return s.length > 0 && !PLACEHOLDER_SOURCE.test(s);
  }
  if (Array.isArray(v)) return v.some(meaningful);
  if (typeof v === "boolean") return true;
  return Number.isFinite(v);
}

const asArray = (v) => (Array.isArray(v) ? v : [v]);

/**
 * Validate one entry's frontmatter. Pure: no filesystem access.
 * @param {object} fm parsed frontmatter
 * @param {object} ctx { dir: string, body?: string }
 * @returns {Array<{level:string,message:string,code:string}>}
 */
export function validateEntry(fm, ctx = {}) {
  const issues = [];
  const err = (code, message) => issues.push({ level: "ERROR", code, message });
  if (!fm || typeof fm !== "object") return [{ level: "ERROR", code: "NO_FRONTMATTER", message: "缺少 YAML frontmatter" }];

  // Required fields must carry real content, not merely exist with an empty value.
  for (const k of REQUIRED) {
    if (fm[k] === undefined || !meaningful(fm[k]) || (Array.isArray(fm[k]) && fm[k].every((x) => !meaningful(x)))) {
      err("MISSING_REQUIRED", `必填字段缺失或为空值: ${k}`);
    }
  }
  if (typeof fm.project_validated !== "boolean") err("FIELD_TYPE", "project_validated 必须为布尔值");

  if (!STATUS.includes(fm.status)) err("INVALID_STATUS", `无效 status: ${fm.status}`);
  if (!EVIDENCE.includes(fm.evidence_level)) err("INVALID_EVIDENCE", `无效 evidence_level: ${fm.evidence_level}`);

  // Strict mapping: replacement for the old rank-difference check.
  if (STATUS_EVIDENCE[fm.status] && EVIDENCE.includes(fm.evidence_level) && fm.evidence_level !== STATUS_EVIDENCE[fm.status]) {
    err("STATUS_EVIDENCE_MISMATCH", `status 与 evidence_level 不匹配: ${fm.status}/${fm.evidence_level}，要求 ${STATUS_EVIDENCE[fm.status]}`);
  }

  // project_validated must agree with status AND evidence level.
  if (fm.project_validated === true && !PRODUCTION_STATUSES.includes(fm.status)) {
    err("PROJECT_VALIDATED_STATUS", `project_validated=true 但状态为 ${fm.status}`);
  }
  if (fm.project_validated === false && PRODUCTION_STATUSES.includes(fm.status)) {
    err("PROJECT_VALIDATED_STATUS", `${fm.status} 必须 project_validated=true`);
  }
  if (PRODUCTION_STATUSES.includes(fm.status) && !meaningful(fm.verification_scope)) {
    err("SCOPE_REQUIRED", `${fm.status} 必须填写 verification_scope`);
  }
  if (ctx.body && /未成片验证|未实际验证/u.test(ctx.body) && PRODUCTION_STATUSES.includes(fm.status)) {
    err("SCOPE_CONFLICT", "正文含“未成片验证/未实际验证”，与状态冲突");
  }

  // DEPRECATED: independent status; supersedes must be a syntactically valid, different ID.
  if (fm.status === "DEPRECATED") {
    if (!meaningful(fm.supersedes) || !ID_RE.test(String(asArray(fm.supersedes)[0] ?? ""))) {
      err("DEPRECATED_SUPERSEDES", "DEPRECATED 必须填写有效的 supersedes（条目 ID）");
    } else if (fm.id && String(asArray(fm.supersedes)[0]) === String(fm.id)) {
      err("DEPRECATED_SUPERSEDES", "supersedes 不能指向自身");
    }
    if (fm.project_validated === true) err("PROJECT_VALIDATED_STATUS", "DEPRECATED 不应 project_validated=true");
  } else if (fm.supersedes != null && fm.supersedes !== "" && !ID_RE.test(String(asArray(fm.supersedes)[0]))) {
    err("SUPERSEDES_FORMAT", `supersedes 格式错误: ${fm.supersedes}`);
  }

  if (fm.id != null && !ID_RE.test(String(fm.id))) err("ID_FORMAT", `ID 格式错误: ${fm.id}`);

  // category must match the directory, not just warn.
  if (ctx.dir && fm.category && String(fm.category) !== ctx.dir) {
    err("CATEGORY_DIR", `category=${fm.category} 与目录 ${ctx.dir} 不一致`);
  }
  if (fm.last_reviewed && !/^\d{4}-\d{2}-\d{2}$/u.test(String(fm.last_reviewed))) {
    err("DATE_FORMAT", `last_reviewed 格式错误: ${fm.last_reviewed}`);
  }

  // source must be a real source, not a placeholder string.
  const sources = asArray(fm.source).filter((x) => x != null && String(x).trim() !== "");
  if (sources.length === 0) err("SOURCE_EMPTY", "source 为空");
  else for (const s of sources) {
    const str = String(s).trim();
    if (PLACEHOLDER_SOURCE.test(str) || /^(?:来源|source)\s*[:：]?\s*$/iu.test(str)) {
      err("SOURCE_PLACEHOLDER", `source 为占位文字: ${str}`);
    }
  }
  return issues;
}

/**
 * Validate references that require the complete ID set.
 * @param {object} fm
 * @param {Set<string>} allIds
 */
export function validateReferences(fm, allIds) {
  const issues = [];
  if (!fm) return issues;
  for (const id of asArray(fm.related ?? [])) {
    if (id == null || String(id).trim() === "") continue;
    if (!allIds.has(String(id))) issues.push({ level: "ERROR", code: "RELATED_MISSING", message: `related 指向不存在的条目: ${id}` });
    if (fm.id && String(id) === String(fm.id)) issues.push({ level: "ERROR", code: "RELATED_SELF", message: `related 指向自身: ${id}` });
  }
  if (fm.status === "DEPRECATED") {
    const id = asArray(fm.supersedes)[0];
    if (id != null && String(id).trim() !== "" && !allIds.has(String(id))) {
      issues.push({ level: "ERROR", code: "SUPERSEDES_MISSING", message: `supersedes 指向不存在的条目: ${id}` });
    }
  }
  return issues;
}

export function walkMarkdown(dir) {
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walkMarkdown(p));
    else if (p.endsWith(".md")) out.push(p);
  }
  return out;
}

export function isEntry(root, p) {
  const rel = path.relative(root, p).replace(/\\/g, "/");
  return /^\d{2}_[^/]+\/[A-Z]+-\d{3}_.+\.md$/u.test(rel);
}

export function runValidation(root = process.cwd()) {
  const all = walkMarkdown(root).filter((p) => isEntry(root, p));
  const entries = all.filter((p) => parseFM(fs.readFileSync(p, "utf8"))?.type !== "production_test_case");
  const parsed = entries.map((p) => ({
    p,
    rel: path.relative(root, p).replace(/\\/g, "/"),
    text: fs.readFileSync(p, "utf8"),
    fm: parseFM(fs.readFileSync(p, "utf8"))
  }));
  const issues = [];
  const allIds = new Set(parsed.map((x) => String(x.fm?.id ?? "")).filter(Boolean));

  for (const { rel, text, fm } of parsed) {
    const dir = rel.split("/")[0];
    for (const i of validateEntry(fm, { dir, body: text })) issues.push({ file: rel, ...i });
    for (const i of validateReferences(fm, allIds)) issues.push({ file: rel, ...i });
  }
  // Duplicate IDs detected separately (needs global view).
  const seen = new Map();
  for (const { rel, fm } of parsed) {
    const id = fm?.id == null ? "" : String(fm.id);
    if (!id) continue;
    if (seen.has(id)) issues.push({ file: rel, level: "ERROR", code: "ID_DUPLICATE", message: `ID 重复: ${id}（另一文件 ${seen.get(id)}）` });
    else seen.set(id, rel);
  }

  const summary = {
    entries: entries.length,
    errors: issues.filter((i) => i.level === "ERROR").length,
    warnings: issues.filter((i) => i.level === "WARN").length,
    by_status: {},
    by_evidence: {}
  };
  for (const { fm } of parsed) {
    summary.by_status[fm?.status ?? "UNKNOWN"] = (summary.by_status[fm?.status ?? "UNKNOWN"] || 0) + 1;
    summary.by_evidence[fm?.evidence_level ?? "UNKNOWN"] = (summary.by_evidence[fm?.evidence_level ?? "UNKNOWN"] || 0) + 1;
  }
  return { schema: "metadata-validation/v1.2", validator: "V1.2 strict mapping", generated: new Date().toISOString(), summary, issues };
}

function main() {
  const root = process.cwd();
  const report = runValidation(root);
  const outDir = path.join(root, "artifacts/V1.1");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "metadata-validation.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(`entries=${report.summary.entries} errors=${report.summary.errors} warnings=${report.summary.warnings}`);
  console.log("status:", JSON.stringify(report.summary.by_status), "evidence:", JSON.stringify(report.summary.by_evidence));
  for (const i of report.issues) console.log(`${i.level} ${i.file}: ${i.message}`);
  if (report.summary.errors) process.exit(1);
}

// CLI only when executed directly; importable for tests.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
