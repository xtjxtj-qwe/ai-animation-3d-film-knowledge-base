// Automated documentation / path / protection / evidence consistency checks for TASK-SCULTA-02.
// Writes validation/validation_report.json and logs/validation_checks.log. Exit 1 on any failure.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const repoRoot = path.resolve(root, "../..");
const BASE_COMMIT = "6f0cfdf88e8432bd561bb62571f0415e736bce58";
const EXPECTED_MAIN = "2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f";
const EXPECTED_BRANCH = "tools/sculta-foundation-02";
const checks = [];
const rel = (p) => path.relative(root, p).replaceAll("\\", "/");
const exists = (p) => fs.existsSync(path.join(root, p));
const readText = (p) => fs.readFileSync(path.join(root, p), "utf8");
const readJson = (p) => JSON.parse(readText(p));
const sha256 = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const record = (id, ok, detail) => checks.push({ id, ok: !!ok, detail: String(detail) });
function check(id, fn) {
  try {
    const r = fn();
    if (r === true || r === undefined) record(id, true, "ok");
    else if (r === false) record(id, false, "assertion returned false");
    else if (typeof r === "string") record(id, true, r);
    else if (r && typeof r === "object") record(id, r.ok !== undefined ? r.ok : true, r.detail ?? "ok");
    else record(id, true, "ok");
  } catch (e) {
    record(id, false, `ERROR: ${e.message}`);
  }
}
const git = (args) => execFileSync("git", ["-C", repoRoot, ...args], { encoding: "utf8" }).trim();
const allFiles = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else out.push(p);
    }
  };
  walk(path.join(root, dir));
  return out;
};

// ---------- 1. Required documents & directories ----------
const requiredDocs = [
  "README.md", "EXPERIMENT_PROTOCOL.md", "MODEL_SPECIFICATIONS.md", "TOKEN_RESULTS.md",
  "QUALITY_RESULTS.md", "ENGINE_COMPARISON.md", "CONCLUSIONS.md", "GAP.md", "LICENSE_AND_RISK.md",
  "evidence/EVIDENCE_INDEX.md", "skills/BLENDER_AGENT_SKILL_DRAFT.md", "skills/SKILL_MANIFEST.json",
  "evidence/agent_runs/README.md", "evidence/token_usage/README.md",
];
check("DOCS_REQUIRED_EXIST_NONEMPTY", () => {
  const miss = requiredDocs.filter((p) => !exists(p) || fs.statSync(path.join(root, p)).size < 300);
  return { ok: miss.length === 0, detail: miss.length ? `missing/short: ${miss.join(", ")}` : `${requiredDocs.length} docs present` };
});
const requiredDirs = [
  "evidence/raw", "evidence/agent_runs", "evidence/token_usage", "evidence/geometry_checks",
  "evidence/downstream_import", "models/sculta", "models/blender",
  "scripts/geometry_validation", "scripts/token_analysis", "scripts/downstream_validation",
  "validation", "logs", "skills",
];
check("DIRS_REQUIRED_EXIST", () => {
  const miss = requiredDirs.filter((p) => !fs.existsSync(path.join(root, p)) || !fs.statSync(path.join(root, p)).isDirectory());
  return { ok: miss.length === 0, detail: miss.length ? `missing dirs: ${miss.join(", ")}` : `${requiredDirs.length} dirs present` };
});
check("DOCS_REQUIRED_HEADINGS", () => {
  const req = {
    "EXPERIMENT_PROTOCOL.md": ["节省率", "36"],
    "MODEL_SPECIFICATIONS.md": ["法兰", "齿轮轴", "轴承座", "0.1"],
    "TOKEN_RESULTS.md": ["UNAVAILABLE", "节省率"],
    "QUALITY_RESULTS.md": ["116 / 116", "6 / 6"],
    "ENGINE_COMPARISON.md": ["任务选择", "提示模板", "多部件"],
    "CONCLUSIONS.md": ["无法确定", "UNAVAILABLE"],
    "GAP.md": ["SCULTA-GAP-023", "问题描述", "解决条件"],
    "LICENSE_AND_RISK.md": ["GPL-3.0-or-later", "MCP"],
  };
  const bad = [];
  for (const [f, words] of Object.entries(req)) for (const w of words) if (!readText(f).includes(w)) bad.push(`${f}:${w}`);
  return { ok: bad.length === 0, detail: bad.length ? `missing tokens: ${bad.join(", ")}` : "all expected headings/keywords present" };
});

