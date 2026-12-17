# TASK-DOUBAO-WORK-02：官方 CLI 隔离运行器安装、授权与最小端到端验证

## 1. 任务状态

- **状态**：官方 CLI 隔离安装、用户扫码授权、最小非交互调用、最小法兰 Agent 干跑与下游导入验证已完成；**停止并等待独立审核**。
- **范围**：只执行 1 次最小非交互调用和 1 次法兰 Agent 干跑；未启动正式 12 次或 36 次对照实验，未启动 Stage33，未归档 TASK-SCULTA-02。
- **仓库保护**：未修改 `main`、`tools/ScultaFoundation01/`、`tools/ScultaFoundation02/` 和 Stage26～32 保护引用；未覆盖 `tools/DoubaoWorkFoundation01/` 历史证据。
- **隐私**：所有 Git 跟踪文件中的本机用户路径、项目绝对路径、账号/设备 ID、二维码临时路径均已脱敏；`.local/`（含 CLI、运行时、隔离配置与凭据）由 `.gitignore` 忽略，不提交任何凭据、Cookie 或 Token。

## 2. 仓库与分支

| 项目 | 值 |
|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `tools/doubao-work-foundation-02`（从指定基线新建） |
| 基线 | `002cef5164aac90f179b925fa5e22651c4d12c05` |
| 工作目录 | `tools/DoubaoWorkFoundation02/` |
| 受保护 `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改） |

## 3. 验收结果总览

| 项 | 验收内容 | 结果 |
|---|---|---|
| A | CLI 安装 | **PASS**：官方 `@bytedance/doubao-cli@2.41.1` 安装到 `.local/runner`，官方运行时安装到 `.local/profile` 隔离数据目录，`doubao --version` = `2.41.1`（exit 0） |
| B | 官方授权 | **PASS**：使用官方 `doubao login --qr=png` 由用户本人扫码确认；`auth status --verify` 返回登录成功且账号已验证（exit 0） |
| C | 非交互调用 | **PASS**：`-p` 提示词返回 `READY`，exit 0，`tool_calls=[]` |
| D | `session_id` | **AVAILABLE**：最小调用 `38460946894407682`；法兰干跑 `38461048130555138` |
| E | `model_id` | **AVAILABLE（请求级）**：官方 `model list --json` 返回真实模型 ID，调用显式指定 `person-deepseek-v4-1-flash-261017`；但运行结果 JSON 未回显实际模型字段，见 GAP-04 |
| F | Token usage | **D 类 `UNAVAILABLE`**：最小调用、法兰干跑（stream-json）与 `--export` 均未返回 usage/token 字段；0 A 类、0 B 类、0 C 类估算 |
| G | 法兰 Agent 建模 | **PASS**：独立官方 CLI Agent 自行编写 Sculta 脚本并调用 Sculta CLI 导出 GLB（exit 0） |
| H | Blender 导入 | **PASS**：Blender 4.5.10 LTS 实际导入成功；1 个对象 `flange`，尺寸 `100×100×12 mm`，焊接后非流形/边界边均为 0 |
| I | Three.js 解析 | **PASS**：Three.js r160 GLTFLoader 实际解析成功；1 个 mesh，尺寸 `[0.1, 0.012, 0.1] m`，与 `12×100×100 mm` 匹配 |
| J | 隐私与仓库保护 | **PASS**：证据脱敏扫描通过；`.local/` 未跟踪；受保护目录和 `main` 未变 |

## 4. 关键结论

- 官方 CLI 可以在任务目录内隔离安装和运行，不需要使用桌面豆包客户端配置目录。
- 官方 CLI 的 `-p --output-format json` 和 `--output-format stream-json` 均可非交互执行；`json` 结果包含 `session_id`、`log_id`、`message_id`，但不包含 `model_id` 或 `usage`。
- 独立 Agent 能通过本地 Bash/Read/Write 工具编写 Sculta 脚本并调用本地 Sculta CLI 完成带孔法兰建模与 GLB 导出；下游 Blender 与 Three.js 均可实际导入/解析。
- 当前官方 CLI 版本（2.41.1）未暴露真实 Token usage；任何 Token 数值均不得用估算值替代，正式 Token 对照实验仍不具备准入条件（详见 `TOKEN_USAGE_AUDIT.md`、`GAP.md`）。

## 5. 交付文件

- `README.md`：研究目标、范围、结果总览与条件判断。
- `CLI_INSTALLATION.md`：官方 CLI 隔离安装、版本、命令、退出码与日志。
- `AUTHORIZATION_STATUS.md`：官方 QR 授权流程与验证结果。
- `RUNTIME_CAPABILITY_REPORT.md`：CLI/Agent 运行能力矩阵与边界。
- `MINIMAL_NON_INTERACTIVE_TEST.md`：最小非交互调用的完整记录。
- `TOKEN_USAGE_AUDIT.md`：Token 采集、分类与边界测试。
- `FLANGE_AGENT_DRY_RUN.md`：独立 Agent 法兰建模干跑与质量检查。
- `GAP.md`：独立编号 `DWF02-GAP-01～08`，均保持 `OPEN`。
- `evidence/EVIDENCE_INDEX.md`：全部证据文件路径、字节数与 SHA256。
- `evidence/`：CLI/授权/usage/agent 原始输出、脱敏副本、模型与检查报告。
- `scripts/`：证据脱敏、证据索引、Token 审计、Blender/Three.js 检查与自动验证脚本。
- `logs/`：汇总日志、Token 审计日志与自动验证日志。

## 6. 是否具备进入下一阶段的条件

- **具备**：隔离官方 CLI 运行环境、可追溯 `session_id`、最小非交互调用和本地工具/Sculta CLI 能力已验证。
- **尚不具备**：真实 A 类 Token usage 获取与响应级 `model_id` 回显尚未验证；因此不得启动正式 12/36 次 Token 对照实验，必须先解决 `DWF02-GAP-04`、`DWF02-GAP-05` 等 OPEN 项并经独立审核。

> 隐私脱敏说明：本文及证据索引中的 `<USER_PROFILE>`、`<REPO_ROOT>`、`<TASK_ROOT>`、`<TEMP_QR_IMAGE_PATH>` 等占位符均为 **REDACTED_FOR_PRIVACY** 脱敏结果，不是实际执行路径或凭据。