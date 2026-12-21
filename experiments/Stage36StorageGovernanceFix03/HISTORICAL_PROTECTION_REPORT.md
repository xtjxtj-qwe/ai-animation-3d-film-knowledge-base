# 历史保护、存储与清理核验报告

任务：`TASK-STAGE36-STORAGE-GOVERNANCE-FIX-03`
独立核验脚本：`tools/storage-governance/tests/check-historical-protection.ps1`
核验输出：`evidence/historical_protection_check.json`
最终 postcheck：`evidence/storage/final_postcheck.json`
存储前后快照：`evidence/storage/before_after_storage.json`
清理清单：`evidence/cleanup_manifest.json`

## 1. 独立历史保护核验结果（17/17 PASS）

核验时间（文件记录）：`2026-12-21 15:19:25`（本地时间显示值）；脚本退出码 0，`summary.total_checks=17, passed=17, failed=0, all_checks_passed=true`。

### 1.1 受保护 refs（本地与远端 `origin` 均一致）

| ref | 期望/实际 SHA | 结果 |
| --- | --- | --- |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | PASS |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | PASS |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | PASS |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | PASS |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | PASS |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | PASS |
| `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | PASS |

- `remote_refs_origin`：`origin` 远端 refs 全部匹配，`remote_error=null`。
- 新任务分支 `audit/stage36-storage-governance-fix-03` 从基线 `audit/stage36-storage-governance-fix-02` / `70580ee9ead13c2f7da364aece86361b2f9d8748` 创建；未修改上述任何受保护 ref。

### 1.2 GAP 文件不变

- `00_Overview/GAPS.md` blob SHA：baseline `52e0a76c14e92b07e28a952386e2eae87e7d181f` = current `52e0a76c14e92b07e28a952386e2eae87e7d181f`。
- `CLOSED` token 计数：期望 5，实际 5。
- 未修改历史 GAP 文件，未关闭、合并、重编号任何 GAP。

### 1.3 tracked package 文件（4 个，全部未修改）

| 路径 | baseline blob | current blob | 结果 |
| --- | --- | --- | --- |
| `artifacts/TC-001/package-lock.json` | `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767` | 同左 | PASS |
| `artifacts/TC-001/package.json` | `6f8e52cf7e1f418e024d63d343da7bda7f95251b` | 同左 | PASS |
| `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | `0ed848f4e3b987bf6b2143acfaee6531f4060291` | 同左 | PASS |
| `experiments/Stage36PipelineValidation/src/remotion/package.json` | `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd` | 同左 | PASS |

- `package_files.tracked_count=4`、`baseline_diff=0`、`porcelain=0`。
- 未运行 `npm ci`、未重装依赖、未删除 `node_modules`；依赖版本未改变（`DEPENDENCY_REINSTALLATION: NOT_RUN`）。

### 1.4 Worktree 位置与既有 worktree 状态

