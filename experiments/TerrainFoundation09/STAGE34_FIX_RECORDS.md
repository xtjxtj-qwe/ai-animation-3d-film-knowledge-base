# Stage34 FIX-01 / FIX-02 修复记录

> 归档任务：`TASK-STAGE34-ARCHIVE-01`｜本文件汇总已独立审核的两次修复，不重跑测试、不改变结论。
> 真实性保持 `P2_EMPIRICAL_PROCESS`；V14 保持 `PARTIAL`；不得升级为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. FIX-01：核心账本、验证、边界与可视化一致性修复

| 项目 | 值 |
|---|---|
| 任务 | `TASK-STAGE34-01-FIX-01` |
| 基线 HEAD | `9a3b6927eaa5e4ed4ef54d2ebd476852c452fbd6`（本地/远程核验一致） |
| 修复提交 | `d8263ccb74f11f11e709160ec8c93a6528365425` |
| 分支 | `learning/terrain-foundation-09` |
| 提交信息 | `fix(stage34): align ledger, validation, boundaries and visuals` |

修复项：
- **FIX-A**：`ledgerSnapshot()` 按每帧当前 `xs` 重算 bulk/solid/mass、`V_profile_change`、`V_error`；快照 `Object.freeze()`；删除末帧账本覆盖；`lambda` 来自配置。
- **FIX-B**：V11 严格单调误差断言并记录 L1/L2/L∞；V4 阈值 `L2<5e-4`；新增不收敛与非法误差负向测试。
- **FIX-C**：`wave_series/source_series` 严格递增；初始岸线参数有限性；波向最短角路径插值（350°↔10° 经 0°）；clamp 行为保持。
- **FIX-D**：`closed/flux/open` 三语义分离；`open` 用相邻内部面一侧外推并记录 `boundary_method`，不静默回退零通量。
- **FIX-E**：Blender 真正消费剖面 `xc/z`、侵蚀/沉积、时间、单位、来源与真实性；逐帧视口/渲染双通道显隐；保存后关闭重开验证通过。
- **FIX-F**：Three.js 波向箭头与波纹相位来自 `theta_wave_deg`，与 `Q_bulk` 箭头分离；剖面应用 `shoreline_shift_m`，显示缩放仅记录。
- **FIX-G**：V14 实际执行 Stage27 `generateCoastScene()` 并映射特征点，保护源文件 SHA，不传递 `GEOMETRY_VALIDATED`。
- **FIX-H**：前滨改为 `B/Wf` 坡度，水下/前滨/后滨连续；海平面只改变高程，不冒充真实 SLR 预测。
- **契约执行**：新增 `src/validation/contract.js`，逐帧执行 Schema 无法表达的跨字段规则。

回归结果：`node tests/run_all.mjs` 44/44 PASS；浏览器烟测 13/13 PASS；Blender 静态/实跑/重开/Cycles 10/10 PASS。证据：`outputs/test_log.json`、`outputs/contract_validation.json`、`evidence/viz_qa.json`、`evidence/blender_qa.json`。

## 2. FIX-02：V14 跨模块几何映射验证真实性修复

| 项目 | 值 |
|---|---|
| 任务 | `TASK-STAGE34-01-FIX-02` |
| 基线 HEAD | `d8263ccb74f11f11e709160ec8c93a6528365425`（本地/远程核验一致） |
| 修复提交 | `057243cecccf66772ae33a98fe6d07948acac8dc` |
| 分支 | `learning/terrain-foundation-09` |
| 提交信息 | `fix(stage34): make V14 geometry mapping falsifiable` |

修复项：
- **FIX-02-A**：删除 V14 恒真断言 `ok(... || true, ...)`；新增 `tests/v14_mapping.mjs` 统一可失败验证器，正向与负向共用。
- **FIX-02-B**：Stage27 接口只读实跑；明确 `x27` 沿岸、`y27` 横岸向陆、`y34` 沿岸、`xs34` 向海为正；映射 `y34=x27−min(x27)`、`xs34=mean(y27)−y27`（m→m）；原点由全量岸线最小 x 与 y 均值确定；特征点按沿岸排序每类中位点选取，并与 Stage34 目标几何基准逐点对照。
- **FIX-02-C**：新增 V14-N1…N6 负向测试（缺类别、轴交换、方向反转、尺度错误、原点偏移、类别错标），6/6 被同一验证器拒绝。
- **FIX-02-D**：新增机器可读证据 `evidence/v14_geometry_mapping_fix02.json` 与证据索引 `evidence/EVIDENCE_INDEX.md`。
- **FIX-02-E**：明确三层状态分离：Stage27 原始几何自身 PASS；Stage27→Stage34 映射一致性 PARTIAL；Stage34 过程模型 `P2_EMPIRICAL_PROCESS`；互不继承。
- **如实披露**：Stage27 shoreline 实际只有 `beach` 与 `rock_cliff` 两类，第三类不存在，未伪造；10 m/470 m 合成岸段与 100 m/4000 m 岸段不存在一一单元对应，V14 总状态保留 PARTIAL/OPEN_GAP。

回归结果：`node tests/run_all.mjs` 50 项 = 49 PASS + 1 PARTIAL + 0 FAIL + 0 NOT_RUN；FIX-01 全部测试保持 PASS；`run_example.mjs`、`run_visualization_example.mjs`、Blender 静态检查 PASS。证据：`outputs/fix02_regression.txt`、`outputs/test_log.json`、`evidence/v14_geometry_mapping_fix02.json`。

## 3. 修复后归档口径

- FIX-01 与 FIX-02 均为已审核历史修复，归档分支只保留记录，不重现执行、不修改统计。
- 两次修复均未修改 `main`、Stage26～33、Stage27 原始资产或历史 GAP；未把 V14 PARTIAL 写成 PASS，未升级真实性。
- Stage34 最终归档结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`。
