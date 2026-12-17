# 最小真实工具调用测试报告（TASK-DOUBAO-WORK-01）

- 测试时间：2026-12-18（Asia/Shanghai）
- 执行器：当前豆包桌面端 Agent 会话 → 本地 PowerShell 7.6.4 进程；文件读取另通过会话内 `Read` 工具实际执行
- 原始记录：`evidence/minimal_tests/minimal_tests.json`、`minimal_tests.log`、`evidence/environment/environment_probe.json`、`evidence/environment/sculta_mcp_stdio_probe.json`
- 原则：只做无破坏性的最小能力探针；**不是正式建模实验，不生成 Token 实验样本，不启动 12/36 次对照实验**。

## 1. 测试结果总览

| 编号 | 测试内容 | 结果 | 关键证据 |
|---|---|---|---|
| T1 | 读取指定本地测试文件 | **PASS**（VERIFIED） | `Read` 工具读取 `specimen_read.txt` 得到预期内容；脚本再读验证标记 `READ_PROBE_OK_7f3a`，126 B，SHA256 `78ae771360e6d7331ccbd48400ce137787046a5079554452141d8200bf00c996` |
| T2 | 创建无敏感信息测试文件 | **PASS**（VERIFIED） | 写出 `created_by_doubao_work.txt`，100 B，SHA256 `08fd7793e0f351afc1048bcffa1f2f2d6eb76522296606fc1ae77eff933375bb`，回读一致 |
| T3 | 执行安全无破坏性本地命令 | **PASS**（VERIFIED） | `node -e "console.log('LOCAL_CMD_PROBE_OK_7f3a')"` 退出码 0，stdout `LOCAL_CMD_PROBE_OK_7f3a`；`git branch --show-current` → `tools/doubao-work-foundation-01`，退出码 0；`git rev-parse HEAD` → `46b66c1e58b73bec920f71b046e33089d86164b9`，退出码 0 |
| T4 | 本地 CLI 创建简单几何并导出 GLB | **PASS**（VERIFIED 本地 CLI） | Sculta `0.4.7`：`eval --scene --json --out probe_model.glb probe_model.sculta` 退出码 0（40.88 ms 引擎耗时）；`probe_block` V=72 F=144，`watertight=true, non_manifold_edges=0, boundary_edges=0, degenerate_faces=0, size=[30,20,5] mm, volume=2750.284 mm³`；GLB 5580 B，magic `glTF`，SHA256 `94c4af971a576030e1bdfc22cdebc395d00d4e81cae370416263f1cf62231264` |
| T5 | Three.js GLTFLoader 解析探针 GLB | **PASS**（VERIFIED 依赖可访问） | Three.js r160；解析成功：1 个 mesh `probe_block`，场景尺寸 `[0.03,0.005,0.02] m`（见 `evidence/environment/three_probe_glb_check.json`） |
| T6 | Sculta MCP Server 原始 stdio 探针 | **PASS（仅服务端存在性/响应）** | 退出码 0，245 ms，3 个 JSON-RPC 响应，`tools/list` 返回 `["eval","inspect","tx","export"]`；**不是豆包客户端 MCP 连接** |
| T7 | 官方 `doubao` CLI 可用性探测 | **失败已如实记录（UNAVAILABLE）** | `cmd /c doubao --version` 退出码 1，stderr `'doubao' is not recognized as an internal or external command...`；npm 全局前缀下无 `doubao.cmd`；未安装 |
| T8 | 通过客户端配置独立 MCP 连接 / 调用 Sculta MCP 只读检查工具 | **NOT_TESTED / BLOCKED** | 当前会话 `tool_search` 查询 Sculta MCP 无匹配工具；无隔离 MCP 注册入口；任务禁止修改现有 Sculta MCP 服务配置或生产 Agent 配置。未模拟输出 |
| T9 | CLI 扫码登录、独立会话、UI 自定义 Skill 安装 | **NOT_TESTED** | 无安装授权/禁止启动浏览器授权、未读取凭据；未在 UI 上传 Skill 或启动独立 Agent |

## 2. 测试明细

### T1 读取指定本地文件

- 测试文件：`evidence/minimal_tests/input/specimen_read.txt`（非敏感夹具）
- 会话内 `Read` 工具返回 3 行，含 `Expected marker: READ_PROBE_OK_7f3a`。
- 脚本 `scripts/run_minimal_tests.ps1` 使用 `[System.IO.File]::ReadAllText` 再次读取，`contains_expected_marker=true`，`pass=true`。
- 证据：`evidence/minimal_tests/minimal_tests.json` → `tests.local_file_read`。

### T2 创建无敏感信息文件

- 输出：`evidence/minimal_tests/output/created_by_doubao_work.txt`
- 内容：非敏感固定标记 + `created_by=Doubao desktop current Agent session` + `non_sensitive=true`。
- 回读一致，`pass=true`；只写入本任务目录。
- 证据：`evidence/minimal_tests/minimal_tests.json` → `tests.local_file_create`。

### T3 安全本地命令

