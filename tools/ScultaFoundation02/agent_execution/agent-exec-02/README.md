# TASK-SCULTA-02-AGENT-EXEC-02：授权运行器接入与单次端到端准入验证

- 分支：`tools/sculta-foundation-02-agent-exec-02`
- 基线：`5a05b64deae921af0e2681882bb3a558daa43e78`
- 工作目录：`tools/ScultaFoundation02/agent_execution/agent-exec-02/`
- 当前状态：**未通过授权门槛，已按阻塞路径交付调查、授权说明、自动采集/验证脚本和证据，等待用户完成官方交互授权。**

## 当前结论

| 验收门槛 | 状态 | 说明 |
| --- | --- | --- |
| 官方授权 | 阻塞（等待用户） | 本机打包 CLI 2.185.0 无头调用返回 `Authentication required`；官方 npm 包 `@tencent-ai/codebuddy-code` 最新观测版本 2.191.3 可用但未安装、未登录 |
| 非交互 Agent 运行 | 未验证 | 无已授权运行器，0 次真实 Agent 运行 |
| 真实 usage | UNAVAILABLE（D 类） | 未取得平台 usage；采集脚本已准备但未对真实结果运行 |
| 独立会话隔离 | 未验证 | 无 session_id、无原始轨迹 |
| Agent 建模 | 未执行 | 未调用建模引擎，未用参考脚本冒充 |
| 几何质量 / 下游兼容 | 不适用 | 无 Agent 生成的 GLB |
| 证据与保护 | 阻塞状态证据已归档 | 原始历史证据、受保护分支均未改动 |

## 目录结构

- `RUNNER_OPTIONS.md`：官方/第三方运行器候选对比与推荐
- `AUTH_SETUP.md`：独立实验 profile 官方授权操作说明（下一步需要用户执行）
- `USAGE_CAPTURE.md`：A/B/C/D 类 Token 数据判定与采集规范
- `SESSION_ISOLATION.md`：独立会话隔离要求与未验证状态
- `PILOT_FLANGE.md`：单次法兰干跑规格、计划与未执行证据
- `VALIDATION_REPORT.md`：自动验证与验收门槛汇总
- `GAP.md`：新增 `SCULTA-GAP-040`～`SCULTA-GAP-043`
- `evidence/auth/`：未认证探测的命令、stdout、stderr、退出码、npm 元数据
- `evidence/usage/`：usage 阻塞状态
- `evidence/sessions/`：会话隔离阻塞状态
- `evidence/pilot/`：法兰干跑阻塞状态（无伪造模型）
- `logs/`：`auth_probe.log`、`pilot_agent.log`、`capture_usage_tests.log`、`validation.log`
- `scripts/`：`run_auth_probe.ps1`、`capture_usage.mjs`、`test_capture_usage.mjs`、`validate_agent_exec_02.mjs`
- FIX-01～03：`capture_usage.mjs` 已增加总量一致性检查与归一化来源标记；合成解析器测试 12/12 PASS（含非法 total 字段拒绝）；验证脚本自动检查 GAP-040～043 必需字段与 GAP-001～039 未改动。**仍未授权、仍无真实 A 类 usage、尚未验证独立会话、尚未执行法兰建模。**
- `.local/`：预留的隔离运行器与登录 profile，已被 `.gitignore` 忽略，禁止提交任何凭据

## 下一步

请按 `AUTH_SETUP.md` 在独立 profile 中完成官方交互登录；完成后告知“授权完成”，再继续验证最小非交互调用、usage 字段、会话隔离与单次法兰干跑。当前不启动 12 次或 36 次实验，不启动 TASK-SCULTA-03、Stage33，也不归档 TASK-SCULTA-02。