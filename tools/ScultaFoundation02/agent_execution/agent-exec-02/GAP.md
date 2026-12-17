# GAP（本任务新增）

本文件只记录 `SCULTA-GAP-040` 起的本任务新增问题。此前 `SCULTA-GAP-001`～`039` 保持原状，未修改、未关闭；历史记录见 `../GAP.md`。

## SCULTA-GAP-040：官方非交互运行器尚未完成隔离 profile 授权

- **问题描述**：本机 WorkBuddy 打包 CLI `@genie/agent-cli 2.185.0` 在无头最小调用时返回 `Authentication required. Please use /login command to sign in to your account`，未产生会话或 usage。官方 npm 包 `@tencent-ai/codebuddy-code`（观测版本 `2.191.3`）可用，但尚未安装到隔离 profile，也未由用户完成官方交互登录。
- **影响范围**：阻塞工作包 B（授权接入）、C（usage 采集）、D（会话隔离）和 E（单次法兰干跑），因此任务无法通过任何端到端验收门槛。
- **证据**：`evidence/auth/auth_status.json`、`evidence/auth/bundled_cli_headless_minimal.cmd.json`、`evidence/auth/official_cli_npm_metadata.cmd.json`、`logs/auth_probe.log`。
- **当前状态**：OPEN（等待用户按 `AUTH_SETUP.md` 操作）
- **解决条件**：用户在独立 `CODEBUDDY_CONFIG_DIR` profile 中完成官方交互登录；随后 Agent 成功执行一次非交互最小调用并返回真实 JSON 与 session_id/usage；凭据不得进入 Git。
- **后续建议**：按 `AUTH_SETUP.md` 安装官方 CLI 到 `.local/runner`、登录到 `.local/profile` 后回报“授权完成”。若官方 CLI 登录或输出不满足要求，再评估官方 Python SDK 或联系平台确认官方 usage 导出路径。

## SCULTA-GAP-041：A 类真实 Token usage 采集尚未验证

- **问题描述**：由于没有已授权的真实 Agent 会话，尚未从平台响应中取得 `input_tokens`、`output_tokens`、`total_tokens` 等真实字段；当前 `evidence/usage/usage_capture_status.json` 全部为 `UNAVAILABLE`（D 类）。
- **影响范围**：阻塞正式 Token 对照分析；不得以 B/C 类估算代替真实值。
- **证据**：`evidence/usage/usage_capture_status.json`、`USAGE_CAPTURE.md`、`scripts/capture_usage.mjs`（仅语法检查，未对真实结果运行）。
- **当前状态**：OPEN
- **解决条件**：授权后执行真实运行，保存官方原始 JSON 及 SHA256，`capture_usage.mjs` 生成 A 类记录并校验 `total_tokens = input_tokens + output_tokens`；额外字段单独保留。
- **后续建议**：授权后先做最小调用，确认实际字段名与累计口径，再扩展至法兰干跑。

## SCULTA-GAP-042：独立会话隔离尚未验证

- **问题描述**：未启动任何真实 Agent 会话，无法证明新会话不继承历史上下文、附件或隐藏状态，也无法验证 Cold Start / Skill Prepared 的 Skill 加载隔离。
- **影响范围**：阻塞 Cold Start 与 Skill Prepared 的公平对照实验准入。
- **证据**：`evidence/sessions/session_status.json`、`SESSION_ISOLATION.md`、`logs/auth_probe.log`。
- **当前状态**：OPEN
- **解决条件**：授权后创建两个独立工作目录与新会话，记录有效且唯一的 session_id、原始 stream-json 轨迹、工具调用与上下文隔离检查结果。
- **后续建议**：完成 `SESSION_ISOLATION.md` 中的计划步骤后再启动法兰干跑。

## SCULTA-GAP-043：单次法兰 Agent 端到端干跑尚未执行

- **问题描述**：未由真实 Agent 执行任何建模操作，未生成模型、SHA256、几何验证、Blender 导入或 Three.js GLTFLoader 结果。
- **影响范围**：阻塞单次端到端准入验证及后续 12 次初步试验建议。
- **证据**：`evidence/pilot/pilot_status.json`、`logs/pilot_agent.log`、`PILOT_FLANGE.md`。
- **当前状态**：OPEN
- **解决条件**：在 GAP-040～042 解决后，由真实 Agent 调用 Sculta CLI 0.4.7 完成法兰建模、导出 GLB、独立几何/Blender/Three.js 验证并保存完整轨迹与 A 类 usage。
- **后续建议**：按 `PILOT_FLANGE.md` 执行；严禁使用参考脚本或人工建模冒充 Agent 输出。