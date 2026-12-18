# Stage 33 · ERO-05 冰川运动与冰川侵蚀

> 分支：`learning/terrain-foundation-08-fix07`（FIX-07 收尾分支，基线 `3f52dc8`；主研究分支 `learning/terrain-foundation-08` 源于 Stage32 归档 `b4a9de7`）
> 阶段状态：**核心求解器 + M1–M5 教学模块已实现并通过自动化验证；FIX-02 数值/账本真实性、FIX-03 切线稳定性、FIX-04 完整 Jacobian 依赖范围、FIX-05 文档一致性/边界直接断言、FIX-06 SMB 梯度符号契约/显式源项数学口径、FIX-07 目录树修正/项目空间盘点与安全清理均已完成；等待独立审核；不归档、不启动 Stage34**
> 真实性等级：**P2_TEACHING_APPROXIMATION**（教学近似，未标定，未做物理验证，不宣称 `PHYSICS_VALIDATED`）。研究/设计文档保留 R0_RESEARCH 归属说明。
> 本阶段性质：可运行教学数据模型（1D SIA/Glen + SMB + 滑动 + 侵蚀 + 概念沉积账）；**不是**冰川外观 Demo、**不是**高阶冰流模型、**不是**工程/海平面预测。

## 1. 本轮交付范围

| 项目 | 本轮状态 |
|---|---|
| 科学研究（质量平衡/Glen/SIA/滑动/侵蚀/冰碛/地形响应/时间尺度） | 完成，见 `STAGE33_THEORY.md` |
| 模型路线 A/B/C 对比与推荐 | 完成，见 `STAGE33_ALGORITHMS.md`、`STAGE33_MODEL_DESIGN.md` |
| 工具与许可证核查（iSOSIA/GOSPL/Glimmer/Blender/Three.js 等） | 文档级核查完成；未安装、未运行、未集成，见 `STAGE33_TOOLS.md` |
| 数据契约（字段/单位/来源/边界/质量账本） | 设计完成，见 `STAGE33_DATA_CONTRACT.md` |
| 验证方案（13 项：V1、V2a、V2b、V3–V12） | 设计见 `STAGE33_VALIDATION_PLAN.md`；实现阶段共 42 项：**41 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN**（V12 恢复原始定义=Bueler 相似解/Glimmer 对照，本轮未运行、不计入 PASS）；静止解析解独立为 ANALYTIC-STEADY。真实记录见 `STAGE33_TEST_REPORT.md`、`outputs/test_log.json` |
| FIX-02 修正（A 时间步/动态稳定性、B 侵蚀 stride 账本、C V8 动态收敛、D V12 真实性、E 快照账本） | 已完成：非整除终止精确、逐子步稳定性重算/自适应、stride=1/2/4 四账本互核、V8 三组经验自收敛指标 4.22（非理论阶）、V12 NOT_RUN、逐帧账本一致 |
| FIX-03 修正（A 切线稳定性、B 指数范围、C 独立稳定性验证、D V8 解释、E 回归） | 已完成：割线→切线+离散 Jacobian 行和、经验性保守界限（非无条件稳定）、指数范围拒绝、6 组独立稳定性测试全 PASS、V8 4.22 标为经验自收敛指标 |
| FIX-04 修正（A 完整 Jacobian/B 判据审查/C 独立完整测试/D 时间步扫描/E 回归/F 文档） | 已完成：修正 FIX-03 漏掉的滑动链 i±2 五点依赖（共享 `applyBoundaryFlux` 统一边界）、完整扰动所有状态变量、判据明确定位为经验性保守策略（非严格充分）、独立完整 Jacobian 结构核对（i±2 非零/i±3 零、开边界边界行全零）、三场景×5 比例时间步扫描+小步长参考解（L2 单调、2×上限仍稳）、失稳负向对照；8 组新测试全 PASS |
| FIX-05 修正（A/B 文档与契约、C 边界直接断言、D SMB 显式源项、E 最终回归） | 已完成：43.6% 与扫描数字统一、边界函数 15 项直接断言、SMB β 对角源项纳入 `R_max`、当时 39 项回归 38 PASS / 1 NOT_RUN（FIX-06 最终状态见下行）；细节见 `STAGE33_GAP.md` §8 |
| FIX-06 最终交付摘要（A 符号契约、B 数学口径、C 上限冗余性、D 独立测试、E/F 回归） | 已完成：β 有限非负（0 合法，负数/NaN/Inf 拒绝），显式放大因子 `1+βdt` 更正为正反馈口径，`source_dt_cap=1/β` 保留为保守时间分辨率上限（默认 safety 冗余、高 safety 生效）；新增 3 组 FIX-06 测试共 43 项检查；42 项回归 41 PASS / 1 NOT_RUN；交接见 `STAGE33_FIX06_REVIEW_HANDOFF.md` |
| FIX-07 收尾（A 目录树修正/B 空间盘点/C 完整性回归/D 清理报告） | 已完成：README 目录树与实际逐项一致；工作区清理前 9.79 GB，安全删除 11 项可再生成缓存（10 浏览器临时 profile + 1 webpack 构建缓存），释放 1.10 GB（11.27%），清理后 8.69 GB；Git 完整性通过、误删跟踪文件 0；42 项回归 41 PASS / 1 NOT_RUN 与 FIX-06 一致；详见 `00_Overview/PROJECT_CLEANUP_REPORT.md` |
| 视觉方案（含"真实输出 vs 纯视觉表达"分离） | 设计完成，见 `STAGE33_MODEL_DESIGN.md` §7；本轮不制作正式动画 |
| 核心求解器（M1–M5） | **已实现**：`src/`（零依赖 Node ESM）；1D 求解器 + 独立 2D 方向函数；见 `STAGE33_IMPLEMENTATION.md` |
| 自动化测试 / 参数配置 / 示例输出 | **已实现**：`tests/`、`configs/`、`outputs/`；确定性双跑哈希一致 |
| 正式渲染器 / 影视成片 / 技术资产 | 本轮不创建（导出真实场/账本供后续 Blender/Three.js 表现层消费） |

