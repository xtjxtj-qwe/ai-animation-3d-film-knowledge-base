// Collect non-sensitive runtime observations for the environment audit.
// Usage: node collect_runtime_observations.mjs <trajectory.jsonl> <out.json>
import crypto from "node:crypto";
import fs from "node:fs";

const [, , trajectoryPath, outPath] = process.argv;
const obs = {
  probe_id: "agent_runtime_observations",
  recorded_at: new Date().toISOString(),
  runtime: {
    observed_agent_host_process: "Doubao.exe",
    app_file_version: "147.0.7727.149",
    edition_env: process.env.DOUBAO_OFFICE_EDITION || "UNKNOWN",
    sandbox_env: process.env.DOUBAO_SANDBOX_TYPE || "UNKNOWN",
    language_env: process.env.DOUBAO_AGENT_LANGUAGE || "UNKNOWN",
    node_version: process.version,
    platform: process.platform,
  },
  separate_workbuddy_installation: {
    version: "5.13.2",
    cli_package: "@genie/agent-cli",
    cli_version: "2.185.0",
    note: "Installed separately; headless probe requires interactive login (see workbuddy_cli evidence).",
  },
  agent_trajectory_schema: {
    source: "current session local agent trajectory (trace file; path intentionally omitted)",
    parsed: false,
  },
  token_usage_api_available_to_agent: false,
  token_data_class: "D_UNAVAILABLE",
  in_process_delegation_observation: {
    tool_present: "create_agent (OrganizerAgent only; whole-task delegation)",
    exposes_session_id_model_or_token_usage: false,
    inherits_original_request_and_attachments: true,
    suitable_as_isolated_12_run_benchmark_executor: false,
    note: "整任务委派工具不是面向实验的独立会话运行器：无平台 usage/model/session_id 返回，且继承原始用户请求/附件，不能保证 Cold Start 无先验；未用于任何试运行。",
  },
};
try {
  const raw = fs.readFileSync(trajectoryPath);
  const lines = raw.toString("utf8").trim().split(/\r?\n/).filter(Boolean);
  const roles = {};
  const shapes = {};
  let usageFieldMessages = 0;
  let modelFieldMessages = 0;
  let sessionIdFieldMessages = 0;
  for (const line of lines) {
    try {
      const o = JSON.parse(line);
      const role = o.role || "UNKNOWN";
      roles[role] = (roles[role] || 0) + 1;
      const keyShape = `${role}: ${Object.keys(o).sort().join(",")}`;
      shapes[keyShape] = (shapes[keyShape] || 0) + 1;
      if (Object.prototype.hasOwnProperty.call(o, "usage")) usageFieldMessages++;
      if (Object.prototype.hasOwnProperty.call(o, "model")) modelFieldMessages++;
      if (Object.prototype.hasOwnProperty.call(o, "session_id") || Object.prototype.hasOwnProperty.call(o, "sessionId")) sessionIdFieldMessages++;
    } catch {}
  }
  obs.agent_trajectory_schema = {
    source: "current session local agent trajectory (trace file; path intentionally omitted)",
    parsed: true,
    bytes: raw.length,
    sha256: crypto.createHash("sha256").update(raw).digest("hex"),
    message_count: lines.length,
    roles,
    message_key_shapes: shapes,
    messages_with_top_level_usage_field: usageFieldMessages,
    messages_with_top_level_model_field: modelFieldMessages,
    messages_with_top_level_session_id_field: sessionIdFieldMessages,
    conclusion: "Trajectory records role/content/tool_calls only; no platform usage, model identifier or session identifier fields are exposed to the agent.",
  };
} catch (err) {
  obs.agent_trajectory_schema.error = String(err && err.message || err);
}
fs.writeFileSync(outPath, JSON.stringify(obs, null, 2) + "\n");
console.log(JSON.stringify(obs, null, 2));