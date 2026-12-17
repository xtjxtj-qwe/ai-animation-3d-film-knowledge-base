// Build the 12-run pilot manifest for TASK-SCULTA-02-AGENT-EXEC-01.
// Current audited environment cannot provide isolated Agent sessions or real platform Token usage,
// so all 12 planned runs are recorded as BLOCKED and every unavailable field is literal "UNAVAILABLE".
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const BASELINE = "11331f4fc3b4d24da90a79ec71294d97a04def6c";
const engines = [
  { name: "Sculta", code: "SCULTA" },
  { name: "Blender", code: "BLENDER" },
];
const modes = [
  { name: "Cold Start", code: "COLD" },
  { name: "Skill Prepared", code: "SKILL" },
];
const objects = [
  { name: "Flange", code: "FLANGE" },
  { name: "Gearshaft", code: "GEARSHAFT" },
  { name: "Bearing Housing", code: "HOUSING" },
];
const runs = [];
for (const e of engines) {
  for (const m of modes) {
    for (const o of objects) {
      const run_id = `${e.code}-${m.code}-${o.code}-01`;
      runs.push({
        run_id,
        engine: e.name,
        mode: m.name,
        object: o.name,
        repeat: 1,
        agent_id: "UNAVAILABLE",
        session_id: "UNAVAILABLE",
        model: "UNAVAILABLE",
        started_at: "UNAVAILABLE",
        completed_at: "UNAVAILABLE",
        input_tokens: "UNAVAILABLE",
        output_tokens: "UNAVAILABLE",
        total_tokens: "UNAVAILABLE",
        token_source: {
          classification: "D_UNAVAILABLE",
          platform_record_ref: null,
          notes: "当前 Agent 运行时未向 Agent 暴露平台真实 usage；WorkBuddy 无头 CLI 需交互登录；运行未启动，未使用 A/B/C 类估算填充。",
        },
        tool_calls: "UNAVAILABLE",
        retries: "UNAVAILABLE",
        completion_status: "BLOCKED",
        blocker_code: "ENV_AUDIT_NOT_PASSED_NO_AGENT_SESSION_OR_TOKEN_DATA",
        output_files: [],
        output_hashes: [],
        validation_result: "UNAVAILABLE",
        evidence: [`tools/ScultaFoundation02/agent_execution/evidence/pilot_runs/${run_id}/ 未创建（阻塞于执行前）`],
        notes: "计划中的初步试验条目；因环境调查未通过而未执行 Agent 会话，不是失败样本，也不是完成样本。",
      });
    }
  }
}
const manifest = {
  task: "TASK-SCULTA-02-AGENT-EXEC-01",
  schema_version: "sculta02-agent-exec-pilot-manifest-v1",
  generated_at: new Date().toISOString(),
  branch: "tools/sculta-foundation-02-agent-exec-01",
  baseline_commit: BASELINE,
  matrix: "2 engines x 2 modes x 3 objects x 1 repeat = 12",
  environment_audit_passed: false,
  status: "BLOCKED_ENVIRONMENT_AUDIT",
  blocker_code: "ENV_AUDIT_NOT_PASSED_NO_AGENT_SESSION_OR_TOKEN_DATA",
  summary: {
    planned: runs.length,
    completed: 0,
    failed: 0,
    blocked: runs.length,
    valid_a_class_token_runs: 0,
    token_data_status: "UNAVAILABLE",
  },
  runs,
};
fs.writeFileSync(path.join(root, "evidence/pilot_runs_manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`wrote pilot_runs_manifest.json runs=${runs.length} completed=0 failed=0 blocked=${runs.length}`);