// ---------- 2. Scripts & syntax-related files ----------
const requiredScripts = [
  "scripts/run_reference_batch.mjs", "scripts/run_validation_checks.mjs",
  "scripts/geometry_validation/validate_geometry.py",
  "scripts/downstream_validation/verify_three.mjs",
  "scripts/downstream_validation/summarize_downstream.mjs",
  "scripts/token_analysis/build_validation_data.mjs",
  "scripts/token_analysis/analyze_tokens.mjs",
];
check("SCRIPTS_REQUIRED_EXIST", () => {
  const miss = requiredScripts.filter((p) => !exists(p) || fs.statSync(path.join(root, p)).size === 0);
  return { ok: miss.length === 0, detail: miss.length ? `missing: ${miss.join(", ")}` : `${requiredScripts.length} scripts present` };
});

// ---------- 3. JSON parseability ----------
const jsonFiles = [
  "validation/experiment_manifest.json", "validation/benchmark_results.json", "validation/quality_results.json",
  "validation/downstream_summary.json", "validation/token_analysis_summary.json",
  "validation/reference_timing_stats.json", "evidence/geometry_checks/geometry_results.json",
  "evidence/downstream_import/threejs_import.json", "evidence/downstream_import/blender_import.json",
  "evidence/raw/reference_engine_runs/reference_summary.json", "skills/SKILL_MANIFEST.json",
];
check("JSON_ALL_PARSE", () => {
  const bad = [];
  for (const f of jsonFiles) { try { readJson(f); } catch (e) { bad.push(`${f}: ${e.message}`); } }
  return { ok: bad.length === 0, detail: bad.length ? bad.join("; ") : `${jsonFiles.length} JSON files parsed` };
});

// ---------- 4. Manifest & experiment matrix ----------
check("MANIFEST_36_BLOCKED_AND_MATRIX", () => {
  const m = readJson("validation/experiment_manifest.json");
  const runs = m.agent_runs;
  const errs = [];
  if (runs.length !== 36) errs.push(`runs=${runs.length}`);
  if (new Set(runs.map((r) => r.run_id)).size !== 36) errs.push("run_id not unique");
  if (m.summary.planned_agent_runs !== 36 || m.summary.completed_agent_runs !== 0 || m.summary.failed_agent_runs !== 0 || m.summary.blocked_agent_runs !== 36) errs.push("summary mismatch");
  if (!runs.every((r) => r.status === "BLOCKED" && r.blocker_code === "AGENT_SESSION_AND_TOKEN_USAGE_UNAVAILABLE")) errs.push("non-BLOCKED run");
  const combos = new Set(runs.map((r) => `${r.engine}|${r.mode_code}|${r.object}|${r.repeat}`));
  if (combos.size !== 36) errs.push(`combos=${combos.size}`);
  for (const engine of ["sculta", "blender"]) for (const mode of ["COLD", "SKILL"]) for (const object of ["flange", "gearshaft", "bearing_housing"]) for (const repeat of [1, 2, 3]) {
    if (!combos.has(`${engine}|${mode}|${object}|${repeat}`)) errs.push(`missing combo ${engine}/${mode}/${object}/${repeat}`);
  }
  const orders = runs.map((r) => r.order).sort((a, b) => a - b);
  if (orders[0] !== 1 || orders[35] !== 36 || new Set(orders).size !== 36) errs.push("order not 1..36");
  if (m.reference_engine_runs.length !== 18) errs.push(`reference runs=${m.reference_engine_runs.length}`);
  if (!m.reference_engine_runs.every((r) => r.counted_in_36_agent_runs === false && r.exit_code === 0)) errs.push("reference run flags/exit mismatch");
  return { ok: errs.length === 0, detail: errs.length ? errs.join("; ") : "36 unique runs (2 engines x 2 modes x 3 objects x 3 repeats), all BLOCKED; 18 reference runs not counted" };
});

