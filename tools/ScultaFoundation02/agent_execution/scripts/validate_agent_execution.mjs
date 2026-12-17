// Validate TASK-SCULTA-02-AGENT-EXEC-01 deliverables, evidence consistency, and repository protections.
// Writes logs/agent_execution_validation.log; exit 0 only if all checks pass.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const repoRoot = path.resolve(root, "../../..");
const BASELINE = "11331f4fc3b4d24da90a79ec71294d97a04def6c";
const EXPECTED_MAIN = "2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f";
const EXPECTED_BRANCH = "tools/sculta-foundation-02-agent-exec-01";
const EXPECTED_STAGE_REFS = {
  "refs/remotes/origin/learning/terrain-foundation-01": "bb775ff7ad267064d7d2550829d5de1f02264aad",
  "refs/remotes/origin/learning/terrain-foundation-02": "4de651edad276a6929c2a1520d9ae227efaaef53",
  "refs/remotes/origin/learning/terrain-foundation-03": "2339c06f8b8953967c77b45e996d132cfea07b8c",
  "refs/remotes/origin/learning/terrain-foundation-04": "d93430a4e1ce7442d3448a551a1121145c8e88aa",
  "refs/remotes/origin/learning/terrain-foundation-05": "e8a46fa46f863d105dab94d8ee3ae86402794953",
  "refs/remotes/origin/learning/terrain-foundation-06": "269378bdda0055d79ab56f6ecce7f8f4a691939f",
  "refs/remotes/origin/learning/terrain-foundation-07": "b4a9de7d637454105a6c7318a226e4d0f45a3625",
};
const git = (args) => execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
const checks = [];
const check = (id, fn) => { try { const r = fn(); checks.push({ id, ok: r.ok, detail: r.detail }); } catch (e) { checks.push({ id, ok: false, detail: String(e && e.message || e) }); } };
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const sha256File = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const walk = (dir, acc = []) => { for (const ent of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, ent.name); if (ent.isDirectory()) walk(p, acc); else acc.push(p); } return acc; };

