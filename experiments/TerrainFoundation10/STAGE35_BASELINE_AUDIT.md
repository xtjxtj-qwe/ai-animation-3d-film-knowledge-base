# Stage35 · WP-00 基线核验与环境审计

> 任务：`TASK-STAGE35-ERO-07-01`｜日期：2026-12-19｜阶段：Stage35 / ERO-07 侵蚀沉积过程的三维表现与综合动画
> 结论：基线核验通过，可进入 WP-01；未发现基线不匹配或保护资产被修改。

## 1. Git 基线核验

| 项目 | 核验值 | 结果 |
|---|---|---|
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` | 一致 |
| 指定基线分支 | `archive/stage34-ero-06` | 存在 |
| 指定基线 HEAD | `e7b162db3f4c109bdf2e70613b036bd52eaf1685` | 与远程 `origin/archive/stage34-ero-06` 精确一致 |
| 目标开发分支 | `learning/terrain-foundation-10` | 核验时本地与远程均不存在，已从基线创建 |
| 目标实验目录 | `experiments/TerrainFoundation10/` | 核验时不存在，已新建 |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | 与历史保护记录一致，未修改 |
| 归档基线最近提交 | `e7b162d` 归档 → `057243c` FIX-02 → `d8263cc` FIX-01 | 与 Stage34 归档记录一致 |
| 工作区状态 | 仅任务前已存在的未跟踪 `.miora` 文件与 `tools/` | 未触碰、未提交 |

## 2. 保护范围核验

- Stage26～34 已归档成果：只读；Stage35 所有新增写入仅限 `experiments/TerrainFoundation10/` 及必要的全局索引追加位置。
- Stage28 原始课程设计：未修改。
- Stage34 归档分支 `archive/stage34-ero-06`：保留，不覆盖、不重置。
- `main`：未修改、未提交。
- 历史 GAP：全部保持 OPEN，不关闭、不合并、不重编号。
- 上游求解器/数据：Stage29、Stage31、Stage32、Stage33、Stage34 原始输出只读；Stage30 仅研究资料，不制造求解结果。

## 3. 工具与环境版本（实际读取）

| 工具 | 实际版本/状态 |
|---|---|
| Node | v22.23.4 |
| npm | 10.9.9 |
| Blender | 4.5.10 LTS（build 2026-05-19） |
| Cycles | Blender 内置 `cycles` 插件存在（`addons_core/cycles/__init__.py`）；默认引擎枚举初查仅 `BLENDER_EEVEE_NEXT`，实际 Cycles 渲染需在脚本内启用插件，将在 WP-05 实际执行验证 |
| Three.js | r160（vendored `experiments/TerrainFoundation09/visualization/viewer/vendor/three.module.js`，`REVISION='160'`） |
| Remotion | 4.0.550（仓库内既有 `experiments/ArchitectureFoundation05/node_modules`，含 `@remotion/cli` 4.0.550；Stage35 独立工程待 WP-06 建立） |
| FFmpeg | 9.1-full_build-www.gyan.dev（gcc 16.2.0） |
| Playwright CLI | 可用（Stage34 浏览器烟测已实际使用） |

## 4. 上游真实性等级（只读保留）

| 来源 | 原始真实性 | Stage35 处理 |
|---|---|---|
| Stage29 | `P1_KINEMATIC_MASS_TRANSFER` | 保留，不升级 |
| Stage30 | `R0_RESEARCH` | 只登记研究能力，不制造求解结果 |
| Stage31 | P1/P2 分项（松弛 P1、扩散 P2、滑移/堆积 P2 等） | 按实际字段保留 |
| Stage32 | `P2_EMPIRICAL_PROCESS`；CA 为 P0/P1 教学近似 | 分通道记录 |
| Stage33 | `P2_TEACHING_APPROXIMATION` | 保留 |
| Stage34 | `P2_EMPIRICAL_PROCESS`；V14 = PARTIAL | 保留，V14 不改写为 PASS |

## 5. 结论

基线 SHA 精确匹配、目标分支/目录原先不存在、`main` 与保护资产未变，满足 WP-00 放行条件；继续 WP-01，无需等待人工确认。