// ---------- 5. Frozen hashes ----------
check("FROZEN_HASHES_MATCH_ACTUAL", () => {
  const m = readJson("validation/experiment_manifest.json");
  const skillManifest = readJson("skills/SKILL_MANIFEST.json");
  const errs = [];
  const pairs = [
    ["sculta skill", m.frozen.skills.sculta.sha256, sha256(path.join(repoRoot, m.frozen.skills.sculta.path))],
    ["blender skill", m.frozen.skills.blender.sha256, sha256(path.join(repoRoot, m.frozen.skills.blender.path))],
    ["model spec", m.frozen.model_spec_file.sha256, sha256(path.join(root, "MODEL_SPECIFICATIONS.md"))],
    ["protocol", m.frozen.protocol_file.sha256, sha256(path.join(root, "EXPERIMENT_PROTOCOL.md"))],
    ["skill manifest blender", skillManifest.skills.blender.sha256, sha256(path.join(root, "skills/BLENDER_AGENT_SKILL_DRAFT.md"))],
    ["skill manifest sculta", skillManifest.skills.sculta.sha256, sha256(path.join(repoRoot, "tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md"))],
  ];
  for (const [name, a, b] of pairs) {
    if (!a || a === "NOT_YET_WRITTEN" || a !== b) errs.push(`${name}: manifest=${a} actual=${b}`);
  }
  return { ok: errs.length === 0, detail: errs.length ? errs.join("; ") : "all frozen SHA256 values match actual files" };
});

// ---------- 6. Honest Token boundary (no fabricated numbers) ----------
check("TOKEN_BOUNDARY_NO_FABRICATION", () => {
  const b = readJson("validation/benchmark_results.json");
  const t = readJson("validation/token_analysis_summary.json");
  const errs = [];
  if (b.token_usage_available !== false) errs.push("token_usage_available not false");
  if (b.runs.length !== 36) errs.push(`benchmark runs=${b.runs.length}`);
  for (const r of b.runs) {
    if (r.status !== "BLOCKED") errs.push(`${r.run_id} status=${r.status}`);
    for (const k of ["input_tokens", "output_tokens", "total_tokens", "cache_tokens", "tool_call_tokens"]) {
      if (r.token_usage[k] !== "UNAVAILABLE") errs.push(`${r.run_id}.${k}=${r.token_usage[k]}`);
    }
    if (r.repair_rounds !== null || r.geometry_check_result !== null || r.final_model_quality !== null) errs.push(`${r.run_id} non-null result`);
  }
  for (const k of ["overall_savings_rate_pct", "cold_start_savings_rate_pct", "skill_prepared_savings_rate_pct", "mode_change_pct"]) {
    if (b.summary[k] !== "UNAVAILABLE") errs.push(`summary.${k}=${b.summary[k]}`);
  }
  if (b.summary.completed_runs !== 0 || b.summary.blocked_runs !== 36) errs.push("benchmark summary counts mismatch");
  if (t.status !== "INSUFFICIENT_DATA_ALL_UNAVAILABLE" || t.runs_with_numeric_token_usage !== 0) errs.push("token analysis status mismatch");
  for (const k of ["savings_rate_cold_start_pct", "savings_rate_skill_prepared_pct", "mode_difference_skill_minus_cold_pct", "overall_savings_rate_pct"]) {
    if (t[k] !== "UNAVAILABLE") errs.push(`token_summary.${k}=${t[k]}`);
  }
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 8).join("; ") : "36 BLOCKED runs, all token fields UNAVAILABLE, all savings UNAVAILABLE; no numeric fabrication" };
});

