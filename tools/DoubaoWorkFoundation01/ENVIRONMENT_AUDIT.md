# 本地环境调查（TASK-DOUBAO-WORK-01）

- 调查日期：2026-12-18（Asia/Shanghai）
- 原始证据：`evidence/environment/environment_probe.json`、`environment_probe.log`、`sculta_mcp_stdio_probe.json`、`three_probe_glb_check.json`
- 执行方式：仅检查现有安装与版本，**不升级、不覆盖、不安装任何工具**。

## 1. 操作系统与运行时

| 项目 | 实测值 | 证据 |
|---|---|---|
| Windows 版本 | Microsoft Windows 10 家庭版；版本 `10.0.19045`；Build `19045`；64 位 | `environment_probe.json` → `windows` |
| .NET 版本字符串 | `Microsoft Windows NT 10.0.19045.0` | 同上 |
| PowerShell | `7.6.4 (Core)` | 同上 |
| 当前执行模式 | 本地电脑（按需确认）；命令在本机执行 | 本次会话运行上下文与实测命令 |
| Node.js | `v22.23.2`；`win32-x64` | `environment_probe.json` → `tool_versions.node` / `node_platform_arch` |
| npm / npx | `10.9.8` / `10.9.8` | 同上 |
| Git | `git version 2.56.0.windows.3` | 同上 |

## 2. PATH 与工具可用性

| 工具 | PATH 解析结果 | 实际版本/路径检查 |
|---|---|---|
| node | `<USER_PROFILE>\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\node\node.exe` | 退出码 0，`v22.23.2` |
| npm / npx | 同目录 `npm.ps1` / `npx.ps1` | 退出码 0，`10.9.8` |
| git | `D:\Program Files\Git\cmd\git.exe` | 退出码 0，`2.56.0.windows.3` |
| blender | **NOT_FOUND**（不在 PATH） | 固定路径存在：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`；退出码 0，`Blender 4.5.10 LTS` |
| sculta | **NOT_FOUND**（不在 PATH） | 固定路径存在：`tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs`；退出码 0，`sculta 0.4.7` |
| sculta-mcp | **NOT_FOUND**（不在 PATH） | 入口文件存在：`...\sculta-3d\bin\sculta-mcp.mjs`；原始 stdio 探针可响应 |
| doubao（官方 CLI） | **NOT_FOUND** | `cmd /c doubao --version` 退出码 1：`'doubao' is not recognized...`；npm 全局前缀下无 `doubao.cmd` |
| codebuddy / cbc | **NOT_FOUND** | 未安装/不在 PATH；未复制或读取任何 CodeBuddy 配置或凭据 |

## 3. Sculta 与 Blender

- **Sculta npm 包**：`sculta-3d` 版本 `0.4.7`（读取 `tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\package.json`）。
- **Sculta CLI**：`node ...\bin\sculta.mjs --version` → `sculta 0.4.7`，退出码 0；`--help` 退出码 0。
- **Sculta MCP Server**：入口文件存在；原始 stdio JSON-RPC 探针在 245 ms 内返回 3 个响应，`tools/list` 列出 `eval`、`inspect`、`tx`、`export`，`tools/call inspect` 返回正常。证据：`evidence/environment/sculta_mcp_stdio_probe.json`。**该探针是本地子进程测试，不是豆包客户端 MCP 连接。**
- **Blender**：`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe --version` → `Blender 4.5.10 LTS`（build date 2026-05-19），退出码 0。

## 4. Three.js 相关依赖

| 项目 | 结果 | 证据 |
|---|---|---|
| 包路径 | `tools\ScultaFoundation01\.sculta-env\node_modules\three` 存在 | `environment_probe.json` → `paths` |
| 版本 | `three 0.160.0`，`THREE.REVISION=160` | `three` 字段 |
| 模块导入 | `build/three.module.js` 动态导入退出码 0 | `three.import_check` |
| GLTFLoader | `examples/jsm/loaders/GLTFLoader.js` 文件存在 | `three.gltfloader_path_exists=true` |
| 实际解析 GLB | 成功解析探针 GLB：1 个 mesh `probe_block`，场景尺寸 `[0.03, 0.005, 0.02] m` | `evidence/environment/three_probe_glb_check.json` |

## 5. 豆包客户端环境

- 当前运行中的 `Doubao.exe` 进程数：`18`（同一可执行文件：`D:\Program Files\Doubao\app\Doubao.exe`）。
- 可执行文件元数据：`ProductName=Doubao`，`FileVersion=147.0.7727.149`，`ProductVersion=147.0.7727.149`，`CompanyName=Beijing Chuntian Zhiyun Technology Co., Ltd.`。
- 安装目录中可观察到 `terminal_conpty`、`mcp_helper.dll`、`task-mode-resource`、`cloud-desktop`、`model`、`launcher`、`sbox`、`agent_infra.dll` 等资源/二进制存在。**这些只算结构迹象，不作为能力已可用证明**；能力需看功能实测与官方文档，见 `DOUBAO_CAPABILITY_MATRIX.md`。
- Windows 卸载注册表未找到匹配 `Doubao|豆包` 的 DisplayName 条目（可能就是便携/自定义安装，不作为版本判断依据；版本以 exe 元数据为准）。
- 未读取任何 `.local/`、登录凭据、Cookie、Token 或账号配置。

## 6. npm 与官方 CLI 查询（未安装）

- `npm ls -g --depth=0`：全局仅有 `corepack@0.34.6`、`npm@10.9.8`；无 `@bytedance/doubao-cli`。
- `npm prefix -g`：`<USER_PROFILE>\AppData\Local\Doubao\User Data\sandbox_runtime\bases\443d029cf52a32ab98529bf54f395ce1\node`；其中 `doubao.cmd` 不存在。
- `npm view @bytedance/doubao-cli version bin dist.unpackedSize --json`：退出码 0，返回 `version: 2.41.1`、`bin.doubao: scripts/run.cjs`、`dist.unpackedSize: 44683`。仅查询元数据，**没有执行 npm install 或登录**。
- 官方安装文档明确官方包为 `@bytedance/doubao-cli`；第三方 `doubao-cli` 未安装、未评估、未接入。

## 7. 仓库与保护状态

调查开始时：

- 当前分支：`tools/doubao-work-foundation-01`
- 当前 HEAD（创建分支时的基线）：`46b66c1e58b73bec920f71b046e33089d86164b9`
- `main`：`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未修改）
- 工作区已有用户未跟踪文件（`.workbuddy-ai/`、`.workbuddy/`、`experiments/` 等）保持原样，未纳入本任务提交。
- 本任务新增只落在 `tools/DoubaoWorkFoundation01/`；最终保护校验见 `logs/foundation01_validation.log`。

> 隐私脱敏说明：本文中的 `<USER_PROFILE>`、`<REPO_ROOT>` 及仓库相对路径为 **REDACTED_FOR_PRIVACY** 脱敏结果，不是原始绝对执行路径；技术结论、版本号、命令参数、退出码、结果、SHA256、几何尺寸与时间戳保持不变。
