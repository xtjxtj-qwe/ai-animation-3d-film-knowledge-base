// Automated document / path / protection checks for TASK-SCULTA-01.
// Usage: node scripts/run_validation_checks.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here); // tools/ScultaFoundation01
const repo = path.resolve(root, "../..");
const rel = (p) => path.relative(repo, p).replaceAll("\\", "/");
const checks = [];
const add = (id, ok, detail) => checks.push({ id, ok: !!ok, detail });

const required = [
  "README.md", "SCULTA_OVERVIEW.md", "INSTALLATION_AND_ENVIRONMENT.md", "CAPABILITY_MATRIX.md",
  "TOKEN_BENCHMARK_PLAN.md", "WORKFLOW_DESIGN.md", "LICENSE_AND_RISK.md", "GAP.md",
  "evidence/EVIDENCE_INDEX.md", "knowledge/SCULTA_AGENT_SKILL_DRAFT.md",
];
for (const f of required) {
  const p = path.join(root, f);
  add(`DOC-EXISTS ${f}`, fs.existsSync(p) && fs.statSync(p).size > 500, fs.existsSync(p) ? `${fs.statSync(p).size} bytes` : "missing");
}

const keyEvidence = [
  "models/cube.sculta", "models/holed_plate.sculta", "models/flanged_bush.sculta", "models/negative_empty_cut.sculta",
  "models/cube.glb", "models/cube.stl", "models/cube.step", "models/cube.png", "models/cube.svg", "models/cube.blend",
  "models/holed_plate.glb", "models/holed_plate.stl", "models/holed_plate.step", "models/holed_plate.obj", "models/holed_plate.3mf", "models/holed_plate.png", "models/holed_plate.svg",
  "models/flanged_bush.glb", "models/flanged_bush.stl", "models/flanged_bush.step", "models/flanged_bush.png", "models/flanged_bush.svg",
  "models/flanged_bush_v1_warn.glb", "evidence/raw/eval_cube.json", "evidence/raw/eval_holed_plate.json", "evidence/raw/eval_flanged_bush.json", "evidence/raw/eval_flanged_bush_v1_warn.json",
  "evidence/raw/negative_empty_cut.txt", "evidence/raw/spec_core.txt", "evidence/raw/export_container_verification.json",
  "evidence/raw/blender_glb_import.json", "evidence/raw/three_glb_import.json", "evidence/raw/mcp_tools_list.json",
  "evidence/raw/mcp_session.jsonl", "evidence/raw/mcp_probe_summary.json", "evidence/raw/mcp_export_verification.json", "evidence/raw/blender_mcp_import.json",
  "validation/capability_smoke.json", "validation/bracket_template_probe.json",
  "logs/capability_smoke.log", "logs/blender_glb_import.log", "logs/blender_capability_probe.log", "logs/blender_mcp_import.log",
];
for (const f of keyEvidence) {
  const p = path.join(root, f);
  add(`EVIDENCE-EXISTS ${f}`, fs.existsSync(p) && fs.statSync(p).size > 0, fs.existsSync(p) ? `${fs.statSync(p).size} bytes` : "missing");
}

// Markdown relative links
const mdFiles = [...required, "evidence/EVIDENCE_INDEX.md"].filter((v, i, a) => a.indexOf(v) === i);
let linkCount = 0; let broken = [];
for (const f of mdFiles) {
  const text = fs.readFileSync(path.join(root, f), "utf8");
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = m[1].trim();
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    linkCount++;
    const stripped = target.split("#")[0];
    if (!stripped) continue;
    const resolved = path.resolve(path.dirname(path.join(root, f)), decodeURIComponent(stripped));
    if (!fs.existsSync(resolved)) broken.push(`${f} -> ${target}`);
  }
}
add("DOC-LINKS relative markdown links resolve", broken.length === 0, broken.length ? broken.join("; ") : `${linkCount} links checked`);

// Placeholders and required anchors
const allDocs = [...mdFiles];
let placeholders = [];
for (const f of allDocs) {
  const text = fs.readFileSync(path.join(root, f), "utf8");
  const hit = text.match(/\b(TODO|TBD|FIXME)\b/g);
  if (hit) placeholders.push(`${f}: ${[...new Set(hit)].join(",")}`);
}
add("DOC-NO-PLACEHOLDER no TODO/TBD/FIXME", placeholders.length === 0, placeholders.length ? placeholders.join("; ") : "clean");

const anchors = [
  ["SCULTA_OVERVIEW.md", "0.4.7", "version 0.4.7"],
  ["SCULTA_OVERVIEW.md", "2026-12-17", "verification date"],
  ["SCULTA_OVERVIEW.md", "72f85d57e766fcaab7cf7d23e638c77cd653566a", "tag commit"],
  ["INSTALLATION_AND_ENVIRONMENT.md", "Blender 4.5.10 LTS", "Blender version"],
  ["INSTALLATION_AND_ENVIRONMENT.md", "--root", "MCP root restriction"],
  ["CAPABILITY_MATRIX.md", "不能因为能生成几何体就被认定为 Blender 的全面替代品", "explicit non-replacement statement"],
  ["TOKEN_BENCHMARK_PLAN.md", "仅实验设计", "only experiment design, no fabricated result"],
  ["TOKEN_BENCHMARK_PLAN.md", "冷启动（A-Cold）与 Skill 预装（B-Skill）", "separate reporting"],
  ["LICENSE_AND_RISK.md", "GPL-3.0-or-later", "license"],
  ["GAP.md", "SCULTA-GAP-022", "gap numbering"],
];
for (const [f, needle, label] of anchors) {
  add(`DOC-ANCHOR ${f} :: ${label}`, fs.readFileSync(path.join(root, f), "utf8").includes(needle), needle);
}

