# STAGE 31 阶段报告：ERO-03 坡面重力再分配与休止角松弛

> 技术验收：**通过（2026-12-17）**；最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。
> 阶段状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档））**；分支 `learning/terrain-foundation-06`；基线 Stage30 归档 HEAD `e8a46fa46f863d105dab94d8ee3ae86402794953`。
> 真实性与物理验证状态：P1/P2 逐项分级；**物理模型验证未完成、真实参数未标定、多过程物理耦合未完成**，正式归档不构成物理或工程验证。阶段性质：数值技术实验。
> 审核修正：TASK-REVIEW-FIX-01～06 已完成；FIX-01～05 基线 HEAD `d43ebdd2…`，FIX-06 基线 HEAD `8032e97…`；修正前后对比见 `evidence/REVIEW_FIX_DIFF.md`，round2 冻结副本见 `evidence/pre_fix_baseline/round2/`。

## 1. 完成情况

| 任务 | 交付 | 状态 |
|---|---|---|
| TASK-01 基线/知识/契约 | Stage30 归档分支创建；Stage28 §2/§6 与 Stage29 契约复核；工具状态核验 | 完成 |
| TASK-02 休止角松弛 | `src/relaxation.js`；A-01～A-12 测试 | 完成 |
| TASK-03 扩散对照 | `src/diffusion.js`；B-01～B-07 测试 | 完成 |
| TASK-04 无限斜坡 FS | `src/infinite_slope.js`；C-01～C-08 测试 | 完成 |
| TASK-05 滑移—堆积 | `src/slide_deposit.js`；D-01～D-07 测试 | 完成 |
| TASK-06 同源数据 | `src/visualization_export.js`、`data/stage31_visualization_payload.json`、E-01～E-12 静态检查 | 完成（Three.js 几何投影已执行；WebGL/Blender 未运行） |
| TASK-07 文档收口 | 参数台账、GAP、证据索引、报告、自动化检查汇总 | 完成 |
| REVIEW-FIX-01 扩散量纲 | 通量×面长×dt；入流/出流分账 | 完成 |
| REVIEW-FIX-02 边界几何 | grid31 统一几何层；左右 dx/2、上下 dy/2；cell_centered/grid_nodes | 完成 |
| REVIEW-FIX-03 滑移输入验证 | 索引/比例/体积/卷吸负向验证；moved 累计量声明 | 完成 |
| REVIEW-FIX-04 数值验证 | +23 条独立解析/敏感性/负向用例 | 完成 |
| REVIEW-FIX-05 三维证据 | Three.js r160 几何投影页；环境阻碍如实标注 | 完成（非 WebGL） |
| REVIEW-FIX-06 最终修正 | 顺序边界上限、逐源账本、几何独立验证、实跑日志与哈希一致性 | 完成 |

## 2. 核心结果

- 测试：`node tests/run_all.mjs` → `validation/stage31_test_summary.json` **86/86 PASS**，0 FAIL（原 50 + FIX-01～05 新增 23 + FIX-06 新增 13）；日志 `logs/stage31_tests.log`。修正前后账本对比见 `evidence/REVIEW_FIX_DIFF.md`。
- 休止角松弛：封闭边界账本误差 `<1e-6 m³`；多邻居按来源上限缩放；开放边界 outflow 入账；NoData 隔离；同步/顺序差异记录。
- 扩散：线性/非线性均守恒；`dt>0.25·min(dx,dy)²/D` 被拒绝；近 Sc 截断计数写入账本。
- FS：干燥解析 `FS=tanφ/tanβ`；`β=φ,c=u=0 → FS=1`；孔压升高 FS 降低；非法输入全部拒绝；栅格零坡/NoData 返回 null。
- 滑移—堆积：`V0+Vin=remain+deposit+outflow+mobile` 闭合；负向 ledger 被拒绝；未实现卷吸时 `V_entrain=0`。
- 同源数据：payload 通过 E-01～E-12；`scientific_data_modified_by_display=false`。
- 审核修正要点：扩散开放边界从「面积乘子 m⁴」改为「通量×面长×dt=m³」并区分入流/出流；边界法向距离左右 dx/2、上下 dy/2，角点双独立面不重复扣减；滑移输入全面负向验证；新增 Three.js 几何投影三维页（8/8 一致性检查）。
- FIX-06 结果：顺序模式每笔转移用实时高程重算超限量与来源剩余，内部转移与开放边界流出共用 floor 与来源体积上限，同步公式未改（`RF6-SEQ-05` 对照）；滑移返回值新增 `sourceDetails[]`，多源区逐源剩余/输运/去向可分别核对；`RF6-GEO-01～06` 直接断言共享/外露面长（含输入、预期、实际、单位、容差），不依赖账本闭合。最终实跑 86/86 PASS；Three.js r160 渲染脚本退出码 0、8/8 检查 PASS，HTML/日志/payload 同源哈希一致（`412465db…`）。

