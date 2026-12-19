# Stage 33 · ERO-05 冰川运动与冰川侵蚀

> 分支：`learning/terrain-foundation-08`（Stage33 正式归档分支；源于 Stage32 归档 `b4a9de7`；归档前基线 `0c5c3088e338d8363bb68dfd2976f97c917d590b`，即已审核的最终验收准备 HEAD；前序分支 `learning/terrain-foundation-08-final-acceptance-prep`、`…v12-m6-fix05-final`、`…fix04-final`、`…fix03-final`、`…fix02`、`…fix01`、`…m6-01`）
> 阶段状态：**已通过正式验收并正式归档（归档日期 2026-12-19；正式验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`）**。核心求解器 + M1–M5 教学模块已实现并通过自动化验证；M1–M5 的 FIX-02～FIX-07 已完成；V12-BUELER-1D PASS、V12-CISM NOT_RUN、原始 V12 NOT_RUN；M6 真实数据动态可视化原型完成，M6 FIX-01～FIX-05 校验加固完成；TASK-STAGE33-04 整体最终验收准备完成。归档不等于完成真实冰川预测/标定/CISM 对照/Blender 实际导入/Cycles 渲染/外部科学专家审阅；所有历史 GAP 保持 OPEN；不启动 Stage34。
> 真实性等级：**P2_TEACHING_APPROXIMATION**（教学近似，未标定，未做物理验证，不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）。研究/设计文档保留 R0_RESEARCH 归属说明。
> 本阶段性质：可运行教学数据模型（1D SIA/Glen + SMB + 滑动 + 侵蚀 + 概念沉积账）；**不是**冰川外观 Demo、**不是**高阶冰流模型、**不是**工程/海平面预测。

## 1. 本轮交付范围

| 项目 | 本轮状态 |
|---|---|
| 科学研究（质量平衡/Glen/SIA/滑动/侵蚀/冰碛/地形响应/时间尺度） | 完成，见 `STAGE33_THEORY.md` |
| 模型路线 A/B/C 对比与推荐 | 完成，见 `STAGE33_ALGORITHMS.md`、`STAGE33_MODEL_DESIGN.md` |
| 工具与许可证核查（iSOSIA/GOSPL/Glimmer/Blender/Three.js 等） | 文档级核查完成；CISM/Glimmer 与 Blender 未安装、未运行；Three.js r160.1 已本地 vendored 用于 M6  viewer，见 `STAGE33_TOOLS.md`、`STAGE33_M6_VISUALIZATION.md` |
| 数据契约（字段/单位/来源/边界/质量账本） | 求解器契约见 `STAGE33_DATA_CONTRACT.md`；M6 表现层契约见 `STAGE33_VISUALIZATION_DATA_CONTRACT.md` |
| 验证方案（13 项：V1、V2a、V2b、V3–V12） | 设计见 `STAGE33_VALIDATION_PLAN.md`；FIX-05 后全量 64 项：**61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**（NOT_RUN：原始 V12 占位、`V12-CISM`、Blender 实际导入）。原始 V12 占位保持 NOT_RUN；拆分后 `V12-BUELER-1D` 32 项 PASS，`V12-CISM` NOT_RUN；静止解析解独立为 ANALYTIC-STEADY。真实记录见 `STAGE33_TEST_REPORT.md`、`outputs/test_log.json` |
| V12 独立解析验证 | `V12-BUELER-1D` PASS：Bueler 2005 Result 2 一维等温 SIA 相似解、SI 单位、三网格误差、冰缘钉扎误差主导、体积闭合；报告 `STAGE33_V12_BUELER_VALIDATION.md`。`V12-CISM` NOT_RUN：可行性调研 `STAGE33_V12_CISM_RESEARCH.md` |
| FIX-02 修正（A 时间步/动态稳定性、B 侵蚀 stride 账本、C V8 动态收敛、D V12 真实性、E 快照账本） | 已完成：非整除终止精确、逐子步稳定性重算/自适应、stride=1/2/4 四账本互核、V8 三组经验自收敛指标 4.22（非理论阶）、V12 NOT_RUN、逐帧账本一致 |
| FIX-03 修正（A 切线稳定性、B 指数范围、C 独立稳定性验证、D V8 解释、E 回归） | 已完成：割线→切线+离散 Jacobian 行和、经验性保守界限（非无条件稳定）、指数范围拒绝、6 组独立稳定性测试全 PASS、V8 4.22 标为经验自收敛指标 |
| FIX-04 修正（A 完整 Jacobian/B 判据审查/C 独立完整测试/D 时间步扫描/E 回归/F 文档） | 已完成：修正 FIX-03 漏掉的滑动链 i±2 五点依赖（共享 `applyBoundaryFlux` 统一边界）、完整扰动所有状态变量、判据明确定位为经验性保守策略（非严格充分）、独立完整 Jacobian 结构核对（i±2 非零/i±3 零、开边界边界行全零）、三场景×5 比例时间步扫描+小步长参考解（L2 单调、2×上限仍稳）、失稳负向对照；8 组新测试全 PASS |
| FIX-05 修正（A/B 文档与契约、C 边界直接断言、D SMB 显式源项、E 最终回归） | 已完成：43.6% 与扫描数字统一、边界函数 15 项直接断言、SMB β 对角源项纳入 `R_max`、当时 39 项回归 38 PASS / 1 NOT_RUN（FIX-06 最终状态见下行）；细节见 `STAGE33_GAP.md` §8 |
| FIX-06 最终交付摘要（A 符号契约、B 数学口径、C 上限冗余性、D 独立测试、E/F 回归） | 已完成：β 有限非负（0 合法，负数/NaN/Inf 拒绝），显式放大因子 `1+βdt` 更正为正反馈口径，`source_dt_cap=1/β` 保留为保守时间分辨率上限（默认 safety 冗余、高 safety 生效）；新增 3 组 FIX-06 测试共 43 项检查；42 项回归 41 PASS / 1 NOT_RUN；交接见 `STAGE33_FIX06_REVIEW_HANDOFF.md` |
| FIX-07 收尾（A 目录树修正/B 空间盘点/C 完整性回归/D 清理报告） | 已完成：README 目录树与实际逐项一致；工作区清理前 9.79 GB，安全删除 11 项可再生成缓存（10 浏览器临时 profile + 1 webpack 构建缓存），释放 1.10 GB（11.27%），清理后 8.69 GB；Git 完整性通过、误删跟踪文件 0；42 项回归 41 PASS / 1 NOT_RUN 与 FIX-06 一致；详见 `00_Overview/PROJECT_CLEANUP_REPORT.md` |
| 视觉方案（含"真实输出 vs 纯视觉表达"分离） | 设计完成，见 `STAGE33_MODEL_DESIGN.md` §7；M6 为数据驱动原型，**不是正式动画/宣传片** |
| M6 动态可视化 | **已实现**：60 帧真实数据、Three.js 本地 viewer、Blender 数据接口、20/20 浏览器烟测、截图与帧步进 MP4；见 `STAGE33_M6_VISUALIZATION.md` |
| M6 FIX-01 定点修复 | **已完成**：Schema 真实验证器、严格导出/来源标记、M6 负向测试、Blender 逐帧网格与元数据、全局状态一致性；详见 `STAGE33_FIX01_REPORT.md` |
| M6 FIX-02 定点修复 | **已完成**：JS/Python 双端通道身份与来源契约闭环、唯一身份源、共享 fixture、21 类双端负向 + 3 组正向测试；Blender 实际导入仍 NOT_RUN；详见 `STAGE33_FIX02_REPORT.md` |
| M6 FIX-03-final 定点修复 | **已完成**：Python 异常安全、13 通道逐通道来源策略、六项时间元数据严格校验、13 类新增共享负向 fixture、32 类畸形/类型边界双端一致；Blender 实际导入与 Cycles 仍 NOT_RUN；详见 `STAGE33_FIX03_REPORT.md` |
| M6 FIX-04-final 定点修复 | **已完成**：Python 与 Schema 必需字段/类型/范围/额外字段逐项对齐、超大整数 OverflowError 修复、cell/face/scalar/categories 布局由唯一身份文件派生；12 类新增共享 fixture + 16 类数值/布局边界双端一致；Blender 实际导入与 Cycles 仍 NOT_RUN；详见 `STAGE33_FIX04_REPORT.md` |
| M6 FIX-05-final 定点修复 | **已完成**：Python `_check_int()` 对齐 JS 有限 Number 整数边界（拒超大整数，不引入 2^53 限制）；4 类新增共享 fixture + 15 项整数字段边界双端一致；Blender 实际导入与 Cycles 仍 NOT_RUN；详见 `STAGE33_FIX05_REPORT.md` |
| TASK-STAGE33-04 最终验收准备 | **已完成**：全量盘点 + 统一验收矩阵 + 开放项分类 + 真实性/科学表述审计 + 5 入口真实复跑 + 文档一致性修订；矩阵 `STAGE33_FINAL_ACCEPTANCE_MATRIX.md`、开放项 `STAGE33_FINAL_OPEN_ITEMS.md`、建议 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`；建议 `READY_WITH_DISCLOSED_LIMITATIONS`（非归档批准） |
| 核心求解器（M1–M5） | **已实现**：`src/`（零依赖 Node ESM）；1D 求解器 + 独立 2D 方向函数；见 `STAGE33_IMPLEMENTATION.md` |
| 自动化测试 / 参数配置 / 示例输出 | **已实现**：`tests/`、`configs/`、`outputs/`；确定性双跑哈希一致 |
| 正式渲染器 / 影视成片 / 技术资产 | 本轮不创建（导出真实场/账本供后续 Blender/Three.js 表现层消费） |