// No fabricated benchmark results file
add("NO-BENCHMARK-DATA validation/benchmark_results.json absent", !fs.existsSync(path.join(root, "validation/benchmark_results.json")), "expected absent in TASK-SCULTA-01");
const bench = fs.readFileSync(path.join(root, "TOKEN_BENCHMARK_PLAN.md"), "utf8");
add("BENCHMARK-PLAN keeps result table blank", /待实测/.test(bench) && /仅实验设计/.test(bench), "contains 待实测 / 仅实验设计");

// GAP numbering: unique SCULTA-GAP-001..N sequential, status column OPEN
const gapText = fs.readFileSync(path.join(root, "GAP.md"), "utf8");
const ids = [...gapText.matchAll(/\|\s*(SCULTA-GAP-\d{3})\s*\|/g)].map((m) => m[1]);
const unique = [...new Set(ids)];
const sequential = unique.every((id, i) => id === `SCULTA-GAP-${String(i + 1).padStart(3, "0")}`);
add("GAP-IDS unique sequential SCULTA-GAP-001..", ids.length === unique.length && sequential && unique.length >= 20, `count=${unique.length}, ids=${unique[0]}..${unique[unique.length - 1]}`);
const gapRows = gapText.split("\n").filter((l) => /^\|\s*SCULTA-GAP-\d{3}\s*\|/.test(l));
add("GAP-STATUS all rows OPEN", gapRows.length === unique.length && gapRows.every((l) => /\|\s*OPEN\s*\|/.test(l)), `${gapRows.length} rows`);
add("GAP-ISOLATION no TERR/ARCH/BRIDGE gap ids in GAP.md", !/\b(TERR|ARCH|BRIDGE)-GAP-\d+/.test(gapText), "no foreign gap ids");

// Git checks
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8" }).trim();
const branch = git("branch", "--show-current");
add("GIT-BRANCH tools/sculta-foundation-01", branch === "tools/sculta-foundation-01", branch);
const mainSha = git("rev-parse", "main");
add("GIT-MAIN unchanged 2e09056...", mainSha === "2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f", mainSha);
const diffNames = git("diff", "--name-only", "main..HEAD").split("\n").filter(Boolean);
const outside = diffNames.filter((f) => !f.startsWith("tools/ScultaFoundation01/"));
add("GIT-SCOPE all main..HEAD changes under tools/ScultaFoundation01/", diffNames.length > 0 && outside.length === 0, `${diffNames.length} files; outside=${outside.length}`);
const protectedHits = diffNames.filter((f) => /^(experiments\/|00_Overview\/|0[1-9]_|1[0-3]_|production\/|artifacts\/)/.test(f));
add("PROTECT-ARCHIVES no Stage/TERR/ARCH/BRIDGE paths touched", protectedHits.length === 0, protectedHits.length ? protectedHits.join(",") : "none");
const stage33Hits = diffNames.filter((f) => /stage[-_]?33|Stage33/i.test(f));
add("PROTECT-NO-STAGE33 no Stage33 path created", stage33Hits.length === 0, stage33Hits.length ? stage33Hits.join(",") : "none");
const trackedEnv = diffNames.filter((f) => /(^|\/)(\.sculta-env|node_modules)\//.test(f));
add("GIT-NO-ENV tracked .sculta-env/node_modules absent", trackedEnv.length === 0, trackedEnv.length ? trackedEnv.join(",") : "none");
const logsTracked = git("ls-files", "tools/ScultaFoundation01/logs").split("\n").filter(Boolean);
add("GIT-LOGS logs tracked as evidence", logsTracked.length >= 4, `${logsTracked.length} log files tracked`);

// MCP workspace files present
const mcpFiles = ["mcp_export.glb", "mcp_export.step", "mcp_plate.glb", "mcp_plate.png", "mcp_view.png"];
add("MCP-OUTPUTS all mcp_workspace artifacts exist", mcpFiles.every((f) => fs.existsSync(path.join(root, "mcp_workspace", f))), mcpFiles.join(", "));

// Skill draft not installed into other agent dirs (no .agents/skills/sculta)
add("SKILL-NOT-INSTALLED no .agents/skills/sculta in repo", !fs.existsSync(path.join(repo, ".agents/skills/sculta")), "not installed");

const passed = checks.filter((c) => c.ok).length;
const report = { task: "TASK-SCULTA-01", checks_total: checks.length, passed, failed: checks.length - passed, all_pass: passed === checks.length, checks };
fs.writeFileSync(path.join(root, "validation/validation_report.json"), JSON.stringify(report, null, 2));
const logLines = checks.map((c) => `${c.ok ? "PASS" : "FAIL"} ${c.id} :: ${c.detail}`);
fs.writeFileSync(path.join(root, "logs/validation_checks.log"), [`TASK-SCULTA-01 validation checks: ${passed}/${checks.length} PASS`, ...logLines].join("\n") + "\n");
console.log(`VALIDATION ${passed}/${checks.length} PASS`);
for (const c of checks) if (!c.ok) console.log(`FAIL ${c.id} :: ${c.detail}`);
process.exit(report.all_pass ? 0 : 1);