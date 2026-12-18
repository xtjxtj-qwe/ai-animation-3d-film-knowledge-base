# README — TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（本机 Sculta 独立执行准备）

## 目标

基于已验收的 EXEC-04 真实 Agent 产物 `flange_model.sculta`，准备一次**由用户在本机 PowerShell 手动执行**的 Sculta CLI 独立建模，以取得此前缺失的 GLB。

此前 CodeBuddy Agent 已正确写出建模脚本，但其工具权限层拒绝调用 Sculta CLI（7 次），故无 GLB。本次改由用户绕过 Agent 工具权限，直接在本机终端运行 CLI。

## 源文件来源

| 项 | 值 |
|---|---|
| 原始文件 | `tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta` |
| 字节数 | 1037 |
| SHA256 | `f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3` |
| 本任务副本 | `input/flange_model.sculta`（逐字节复制，SHA256 一致，见 `INPUT_INTEGRITY.md`）|

原始 EXEC-04 证据**未修改**；本任务所有新增文件仅位于本目录。

## 执行边界

- Agent 只做：基线/输入检查、Sculta 只读环境检查、准备执行包与验证方案。
- Agent **不执行**实际建模命令；`run_sculta_local.ps1` 由**用户本人**在本机 PowerShell 检查并运行。
- 不重跑 CodeBuddy Agent、不消耗新 Token、不重新生成/改写 `.sculta`、不用其他引擎、不用历史 GLB 冒充。
- 若 Windows 安全中心阻止执行：**立即停止**，不绕过、不申请例外。

## 当前状态（阶段 A～C 完成，等待用户手动执行）

| 阶段 | 状态 |
|---|---|
| A 基线与输入检查 | 完成（基线 `7ec7d8e`，源文件 SHA256 一致）|
| B Sculta 只读环境检查 | 完成（CLI 0.4.7，`--help`/`lint` 已核实；未安装、未改 PATH、未读凭据）|
| C 用户手动执行包 | 完成（`run_sculta_local.ps1` 可审查）|
| D 用户执行后验证 | 用户手动执行 Sculta eval 成功（exit 0，GLB 70520B）；文件结构/几何/Blender 4.5.10/Three.js 0.160 **PASS**；**WebGL 渲染 NOT_TESTED** |

GLB SHA256：`8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837`。
阶段 D 详情见 `GEOMETRY_VALIDATION.md`、`BLENDER_VALIDATION.md`、`THREEJS_VALIDATION.md`、`evidence/stage_d_summary.json`。

**本任务的目的不是宣称建模成功，而是把 Agent 权限层之外的 Sculta 执行链路建立起来，并取得真实、可审计的结果。** 本次已取得真实 GLB 并通过几何/导入/解析验收，但 WebGL 渲染仍未测试，端到端不等于全部通过。

详见 `EXECUTION_COMMAND.md`（准确命令）、`ENVIRONMENT.md`（环境证据）、`VALIDATION_REPORT.md`（只读验收）、`TASK_REPORT.md`（交付清单）。
