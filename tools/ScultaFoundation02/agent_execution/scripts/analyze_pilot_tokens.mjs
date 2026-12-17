// Analyze real Agent Token data if any exists. Because A-class platform usage is unavailable,
// this script must emit INSUFFICIENT_DATA_ALL_UNAVAILABLE and never estimate tokens.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "evidence/pilot_runs_manifest.json"), "utf8"));
const runs = manifest.runs || [];
const validRuns = runs.filter((r) => r.completion_status === "COMPLETED" && r.token_source?.classification === "A_PLATFORM_REAL" && Number.isInteger(r.input_tokens) && Number.isInteger(r.output_tokens) && Number.isInteger(r.total_tokens) && r.token_source?.platform_record_ref);
const out = {
  task: "TASK-SCULTA-02-AGENT-EXEC-01",
  generated_at: new Date().toISOString(),
  status: validRuns.length === 0 ? "INSUFFICIENT_DATA_ALL_UNAVAILABLE" : "REAL_TOKEN_DATA_PRESENT",
  runs_planned: runs.length,
  runs_completed: runs.filter((r) => r.completion_status === "COMPLETED").length,
  runs_failed: runs.filter((r) => r.completion_status === "FAILED").length,
  runs_blocked: runs.filter((r) => r.completion_status === "BLOCKED").length,
  runs_with_a_class_platform_tokens: validRuns.length,
  allowed_token_classes_for_formal_analysis: ["A_PLATFORM_REAL"],
  metric_definitions: {
    sculta_cold_avg_tokens: "mean(total_tokens) over COMPLETED A_PLATFORM_REAL runs with engine=Sculta, mode=Cold Start",
    sculta_skill_avg_tokens: "mean(total_tokens) over COMPLETED A_PLATFORM_REAL runs with engine=Sculta, mode=Skill Prepared",
    blender_cold_avg_tokens: "mean(total_tokens) over COMPLETED A_PLATFORM_REAL runs with engine=Blender, mode=Cold Start",
    blender_skill_avg_tokens: "mean(total_tokens) over COMPLETED A_PLATFORM_REAL runs with engine=Blender, mode=Skill Prepared",
    engine_diff_same_mode: "Sculta avg - Blender avg within the same mode",
    skill_impact_sculta: "Sculta Skill Prepared avg - Sculta Cold Start avg",
    skill_impact_blender: "Blender Skill Prepared avg - Blender Cold Start avg",
    token_savings_rate: "(Blender total_tokens - Sculta total_tokens) / Blender total_tokens * 100%",
    quality_vs_token: "join geometry validation pass/fail and retries with total_tokens per run",
    cost_breakdown: ["agent_modeling_tokens", "tool_call_and_env_config_cost", "skill_preparation_cost", "end_to_end_workflow_cost"],
  },
  results: {
    sculta_cold_avg_tokens: "UNAVAILABLE",
    sculta_skill_avg_tokens: "UNAVAILABLE",
    blender_cold_avg_tokens: "UNAVAILABLE",
    blender_skill_avg_tokens: "UNAVAILABLE",
    sculta_vs_blender_cold_diff: "UNAVAILABLE",
    sculta_vs_blender_skill_diff: "UNAVAILABLE",
    skill_effect_on_sculta: "UNAVAILABLE",
    skill_effect_on_blender: "UNAVAILABLE",
    failure_retry_extra_cost: "UNAVAILABLE",
    quality_vs_token_relationship: "UNAVAILABLE",
    cost_breakdown: "UNAVAILABLE",
  },
  notes: [
    "没有任何运行取得 A 类平台真实 Token 数据；B/C 类估算禁止替代。",
    "12 次初步试验未执行；不产出正式 Token 对照结论，也不提出完整 36 次可继续执行的定量结论。",
  ],
};
fs.mkdirSync(path.join(root, "evidence"), { recursive: true });
fs.writeFileSync(path.join(root, "evidence/pilot_token_analysis.json"), JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify({ status: out.status, runs_planned: out.runs_planned, completed: out.runs_completed, failed: out.runs_failed, blocked: out.runs_blocked, valid_token_runs: out.runs_with_a_class_platform_tokens }, null, 2));
if (validRuns.length === 0) console.log("All token averages and comparisons: UNAVAILABLE");
process.exit(validRuns.length === 0 ? 0 : 2);