## 2. 必读与顺序

1. `STAGE33_THEORY.md`：科学基线与适用边界。
2. `STAGE33_ALGORITHMS.md`：公式、单位、三条路线对比与推荐结论。
3. `STAGE33_MODEL_DESIGN.md`：推荐最小教学基准与四类过程的账本分离。
4. `STAGE33_DATA_CONTRACT.md`：字段、单位、参数台账、时间/边界、质量账本。
5. `STAGE33_VALIDATION_PLAN.md`：验证设计（研究阶段 PLANNED 清单）。
6. `STAGE33_IMPLEMENTATION.md` / `STAGE33_TEST_REPORT.md`：**实现说明与真实测试结果**（本阶段新增）。
7. `STAGE33_TOOLS.md` / `STAGE33_REFERENCES.md` / `STAGE33_GAP.md`：工具、文献、缺口。

复现：`node tests/run_all.mjs`（全量验证）；`node scripts/run_example.mjs`（全模块示例）。见 `STAGE33_IMPLEMENTATION.md` §6。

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
├─ STAGE33_GAP.md
├─ STAGE33_IMPLEMENTATION.md / STAGE33_TEST_REPORT.md   ← 本阶段新增
├─ STAGE33_FIX06_REVIEW_HANDOFF.md                      ← FIX-06 交接（数学口径修正）
├─ package.json                                        ← 零依赖 ESM
├─ src/           (config.mjs, grid.mjs, solver.mjs, physics/{glen,sliding,stability,erosion,smb}.mjs, ledger/{ice,sediment}_ledger.mjs)
├─ tests/         (helpers.mjs, v1_v8_core.mjs, m2_m5_processes.mjs,
│                 fix02_stability_timestep.mjs, fix02_ledger_series.mjs,
│                 fix03_stability.mjs, fix04_jacobian.mjs,
│                 fix04_timestep_scan.mjs, fix05_boundary.mjs,
│                 fix05_smb_source.mjs, fix06_smb_contract.mjs, run_all.mjs)
├─ configs/       (example_m1_core.json, example_full.json)
├─ scripts/       (run_example.mjs)
└─ outputs/       (test_log.json, test_summary.md, example_m1_core/, example_full/)
```

## 6. 完成与停止条件

- 1D SIA/Glen 核心、SMB、滑动、侵蚀、概念沉积账本全部实现；四账本闭合可查；1D/2D 通量方向正确；非整除终止精确、完整离散 Jacobian（滑动五点 i±2）稳定性 + 共享边界 + 自适应子步、stride 四账本互核、V8 三组经验自收敛指标 4.22（非理论阶）、时间序列账本逐帧一致；FIX-06 完成 β 有限非负契约与正反馈放大因子口径更正；最终共 42 项中 41 PASS / 0 FAIL / 0 PARTIAL / 1 NOT_RUN（V12 按原始定义未运行）；示例确定性可复现。
- 稳定性判据明确定位为**经验性保守步长控制策略**：`dt≤min(safety·2/R_max, source_dt_cap)`；`source_dt_cap=1/β` 仅为显式源项保守时间分辨率上限，β>0 时 `1+βdt>1` 是正反馈增长，不称防振荡或无条件稳定。非对称 Jacobian/复特征值可能、min 分支与边界耦合下非严格充分，适用范围由独立完整 Jacobian 与时间步扫描实证。
- 未实现/未运行：V12 原始定义（Bueler 相似解/Glimmer 独立对照，NOT_RUN）、严格全局稳定性证明、完整二维 SIA 求解器（仅方向函数）、真实沉积动力学、参数标定、高阶冰流、真实数据对照。
- 提交并推送后**立即停止，等待独立审核**。本轮完成 ≠ Stage33 技术验收通过、≠冰川物理被验证、≠获得启动 Stage34 或归档 Stage33 的授权。所有历史 GAP 保持 OPEN。
