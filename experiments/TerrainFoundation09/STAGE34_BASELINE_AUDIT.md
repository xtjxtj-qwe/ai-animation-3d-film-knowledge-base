# Stage34 基线核验记录（ERO-06 海岸侵蚀、岸线变化与沉积）

> 任务：`TASK-STAGE34-01`｜Gate 0｜核验时间：2026-12-19T09:35:10Z（UTC）｜本地日期：2026-12-19
> 真实性目标上限：**P2_EMPIRICAL_PROCESS**（CERC + 一线岸线为经验/降阶过程模型）
> 本文件只记录核验事实，不改变任何基线。

## 1. Git 基线核验（全部与任务书一致）

| 核验项 | 任务书要求 | 实测值 | 结论 |
|---|---|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` | `origin` = `https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base.git` | PASS |
| Stage33 归档分支 | `learning/terrain-foundation-08` | 本地当前分支即该分支 | PASS |
| Stage33 归档 HEAD | `7ff90d107b3819971a33a65f6aa85fe64b6769c7` | `git rev-parse HEAD` = `7ff90d107b3819971a33a65f6aa85fe64b6769c7` | PASS |
| 远程归档一致性 | 本地 = 远程 | `git rev-parse origin/learning/terrain-foundation-08` = `7ff90d107b3819971a33a65f6aa85fe64b6769c7` | PASS |
| 远程最新 | 无更领先提交 | `git fetch origin --prune` 后本地与 `origin/...-08` 同 SHA；分支 up to date | PASS |
| 新工作分支 | `learning/terrain-foundation-09`，不得已存在 | `git branch --list` / `git branch -r --list` 均为空 | PASS（不存在） |
| 新实验目录 | `experiments/TerrainFoundation09/` | 核验前不存在 | PASS（不存在） |
| 禁止改 main | 不动 `main` | 本次未切换/提交到 `main` | PASS |
| 禁止改 Stage26～33 | 只读 | 本次仅在 Stage33 HEAD 上创建分支并新增 TF09 文件 | PASS |

**创建动作**：`git checkout -b learning/terrain-foundation-09 7ff90d107b3819971a33a65f6aa85fe64b6769c7`。新分支起点即 Stage33 归档 HEAD；无强推、无重写历史、无覆盖分支。

**基线树哈希**：`git rev-parse HEAD^{tree}` = `f619e715188f22c0e38124418bdd12e0e8588988`（用于最终保护核对：Stage26～33 对应子树须保持不变）。

**工作区初始状态**：分支 `learning/terrain-foundation-08`，`git status` 干净（无已跟踪文件改动），仅有 6 个未跟踪文件（`TASK 状态查询讨论.miora`、`tools/`、`修复双扇门铰链与内外开启方向.miora`、`开始第九阶段任务.miora`、`第八阶段任务书.miora`），均为任务前既存、与本阶段无关，**本次不改动、不纳入提交**。

## 2. 受保护资产哈希快照（最终核对用）

| 资产 | SHA256（前 16 位 + 全值） |
|---|---|
| `TerrainFoundation02/src/core/water_system.js`（Stage27 海岸几何源） | `272970165367fc00…` / `272970165367fc00c4e5becd317075a32cfafba1b8ba0ac23fc55093b835e6ed` |
| `TerrainFoundation02/src/scenes/terrain27_scene.js` | `f2e880201aa305a1…` / `f2e880201aa305a14343120dfe2e06c743be785cff6c008cab825721cf114848` |
| `TerrainFoundation02/knowledge/TERR-05_河流湖泊与海岸.md` | `98e7f4ac7801c7eb…` / `98e7f4ac7801c7ebcfbba3d09a777311a27c977685322466b3440406395d71e9` |
| `TerrainFoundation05/STAGE30_EROSION_MODELS.md` | `5c4d1efe28ccee61…` / `5c4d1efe28ccee6188048280ee8355a514ef0c43199e947a4265d15f28c79916` |
| `TerrainFoundation07/src/exner1d.js`（Stage32 风沙 Exner） | `8fa1aa1d894cded5…` / `8fa1aa1d894cded5c3066685a1619e0f9169176c98b7edf1cbfedb2af429c672` |

Stage27 归档报告另有 DEM 原始数据哈希：JSON `3a7199f5…`、ASC `d301d2b9…`；非等距几何 `dx=190.332348 m`、`dy=276.35 m`、`cell_size_m=null`、`non_uniform_grid=true`。本阶段**只读引用**这些口径，不将其当作海岸 DEM。

## 3. 环境核验

| 工具 | 版本 | 本阶段用途 | 是否实跑 |
|---|---|---|---|
| Node.js | v22.23.4 | 核心模型与测试（零外部依赖，`type: module`） | 是（将实跑） |
| npm | 10.9.9 | 脚本入口（`node tests/run_all.mjs`） | 是 |
| Python | 3.13.14（`python`/`python3` 一致） | Blender 导入脚本辅助/数据检查 | 视 Gate 6 而定 |
| Three.js | 复用 Stage33 vendored `three.module.js`（1.33 MB，MIT，本地 vendor） | 浏览器可视化；不用网络 CDN | 同源复制，浏览器烟测见 Gate 5 |
| Blender | `Blender 4.5.10 LTS`，路径 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe` | 数据导入接口验证 + 可选 Cycles 测试 | 见 Gate 6（实际运行须记录，否则 NOT_RUN） |
| 大型求解器（Badlands/Landlab/AeoLiS/CISM 等） | 未安装 | 仅文档调研，不作为强制依赖 | 否（不安装） |

## 4. 历史 GAP 核验（保持原状态）

- 全仓 GAP 编号最大值：**GAP-214**（`00_Overview/GAPS.md` 与各 `STAGE*_GAP.md` 一致）；不存在 GAP-215+。
- 与海岸/侵蚀高度相关且必须保持 OPEN：`GAP-196`（冰川/海岸缺模型与真实数据对照）、`GAP-197`（三维统一数据契约/同源对照）、`GAP-198`（参数标定台账）、`GAP-199`（工具许可/版本/环境）、`GAP-200`（真实性分级嵌入自动验收）、`GAP-211`（成熟工具未安装/运行）、`GAP-214`（非等距 + 多过程耦合守恒）、`GAP-192`（非等距 dx≠dy 未验证）。
- Stage33 GAP 文件已明确"不关闭、不合并、不重编号任何历史 GAP"；本阶段沿用该规则。Stage34 新增开放问题在 `STAGE34_GAP.md` 以"候选/未编号"或以不冲突的新编号登记（详见该文件），**不改动历史 GAP 文件**。

## 5. Gate 0 结论

基线、保护范围、分支状态与任务书**完全一致**，无需要停止报告的偏差。Gate 0 通过，进入 Gate 1（系统研究）。

证据路径：
- `STAGE34_BASELINE_AUDIT.md`（本文件）
- `STAGE34_ASSET_INVENTORY.md`（前置资产清单）
- Git 证据：`git rev-parse HEAD` / `git rev-parse origin/learning/terrain-foundation-08` / `git status`（记录在本文 §1）。