## 2. 必读与顺序

1. `STAGE33_THEORY.md`：科学基线与适用边界。
2. `STAGE33_ALGORITHMS.md`：公式、单位、三条路线对比与推荐结论。
3. `STAGE33_MODEL_DESIGN.md`：推荐最小教学基准与四类过程的账本分离。
4. `STAGE33_DATA_CONTRACT.md`：字段、单位、参数台账、时间/边界、质量账本。
5. `STAGE33_VALIDATION_PLAN.md`：验证设计（研究阶段 PLANNED 清单）。
6. `STAGE33_IMPLEMENTATION.md` / `STAGE33_TEST_REPORT.md`：实现说明与真实测试结果。
7. `STAGE33_V12_BUELER_VALIDATION.md` / `STAGE33_V12_CISM_RESEARCH.md`：V12 拆分验证与独立模型调研。
8. `STAGE33_VISUALIZATION_DATA_CONTRACT.md` / `STAGE33_M6_VISUALIZATION.md`：M6 表现层契约、运行与证据。
9. `STAGE33_FIX01_REPORT.md` / `STAGE33_FIX02_REPORT.md` / `STAGE33_FIX03_REPORT.md` / `STAGE33_FIX04_REPORT.md` / `STAGE33_FIX05_REPORT.md`：独立审核后定点修复报告（根因、改动、测试、未运行项、保护核对）。
10. `STAGE33_TOOLS.md` / `STAGE33_REFERENCES.md` / `STAGE33_GAP.md`：工具、文献、缺口。

