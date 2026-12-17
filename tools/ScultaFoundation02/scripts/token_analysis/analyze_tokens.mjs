// Analyze token benchmark data honestly. If no real usage exists, emit UNAVAILABLE (never estimate).
// Also compute timing statistics for engine-level reference runs (not Agent time, not Token data).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const bench = JSON.parse(fs.readFileSync(path.join(root, "validation/benchmark_results.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "validation/experiment_manifest.json"), "utf8"));
const ref = JSON.parse(fs.readFileSync(path.join(root, "evidence/raw/reference_engine_runs/reference_summary.json"), "utf8"));

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const stdev = (a) => {
  if (a.length < 2) return null;
  const m = mean(a);
  return Math.sqrt(a.reduce((acc, x) => acc + (x - m) ** 2, 0) / (a.length - 1));
};
const round = (v, d = 4) => (v === null || v === undefined ? null : +v.toFixed(d));

// Validate manifest/benchmark consistency
const planned = manifest.agent_runs.length;
const completed = bench.runs.filter((r) => r.status === "COMPLETED").length;
const failed = bench.runs.filter((r) => r.status === "FAILED").length;
const blocked = bench.runs.filter((r) => r.status === "BLOCKED").length;
const withNumericTokens = bench.runs.filter((r) => isNum(r.token_usage?.total_tokens));

function statsFor(filterFn) {
  const rows = bench.runs.filter(filterFn);
  const totals = rows.map((r) => r.token_usage?.total_tokens).filter(isNum);
  const ins = rows.map((r) => r.token_usage?.input_tokens).filter(isNum);
  const outs = rows.map((r) => r.token_usage?.output_tokens).filter(isNum);
  const make = (a) => (a.length ? { n: a.length, mean: round(mean(a), 2), median: round(median(a), 2), stdev: round(stdev(a), 2) } : "UNAVAILABLE");
  return { planned_runs: rows.length, runs_with_usage: totals.length, input: make(ins), output: make(outs), total: make(totals) };
}

const groups = [];
for (const engine of ["sculta", "blender"]) {
  for (const mode of ["A-Cold", "B-Skill"]) {
    const s = statsFor((r) => r.engine === engine && r.mode === mode);
    groups.push({ engine, mode, ...s, savings_rate_vs_blender_pct: "UNAVAILABLE" });
  }
}
const perObject = [];
for (const object of ["flange", "gearshaft", "bearing_housing"]) {
  for (const mode of ["A-Cold", "B-Skill"]) {
    const sc = statsFor((r) => r.object === object && r.mode === mode && r.engine === "sculta");
    const bl = statsFor((r) => r.object === object && r.mode === mode && r.engine === "blender");
    perObject.push({ object, mode, sculta: sc, blender: bl, savings_rate_pct: "UNAVAILABLE" });
  }
}

const tokenSummary = {
  task: "TASK-SCULTA-02",
  generated_date: "2026-12-18",
  status: withNumericTokens.length === 0 ? "INSUFFICIENT_DATA_ALL_UNAVAILABLE" : "PARTIAL_OR_COMPLETE",
  planned_agent_runs: planned,
  completed_agent_runs: completed,
  failed_agent_runs: failed,
  blocked_agent_runs: blocked,
  runs_with_numeric_token_usage: withNumericTokens.length,
  savings_rate_cold_start_pct: "UNAVAILABLE",
  savings_rate_skill_prepared_pct: "UNAVAILABLE",
  mode_difference_skill_minus_cold_pct: "UNAVAILABLE",
  overall_savings_rate_pct: "UNAVAILABLE",
  groups,
  per_object_mode: perObject,
  token_usage_blocker: bench.token_usage_blocker,
  notes: [
    "未编造任何 Token 数值；UNAVAILABLE 字段来自平台无法提供真实 usage。",
    "本脚本在 benchmark_results.json 中出现真实数值 Token 时会自动计算均值/中位数/离散度，当前无可用数值。",
  ],
};
fs.writeFileSync(path.join(root, "validation/token_analysis_summary.json"), JSON.stringify(tokenSummary, null, 2));

// Reference engine timing stats (clearly not Agent time, not Token benchmark)
const actualModels = [...new Set(ref.runs.map((r) => r.model))];
const timingGroups = [];
for (const engine of ["sculta", "blender"]) {
  for (const model of actualModels) {
    const vals = ref.runs.filter((r) => r.engine === engine && r.model === model).map((r) => r.wall_ms);
    if (!vals.length) continue;
    timingGroups.push({
      engine, model, repeats: vals.length,
      wall_ms: { values: vals, mean: round(mean(vals), 2), median: round(median(vals), 2), min: round(Math.min(...vals), 2), max: round(Math.max(...vals), 2), stdev: round(stdev(vals), 2) },
    });
  }
}
const refTiming = {
  task: "TASK-SCULTA-02",
  kind: "ENGINE_LEVEL_REFERENCE_RUNS_ONLY",
  warning: "进程墙钟时间（含 Node/Blender 启动与导出），不是 Agent 思考/生成/修复时间，也不是 Token 基准结果，不可替代 36 次 Agent 实验指标。",
  generated_date: "2026-12-18",
  runs: ref.runs.length,
  groups: timingGroups,
};
fs.writeFileSync(path.join(root, "validation/reference_timing_stats.json"), JSON.stringify(refTiming, null, 2));

console.log("ANALYZE_TOKENS_DONE", { planned, completed, failed, blocked, withNumericTokens: withNumericTokens.length, timingGroups: timingGroups.length });