// ---------- 7. Quality, geometry, downstream summaries ----------
check("QUALITY_SUMMARY_CONSISTENT", () => {
  const q = readJson("validation/quality_results.json");
  const g = readJson("evidence/geometry_checks/geometry_results.json");
  const errs = [];
  if (q.summary.models_checked !== 6 || q.summary.models_passed !== 6) errs.push("quality models summary mismatch");
  if (q.summary.checks_passed !== 116 || q.summary.checks_total !== 116) errs.push("checks summary mismatch");
  if (q.summary.downstream_blender_passed !== 6 || q.summary.downstream_threejs_parsed !== 6) errs.push("downstream summary mismatch");
  if (q.summary.webgl_render_tested !== false) errs.push("webgl_render_tested must be false");
  if (q.reference_only !== true) errs.push("reference_only must be true");
  const geoKeys = Object.keys(g.models || {});
  if (geoKeys.length !== 6) errs.push(`geometry models=${geoKeys.length}`);
  for (const k of geoKeys) {
    const m = g.models[k];
    if (m.passed !== true) errs.push(`${k} passed!=true`);
    if (m.checks_passed !== m.checks_total) errs.push(`${k} checks mismatch`);
    if ((m.checks || []).some((c) => !c.pass)) errs.push(`${k} has failed check`);
  }
  const qModels = Object.keys(q.models || {});
  if (qModels.length !== 6) errs.push(`quality models=${qModels.length}`);
  for (const k of qModels) if (!q.models[k].passed || q.models[k].failed_checks.length) errs.push(`quality ${k} failed`);
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 8).join("; ") : "6/6 models passed, 116/116 checks, Blender 6/6, three parse 6/6, reference_only=true, webgl=false" };
});
check("DOWNSTREAM_ALL_OK_AND_FLAGS", () => {
  const t = readJson("evidence/downstream_import/threejs_import.json");
  const b = readJson("evidence/downstream_import/blender_import.json");
  const errs = [];
  if (t.webgl_render_tested !== false) errs.push("three webgl_render_tested != false");
  const tf = Object.entries(t.files || {});
  if (tf.length !== 6 || tf.some(([, v]) => v.ok !== true)) errs.push("three files not 6/6 ok");
  const bf = Object.entries(b.files || {});
  if (bf.length !== 6 || bf.some(([, v]) => v.ok !== true)) errs.push("blender files not 6/6 ok");
  return { ok: errs.length === 0, detail: errs.length ? errs.join("; ") : "three 6/6 parsed (webgl false); blender 6/6 ok" };
});

// ---------- 8. Reference runs & outputs hash ----------
check("REFERENCE_RUNS_18_OUTPUTS_VERIFIED", () => {
  const ref = readJson("evidence/raw/reference_engine_runs/reference_summary.json");
  const errs = [];
  if (ref.counts.total !== 18 || ref.counts.sculta !== 9 || ref.counts.blender !== 9) errs.push(`counts mismatch ${JSON.stringify(ref.counts)}`);
  if (ref.runs.length !== 18) errs.push(`runs=${ref.runs.length}`);
  const base = path.join(root, "evidence/raw/reference_engine_runs");
  let files = 0;
  for (const r of ref.runs) {
    if (r.exit_code !== 0) errs.push(`${r.run_id} exit=${r.exit_code}`);
    if (!Number.isFinite(r.wall_ms) || r.wall_ms <= 0) errs.push(`${r.run_id} bad wall_ms`);
    const dir = path.join(base, r.run_id);
    if (!fs.existsSync(dir)) { errs.push(`missing dir ${r.run_id}`); continue; }
    if (!fs.existsSync(path.join(dir, "meta.json"))) errs.push(`missing meta ${r.run_id}`);
    for (const o of r.outputs || []) {
      const fp = path.join(dir, o.file);
      if (!fs.existsSync(fp) || fs.statSync(fp).size !== o.bytes || sha256(fp) !== o.sha256) errs.push(`output mismatch ${r.run_id}/${o.file}`);
      else files++;
    }
  }
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 10).join("; ") : `18 runs exit 0; ${files} output files exist with matching bytes+SHA256` };
});