复现：

```bash
node tests/run_all.mjs            # 全量验证：64 项
node tests/m6_visualization.mjs   # M6 数据契约专项
node tests/blender_static.mjs     # Blender 静态/数据校验（实际导入另需 Blender）
node tests/m6_dual_validation.mjs # JS/Python 双端一致性与负向校验
node scripts/run_example.mjs      # 全模块示例
node scripts/run_m6_demo.mjs      # M6 真实 60 帧数据
node tests/m6_viewer_smoke.mjs    # 浏览器烟测 + 截图 + MP4
```

`tests/m6_viewer_smoke.mjs` 使用本机 Chrome/Edge 与仓库内已有 `artifacts/TC-001` 依赖；可用 `CHROME_PATH` 指定浏览器。见 `STAGE33_M6_VISUALIZATION.md`。

上游依据（只读，未修改）：`experiments/TerrainFoundation03/STAGE28_CURRICULUM.md` ERO-05、`STAGE28_ROADMAP.md` Stage 33、`STAGE28_ALGORITHMS.md` §7、`STAGE28_REFERENCES.md` R-14/R-15。

## 3. 推荐结论（摘要）

- **推荐路线 C**：SIA 冰流 + 简化底部滑动 + 独立经验侵蚀/沉积参数化；但必须分阶段实现与验证，先验证 SIA+Glen 核心（路线 A 的可解析部分），再叠加滑动，最后叠加侵蚀与冰碛账本。
- **路线 B（功率律侵蚀 + 独立冰体运动学）** 仅可作为视觉/对照原型，**不得**作为物理主方案：独立运动学无法建立冰体积账本，也无法区分冰面下降与基岩侵蚀。
- 四条必须分离的量：①冰体运动与冰厚演化；②基岩侵蚀（床面下切）；③碎屑搬运；④冰碛/冰缘沉积。**冰体表面下降 ≠ 基岩侵蚀**。
- 不宣称 SIA 是高阶冰流模型；不宣称经验侵蚀参数是普适物理定律；不把 U 形谷模板称为冰川侵蚀模拟；不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 4. 保护核对（本轮）