- 注册 worktree 总数：`16`；位于 G 盘项目根之外的 worktree：`0`。
- 所有 worktree（含 `stage36-storage-governance-fix-01`、`stage36-storage-governance-fix-02`、`stage36-dependency-installation-01` 与本轮 `stage36-storage-governance-fix-03`）均在 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` 内。
- `previous_fix01_worktree_clean`：存在=True，dirty_entries=0；`previous_fix02_worktree_clean`：存在=True，dirty_entries=0。FIX-01/FIX-02 原始证据未被修改、删除或覆盖。

### 1.5 变更范围

- 独立核验时变更路径（tracked diff + untracked allowed）共 `713` 个，全部位于：
  - `tools/storage-governance/`
  - `experiments/Stage36StorageGovernanceFix03/`
- 不允许目录变更：`0`。
- 该数量随文档与 Manifest 生成会继续增加（仅限上述两个目录）；提交前将以 `git diff --stat/name-only` 再次确认只包含允许目录，并写入最终交付摘要。

## 2. 存储占用与阈值（十进制字节）

### 2.1 当前独立核验快照

| 指标 | 数值 |
| --- | ---: |
| 项目根实际大小 | `3,306,985,782 B`（49,062 文件） |
| FIX-03 worktree | `99,989,713 B`（1,690 文件） |
| G 盘剩余空间 | `25,447,288,832 B`（约 25.45 GB） |
| 项目根预警线 | `3,200,000,000 B`（3.2 GB） |
| 项目根硬上限 | `3,500,000,000 B`（3.5 GB） |
| Worktree 峰值硬上限 | `3,500,000,000 B` |
| G 盘最低剩余 | `10,000,000,000 B`（10 GB） |

- 项目根高于 3.2GB 预警线、低于 3.5GB 硬上限（余量约 `193,014,218 B`）。
- G 盘剩余远高于 10GB 最低要求。
- 说明：本报告与 `EVIDENCE_MANIFEST.json` 写入后项目根/worktree 会再增加少量字节；最终值与 SHA 以提交前独立核验 JSON 与 Manifest 为准，增长量级远低于硬上限余量。

### 2.2 受控真实 Remotion compositions 运行前后

来自 `evidence/remotion_real_compositions_run/run.json` 与 `before_after_storage.json`：

| 阶段 | 项目根（B） | Worktree（B） | G 盘剩余（B） | Run 目录（B） |
| --- | ---: | ---: | ---: | ---: |
| before | `3,303,682,148` | `96,686,079` | `25,530,884,096` | — |
| peak | `3,355,050,742`（增长 `51,368,594`） | `153,556,781` | `25,472,299,008`（min） | `56,870,138` |
| after | `3,303,711,384` | `96,715,315` | `25,472,651,264` | `28,672`（清理后保留日志/元数据） |

- 运行期 max monitor tick scan `4,883.76 ms`，max detection latency estimate `5.084 s`；external violation 0、cache violation 0、unattributed observations 13（保留未删）。
- 该运行峰值 `3,355,050,742 B` 低于 3.5GB 硬上限，也低于审批的 `max_projected_root_bytes=3,400,000,000`；warning 线 `3,200,000,000 B` 已触发并记录（审批有效允许）。

### 2.3 最终 postcheck 快照

`storage-postcheck.ps1 -Operation final_project_audit -OutputJson evidence/storage/final_postcheck.json`：exit 0，`postcheck_ok=true`。

- 最终 project root：`3,306,928,608 B`（49,061 文件）；worktree `99,932,539 B`（1,689 文件）；`.tasktmp` 不存在。
- G 盘剩余 `25,447,346,176 B`，`min_required_bytes=10,000,000,000`，`ok=true`。
- `final_root_below_warning=false`（>3.2GB 预警线）、`final_root_below_hard=true`（<3.5GB 硬上限）。
- 外部扫描覆盖实际 ready 非 G 盘（`C:\`、`D:\`、`E:\`、`F:\`）及共享 temp/user/cache 根；`term_hits_total=0`、`new_violation_count=0`、`new_files.count=0`；存在权限拒绝目录（如 `System Volume Information`、`Config.Msi`、`Windows\Temp` 等）记录在 `scan_errors_sample`，不声称全盘逐字覆盖。
- 未执行自动删除（`auto_deleted_any=false`）；未归属运行时通用词活动 669 条（采样），最新窗口内新增 0（`ambiguous_runtime_new_activity_total=0`）。

## 3. 临时文件清理清单

仅永久删除本任务明确创建且可证明归属的 G 盘 worktree 内部临时产物（不进回收站）：

| 路径（相对 FIX-03 worktree） | 类型 | 文件数 | 字节 | 归属证明 |
| --- | --- | ---: | ---: | --- |
| `.tasktmp\enc-fixture` | 目录 | 0 | 0 | 本轮编码诊断自建空夹具 |
| `.tasktmp\fix03-smoke` | 目录 | 33 | 161,620 | 本轮早期冒烟自建夹具 |
| `.tasktmp\enc-test.ps1` | 文件 | 1 | 49 | 本轮编码诊断自建脚本 |
| `.tasktmp\enc-test2.ps1` | 文件 | 1 | 112 | 同上 |
| `.tasktmp\enc-test3.ps1` | 文件 | 1 | 87 | 同上 |
| `.tasktmp\enc-test4.ps1` | 文件 | 1 | 426 | 同上 |
| `.tasktmp\enc-test5.ps1` | 文件 | 1 | 110 | 同上 |
| `.tasktmp\enc-test6.ps1` | 文件 | 1 | 346 | 同上 |
| `.storage-governance-runtime` | 目录 | 90 | 613,497 | 本轮测试/受控真实 run 生成；真实 compositions 证据已事先复制至交付目录 `evidence/remotion_real_compositions_run/` |
| `.tasktmp\fix03-budget-negative-tests` | 测试临时根 | 111 | 191,350 | harness 自动清理（结果 JSON `test_root_cleanup` 记录） |
| `.tasktmp\governance-tests` | 测试临时根 | 314 | 2,129,845 | regression harness 自动清理（`test_root_cleanup removed=True bytes=2129845 files=314`） |

- 清理后 `.tasktmp` 与 `.storage-governance-runtime` 均不存在（cleanup_manifest `final_worktree_check` 均为 false）。
- 保留未动：FIX-01/FIX-02 原始证据目录、所有历史归档、GAPS、package 文件、node_modules、共享目录中未归属文件。未删除任何未确认归属资产。

## 4. 结论

- 历史保护：**PASS**（所有受保护 refs、GAP blob、4 个 package 文件、worktree 位置、变更范围与存储阈值均通过）。
- 上一轮已通过成果未被本轮修复改变；依赖未重装；未修改 main、Stage24/Stage25/Stage35 归档；未合并/重编号 GAP；未创建 Stage36 Wave1 分支。
- 最终提交前将再次记录最终 HEAD SHA、compare 关系与最终变更文件数；提交后停止并等待 ChatGPT 独立审核，不自动归档、不启动 Stage36 Wave1。