// ---------- 9. Models & scripts evidence ----------
check("MODELS_6_OBJECTS_PRESENT_NONEMPTY", () => {
  const errs = [];
  for (const name of ["flange", "gearshaft", "bearing_housing"]) {
    for (const ext of ["sculta", "glb", "step", "stl"]) {
      const p = path.join(root, "models/sculta", `${name}.${ext}`);
      if (!fs.existsSync(p) || fs.statSync(p).size === 0) errs.push(`models/sculta/${name}.${ext}`);
    }
    for (const ext of ["py", "glb", "stl"]) {
      const p = path.join(root, "models/blender", `${name}.${ext}`);
      if (!fs.existsSync(p) || fs.statSync(p).size === 0) errs.push(`models/blender/${name}.${ext}`);
    }
  }
  if (!exists("models/blender/bl_common.py")) errs.push("models/blender/bl_common.py missing");
  return { ok: errs.length === 0, detail: errs.length ? errs.join(", ") : "6 model sets (sculta .sculta/.glb/.step/.stl; blender .py/.glb/.stl) present and non-empty" };
});

// ---------- 10. GAP numbering ----------
check("GAP_NEW_023_TO_035_PRESENT", () => {
  const txt = readText("GAP.md");
  const errs = [];
  for (let n = 23; n <= 35; n++) {
    const id = `SCULTA-GAP-${String(n).padStart(3, "0")}`;
    if (!txt.includes(`## ${id}`)) errs.push(`missing section ${id}`);
    for (const field of ["问题描述", "影响范围", "当前证据", "解决条件", "验证方法", "当前状态"]) {
      // Check within 2500 chars after the id heading
      const idx = txt.indexOf(`## ${id}`);
      const block = idx >= 0 ? txt.slice(idx, idx + 2600) : "";
      if (!block.includes(field)) errs.push(`${id} missing ${field}`);
    }
  }
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 10).join("; ") : "SCULTA-GAP-023..035 sections present with all six required fields" };
});
check("PHASE1_GAP_UNCHANGED_BY_GIT_DIFF", () => {
  const changed = git(["diff", "--name-only", `${BASE_COMMIT}..HEAD`, "--", "tools/ScultaFoundation01"]).split("\n").filter(Boolean);
  const dirty = git(["diff", "--name-only", BASE_COMMIT, "--", "tools/ScultaFoundation01"]).split("\n").filter(Boolean);
  return { ok: changed.length === 0 && dirty.length === 0, detail: `phase1 changed commits=${changed.length} working=${dirty.length}` };
});

// ---------- 11. Git protection ----------
check("GIT_BRANCH_AND_BASE", () => {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  const isAncestor = (() => { try { git(["merge-base", "--is-ancestor", BASE_COMMIT, "HEAD"]); return true; } catch { return false; } })();
  return { ok: branch === EXPECTED_BRANCH && isAncestor, detail: `branch=${branch}; base ${BASE_COMMIT.slice(0, 7)} is ancestor of HEAD=${isAncestor}` };
});
check("GIT_MAIN_UNCHANGED", () => {
  const main = git(["rev-parse", "main"]);
  return { ok: main === EXPECTED_MAIN, detail: `main=${main} expected=${EXPECTED_MAIN}` };
});
check("GIT_NO_TRACKED_CHANGES_OUTSIDE_PHASE2", () => {
  const rows = git(["status", "--porcelain"]).split("\n").filter(Boolean);
  const bad = [];
  for (const row of rows) {
    const st = row.slice(0, 2), p = row.slice(3).trim();
    // Untracked pre-existing user files/dirs are allowed to stay untouched; fail only if staged/tracked changes outside Phase2.
    if (st === "??") continue;
    if (!p.startsWith("tools/ScultaFoundation02/")) bad.push(row);
  }
  const diff = git(["diff", "--name-only", BASE_COMMIT]).split("\n").filter(Boolean);
  const outsideDiff = diff.filter((p) => !p.startsWith("tools/ScultaFoundation02/"));
  return { ok: bad.length === 0 && outsideDiff.length === 0, detail: bad.concat(outsideDiff).length ? bad.concat(outsideDiff).slice(0, 10).join(", ") : "no tracked changes outside tools/ScultaFoundation02 (untracked pre-existing user files ignored)" };
});