check("GIT_BRANCH_AND_BASELINE", () => {
  const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]);
  let ancestor = true; try { execFileSync("git", ["merge-base", "--is-ancestor", BASELINE, "HEAD"], { cwd: repoRoot }); } catch { ancestor = false; }
  return { ok: branch === EXPECTED_BRANCH && ancestor, detail: `branch=${branch} baseline_is_ancestor=${ancestor}` };
});
check("GIT_MAIN_AND_PROTECTED_REFS", () => {
  const main = git(["rev-parse", "main"]);
  const refsOut = git(["for-each-ref", "--format=%(refname) %(objectname)", "refs/remotes/origin/learning/terrain-foundation-0*"]).split("\n").filter(Boolean);
  const refs = Object.fromEntries(refsOut.map((l) => l.split(" ")));
  const bad = Object.entries(EXPECTED_STAGE_REFS).filter(([k, v]) => refs[k] !== v);
  return { ok: main === EXPECTED_MAIN && bad.length === 0 && Object.keys(refs).length === 7, detail: `main=${main} stage_refs_checked=${Object.keys(EXPECTED_STAGE_REFS).length} mismatches=${bad.length}` };
});
check("GIT_SCOPE_ONLY_AGENT_EXECUTION_DIR", () => {
  const changed = new Set();
  for (const args of [["diff", "--name-only", BASELINE], ["diff", "--name-only", `${BASELINE}..HEAD`], ["diff", "--cached", "--name-only", BASELINE]]) {
    for (const p of git(args).split("\n").filter(Boolean)) changed.add(p);
  }
  const outside = [...changed].filter((p) => !p.startsWith("tools/ScultaFoundation02/agent_execution/"));
  const trackedDirty = git(["status", "--porcelain=v1", "-uno"]).split("\n").filter(Boolean);
  return { ok: outside.length === 0 && trackedDirty.length === 0, detail: `changed_since_baseline=${changed.size} outside_agent_execution=${outside.length} tracked_dirty=${trackedDirty.length}` };
});
check("PHASE1_AND_PREVIOUS_PHASE2_ACCEPTED_FILES_UNCHANGED", () => {
  const d1 = git(["diff", "--name-only", BASELINE, "--", "tools/ScultaFoundation01"]).split("\n").filter(Boolean);
  const d2 = git(["diff", "--name-only", BASELINE, "--", "tools/ScultaFoundation02", ":(exclude)tools/ScultaFoundation02/agent_execution"]).split("\n").filter(Boolean);
  return { ok: d1.length === 0 && d2.length === 0, detail: `phase1_changed=${d1.length} phase2_accepted_files_changed=${d2.length}` };
});
check("REQUIRED_DELIVERABLES_PRESENT", () => {
  const req = ["ENVIRONMENT_AUDIT.md", "EXPERIMENT_PROTOCOL.md", "EXPERIMENT_SCHEMA.json", "README.md", "PILOT_RESULTS.md", "TOKEN_ANALYSIS.md", "GAP.md", "evidence/pilot_runs_manifest.json", "evidence/pilot_token_analysis.json", "logs/environment_probe.log"];
  const missing = req.filter((f) => { const p = path.join(root, f); return !fs.existsSync(p) || fs.statSync(p).size === 0; });
  return { ok: missing.length === 0, detail: missing.length ? `missing/empty: ${missing.join(", ")}` : `${req.length}/${req.length} present and non-empty` };
});
check("SCHEMA_JSON_PARSES_AND_HAS_TOKEN_RULES", () => {
  const s = JSON.parse(read("EXPERIMENT_SCHEMA.json"));
  const req = s.required || [];
  const needed = ["run_id","engine","mode","object","repeat","agent_id","session_id","model","started_at","completed_at","input_tokens","output_tokens","total_tokens","token_source","tool_calls","retries","completion_status","output_files","output_hashes","validation_result","evidence"];
  const missing = needed.filter((k) => !req.includes(k));
  const hasA = JSON.stringify(s).includes("A_PLATFORM_REAL") && JSON.stringify(s).includes("UNAVAILABLE");
  return { ok: missing.length === 0 && hasA, detail: missing.length ? `missing required: ${missing.join(",")}` : "required fields complete; token source/classes encoded" };
});
check("PILOT_MANIFEST_12_PLANNED_ALL_BLOCKED_NO_FAKE_TOKENS", () => {
  const m = JSON.parse(read("evidence/pilot_runs_manifest.json"));
  const errs = [];
  if (m.runs.length !== 12) errs.push(`runs=${m.runs.length}`);
  const combos = new Set(m.runs.map((r) => `${r.engine}|${r.mode}|${r.object}`));
  if (combos.size !== 12) errs.push(`unique_combos=${combos.size}`);
  const ids = new Set(m.runs.map((r) => r.run_id));
  if (ids.size !== 12) errs.push(`unique_ids=${ids.size}`);
  for (const r of m.runs) {
    if (r.repeat !== 1) errs.push(`${r.run_id} repeat`);
    if (r.completion_status !== "BLOCKED") errs.push(`${r.run_id} status=${r.completion_status}`);
    for (const k of ["input_tokens", "output_tokens", "total_tokens"]) if (r[k] !== "UNAVAILABLE") errs.push(`${r.run_id} ${k}=${r[k]}`);
    if (r.token_source?.classification !== "D_UNAVAILABLE" || r.token_source?.platform_record_ref !== null) errs.push(`${r.run_id} token_source`);
    if (r.output_files.length !== 0 || r.output_hashes.length !== 0) errs.push(`${r.run_id} outputs present`);
    for (const k of ["agent_id", "session_id", "model", "started_at", "completed_at", "tool_calls", "retries"]) if (r[k] !== "UNAVAILABLE") errs.push(`${r.run_id} ${k}`);
    if (r.validation_result !== "UNAVAILABLE") errs.push(`${r.run_id} validation_result`);
  }
  const s = m.summary;
  if (s.planned !== 12 || s.completed !== 0 || s.failed !== 0 || s.blocked !== 12 || s.valid_a_class_token_runs !== 0) errs.push("summary mismatch");
  if (m.environment_audit_passed !== false || m.status !== "BLOCKED_ENVIRONMENT_AUDIT") errs.push("top-level status mismatch");
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 8).join("; ") : "12 unique matrix runs; completed=0 failed=0 blocked=12; all token/model/session/timing fields UNAVAILABLE; no fabricated outputs" };
});
check("TOKEN_ANALYSIS_OUTPUT_ALL_UNAVAILABLE", () => {
  const a = JSON.parse(read("evidence/pilot_token_analysis.json"));
  const results = Object.entries(a.results || {});
  const bad = results.filter(([, v]) => v !== "UNAVAILABLE");
  return { ok: a.status === "INSUFFICIENT_DATA_ALL_UNAVAILABLE" && a.runs_with_a_class_platform_tokens === 0 && bad.length === 0, detail: `status=${a.status} valid_a_class_runs=${a.runs_with_a_class_platform_tokens} metrics_with_non_unavailable=${bad.length}` };
});
check("PILOT_RUNS_DIR_HAS_NO_FABRICATED_OUTPUTS", () => {
  const files = walk(path.join(root, "evidence/pilot_runs")).map((p) => path.relative(path.join(root, "evidence/pilot_runs"), p).replaceAll("\\", "/"));
  const bad = files.filter((f) => f !== "README.md");
  return { ok: bad.length === 0, detail: bad.length ? `unexpected: ${bad.slice(0, 5).join(", ")}` : "only README.md; no pilot outputs exist" };
});
check("ENVIRONMENT_PROBE_COMMANDS_LOGGED_AND_PASSED", () => {
  const probeRoot = path.join(root, "evidence/environment_probe");
  const metas = walk(probeRoot).filter((p) => p.endsWith("command.json") || p.endsWith("_command.json") && !p.endsWith(".stdout.txt"));
  const errs = [];
  if (metas.length < 10) errs.push(`command_metas=${metas.length}`);
  for (const p of metas) {
    let m; try { m = JSON.parse(fs.readFileSync(p, "utf8")); } catch { errs.push(`bad json ${path.basename(p)}`); continue; }
    if (m.exit_code !== 0) errs.push(`${m.probe_id} exit=${m.exit_code}`);
    if (!m.started_at_utc || !m.completed_at_utc) errs.push(`${m.probe_id} timestamps`);
    for (const k of ["stdout_file", "stderr_file"]) { const f = path.join(path.dirname(p), m[k]); if (!fs.existsSync(f)) errs.push(`${m.probe_id} missing ${m[k]}`); }
    for (const o of m.output_files || []) {
      const f = path.join(path.dirname(p), o.file);
      if (!fs.existsSync(f)) errs.push(`${m.probe_id} missing output ${o.file}`);
      else if (sha256File(f) !== o.sha256) errs.push(`${m.probe_id} sha mismatch ${o.file}`);
    }
  }
  return { ok: errs.length === 0, detail: errs.length ? errs.slice(0, 8).join("; ") : `${metas.length} probe command records parsed; all exit_code=0; stdout/stderr files and output SHA256 verified` };
});
check("PROBE_EVIDENCE_PROVES_CHANNELS_AND_BLOCKER", () => {
  const p = path.join(root, "evidence/environment_probe");
  const scultaEval = JSON.parse(fs.readFileSync(path.join(p, "sculta_cli/command.json"), "utf8"));
  const blenderProbe = JSON.parse(fs.readFileSync(path.join(p, "blender_python/probe_command.json"), "utf8"));
  const mcp = JSON.parse(fs.readFileSync(path.join(p, "sculta_mcp_stdio/mcp_probe_result.json"), "utf8"));
  const runtime = JSON.parse(fs.readFileSync(path.join(p, "agent_runtime/runtime_observations.json"), "utf8"));
  const wbErr = fs.readFileSync(path.join(p, "workbuddy_cli/headless_probe_command.stderr.txt"), "utf8");
  const errs = [];
  if (scultaEval.exit_code !== 0 || scultaEval.output_files.length !== 1) errs.push("sculta cli eval");
  if (blenderProbe.exit_code !== 0 || blenderProbe.output_files.length !== 1) errs.push("blender probe");
  if (!mcp.steps?.initialize?.ok || !mcp.steps?.tools_list?.ok || !mcp.steps?.eval?.ok || !mcp.steps?.inspect?.ok) errs.push("mcp stdio probe");
  if (runtime.token_usage_api_available_to_agent !== false || runtime.agent_trajectory_schema?.messages_with_top_level_usage_field !== 0) errs.push("runtime token observation");
  if (runtime.in_process_delegation_observation?.suitable_as_isolated_12_run_benchmark_executor !== false) errs.push("create_agent isolation observation");
  if (!wbErr.includes("Authentication required")) errs.push("workbuddy auth blocker evidence missing");
  return { ok: errs.length === 0, detail: errs.length ? errs.join("; ") : `sculta_cli_exit=0 glb=${scultaEval.output_files[0].bytes}B; blender_exit=0 glb=${blenderProbe.output_files[0].bytes}B; mcp raw_stdio tools=${mcp.steps.tools_list.tool_names.join("/")} but not registered in Agent registry; platform token usage available=false; WorkBuddy headless stderr=Authentication required` };
});
check("ENVIRONMENT_PROBE_LOG_EXISTS", () => {
  const log = path.join(root, "logs/environment_probe.log");
  const txt = fs.existsSync(log) ? fs.readFileSync(log, "utf8") : "";
  return { ok: txt.includes("OVERALL failed_probes=0") && txt.includes("sculta_cli_eval_probe") && txt.includes("workbuddy_cli_headless_probe"), detail: `bytes=${txt.length}` };
});
check("NEW_GAPS_036_PLUS_RECORDED", () => {
  const g = read("GAP.md");
  const ids = ["036", "037", "038", "039"].map((n) => `SCULTA-GAP-${n}`);
  const missing = ids.filter((id) => !g.includes(id));
  const fields = ["问题描述", "影响范围", "证据", "当前状态", "解决条件", "后续建议"];
  const missingFields = fields.filter((f) => !g.includes(f));
  return { ok: missing.length === 0 && missingFields.length === 0, detail: missing.length || missingFields.length ? `missing ids=${missing.join(",")} fields=${missingFields.join(",")}` : ids.join(", ") + " present with all required fields" };
});

const passed = checks.filter((c) => c.ok).length;
const failed = checks.length - passed;
const lines = [
  `TASK-SCULTA-02-AGENT-EXEC-01 validation @ ${new Date().toISOString()}`,
  ...checks.map((c) => `[${c.ok ? "PASS" : "FAIL"}] ${c.id}: ${c.detail}`),
  `SUMMARY: ${passed}/${checks.length} passed, ${failed} failed -> ${failed === 0 ? "PASS" : "FAIL"}`,
];
fs.mkdirSync(path.join(root, "logs"), { recursive: true });
fs.writeFileSync(path.join(root, "logs/agent_execution_validation.log"), lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exit(failed === 0 ? 0 : 1);