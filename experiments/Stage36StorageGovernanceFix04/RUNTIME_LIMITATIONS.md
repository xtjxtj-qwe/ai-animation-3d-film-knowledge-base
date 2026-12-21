# Stage36 Storage Governance — FIX-04 运行限制与保留边界

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-04`

## 1. 必须保留的状态

| 项目 | 状态 | 说明 |
| --- | --- | --- |
| `CROSS_DISK_RUNTIME_MONITORING` | **PARTIAL** | 真实运行期跨盘监控仍是轮询检测 + 终止 + 事后审计，不是操作系统级文件系统沙箱/配额；短时间超调窗口存在并记录在 `termination` 证据中 |
| `OS_LEVEL_HARD_LIMIT` | **NOT_IMPLEMENTED** | 未实现 OS 级硬配额；3.5GB/3.2GB 是治理层轮询与预检阻断阈值 |
| 真实非 G 盘项目写入测试 | **NOT_RUN** | 本轮仅在 G 盘内部 fixture/模拟外部根验证；未在 C/D/E/F 创建项目写入。C 盘出现的 npm 日志变化由共享主机上其他并发项目任务造成，测试归因记录，不是本任务写入 |
| `DEPENDENCY_REINSTALLATION` | **NOT_RUN** | 未运行 `npm ci`、未重装依赖、未修改 package 文件；仅 T07 执行真实只读 `npm config get cache` 查询并验证重定向 |
| 依赖操作策略 | NOT_AUTHORIZED | 策略保留 `executable=false`，不允许依赖安装操作 |
| `STAGE36_WAVE1` | **NOT_AUTHORIZED** | 未创建 Stage36 Wave1 分支，未启动正式课程/视频制作，不得由本任务授权 |
| 真实用户交互式证书签名 | **NOT_RUN** | 当前 `Cert:\CurrentUser\My` 无个人证书/私钥；任务禁止创建证书、导出私钥、修改系统安全设置 |
| 真实签名审批运行 | **NOT_RUN** | 真实策略 `trusted_public_keys=[]` fail-closed；无法产生真实用户签名审批 |
| `REAL_REMOTION_COMPOSITIONS` | **NOT_RUN** | 原因见下：除无真实签名身份外，真实项目根 + `REMOTION_COMPOSITIONS` 预算投影已超过 3.5GB 硬上限，只读真实预检 exit 2 阻断（`BLOCKED_HARD_LIMIT`），未启动真实 Remotion/Chrome |
| 正式 render / still | **NOT_RUN** | 任务禁止；仅执行 stub 与只读 preflight/回归检查 |
| 自动归档 | 未执行 | 等待 ChatGPT 独立审核 |

## 2. 真实 compositions 为何标记 NOT_RUN

1. **身份根因**：真实策略 `budget_policy.approval_policy.trusted_public_keys=[]`。任务禁止 Agent 自行创建用户证书/私钥；环境中 `Cert:\CurrentUser\My` 为空，无法由真实用户私钥签名受控审批。若通过修改策略钉入 Agent 临时内存密钥或伪造无签名审批来“跑通”，将直接违反 WP-01/WP-02 的安全目标，所以保持 fail-closed。
2. **容量根因**：当前真实 G 项目根约 3.42GB（十进制字节），加上 `REMOTION_COMPOSITIONS` 的 expected `67,108,864 B` + safety `16,777,216 B` 后超过 `3,500,000,000 B` 硬上限。真实只读预检（无审批、无子进程）已记录为 `exit_code=2 / BLOCKED_HARD_LIMIT / child_started=false`，证据：`evidence/remotion_real_compositions/real_attempt_preflight_summary.json`、`real_preflight_without_approval.json`、`real_preflight_without_approval.stdout.txt` / `.stderr.txt`。
3. **未规避**：没有删除历史证据、没有缩减项目根、没有降低硬上限或预算模板来绕过阻断。

因此 `REAL_REMOTION_COMPOSITIONS` 如实报告为 `NOT_RUN`，不写作 PASS。FIX-04 对 `REMOTION_COMPOSITIONS` 强制映射、校准模板与审批绑定的验证来自：
- FIX-03 既有真实 compositions 证据（只读回归引用，未改写）；
- FIX-03 预算矩阵 64/64（含 compositions 正反用例）；
- FIX-04 审批矩阵 26/26（A01/A02/A12/C01 在受控 fixture 策略下通过真实 wrapper/guard 启动 stub 子进程）；
- 真实只读 preflight 阻断证据。

## 3. 共享主机 npm 日志干扰限制

- 当前 Windows 主机同时运行其他项目任务（其 npm 日志显示 cwd 位于 E 盘）；它们会写入/轮转用户级 C 盘 npm 缓存 `_logs`。
- guard 的真实外部监控把该共享目录作为监视根，因此并发外来 npm 日志变化会被 guard 标记为 `VIOLATION_EXTERNAL_WRITE`；这体现了监控的实际严格性，而不是本任务子进程写入。
- FIX-04 测试 harness 对 T06/T07/T19/T38 增加透明归因：仅当变动日志的 `verbose title/argv/cwd` 明确属于 FIX-04 worktree 之外的 npm 进程，或属于 npm max-logs 轮转时，才在测试判定中记录为共享主机干扰；guard 本身未放宽，任何来自本 worktree 的 npm 日志写入或身份无法识别的日志都会使测试失败。最终 40/40 运行时 T06/T19/T38 guard 均为正常 OK/COMPLETED_WITH_WARNING，未使用豁免；T07 仅因外来并发日志/轮转出现在全局快照中被归因，guard 状态为 OK，本查询写入数量为 0。
- 该问题再次说明 `CROSS_DISK_RUNTIME_MONITORING: PARTIAL`：轮询监控可能受共享主机无关进程影响，真实长期运行需要更严格的隔离/独立运行环境或 OS 级配额。

## 4. 其他边界

- PowerShell/Blender 真实入口回归仅执行只读命令（`Write-Output` 标记、Blender `--background --factory-startup --python-expr` 读取版本），不构成制作/渲染流程。
- 审批防重放账本作用域为当前 project/worktree runtime root，不是跨主机/跨工作树全局账本；若同一审批被复制到另一个独立 runtime root，需要依赖审批有效期、单次任务范围与未来可能的集中账本增强。
- 受控内存密钥只存在于测试进程内存与临时 fixture 策略公钥字段中；测试结束后临时目录已清理，没有私钥写入仓库或项目目录。
- 当前真实项目根约 3.42GB，高于 3.2GB 预警线、低于 3.5GB 硬上限；G 盘剩余空间高于 10GB 最低要求（十进制字节口径）。后续任何真实高占用运行都需先释放空间或由用户明确处置，不能用审批或模板绕过硬上限。