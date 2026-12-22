# 历史保护报告（WP-05）

## 1. 基线核验

- 基线分支：`audit/stage36-storage-governance-fix-07`
- 启动时解析远程 HEAD 与指定基线一致：`542c11e9ce4fabbc9fa331fbe838568a7829dd09`
- FIX-08 工作分支：`audit/stage36-storage-governance-fix-08`
- 启动时本地 `git rev-list --left-right --count 542c11e9...HEAD` = `0 0`，工作分支以指定基线为直接基线；未将 FIX-05 作为基线。
- `BASELINE_SHA.txt` 已记录真实 SHA。

## 2. 受保护 refs 核验（本地与 `git ls-remote origin` 双向）

核验时间：2026-12-22（最终提交前）。以下 refs 均未变化：

| Ref | SHA | 状态 |
|---|---|---:|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 未变化 |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | 未变化 |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | 未变化 |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | 未变化 |
| `audit/stage36-dependency-installation-01` | `d53ea8a509607fd9280450e5d02b03e126282249` | 未变化 |
| `audit/stage36-storage-governance-fix-01` | `72ff78b586df5acc10b9a6ad9d3434c127c0fde1` | 未变化 |
| `audit/stage36-storage-governance-fix-02` | `70580ee9ead13c2f7da364aece86361b2f9d8748` | 未变化 |
| `audit/stage36-storage-governance-fix-03` | `5808bd7f702c98cbeb4c8938125a445f212261c3` | 未变化 |
| `audit/stage36-storage-governance-fix-04` | `5140d0d947ee20fd342c4cebabc8418a38cbbe9c` | 未变化 |
| `audit/stage36-storage-governance-fix-05` | `21e813652308f143c2679087b0946b1b55a5fbda` | 未变化 |
| `audit/stage36-storage-governance-fix-06` | `af2365290611183d6154b302a5792605676ff672` | 未变化 |
| `audit/stage36-storage-governance-fix-07` | `542c11e9ce4fabbc9fa331fbe838568a7829dd09` | 未变化（FIX-08 基线） |

说明：`audit/stage36-storage-governance-fix-08` 是本任务新分支；未修改 main、Stage24/25/35 归档、FIX-01～FIX-07 历史分支。未删除任何历史分支、Tag、救援引用或归档证据。

## 3. GAPS 与 package 文件

| 文件 | 基线 blob（FIX-07） | 当前核验 | 状态 |
|---|---|---|---:|
| `00_Overview/GAPS.md` | `52e0a76c14e92b07e28a952386e2eae87e7d181f` | 工作树 `git hash-object` 相同；5 CLOSED / 0 OPEN | 未变化 |
| `artifacts/TC-001/package.json` | `6f8e52cf7e1f418e024d63d343da7bda7f95251b` | 基线提交树 blob 与当前 HEAD 树一致（sparse Worktree 未展开工作副本，不改 Git 树） | 未变化 |
| `artifacts/TC-001/package-lock.json` | `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767` | 同上 | 未变化 |
| `experiments/Stage36PipelineValidation/src/remotion/package.json` | `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd` | 同上 | 未变化 |
| `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | `0ed848f4e3b987bf6b2143acfaee6531f4060291` | 同上 | 未变化 |

- 未关闭、合并或重编号任何 GAP；
- 未修改任何 `package.json` / `package-lock.json`；
- 未执行 `npm ci` 或依赖重装；
- 未修改 FIX-07 原始报告、其 `STORAGE_CAPACITY_REPORT.md` 或事件记录。

## 4. Git 操作与 Worktree 位置

- 未执行 `git reset --hard`、`git clean -fdx`、`git filter-repo`、`git gc --prune=now` 或其他重写历史操作；
- Worktree 创建时首次完整 checkout 导致短暂超 3.5GB，随后仅对 FIX-08 Worktree 使用 sparse-checkout 裁剪工作副本；未删除 Git 对象、主工作树资产或其他 Worktree；
- `git worktree list --porcelain` 共 21 个 Worktree；路径归一化后全部位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` 项目根内（`git worktree list` 使用正斜杠 `G:/` 格式，需规范化比较），项目外 Worktree = 0；
- FIX-08 Worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-08`。

## 5. 允许变更范围

FIX-08 变更仅限：

- `tools/storage-governance/`（测试边界 helper、logged runner、路径攻击测试、写路径审计脚本、现有测试 harness 的边界校验适配、FIX-08 Manifest builder）；
- `experiments/Stage36StorageGovernanceFix08/`（交付文档、BASELINE_SHA、证据与 Manifest）。

未修改 FIX-07 分支文件；未归档 FIX-07/FIX-08；未启动 Stage36 Wave1；未创建 Stage36 其他开发分支；未执行正式 Remotion render/still。