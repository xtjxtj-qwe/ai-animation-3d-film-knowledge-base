# VALIDATION_REPORT — 自动验证结果（EXEC-04-FIX-02 修正后）

## 验证口径

脚本：`scripts/validate_agent_exec_04.mjs`（FIX-02 修正，17 项）
状态：PASS / FAIL / NOT_TESTED；未测试项不标 PASS。
命令：`node tools/ScultaFoundation02/agent_execution/agent-exec-04/scripts/validate_agent_exec_04.mjs`
退出码：默认严格最终 HEAD 模式；存在证据层 FAIL 时 1，否则 0。
提交前可用 `--pre-commit` 模式：仅豁免「暂存未提交」(pendingCommit) 与工作区脏检查；
`staleHead` 在任何模式下都计入 FAIL。

**两种状态严格分离**：
- `evidence_validation_status`：证据包内部是否自洽 → 本次 `CONSISTENT`。
- `end_to_end_status`：真实建模端到端是否产出合格法兰 → 本次 `FAILED`（无 GLB）。

自动验证全绿**不代表**端到端 PASS；独立审核不得把 CONSISTENT 误读为通过。

## FIX-02 修复的核心缺陷

FIX-01 脚本计算了 `pendingCommit` / `staleHead`，但只写入报告，未纳入 `indexProblems`，
因此即使二者非零也可能退出 0。FIX-02：
1. 二者纳入 `indexProblems` → 直接影响检查 13 与退出码。
2. 默认严格最终 HEAD：`pendingCommit.length === 0 && staleHead.length === 0` 必须同时成立。
3. 四集合排除项严格限定为 `EVIDENCE_INDEX.md` 与 `evidence/validation_run.json`。
4. 新增检查 17（工作区 tracked 干净）；保护目录检查覆盖提交差异 + 工作区 + 暂存区。

## 验证结果（提交前，pre-commit 模式，基线 HEAD）

| 项 | 值 |
|---|---|
| 被验证 HEAD | `685e807f53012e575be5db1df2ed96346efb3bf8`（FIX-01 最终 HEAD，FIX-02 基线）|
| 命令 | `node scripts/validate_agent_exec_04.mjs --pre-commit` |
| 退出码 | 0 |
| PASS / NOT_TESTED / FAIL | **13 / 4 / 0** |
| evidence_validation_status | CONSISTENT |
| end_to_end_status | FAILED（无 GLB）|
| 索引校验 | 30 项，四集合双向比对 0 问题 |
| 哈希校验 | 索引每行字节数与 SHA256 独立重算一致 |
| 保护目录 | `685e807..HEAD` + 工作区 + 暂存区差异全部位于本任务目录，0 命中 |
| Git 集合 | Git索引 30 / HEAD树 30；`pending_commit=[]`、`stale_head=[]` |

最终 HEAD 上的严格只读复核结果另见 `POST_COMMIT_VALIDATION.md` 与
`evidence/post_commit_validation.json`（静态证据，非被排除的动态文件）。

## 状态明细（17 项）

| ID | 检查项 | 状态 | 依据 |
|---|---|---|---|
| 1 | 必需交付文件存在 | PASS | 19 项齐全，含 `permission_blocker.txt` |
| 2 | 原始 Agent 会话可解析 | PASS | stdout.txt UTF-16LE，可解析行 + 原始流可定位 session_id |
| 3 | session_id 有效且一致 | PASS | 四处一致且原始流可定位 |
| 4 | 实际 model_id 有证据支持 | PASS | `hy4-flash`：modelUsage 键 + message.model 交叉一致 |
| 5 | usage 与原始记录一致 | PASS | 双 SHA 引用 stdout、total 归一化非平台原值、cache 未重复累加 |
| 6 | modelUsage 与平台 usage 口径 | PASS | 非缓存 input + cache_read = 平台 input；output 一致；cache_creation=0 |
| 7 | 会话终结状态有证据 | PASS | result.subtype=success, is_error=false（会话结束≠建模成功）|
| 8 | 工具调用/权限拒绝可追溯 | PASS | 下限调用数 + 7 次拒绝 + 原始流拒绝文本 |
| 9 | GLB 结构有效 | NOT_TESTED | 无 GLB（Sculta CLI 被工具权限拒绝）|
| 10 | 几何指标符合规格 | NOT_TESTED | 无几何数值证据（无 GLB）|
| 11 | Blender 4.5.10 真实导入证据 | NOT_TESTED | 无 GLB 可导入，未运行 Blender |
| 12 | Three.js 0.160 解析证据 | NOT_TESTED | 无 GLB 可解析，未运行 Three.js |
| 13 | 索引四集合双向完整 | PASS | 本地/Git索引/HEAD/索引文件，30 项 0 问题；pending/stale 纳入判定 |
| 14 | 文件大小与 SHA256 独立复核 | PASS | 索引每行独立重算一致 |
| 15 | 无敏感凭据提交 | PASS | 已跟踪文件无凭据模式 |
| 16 | 保护目录无修改 | PASS | 提交差异 + 工作区 + 暂存区 0 命中 |
| 17 | 工作区已跟踪文件干净 | PASS | 最终 HEAD 严格模式要求 tracked 无修改/暂存差异 |

## 交叉核验范围（如实标注）

原始流为 UTF-16LE 且混有 GBK 乱码；不可解析行不纳入 `message.model` 交叉核验，
权威 usage 数值由 `extract_agent_evidence.mjs` 以锚定正则从 result 行提取。
工具调用统计为下限，非精确值。详见 `TOKEN_USAGE.md`。

## 重要说明

- 验证脚本唯一写入被排除的动态文件 `evidence/validation_run.json`；静态证据另存
  `evidence/post_commit_validation.json`，二者不得混淆。
- 本轮 FIX-02 未重跑 Agent、未重复消耗 Token、未执行 Sculta、未伪造 GLB、未运行 Blender/Three.js。
- 端到端状态保持 `FAILED`；证据层 CONSISTENT 只表示证据包自洽。