- `main` HEAD `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`：未修改、未提交。
- Stage26～32 归档目录：未修改（本轮新增文件仅位于 `experiments/TerrainFoundation08/`）。
- Stage28 课程/研究文档：只读引用，未修改。
- 所有历史 GAP（含 GAP-196/197/198/199/214）：保持 OPEN，未关闭/合并/重编号。
- 未复制 iSOSIA、GOSPL 或其他项目的源码；工具核查仅为文档级事实核对。

## 5. 目录

```text
experiments/TerrainFoundation08/
├─ 00_Overview/     (PROJECT_CLEANUP_REPORT.md + _cleanup_*.tsv 证据)
├─ README.md / STAGE33_THEORY.md / STAGE33_ALGORITHMS.md
├─ STAGE33_TOOLS.md / STAGE33_REFERENCES.md / STAGE33_MODEL_DESIGN.md
├─ STAGE33_DATA_CONTRACT.md / STAGE33_VALIDATION_PLAN.md
├─ STAGE33_VISUALIZATION_DATA_CONTRACT.md / STAGE33_M6_VISUALIZATION.md  ← M6 新增
├─ STAGE33_FIX01_REPORT.md ～ STAGE33_FIX05_REPORT.md                   ← M6 修复报告
├─ STAGE33_V12_BUELER_VALIDATION.md / STAGE33_V12_CISM_RESEARCH.md      ← V12 新增
├─ STAGE33_GAP.md
├─ STAGE33_FINAL_ACCEPTANCE_MATRIX.md / STAGE33_FINAL_OPEN_ITEMS.md      ← 最终验收准备
├─ STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md                               ← 最终验收建议
├─ STAGE33_IMPLEMENTATION.md / STAGE33_TEST_REPORT.md
├─ STAGE33_FIX06_REVIEW_HANDOFF.md                      ← FIX-06 交接（数学口径修正）
├─ package.json                                        ← 零依赖 ESM
├─ src/           (config.mjs, grid.mjs, solver.mjs, physics/{glen,sliding,stability,erosion,smb,bueler}.mjs, ledger/{ice,sediment}_ledger.mjs)
├─ tests/         (helpers.mjs, v1_v8_core.mjs, m2_m5_processes.mjs,
│                 fix02_stability_timestep.mjs, fix02_ledger_series.mjs,
│                 fix03_stability.mjs, fix04_jacobian.mjs,
│                 fix04_timestep_scan.mjs, fix05_boundary.mjs,
│                 fix05_smb_source.mjs, fix06_smb_contract.mjs,
│                 v12_bueler_similarity.mjs, m6_visualization.mjs,
│                 blender_static.mjs, m6_dual_validation.mjs,
│                 generate_m6_fixtures.mjs, fixtures/m6_validation/,
│                 m6_viewer_smoke.mjs, run_all.mjs)
├─ configs/       (example_m1_core.json, example_full.json, example_m6_demo.json)
├─ scripts/       (run_example.mjs, run_m6_demo.mjs)
├─ visualization/ (schema/{VISUALIZATION_SCHEMA.json,schema_validator.mjs,
│                 CHANNEL_IDENTITY.json,channel_identity.mjs},
│                 exporters/export_visualization.mjs,
│                 blender/import_glacier.py,
│                 viewer/{index.html,app.js,vendor/three.module.js})
└─ outputs/       (test_log.json, test_summary.md, m6_test_log.json,
                  blender_static_log.json, m6_dual_validation_log.json,
                  example_m1_core/, example_full/,
                  visualization/{m6_demo_simulation.json,m6_demo_visualization.json,
                  viewer_evidence/})
```

## 6. 正式归档记录（TASK-STAGE33-05）

> 本节记录正式归档事件，与 §7「完成与停止条件」的历史交付口径区分；归档日期 2026-12-19。

