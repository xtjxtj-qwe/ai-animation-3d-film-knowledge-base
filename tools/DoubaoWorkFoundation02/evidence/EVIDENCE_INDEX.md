# 证据索引（TASK-DOUBAO-WORK-02）

生成时间：2026-12-18（Asia/Shanghai）

隐私脱敏说明：本索引中的路径均为仓库/任务目录相对路径；本机用户目录、项目绝对路径、账号/设备 ID 与二维码临时路径已脱敏为 `<USER_PROFILE>` / `<REPO_ROOT>` / `<TASK_ROOT>` / `<TEMP_QR_IMAGE_PATH>` / `<REDACTED_USER_ID>` / `<REDACTED_DEVICE_ID>` 占位符并标记 **REDACTED_FOR_PRIVACY**，占位符不是实际执行路径或凭据。

说明：本索引只列出 `tools/DoubaoWorkFoundation02/evidence/` 与 `logs/` 下的非敏感原始证据与日志；不包含 `.local/`、CLI 运行时、认证数据、Cookie、Token 或私有配置。索引不包含自身以避免自引用；文件字节数与 SHA256 为索引生成时对最终工作区文件逐项重新计算的值。

| 文件 | 字节数 | SHA256 | 用途 |
|---|---:|---|---|
| `evidence/agent/blender_check.json` | 1645 | `a86cfad8c2b532dce86d890965cb223322773dea691c1580ade7006d1436d991` | Blender 4.5.10 LTS 实际导入 GLB 检查报告 |
| `evidence/agent/blender_import.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Blender headless 导入 stderr（空） |
| `evidence/agent/blender_import.stdout.log` | 1481 | `a9fb81bd1ba199b13193ca3f15e5a07c89197d50210a5606d2f93a44bb06f41d` | Blender headless 导入 stdout 日志 |
| `evidence/agent/flange_agent.stderr.log` | 6511 | `e70454cfb4d7267b4ddb6af40dd8e8a220c8f8045e9b1640081d6e23ee9ee9fe` | Agent 干跑 stderr 运行日志 |
| `evidence/agent/flange_agent.stream.jsonl` | 161891 | `6fc459688f07b2dd021f53a0bc9702b7f156c355cca46319ee4cfb5822a6ac58` | Agent 原始 stream-json 输出（94 行，路径已脱敏，保留工具调用） |
| `evidence/agent/flange_agent_prompt.txt` | 1641 | `60d8b79736a34e50036709fcf14d4f40e798bc8f8ab73fa35ff01f93f7c9e1ba` | 法兰干跑独立 Agent 输入提示词原文 |
| `evidence/agent/flange_model.glb` | 127916 | `a43adf919cf08278dd47a56d3313f50d3f527a713974960e2ed2074f18605791` | Sculta CLI 实际导出的法兰 GLB 模型文件 |
| `evidence/agent/flange_model.sculta` | 1815 | `cc379f5eace1c67e6923af4f1392d2a7858c6d202d43ccf79c2b21ab84fbb15d` | Agent 自行编写的 Sculta 法兰模型源文件 |
| `evidence/agent/flange_preview.png` | 69464 | `477e5f7ebe8c20334f45d8ee148fb0a510f94bf8aeb1636c62d4e578cf8aa03a` | Agent 通过 Sculta 渲染的法兰预览图 |
| `evidence/agent/flange_run_meta.json` | 7086 | `a1fd44a224cd283b819e083914ea8fe2096eea12476a5057a9903d4cf5879e22` | 法兰 Agent 干跑结构化记录：session、命令、时间、退出码、指标与哈希 |
| `evidence/agent/sculta_eval.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Sculta CLI eval stderr（空） |
| `evidence/agent/sculta_eval.stdout.json` | 2654 | `c6e432c80239aee2f65a3ca2338ed8bd11e2d3c4db01de3d81c79f3b395e0cd7` | Sculta CLI eval 原始 JSON：拓扑、尺寸、体积、特征与截面 |
| `evidence/agent/three_gltf_check.json` | 723 | `5ce13fa21dd6496c43853a298e295573e20cbafe1830ba124759eee7ecf2e27b` | Three.js r160 GLTFLoader 实际解析 GLB 报告 |
| `evidence/agent/three_gltf_check.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Three.js 解析 stderr（空） |
| `evidence/agent/three_gltf_check.stdout.log` | 567 | `2cd0a144381fa6731701efd91984d087a0290a11497454160eef139b87e882f9` | Three.js 解析 stdout 日志 |
| `evidence/auth/auth_status_before_login.stderr.txt` | 148 | `51351beeb9c1750d1a7e0306e5baf7d1dc5707323b1d84900f9e9a3f65f36025` | 登录前 auth status stderr（exit 4 login_required） |
| `evidence/auth/auth_status_before_login.stdout.txt` | 81 | `38940156b79df10d8607c98a2ae5899854da46b6885f5515d720233af11466dd` | 登录前 auth status stdout（已脱敏） |
| `evidence/auth/auth_status_verify.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 授权后验证 stderr（空） |
| `evidence/auth/auth_status_verify.stdout.txt` | 203 | `6f043d2c4c1dae76fdf9a6a7bda5aa8d353b3d417610f3e2f5ec112c77df54ba` | 授权后 auth status --verify stdout（账号/设备 ID 已脱敏） |
| `evidence/auth/auth_summary.json` | 2484 | `2f48b5b7c1b72f3e199561c1c0983eff6aade1f73dd84fa252f493ea370200e4` | 授权状态结构化记录：流程、时间、退出码、结果与哈希 |
| `evidence/auth/login_qr_stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 官方 QR 登录流程 stderr（空） |
| `evidence/auth/login_qr_stdout.log` | 229 | `c7f1aefa74c8f45963e059ee48162e37cb2e5034b1ee0dfd35aefb488b0070fa` | 官方 QR 登录流程 stdout（临时二维码路径已脱敏） |
| `evidence/cli/cli_installation.json` | 4199 | `d10341bb3acff5f907ba447874e87aaa20f709b2765d611acca6eb6b12c86101` | CLI 安装结构化记录：命令、时间、退出码、版本、依赖与日志 SHA256 |
| `evidence/cli/doubao_auth_status_help.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | auth status --help stderr（空） |
| `evidence/cli/doubao_auth_status_help.stdout.txt` | 259 | `9e7611972e9f9bc33e43a96d5dd718e446645725f387b7d2be80f83819cfc829` | 官方 CLI auth status --help 原始输出 |
| `evidence/cli/doubao_help.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 官方 CLI --help stderr（空） |
| `evidence/cli/doubao_help.stdout.txt` | 5890 | `90590229267a367899346385de86dea2701c60fce425a56a19b7b814ef45f6b1` | 官方 CLI --help 原始输出 |
| `evidence/cli/doubao_login_help.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | login --help stderr（空） |
| `evidence/cli/doubao_login_help.stdout.txt` | 302 | `418226034a92675310d20f33320f202728a7c919a1835f322a77fbd328c0139a` | 官方 CLI login --help 原始输出 |
| `evidence/cli/doubao_version.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | CLI 版本 stderr（空） |
| `evidence/cli/doubao_version.stdout.txt` | 14 | `0f47777f6d7a0d88b52bcd2f55ac959ead43ccbc5d885d741e25700e9d748642` | CLI 版本 stdout（doubao 2.41.1） |
| `evidence/cli/npm_install_package.stderr.log` | 281 | `7431bcaf4be3a053487120570bde91a421da2d0a267bfb01b4fe7a76a3046ca5` | 隔离 npm 前缀安装官方包 stderr 日志 |
| `evidence/cli/npm_install_package.stdout.log` | 25 | `b87b389328a7d37b315dc1ab7170b6bfc3d2d7545f674c33c46a72318484f5f4` | 隔离 npm 前缀安装官方包 stdout 日志 |
| `evidence/cli/npm_view_doubao_cli.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 原始证据文件 |
| `evidence/cli/npm_view_doubao_cli.stdout.json` | 292 | `ec61e6657e72b4310a03a6faebd625f48804139049586a87d2e38902309463d7` | 官方 npm 包当前版本/标签/tarball/integrity 查询原始 JSON |
| `evidence/cli/runtime_install_isolated.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 隔离运行时安装 stderr（空） |
| `evidence/cli/runtime_install_isolated.stdout.log` | 124 | `4400b098c543a87fe13f631e38b2f0bfe09337283d81cb25ee28ab2ee179b125` | 隔离环境变量下官方运行时安装脚本 stdout |
| `evidence/usage/minimal_noninteractive.stderr.log` | 6399 | `a2d96d15f9f32b24f9ee9a605d0e05be15e0330c3969391443ec55477e9bf690` | 最小非交互调用完整 stderr 运行日志 |
| `evidence/usage/minimal_noninteractive.stdout.json` | 255 | `07b757a1441810e4d07194535baef969f331a7ce28ae7469784c3dcb061b8eee` | 最小非交互调用原始 JSON 输出（READY + session/log/message ID） |
| `evidence/usage/minimal_noninteractive_meta.json` | 2536 | `728f31d7ef47312cf9baecaf98db22c7db875760892dde7309f3db0d384b6215` | 最小非交互调用元信息：命令、时间、退出码、解析结果与哈希 |
| `evidence/usage/model_list.stderr.txt` | 369 | `5cf54ae94d7dd3516bb38459d3d8530498cb4e9e6794af6baac09e15badcba36` | model list stderr 运行日志 |
| `evidence/usage/model_list.stdout.json` | 2784 | `31c73da13774931e12c3ac89d8c2a695fcc758fb1a8fbb56ba6edf6d2ac4725f` | 官方 CLI model list --json 原始输出（真实模型目录与默认模型 ID） |
| `evidence/usage/session_export_38460946894407682.json` | 131 | `cc164ae8a54c494dc3d3802498408b2a34770cc1f063680b6ca31b2676151347` | 测试会话导出原始 JSON（仅 query/response，无 usage/model） |
| `evidence/usage/session_export_38460946894407682.stderr.log` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 会话导出 stderr（空） |
| `evidence/usage/session_list.stderr.log` | 890 | `038f2073f112b72f0b7779a67d8479024fe3d4fea53052f7399567bf70a58c25` | 会话列表 stderr 日志 |
| `evidence/usage/session_list.stdout.json` | 503 | `ccc413e4043be1ccbd2c4b74151675dc5cf13a90c83c1e621aa09ec4d22dc3f5` | 会话列表输出（仅保留本次测试会话，其余 5 条已脱敏计数） |
| `evidence/usage/token_usage_audit.json` | 10539 | `93376e316a12ac0c196316e84dc7eb5d2d87e1d572f84cd880bd892247e71fe5` | Token 分类审计结果：14/14 合成边界测试 + 真实 A0/B0/C0/D3 |
| `logs/foundation02_probes.log` | 3184 | `0b22acf3895372240311aec37ef36bc9e1b15a7eb18d90e4f55ec4205bd3661a` | 官方 CLI 安装、授权、最小调用、Agent 法兰与下游检查汇总日志 |
| `logs/foundation02_validation.log` | 9423 | `02cf725f70877bf7712c180f8ce6d6edadb426b41c73d72bb949bb461e52b34b` | 自动验证日志（提交前写入；最终提交后以 --no-write 独立复核） |
| `logs/token_usage_audit.log` | 1299 | `9d2b4304f14576979677fb6434ffbdcb5c8691b3a5e87419fcd85017efbd9eef` | Token 审计运行日志（14/14 合成测试 PASS，真实 D=3） |

## 关键结论对应证据

- 官方 CLI 安装版本与隔离命令：`evidence/cli/cli_installation.json`、`doubao_version.stdout.txt`、`npm_install_package.*.log`、`runtime_install_isolated.*.log`
- 官方 QR 授权与验证：`evidence/auth/auth_summary.json`、`login_qr_stdout.log`、`auth_status_verify.stdout.txt`
- 最小非交互调用与 session 可追踪：`evidence/usage/minimal_noninteractive.stdout.json`、`minimal_noninteractive_meta.json`、`session_list.stdout.json`、`session_export_38460946894407682.json`
- 模型目录与请求级 model_id：`evidence/usage/model_list.stdout.json`、`minimal_noninteractive_meta.json`
- Token usage 为 D 类 UNAVAILABLE：`evidence/usage/token_usage_audit.json`、`logs/token_usage_audit.log`
- 独立 Agent 法兰建模与 Sculta 实测：`evidence/agent/flange_agent_prompt.txt`、`flange_agent.stream.jsonl`、`flange_model.sculta`、`flange_model.glb`、`sculta_eval.stdout.json`、`flange_run_meta.json`
- Blender/Three.js 下游检查：`evidence/agent/blender_check.json`、`three_gltf_check.json`
- 自动验证与汇总：`logs/foundation02_probes.log`、`logs/foundation02_validation.log`
