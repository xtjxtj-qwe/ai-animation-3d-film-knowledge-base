# TASK-SCULTA-02-AGENT-EXEC-04 — 本机终端真实 Agent 法兰建模端到端干跑

## 当前状态：阶段C 已完成 + FIX-01 修正（端到端 FAILED，证据层 CONSISTENT）

真实 Agent 会话已完成（`01a286a2`，hy4-flash 请求 / hy4-flash 实际，198.6s，exit 0），独立写出建模脚本并取得 A 类真实 usage；但 Sculta CLI 被 Agent 工具权限层拒绝，未生成 GLB，几何/Blender/Three.js 全部 `NOT_TESTED`。不伪造、不用参考脚本或旧模型替代。

**两种状态严格区分**：`evidence_validation_status=CONSISTENT`（证据包内部自洽，FIX-01 修正后）；`end_to_end_status=FAILED`（无 GLB，建模未验证）。自动验证全绿**不代表**端到端 PASS。详见 `TASK_REPORT.md`、`VALIDATION_REPORT.md`、`GAP_REGISTER.md`。

FIX-01 修正：权限阻塞证据改为可提交的 `evidence/agent/permission_blocker.txt`（逐字复制自未跟踪原件 `permission_blocker.log`，附脱敏审计）；索引生成器改以 Git 跟踪集合为权威；验证脚本增加四集合双向比对与更严的结构检查器；启动脚本修复未定义变量 bug。本次未重跑 Agent、未重复消耗 Token。

## 三阶段流程

| 阶段 | 执行者 | 内容 | 状态 |
|---|---|---|---|
| A 准备 | WorkBuddy Agent | 环境核对、执行包、提示词、脚本、文档 | 已完成 |
| B 本机执行 | 用户（本机 PowerShell 终端） | 运行 `scripts/run_agent.ps1`，产生真实 Agent 会话与原始证据 | 已完成（会话成功，建模阻塞）|
| C 最终交付 | WorkBuddy Agent | 写入真实证据、验证、提交推送 | 已完成（证据自洽，端到端 FAILED）|

## 环节B 最小操作

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation02\agent_execution\agent-exec-04'
powershell -ExecutionPolicy Bypass -File .\scripts\run_agent.ps1
```

脚本只使用已授权隔离 profile（`CODEBUDDY_CONFIG_DIR` 指向 EXEC-02 profile），不读取全局凭据、不申请额外权限。详见 `EXECUTION_GUIDE.md`。

## 固定环境

| 项 | 值 |
|---|---|
| Agent | 官方 CodeBuddy CLI 2.191.3 |
| 请求模型 | `hy4-flash`（实际模型以会话 JSONL 为准）|
| Sculta | 0.4.7 |
| Blender | 4.5.10 LTS |
| Three.js | 0.160.0 |
| 基线 | `730021307f1a6effb2970c2d940178c06b350a39` |
| 分支 | `tools/sculta-foundation-02-agent-exec-04` |

## 文件说明

- `ENVIRONMENT.md` — 本机环境核对结果
- `AGENT_TASK_PROMPT.md` — 交给 CodeBuddy Agent 的建模提示词
- `EXECUTION_GUIDE.md` — 环节B 执行与证据回传步骤
- `scripts/run_agent.ps1` — 真实 Agent 启动与原始证据采集
- `scripts/validate_agent_exec_04.mjs` — 16 项自动验证（区分 PASS/FAIL/NOT_TESTED；证据层与端到端状态分离）
- `scripts/gen_evidence_index.mjs` — 证据索引（真实字节数 + SHA256）
- `TOKEN_USAGE.md` / `GEOMETRY_VALIDATION.md` / `BLENDER_VALIDATION.md` / `THREEJS_VALIDATION.md` — 各环节验证口径（阶段C 填真实值）
- `GAP_REGISTER.md` — GAP 登记（沿用编号；本目录已用至 `SCULTA-GAP-053`，下一号 `SCULTA-GAP-054`）
- `EVIDENCE_INDEX.md` — 证据清单与哈希
- `VALIDATION_REPORT.md` — 验证结果

## 停止条件

阶段A 提交推送后立即停止，等待用户在自己的终端执行。不启动 12/36 次实验、Stage33、归档、main 修改。