## 3. 工具实际运行

| 工具 | 实际运行 | 证据 |
|---|---|---|
| Node v22.23.4 | 是 | `logs/stage31_tests.log`、validation JSON |
| 控制面几何独立验证 | 是（RF6-GEO-01～06） | `tests/test_review_fix.mjs`、`logs/stage31_tests.log` |
| Blender | 否（未安装） | `validation/stage31_cross_engine_report.json` |
| Three.js r160 | **几何投影已执行**（复用仓库内既有库） | `renders/stage31_terrain_3d.html`、`logs/stage31_render.log`、`scripts/render_stage31_svg.mjs` |
| Three.js WebGL / 浏览器 CLI | 否（无 headless WebGL） | `renders/README.md`（环境阻碍如实标注） |
| Landlab/Badlands/TRIGRS | 否 | `STAGE31_REFERENCES.md` |

未安装任何第三方包；Three.js 几何投影 ≠ WebGL/物理渲染；不把未运行工具写成对照完成。

## 4. 真实性分级（逐项）

| 项目 | 等级 | 边界 |
|---|---|---|
| 休止角松弛 | P1_KINEMATIC_MASS_TRANSFER | 非热侵蚀、非真实滑坡 |
| 线性扩散 | P2_EMPIRICAL_PROCESS | 长期平均近似 |
| 非线性扩散 | P2_SEMI_EMPIRICAL | 近 Sc 正则化，非物理求解器 |
| 无限斜坡 FS | P2_LIMIT_EQUILIBRIUM_CRITERION | 判据，不生成运动 |
| 滑移—堆积 | P2_KINEMATIC_MASS_TRANSFER | 非完整动力学 |
| 泥石流动力学 | NOT_IMPLEMENTED | 未实现 |

## 5. GAP 与保护

- GAP-194/197/198/199/200/214 全部保持 **OPEN**；GAP-208～214 与历史 GAP 未改。
- `main` 未修改；Stage26～30 未修改；Stage30 归档状态与验证证据未改。
- 未创建 Stage32；未新增科学内容到已归档阶段。
- 3 个用户 `.miora` 文件保持未跟踪（未提交）。

## 6. 未解决问题 / 下一步（不自动启动）

1. GAP-194：真实失稳/滑移模型的物理验证与现场对照。
2. GAP-197：Blender/Three.js 实渲染、相机/剖面/时间序列一致性。
3. GAP-198：参数标定与敏感性；当前均为合成参数。
4. GAP-199：Landlab/Badlands/TRIGRS 实际安装运行对照（需批准）。
5. GAP-200：自动验收嵌入真实性治理与外部审阅。
6. GAP-214：多过程耦合稳定性与边界通量入账。

## 7. 正式归档记录（2026-12-17）

- **技术验收通过**：最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。证据：`logs/stage31_tests.log`（86/86 PASS、0 FAIL）、`validation/stage31_test_summary.json`、`logs/stage31_render.log`（Three.js r160，8/8 CHECK PASS）、`renders/stage31_terrain_3d.html`、`data/stage31_visualization_payload.json`（同源 hash `412465db…`）。
- **正式归档完成**：归档日期 2026-12-17；归档前历史状态为「开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档）」。本次归档只同步阶段状态、全局索引、路线图与证据引用；不修改已验收算法、参数、数据契约、测试、历史日志与 GAP，不改变 TERR 统计口径。
- **物理模型验证状态**：未完成。已实现的是坡面扩散与休止角松弛（P1/P2 运动学/经验近似）、滑移—堆积运动学质量转移、无限斜坡安全系数判据；未完成完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际运行对照。归档不等于物理或工程验证。
- GAP-194/197/198/199/200/214 与 GAP-208～214 全部保持 OPEN；`main` 与 Stage26～30 未改；Stage32 未启动。归档完成后立即停止，等待用户审核。
