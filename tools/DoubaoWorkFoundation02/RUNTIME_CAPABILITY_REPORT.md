# 官方 CLI 运行能力报告（TASK-DOUBAO-WORK-02）

## 1. 运行环境

| 项目 | 实测值 | 证据 |
|---|---|---|
| 操作系统 | Windows 10 家庭版 10.0.19045 x64 | 基线环境；本次 PowerShell 7.6.4 |
| PowerShell | 7.6.4 | 本次命令输出 |
| Node.js / npm | v22.23.2 / 10.9.8 | `evidence/cli/npm_install_package.stderr.log` |
| Git | 2.56.0.windows.3 | 基线环境 |
| 官方 CLI | `@bytedance/doubao-cli@2.41.1` | `evidence/cli/cli_installation.json`、`doubao_version.stdout.txt` |
| Sculta CLI | 0.4.7 | `evidence/agent/sculta_eval.stdout.json`（`text`: `OK [493.93ms] ... unit=mm`）及脚本调用 |
| Blender | 4.5.10 LTS | `evidence/agent/blender_check.json` |
| Three.js | r160 | `evidence/agent/three_gltf_check.json` |

## 2. 能力矩阵

| 能力 | 状态 | 实际证据与说明 |
|---|---|---|
| 官方 CLI 独立安装、非全局运行 | **VERIFIED** | 安装到 `.local/runner` 与 `.local/profile`；`--version` exit 0 → `doubao 2.41.1` |
| 独立配置目录完成官方授权 | **VERIFIED** | `login --qr=png` 由用户扫码；`auth status --verify` exit 0 |
| 非交互单次执行 | **VERIFIED** | `-p "只输出 READY..." --output-format json` exit 0，结果 `READY`，`tool_calls=[]` |
| 非交互 JSON 输出 | **VERIFIED** | 输出 `type=result/subtype=success/is_error=false`、`session_id`、`log_id`、`message_id` |
| stream-json 输出 | **VERIFIED** | 法兰 Agent 干跑 94 行流式事件，`result:success`，exit 0 |
| 会话列表与导出 | **VERIFIED** | `--list --json` exit 0；`--export 38460946894407682` exit 0，只返回 `[{query,response}]` |
| 获取真实 `session_id` | **AVAILABLE** | 最小调用 `38460946894407682`；法兰干跑 `38461048130555138` |
| 获取真实 `model_id` | **AVAILABLE（请求级）** | `model list --json` 返回真实模型 ID；调用显式 `--model person-deepseek-v4-1-flash-261017`；结果 JSON 未回显模型字段（见 GAP-04） |
| 获取平台原始 Token usage | **D 类 UNAVAILABLE** | JSON、stream-json、`--export`、隔离子会话轨迹均无 usage/token 字段；详见 `TOKEN_USAGE_AUDIT.md` |
| 本地工具调用（Bash/Read/Write） | **VERIFIED** | 法兰 Agent 流中包含 Bash/Read/Write 工具调用共 20 次；实际执行 Sculta CLI exit 0 |
| 本地 CLI 扩展调用（Sculta） | **VERIFIED** | Agent 自行调用本地 `sculta.mjs eval --scene --json --out ...` 生成 GLB，exit 0 |
| Agent 独立建模 | **VERIFIED** | 独立官方 CLI Agent 自行编写 `flange_model.sculta` 并导出 `flange_model.glb`（未使用预制参考脚本） |
| Blender 下游导入 | **VERIFIED** | headless Blender 4.5.10 LTS 导入成功：1 object，[12,100,100] mm，焊接后 0 非流形/边界边 |
| Three.js 下游解析 | **VERIFIED** | Three.js r160 GLTFLoader 解析成功：1 mesh，尺寸 `[0.1,0.012,0.1] m` |
| 客户端 MCP 连接 / ACP / 交互 TUI | **NOT_TESTED** | 本阶段只验证最小 CLI 非交互与 Agent 建模干跑；未修改生产 MCP/Agent 配置，保留 GAP-06 |

## 3. 运行边界

- 官方 CLI 结果中的 `session_id` 与会话导出可用，但导出格式只有 `query`/`response`，不含模型名或 Token 用量。
- 本地隔离轨迹 `agent_mode/.../trajectory.jsonl` 仅含 `role`/`content`（1 行 `{"role":"assistant","content":"READY"}`），不含 usage/model/session 字段；本机 CLI native 日志检索也未发现 `input_tokens` / `output_tokens` / `total_tokens` / `prompt_tokens` / `completion_tokens` / `model_id` 字段。
- 因此当前不能提供真实 Token 用量，不得用估算或推测填充正式实验记录。

## 4. 验收结果映射

- A 安装：**PASS**
- B 授权：**PASS**
- C 非交互调用：**PASS**
- D `session_id`：**AVAILABLE**
- E `model_id`：**AVAILABLE（官方 model list + 显式 `--model` 请求级可追溯；响应未回显）**
- F Token usage：**D 类 UNAVAILABLE**
- G 法兰 Agent 建模：**PASS**
- H Blender 导入：**PASS**
- I Three.js 解析：**PASS**
- J 隐私与仓库保护：**PASS**

> 隐私脱敏说明：本文路径为仓库/任务目录相对路径；`<USER_PROFILE>`、`<REPO_ROOT>`、`<TASK_ROOT>` 等占位符均为 **REDACTED_FOR_PRIVACY**，不是实际执行路径。