- 正式验收结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；真实性：**P2_TEACHING_APPROXIMATION**（不升级为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）。
- 归档分支：`learning/terrain-foundation-08`（Stage33 主研究分支，延续 Stage30–32 归档分支命名惯例；该分支原 HEAD `65acd95` 为归档前基线 `0c5c308` 的直系祖先，以 `--ff-only` 快进纳入全部已审核历史，未覆盖/强推/改写提交）。
- 归档前基线：`0c5c3088e338d8363bb68dfd2976f97c917d590b`（最终验收准备 HEAD，含 FIX-01 Git 交付记录校正）。
- 归档提交：`aa18371ac9c8e5e337bd9c74988d6278c521f034` — `docs(stage33): formally archive ERO-05 glacier dynamics`（本归档任务第一次提交；回填提交为分支最终 HEAD，自身 SHA 不预写，以远程分支 ref 的 `git rev-parse` 为唯一判定依据）。
- 沿用已审核证据（**非本归档任务重跑**）：全量 64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN；V12-BUELER-1D 32/32 PASS；V12-CISM / 原始 V12 / Blender 实际导入 NOT_RUN；M6 9 组 PASS、双端 8 组 PASS、Blender 静态/数据 2 PASS + 1 NOT_RUN、Three.js 浏览器烟测 20/20 PASS；M6 载荷 SHA `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`。
- 历史 GAP 全部保持 OPEN；未关闭/合并/重编号；开放项见 `STAGE33_FINAL_OPEN_ITEMS.md`（无 BLOCKER、NON_BLOCKING 与 FUTURE_LEARNING 分类；Cycles 归 FUTURE_LEARNING）。
- 保护核验：`main` `2e090561…`、Stage26–32 归档与 Stage28 原始文档未改；M1–M5 核心方程/数值、V12 数值、M6 契约/Schema/双端校验器未改；未删测试/降断言/改统计；未安装 CISM/Blender；未启动 Stage34。

## 7. 完成与停止条件

- 1D SIA/Glen 核心、SMB、滑动、侵蚀、概念沉积账本全部实现；四账本闭合可查；1D/2D 通量方向正确；非整除终止精确、完整离散 Jacobian（滑动五点 i±2）稳定性 + 共享边界 + 自适应子步、stride 四账本互核、V8 三组经验自收敛指标 4.22（非理论阶）、时间序列账本逐帧一致；FIX-06 完成 β 有限非负契约与正反馈放大因子口径更正；V12-BUELER-1D 32 项 PASS，V12-CISM 与原始 V12 占位 NOT_RUN；M6 可视化与浏览器烟测完成；M6 FIX-01 消除静默补零与契约冲突，FIX-02 锁定 JS/Python 双端通道身份、来源、时间与插值校验，FIX-03-final 加固 Python 异常安全、逐通道来源策略与时间元数据并新增 13 类共享负向样本，FIX-04-final 对齐 Python/Schema 契约、修复超大整数异常并将布局统一到唯一身份源，FIX-05-final 对齐整数字段 JS/Python 有限 Number 边界并新增 4 类超大整数样本，Blender 实际导入仍 NOT_RUN；最终全量 64 项中 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN；示例确定性可复现，M6 载荷 SHA `dd1a32a9…`。
- 稳定性判据明确定位为**经验性保守步长控制策略**：`dt≤min(safety·2/R_max, source_dt_cap)`；`source_dt_cap=1/β` 仅为显式源项保守时间分辨率上限，β>0 时 `1+βdt>1` 是正反馈增长，不称防振荡或无条件稳定。非对称 Jacobian/复特征值可能、min 分支与边界耦合下非严格充分，适用范围由独立完整 Jacobian 与时间步扫描实证。
- 未实现/未运行：原始 V12 整体定义（Bueler/Glimmer 完整对照，NOT_RUN；Bueler 子项已单独 PASS）、CISM/Glimmer 独立模型（NOT_RUN）、Blender 实渲染、严格全局稳定性证明、完整二维 SIA 求解器（仅方向函数）、真实沉积动力学、参数标定、高阶冰流、真实冰川数据对照。
- 提交并推送后**立即停止，等待独立审核**。本条为历史交付口径（TASK-STAGE33-04 及之前）；Stage33 已由 TASK-STAGE33-05 完成正式归档，见 §6。归档 ≠ 冰川物理被验证、≠ 获得启动 Stage34 的授权。所有历史 GAP 保持 OPEN。
