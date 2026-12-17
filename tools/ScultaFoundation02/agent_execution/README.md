# TASK-SCULTA-02-AGENT-EXEC-01：Agent 执行环境与 12 次初步试验

本目录是 `tools/ScultaFoundation02/agent_execution/`，在分支 `tools/sculta-foundation-02-agent-exec-01` 上从已验收提交 `11331f4fc3b4d24da90a79ec71294d97a04def6c` 建立；未修改已验收的原始参考实验数据、验证报告、`tools/ScultaFoundation01/`、`main`、Stage26～Stage32 的其它内容。

## 当前结论（2026-12-18）

**环境调查未通过；12 次真实 Agent 试运行未执行：计划 12 / 完成 0 / 失败 0 / 阻塞 12。**

- Sculta 0.4.7 CLI 与 Blender 4.5.10 LTS 的本地执行通道**已实测可用**（版本、脚本/建模探针、stdout/stderr/退出码、GLB 导出、日志均可采集）。
- Sculta MCP 服务端 stdio 可启动并调用，但当前 Agent 平台未注册/不可发现。
- 当前 Agent 运行时无法提供平台真实 Token usage、模型标识、会话 ID；WorkBuddy 无头 CLI 需交互登录；单 MainAgent 运行时无法提供独立隔离的 12 个 Agent 会话。
- 按任务要求，**停止 Token 对照实验**，不伪造任何 Agent 会话、Token、执行时间或模型；所有不可得字段统一写 `UNAVAILABLE`（D 类），12 条计划记录均为 `BLOCKED`。
- 未关闭 SCULTA-GAP-001～035；新增 `SCULTA-GAP-036`～`039`（见 `GAP.md`）。

## 交付物导航

| 文件 | 内容 |
|---|---|
| `ENVIRONMENT_AUDIT.md` | 环境审计：平台版本、Sculta CLI/MCP 探测、Blender 探测、WorkBuddy CLI 认证阻塞、会话/Token 采集分析、已验证 vs 理论能力、准入结论 |
| `EXPERIMENT_PROTOCOL.md` | 12 次试运行协议：复用冻结规格、Cold Start/Skill Prepared 定义、公平性、字段/Token 来源规则、验证流程、停止规则 |
| `EXPERIMENT_SCHEMA.json` | 单次运行记录 JSON Schema（draft 2020-12），要求 Token 字段仅 A 类真实整数或 `UNAVAILABLE` |
| `PILOT_RESULTS.md` | 12 次试运行实际结果（0 完成 / 0 失败 / 12 阻塞）、验收逐项回答 A–E |
| `TOKEN_ANALYSIS.md` | 真实 Token 数据可用性、全部指标 `UNAVAILABLE`、`INSUFFICIENT_DATA_ALL_UNAVAILABLE` 及后续口径 |
| `GAP.md` | 新增 `SCULTA-GAP-036`～`039`（问题描述/影响范围/证据/状态/解决条件/后续建议） |
| `evidence/pilot_runs_manifest.json` | 12 条计划 run 的机器可读记录（全 `BLOCKED`、无伪造 Token/输出） |
| `evidence/pilot_token_analysis.json` | Token 分析脚本输出（全部 `UNAVAILABLE`） |
| `evidence/pilot_runs/` | 未来 Agent 原始输出目录；当前仅 `README.md`，无任何试运行输出 |
| `evidence/environment_probe/` | 环境探测原始证据：`sculta_cli/`、`blender_python/`、`sculta_mcp_stdio/`、`workbuddy_cli/`、`agent_runtime/`；每项含命令参数、起止时间、退出码、stdout/stderr、输出 SHA256 |
| `logs/environment_probe.log` | 环境探测完整命令日志（实际命令、时间、退出码、完整输出） |
| `logs/agent_execution_validation.log` | 交付物/证据/仓库保护自动校验日志 |
| `scripts/run_environment_probes.ps1` | 可复现环境能力探测脚本（记录日志与 command.json） |
| `scripts/probe_sculta_mcp.mjs` | Sculta MCP raw stdio 最小探测脚本 |
| `scripts/collect_runtime_observations.mjs` | 当前 Agent 运行时/轨迹 schema 非敏感观测采集 |
| `scripts/build_pilot_manifest.mjs` | 生成 12 条计划 manifest（占位全 BLOCKED，不伪造数据） |
| `scripts/analyze_pilot_tokens.mjs` | 仅接受 A 类真实 Token 的分析脚本；当前输出 `INSUFFICIENT_DATA_ALL_UNAVAILABLE` |
| `scripts/validate_agent_execution.mjs` | 交付物、schema、manifest 无伪造、探测证据哈希、仓库保护校验 |

## 复现命令

```powershell
cd tools/ScultaFoundation02/agent_execution
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run_environment_probes.ps1
node scripts/build_pilot_manifest.mjs
node scripts/analyze_pilot_tokens.mjs
node scripts/validate_agent_execution.mjs
```

- `run_environment_probes.ps1` 只做环境能力探测（写入本目录 `evidence/environment_probe/` 和 `logs/environment_probe.log`），不执行 12 次 Agent 试运行。
- `validate_agent_execution.mjs` 会读取 git 校验：当前分支为 `tools/sculta-foundation-02-agent-exec-01`、基线 `11331f4…` 为祖先、`main` 为 `2e09056…`、Stage26～32 远程跟踪引用未变、自基线起仅新增 `tools/ScultaFoundation02/agent_execution/` 下内容。

## 状态边界

- 12 次为本任务初步试运行，**不是**原计划 36 次完整实验；即使未来完成也不得冒充 36 次。
- 不修改已验收原始参考数据/报告；不接入生产 Agent、不安装生产 Skill；不启动 Stage33；不归档 TASK-SCULTA-02；不启动 TASK-SCULTA-03。
- WebGL 未做任何实际渲染测试；Three.js 仅可做 `GLTFLoader.parse` 解析，不得表述为 WebGL 渲染通过。