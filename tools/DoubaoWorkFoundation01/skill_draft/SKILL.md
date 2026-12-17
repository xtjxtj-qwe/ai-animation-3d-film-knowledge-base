---
name: sculta-3d-workflow-draft
description: 在豆包工作本地环境中使用固定版本 Sculta CLI 进行参数化硬表面建模、几何校验与 GLB 导出的操作规范草案；包含工具路径、命令模板、验证门禁与证据记录要求，未安装到生产环境。
version: dwf01-skill-draft-v0.1
status: draft-uninstalled
---

# Sculta 3D Workflow Skill 草案（TASK-DOUBAO-WORK-01，未安装）

> 本文件只是独立草案，**未安装到任何生产环境、未上传插件市场、未改动现有 Agent 配置**。
> 适用环境：Windows x64；本地工作目录为本仓库；Sculta `0.4.7`；Node.js `18+`（本机实测 `v22.23.2`）。

## 1. 何时使用

适用：需要以确定性脚本/DSL 方式生成简单或中等复杂度硬表面几何、检查网格拓扑并导出 GLB/STL/OBJ 等文件，且希望每次执行保留命令、退出码、输出与 SHA256 证据。

不适用：动画/骨骼/渲染、需要完整 Blender 场景节点编辑的任务（改用 Blender 无头脚本）；需要 CAD STEP 源生编辑（Sculta/Blender 能力有限，需其他 CAD 工具）；未经用户授权的正式建模对照实验。

## 2. 固定工具路径与版本检查

优先使用仓库内已锁定的 Sculta 包，不升级、不覆盖现有依赖，不从互联网临时安装 CLI：

- Sculta CLI（相对仓库根）：
  `tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs`
- 预期包版本：读取 `...\sculta-3d\package.json` 的 `version`，本规范起草时为 `0.4.7`。
- 如本机 `sculta` 不在 PATH，这是已知正常状态；使用上面的 `node <sculta.mjs>` 显式调用。

每次执行前记录：

```powershell
node --version
node "<repo>\tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs" --version
```

若版本与任务基线不符，停止并报告，不要自行升级。

## 3. 标准工作流程

1. **确认工作边界**
   - 确认所有输入、输出文件绝对路径均位于用户指定的任务/证据目录内。
   - 不修改受保护目录、历史证据、`.local/` 凭据目录，不读取 Cookie/Token/账号配置。
   - 正式实验前确认用户授权、独立会话隔离和 Token 采集方案已批准；未经授权只做最小能力探针或纯本地工具任务。
2. **编写参数化 `.sculta` 文件**
   - 显式声明单位：`units("mm")` 或任务约定单位。
   - 用命名变量表达尺寸，不把测试专用尺寸硬编码到通用模板。
   - 在文件头注释注明任务编号与用途，避免与正式模型混淆。
3. **调用 CLI 建模、校验与导出**
   - 场景级检查与导出模板：

```powershell
$outDir = "<task-output-dir>"
node "<repo>\tools\ScultaFoundation01\.sculta-env\node_modules\sculta-3d\bin\sculta.mjs" `
  eval --scene --json --out "$outDir\model.glb" "$outDir\model.sculta"
```

   - 将 stdout/stderr 保存为独立文件；记录退出码。不得将失败命令输出伪装成成功。
4. **严格检查结果**
   - CLI 退出码必须为 0；`--json` 中 `ok` 必须为 `true`，`warnings` 为空或逐条说明。
   - 对每个目标零件检查：`watertight=true`、`consistent_winding=true`、`non_manifold_edges=0`、`boundary_edges=0`、`degenerate_faces=0`、`components` 符合设计、关键尺寸与体积在公差范围。
   - 导出文件必须存在、非空、magic 头正确（GLB 为 `glTF`）；记录 bytes、SHA256、源 `.sculta` SHA256。
5. **可选下游验证**
   - 需要验证 Three.js 可读时，使用仓库已有 `three@0.160.0` + `GLTFLoader.parse`，记录 mesh 数、名称与场景尺寸。
   - 若任务是正式建模对照实验，必须按实验协议额外保存平台 `session_id`、模型标识与 A 类 Token usage 原始 JSON；拿不到就明确标记 `UNAVAILABLE`。

## 4. 证据与命名规范

- 每次运行使用独立输出目录；不覆盖历史证据，不覆盖他人/历史阶段模型。
- 建议目录结构：

```text
<task>/evidence/<run-id>/
  source.sculta
  command.txt              # 实际 argv、cwd、开始/结束时间
  sculta_eval.stdout.txt
  sculta_eval.stderr.txt
  exit_code.txt
  model.glb
  summary.json             # 退出码、STDOUT/STDERR、SHA256、几何摘要
```

- `summary.json` 至少包含：`exit_code`、`command_argv`、`cwd`、`started_at_utc`、`completed_at_utc`、`source_sha256`、`output_sha256`、`output_bytes`、`engine_version`、`authorization_status`、`session_id`、`model_id`、`usage_source`（若无则 `UNAVAILABLE`）。
- 不允许把估算字符数/轮次换算写入 `input_tokens`/`output_tokens`/`total_tokens`；没有平台原始字段就标记 `UNAVAILABLE`。

## 5. 安全与停止条件

遇到以下任一情况立即停止并报告真实错误/退出码，不自行绕过：

- Sculta 版本或路径与基线不符，或 Node 版本不满足要求。
- 目标路径不在用户授权任务目录内，或涉及删除/覆盖历史证据。
- 用户未批准正式实验、CLI 安装、扫码登录或 Agent 运行。
- 平台未提供可核验 `session_id` / A 类 Token usage，却被要求进入 Token 计量实验。
- 外部工具要求读取私有认证文件、复制凭据或关闭权限确认。

## 6. 能力边界

- 本地 Sculta 0.4.7 CLI 已被本仓库实测可用于简单几何创建、拓扑检查与 GLB 导出；这不等同于 MCP 客户端接入，也不代表建模质量或 Token 实验准入通过。
- 本 Skill 草案不包含任何特定实验对象的专用尺寸方案或答案脚本；不得把草案说明当作预设实验解法。
- 本草案未在豆包工作插件市场/技能上传界面实际安装测试。