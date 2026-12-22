# FIX-07 历史保护报告（WP-07）

## 1. 受保护 refs 核验

在最终提交前通过本地 `git rev-parse` 与 `git ls-remote origin` 双向核验，远程 refs 与预期完全一致：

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
| `audit/stage36-storage-governance-fix-06` | `af2365290611183d6154b302a5792605676ff672` | 未变化（FIX-07 基线） |

说明：`audit/stage36-storage-governance-fix-07` 是本任务新分支，初始 HEAD 为基线 `af2365290611183d6154b302a5792605676ff672`，未修改任何历史 FIX 分支。

## 2. GAPS 与 package 文件

| 文件 | 基线 blob / SHA | 当前核验 | 状态 |
|---|---|---|---:|
| `00_Overview/GAPS.md` | `52e0a76c14e92b07e28a952386e2eae87e7d181f` | 当前 `git hash-object` 相同；5 CLOSED / 0 OPEN | 未变化 |
| `artifacts/TC-001/package.json` | `6f8e52cf7e1f418e024d63d343da7bda7f95251b` | 与基线一致 | 未变化 |
| `artifacts/TC-001/package-lock.json` | `4d5ec61dd8f7c7c2bfcd33df827dba15ccef4767` | 与基线一致 | 未变化 |
| `experiments/Stage36PipelineValidation/src/remotion/package.json` | `7ec33474a9ffa1a54e032fa7fe535f980a8f2fbd` | 与基线一致 | 未变化 |
| `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` | `0ed848f4e3b987bf6b2143acfaee6531f4060291` | 与基线一致 | 未变化 |

- 未关闭、合并、重编号任何 GAP；
- 未修改任何 `package.json` / `package-lock.json`；
- 未执行 `npm ci` 或依赖重装。

## 3. 归档与工作区保护

- Stage24、Stage25、Stage35 正式归档 refs 均未变化；
- FIX-01～FIX-06 历史分支 refs 均未变化；
- main 未修改；
- 未创建 Stage36 正式开发分支，未启动 Stage36 Wave1；
- 未删除任何历史分支、Tag、救援引用或归档证据；
- 未执行 `git clean -fdx`、`git reset --hard`、`git filter-repo`、`git gc --prune=now`；
- 未触碰主工作树既有脏文件及历史 FIX Worktree。

## 4. Worktree 位置

- `git worktree list --porcelain`：共 20 个 worktree，归一化路径后全部位于 `G:\mywork\AI\Project\AI代码动画与3D影视制作知识库` 项目根内，项目外 worktree = 0；
- FIX-07 Worktree：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-07`；
- Governance T39 使用 `Test-PathInside` 归一化检查，`worktrees_total=20`、`outside_project_root=0`，T39 PASS。

## 5. 允许变更范围

FIX-07 变更仅限：

- `tools/storage-governance/`（正式入口加固、共享 runtime、独立 Fixture Host、测试迁移、FIX-07 新测试、Manifest 构建脚本）；
- `experiments/Stage36StorageGovernanceFix07/`（交付文档、基线 SHA、证据与 Manifest）。

Governance T39 已按 FIX-07 基线 `af2365290611183d6154b302a5792605676ff672` 验证 tracked diff 仅位于上述允许目录，并同时保护 FIX-05/FIX-06 refs。

## 6. 提交前 Git 检查

- `git diff --check` / `git diff --cached --check`：在最终暂存与提交前执行并通过（详见最终提交记录与 `SECURITY_REGRESSION_REPORT` 之外的本报告更新；无空白错误/冲突标记）；
- 未将任何 NOT_RUN 写成 PASS；
- 未执行归档操作（FIX-06/FIX-07 均未归档）。