- `node -e "console.log('LOCAL_CMD_PROBE_OK_7f3a')"`：exit 0，stdout `LOCAL_CMD_PROBE_OK_7f3a`。
- `git -C <repo> branch --show-current`：exit 0，stdout `tools/doubao-work-foundation-01`。
- `git -C <repo> rev-parse HEAD`：exit 0，stdout `46b66c1e58b73bec920f71b046e33089d86164b9`（执行测试时 HEAD，尚未提交本任务）。
- 证据：`evidence/minimal_tests/minimal_tests.json` → `tests.local_command`。

### T4 本地 Sculta CLI：简单几何创建与导出

- 输入场景文件：`evidence/minimal_tests/geometry_probe/probe_model.sculta`（仅能力探针）：

```text
units("mm")
probe_block = box(30, 20, 5) | cut(cyl(4, 10), at=(0, 0, 0))
```

- 实际命令（脚本封装的 ProcessStartInfo 等价命令）：

```text
node <repo>\tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs eval --scene --json --out probe_model.glb probe_model.sculta
```

- 工作目录：`tools/DoubaoWorkFoundation01/evidence/minimal_tests/geometry_probe`
- 退出码：0；stderr 空；原始 stdout 保存为 `sculta_eval.stdout.txt`、`sculta_eval.stderr.txt`。
- 几何摘要（来自 CLI JSON）：`ok=true`，`parts.probe_block`：`verts=72, faces=144, tris=144, watertight=true, consistent_winding=true, non_manifold_edges=0, boundary_edges=0, degenerate_faces=0, components=1, size=[30,20,5], volume=2750.284387819355, warnings=[]`。
- 输出 GLB：`probe_model.glb`，5580 B，magic 前 4 字节 `glTF`，SHA256 `94c4af971a576030e1bdfc22cdebc395d00d4e81cae370416263f1cf62231264`。
- 边界：只验证“当前 Agent 能调用本地 CLI 并导出简单几何”，**不是建模质量实验，不涉及法兰模型，不计入任何实验样本**。

### T5 Three.js 依赖可访问性实际解析

- 运行 `scripts/verify_probe_glb_three.mjs`：退出码 0。
- `three_revision=160`，`mesh_count=1`，`mesh_names=["probe_block"]`，`scene_size_m=[0.03,0.005,0.02]`。
- 证据：`evidence/environment/three_probe_glb_check.json`。

### T6 Sculta MCP Server 原始 stdio 探针（非客户端 MCP）

- 运行 `scripts/probe_sculta_mcp_stdio.mjs`：退出码 0。
- 启动本地 `sculta-mcp.mjs`（v0.4.7），发送 `initialize`、`tools/list`、`tools/call inspect`；收到 3 个协议响应；`tools/list` 列出 `eval`、`inspect`、`tx`、`export`；耗时 245 ms；错误列表空。
- 证据：`evidence/environment/sculta_mcp_stdio_probe.json`、`.stdout.txt`、`.stderr.txt`、`.log`。
- **重要边界**：这只是验证 Sculta MCP 服务端进程存在且可按 MCP 协议响应，**不表示豆包客户端已连接或已注册 Sculta MCP 工具**。当前会话 `tool_search` 查询 Sculta MCP 未返回可用工具；未修改任何生产配置。

### T7 官方 CLI 探测的失败边界

- `Get-Command doubao`：无结果。
- `cmd.exe /c "doubao --version"`：exit code 1，stdout 空，stderr：`'doubao' is not recognized as an internal or external command, operable program or batch file.`
- npm 全局前缀下 `doubao.cmd` 不存在；`npm view @bytedance/doubao-cli version bin dist.unpackedSize --json` 退出码 0，显示官方包 `version=2.41.1`、`bin.doubao=scripts/run.cjs`。
- 证据：`evidence/client/client_probe.json`、`client_probe.log`。
- 边界：由于任务明确要求“不安装未经确认的第三方软件”且“不执行用户授权”，本轮**没有安装官方 CLI，也没有登录**；因此不能声称 CLI 可用、独立会话可用或 `--export` 包含 usage。

## 3. 未执行的测试及原因

| 项目 | 状态 | 原因 |
|---|---|---|
| 配置独立 MCP 测试连接 | NOT_TESTED / BLOCKED | 当前会话无隔离 MCP 注册入口；不能修改生产 MCP 服务或生产 Agent 配置 |
| 调用 Sculta MCP 只读检查工具 | NOT_TESTED / BLOCKED | Sculta MCP 未注册到当前客户端工具列表；原始 stdio 探针不能冒充客户端 MCP 调用 |
| 通过客户端执行简单几何对象创建和导出（MCP 路径） | NOT_TESTED / BLOCKED | 同上；本地 CLI 路径已单独实测（T4），但不混同为 MCP 路径 |
| 扫码登录、浏览器授权、读取凭据 | 未执行 | 任务保护要求明确禁止 |
| 12/36 次对照实验、法兰建模、TASK-SCULTA-03、Stage33 | 未执行 | 本阶段只做最小环境与连接验证，任务明确禁止 |

## 4. 合规性声明

- 没有安装任何 CLI 或第三方软件。
- 没有启动浏览器授权，没有读取任何凭据/Cookie/Token/账号配置，没有修改 `.local/`。
- 没有启动独立 Agent 运行；没有启动建模对照实验；没有把普通聊天回答冒充本地工具执行。
- 所有新文件仅写入 `tools/DoubaoWorkFoundation01/`；受保护目录与 `main` 未修改。