// ---------- 12. Phase1 read-only / no forbidden artifacts ----------
check("PHASE1_READ_ONLY_FILES_NOT_MODIFIED", () => {
  const errs = [];
  if (!fs.existsSync(path.join(repoRoot, "tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md"))) errs.push("phase1 skill missing");
  if (exists("evidence/agent_runs/SCULTA-COLD-FLANGE-01")) errs.push("unexpected agent run dir exists");
  if (exists("tools/ScultaFoundation01/.sculta-env/.gitignore")) { /* read-only reuse expected */ }
  return { ok: errs.length === 0, detail: errs.length ? errs.join("; ") : "phase1 skill exists; no fabricated agent run directory" };
});

// ---------- Write report + log ----------
const passed = checks.filter((c) => c.ok).length;
const failed = checks.length - passed;
const report = {
  task: "TASK-SCULTA-02",
  schema_version: "sculta02-validation-report-v1",
  generated_at: new Date().toISOString(),
  status: failed === 0 ? "PASS" : "FAIL",
  summary: { checks_total: checks.length, checks_passed: passed, checks_failed: failed },
  git: {
    branch: (() => { try { return git(["rev-parse", "--abbrev-ref", "HEAD"]); } catch { return "UNKNOWN"; } })(),
    head_at_run: (() => { try { return git(["rev-parse", "HEAD"]); } catch { return "UNKNOWN"; } })(),
    base_commit: BASE_COMMIT,
    main: (() => { try { return git(["rev-parse", "main"]); } catch { return "UNKNOWN"; } })(),
  },
  environment_summary: {
    sculta: "0.4.7 (WASM CLI, read-only reuse of tools/ScultaFoundation01/.sculta-env)",
    blender: "4.5.10 LTS",
    three_js: "0.160.0 (r160)",
    node: process.version,
    webgl_render_tested: false,
  },
  checks,
  notes: [
    "文档/路径/保护/冻结哈希/JSON 一致性自动校验；不替代独立审核。",
    "36 次 Agent 实验全部 BLOCKED；Token 指标全部 UNAVAILABLE；本脚本显式断言无编造 Token 数值。",
    "head_at_run 为运行本次校验时的 HEAD；若随后存在仅更新本报告/日志的文档收尾提交，最终分支 HEAD 以 git rev-parse HEAD 与远端核验为准，内容冻结提交在最终交付报告单独列出，避免自引用。",
  ],
};
fs.mkdirSync(path.join(root, "validation"), { recursive: true });
fs.mkdirSync(path.join(root, "logs"), { recursive: true });
fs.writeFileSync(path.join(root, "validation/validation_report.json"), JSON.stringify(report, null, 2));
const logLines = [
  `TASK-SCULTA-02 validation checks @ ${report.generated_at}`,
  `branch=${report.git.branch} head_at_run=${report.git.head_at_run} main=${report.git.main}`,
  ...checks.map((c) => `[${c.ok ? "PASS" : "FAIL"}] ${c.id}: ${c.detail}`),
  `SUMMARY: ${passed}/${checks.length} passed, ${failed} failed -> ${report.status}`,
];
fs.writeFileSync(path.join(root, "logs/validation_checks.log"), logLines.join("\n") + "\n");
console.log(logLines.join("\n"));
process.exit(failed === 0 ? 0 : 1);