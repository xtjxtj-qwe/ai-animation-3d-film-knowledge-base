# Stage33 · ERO-05 整体最终验收矩阵

> 任务：`TASK-STAGE33-04`（整体最终验收准备与证据审计）｜阶段：Stage 33 / ERO-05｜阶段状态：**开发中 / 最终验收准备**
> 真实性：**P2_TEACHING_APPROXIMATION**（教学近似，未标定、未做真实冰川数据验证，不是 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）
> 基线分支 `learning/terrain-foundation-08-v12-m6-fix05-final` @ `905cfc2ca30657ccadf21e08e713b97f02127d93`；本轮工作分支 `learning/terrain-foundation-08-final-acceptance-prep`
> 本轮全量回归：`node tests/run_all.mjs` 于 `2026-12-19T08:24:41.015Z` 真实执行 → **64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN**；日志 `outputs/test_log.json`、`outputs/test_summary.md`

## 0. 证据层级与状态定义（不可互相替代）

本矩阵严格区分六种证据层级。低层级证据不得替代高层级证据：

| 层级 | 代码 | 含义 | 可证明 | 不可证明 |
|---|---|---|---|---|
| L1 | 代码存在 | 源文件/脚本存在于仓库 | 功能被实现 | 能否运行、结果对错 |
| L2 | 静态检查通过 | 编译/语法/结构检查 | 无明显语法/结构错误 | 运行时正确、物理正确 |
| L3 | 自动化测试通过 | 本轮真实执行的断言 | 声明口径下行为一致 | 独立可信、真实物理 |
| L4 | 独立数值验证通过 | 解析解/独立实现交叉对照 | 方程实现在声明假设下正确 | 真实冰川过程、未列假设 |
| L5 | 实际软件环境验证通过 | 在目标软件（Blender/CISM）实跑 | 工具链真实可用 | 物理真实性 |
| L6 | 真实数据验证通过 | 真实冰川数据标定/同化/对照 | 对真实世界有预测能力 | — |

状态取值：`PASS`（明确可追溯证据）/ `PARTIAL`（完成一部分且有明确缺口）/ `NOT_RUN`（未实际执行）/ `NOT_APPLICABLE`（当前阶段不适用，给理由）/ `OPEN_GAP`（存在未解决的明确问题）。本轮不把未通过项统一归入 PARTIAL。

---

## 1. 研究设计与理论依据

| 编号 | 项目 | 状态 | 证据层级 | 证据路径 / 章节 | 局限与说明 |
|---|---|---|---|---|---|
| D-01 | 科学基线（质量平衡/Glen/SIA/滑动/侵蚀/冰碛/地形响应/时间尺度） | PASS | L1 | `STAGE33_THEORY.md` | R0_RESEARCH 归属说明；教学近似 |
| D-02 | A/B/C 三路线对比与推荐结论 | PASS | L1 | `STAGE33_ALGORITHMS.md`、`STAGE33_MODEL_DESIGN.md` | 路线 C 为推荐：SIA + 简化滑动 + 经验侵蚀/沉积 |
| D-03 | 研究路线未混淆审查 | PASS | L1 | §4 红线：`README.md` §3、`STAGE33_THEORY.md` | 明确区分教学近似 vs 真实数值模型、经验参数化 vs 已标定模型、机制演示 vs 独立验证预测、真实求解器输出 vs 人工可视化数据 |
| D-04 | 数据契约（求解器字段/单位/来源/账本） | PASS | L1 | `STAGE33_DATA_CONTRACT.md` | SI 单位，参数标 `calibrated=false` |
| D-05 | 验证方案（13 项 PLANNED 设计） | PASS | L1 | `STAGE33_VALIDATION_PLAN.md` | 研究阶段设计文档，状态仍 PLANNED；实测结果见 §3 |
| D-06 | 工具与许可证文档级核查 | PARTIAL | L1 | `STAGE33_TOOLS.md` | 文档级完成；CISM/Glimmer/Blender 未安装未运行（见 D-07） |
| D-07 | 工具真实环境集成 | NOT_RUN | L5 | `STAGE33_TOOLS.md`、`STAGE33_V12_CISM_RESEARCH.md` | goSPL/Glimmer/iSOSIA/CISM/Blender 未安装；不属当前教学近似交付阻塞 |

---

## 2. M1–M5 模型实现

入口函数与字段单位取自 `src/` 实际源码，测试状态取自本轮 `outputs/test_log.json`。

| 模块 | 内容 | 实现文件 | 主要入口函数 | 测试 / 证据 | 状态 | 当前限制 / GAP |
|---|---|---|---|---|---|---|
| M1 | Glen 流律 + SIA 1D 核心、守恒面通量、边界、夹零、完整 Jacobian 稳定性 | `src/physics/glen.mjs`、`src/physics/stability.mjs`、`src/grid.mjs`、`src/solver.mjs` | `glenCoefficient`、`qDefFace`、`qDefVector2D`、`maxStableDt`、`fullJacobian`、`jacobianStability`、`Glacier1D`、`applyBoundaryFlux` | V1/V2a/V2b/V3-1D/V4/V6/V7/V8 + A-TIMESTEP/A-STABILITY + FIX03-*/FIX04-*，本轮全 PASS；SI 单位 m/s、m²/s、Pa | PASS（L3） | 仅 1D 求解器 + 独立 2D 方向函数；完整 2D SIA 未实现；稳定性为经验性保守策略非严格证明（GAP-214/192） |
| M2 | SMB（ELA/常数）、积累/消融分项、底融单列、冰量账 | `src/physics/smb.mjs`、`src/ledger/ice_ledger.mjs` | `computeSMB`、`smbSign`、`smbSourceDerivative`、`smbSourceDtLimit`、`createIceLedger`、`accumulateIce` | V5、M2-LEDGER、FIX05-SMB-*、FIX06-SMB-* 全 PASS；SMB 单位 m/s | PASS（L3） | β 为教学参数，未标定（GAP-198） |
| M3 | Weertman 简化滑动、标量/向量分离、独立 2D 方向函数 | `src/physics/sliding.mjs` | `slidingAtCenter`、`slidingVector2D`、`qSlideFaceFromCenters`、`downslopeUnitVector2D` | M3-SLIDE 12 项 PASS；u_b m/s、q_slide m²/s | PASS（L3） | N≤0 拒绝/截断策略；无真实滑动数据标定 |
| M4 | 经验基岩侵蚀 `Ė=K_g·|u_b|^p_e`、基底独立更新、磨蚀/拔蚀标签、stride 累计 | `src/physics/erosion.mjs`、`src/ledger/sediment_ledger.mjs` | `erosionRate`、`splitByMechanism`、`createErosionLedger` | V9、M4-DISTINCT、B-STRIDE 全 PASS；Ė 单位 m/s | PASS（L3） | 经验参数跨 3–4 数量级未标定，不宣称普适定律（GAP-198/196） |
| M5 | 碎屑产生—搬运—沉积—输出概念账 | `src/ledger/sediment_ledger.mjs` | `createSedimentLedger`、`transferSediment`、`finalizeSediment` | V10、B-STRIDE、E-SNAPSHOT 全 PASS；体积 m³ | PASS（L3） | 概念账本，非真实沉积动力学/粒径分选（GAP-198） |

四账本分离核验：冰体积残差 `-1.746e-10 m³`（FIX-06 重跑）、侵蚀 `4.44e-15 m³`、碎屑 `0 m³`、夹零单列诊断。证据 `outputs/example_full/simulation_result.json`、`STAGE33_TEST_REPORT.md` §4。`surface=bed+H` 与 `dH/dt=-div(q)+SMB-basal_melt` 口径见 `STAGE33_IMPLEMENTATION.md` §3。

---

## 3. V1–V12 数值与物理验证

| 编号 | 验证目标 | 测试文件 / 入口 | 本轮状态 | 关键指标 | 独立验证意义 | 局限 | 阻止最终验收？ |
|---|---|---|---|---|---|---|---|
| V1 | Glen 流律量纲与极限 | `tests/v1_v8_core.mjs` | PASS（6） | n=1 比例=2.0；三极限 q=0 | 量纲/极限 | 非物理数据 | 否 |
| V2a | 平坦冰面静止基准 | 同上 | PASS（4） | ΔH_max=0；残差<1e-6 | 真正静止基准 | 与 V2b 严格区分 | 否 |
| V2b | 对称穹顶演化 | 同上 | PASS（4） | 对称误差=0；V_end=255750 m³ | 对称性/账本 | 不要求 H 不变 | 否 |
| V3-1D | 1D 通量方向 | 同上 | PASS（6） | 正坡 q=-2.85e-8 / 反坡 +2.85e-8 | 符号 | 仅 1D（2D 方向函数另测） | 否 |
| V4 | 冰体积守恒 | 同上 | PASS（2） | 相对残差=0 | 封闭账本 | 封闭边界零 SMB | 否 |
| V5 | SMB 符号 | 同上 | PASS（3） | 高处正/ELA≈0/低处负 | 符号 | 教学 ELA | 否 |
| V6 | 无冰区与边界 | 同上 | PASS（3） | 无冰单元 17；q=0；账本闭合 | 边界 | 1D 等距 | 否 |
| V7 | 冰厚非负 | 同上 | PASS（4） | 夹零 5 次；H≥0 | 数值稳健 | 夹零为诊断非物理源 | 否 |
| V8 | 动态收敛 | 同上 | PASS（7） | 三组 21/41/81；L2 0.02007→0.001076；经验自收敛指标 **4.22** | 经验自收敛 | **非理论阶**；最细网格仍有误差 | 否（已披露） |
| ANALYTIC-STEADY | 静止解析解（原 V12 改名，独立项） | 同上 | PASS（1） | 相对 L2 误差=0 | 解析对照 | **非 Bueler 相似解** | 否 |
| V9 | 侵蚀量纲与非负 | `tests/m2_m5_processes.mjs` | PASS（5） | u_b=0⇒E=0 | 量纲 | 经验公式 | 否 |
| V10 | 碎屑/沉积账本 | 同上 | PASS（4） | produced=Δtransit+deposited+exported | 账本闭合 | 概念账 | 否 |
| V11 | 非法参数与边界负向 | 同上 | PASS（13） | 含指数范围拒绝 | 负向稳健 | — | 否 |
| A-TIMESTEP | 非整除终止时间 | `tests/fix02_stability_timestep.mjs` | PASS（5） | t=500、2 步、积累 550 m³ | 时间精度 | — | 否 |
| A-STABILITY | 动态稳定性 | 同上 | PASS（9） | 初限 8.607 s；11 子步；max 比 1.00 | 完整 Jacobian 后保守 | 经验性保守策略 | 否 |
| B-STRIDE | 侵蚀 stride=1/2/4 | `tests/fix02_ledger_series.mjs` | PASS（21） | 相对差 1.39e-7；四账本互核 | 时间步一致 | — | 否 |
| E-SNAPSHOT | 时间序列账本 | 同上 | PASS（13） | 逐帧账本=当前，末帧=总账 | 快照一致 | — | 否 |
| FIX03-GLEN/SLIDE/COUPLED/STRESS/NEARZERO/REJECT | 独立稳定性 6 组 | `tests/fix03_stability.mjs` | PASS（24/24/6/16/10/9） | 切线/割线比=n 或 p_s；无 NaN/负厚 | **独立实现对照** | 非全局谱分析 | 否 |
| FIX04-STRUCT/ROWSUM/DXSTRUCT/BOUNDARY/EDGE/REJECT/SCAN/SCAN-REJECT | 完整 Jacobian + 时间步扫描 8 组 | `tests/fix04_jacobian.mjs`、`tests/fix04_timestep_scan.mjs` | PASS（7/6/3/4/3/8/36/3） | 滑动 i±2 占 43.6%；i±3=0；L2 单调；失稳负向对照 | **独立结构核对** | 非严格充分条件 | 否 |
| FIX05-BOUNDARY/SMB-DEPENDENCY/SMB-SWEEP/SMB-CONFIG | 边界直接断言 + SMB 源项 | `tests/fix05_boundary.mjs`、`tests/fix05_smb_source.mjs` | PASS（15/7/24/5） | closed/flux/open 直接断言；source_dt_cap=1/β | 直接行为验证 | β 正反馈口径 | 否 |
| FIX06-SMB-CONTRACT/CAP-REDUNDANCY/GRADIENT | β 符号契约与正反馈口径 | `tests/fix06_smb_contract.mjs` | PASS（16/9/18） | β=0 合法；放大因子 1+βdt | 契约核验 | 数学口径非稳定定理 | 否 |
| **V12-BUELER-1D** | Bueler 2005 一维等温 SIA 相似解 | `tests/v12_bueler_similarity.mjs` | **PASS（32）** | γ=1/11；三网格 relL1 0.085→0.053→0.042；inner 0.018→0.010→0.006；冰缘误差 107→67→47 m；体积残差<1e-6 | **独立解析解 + SI 单位 + 三网格收敛** | 冰缘钉扎（min 面冰厚）主导；仅 1D 条带；未标定 A | 否（不得扩展为"所有冰缘移动边界已解决"） |
| **V12-CISM** | CISM/Glimmer 独立参考模型 | 无（未安装） | **NOT_RUN（0）** | 官方仓库 `CISM/cism`，2.0.x/论文 v2.1；未安装未运行 | 未实现 | Bueler/Halfar 2D 径向非本 1D 直接对照 | **否**（明确披露，非本教学近似阻塞） |
| **原始 V12** | Bueler + Glimmer 完整对照（原始定义） | `tests/v1_v8_core.mjs`（占位） | **NOT_RUN（0）** | 原始整体定义未运行 | 未实现 | 拆分后 Bueler 子项 PASS、CISM NOT_RUN | **否**（不得因 Bueler PASS 改写为整体 PASS） |

V2a/V2b 区分：静止基准要求平坦 `z_b`+常量 H₀（∇s=0，H 不变）；对称穹顶演化允许流动、不要求 H 不变、要求对称。见 `STAGE33_VALIDATION_PLAN.md` §V2a/§V2b 与测试报告 §3。稳定性区分：时间步控制（`dt≤min(safety·2/R_max, source_dt_cap)`）为经验性保守策略，非数学稳定性证明；V8/4.22 为经验自收敛指标，非理论阶。

---

## 4. M6 数据契约

| 编号 | 项目 | 状态 | 证据层级 | 证据路径 | 说明 |
|---|---|---|---|---|---|
| C-01 | 13 通道身份唯一事实源 | PASS | L1+L3 | `visualization/schema/CHANNEL_IDENTITY.json`、`channel_identity.mjs` | name/layout/units/truth/source_field/allowed_source_policies 全由此文件派生；JS 导出器与 Python 导入器不维护第二份定义 |
| C-02 | `V_ice` 为 Schema 独立字段 | PASS | L1 | `CHANNEL_IDENTITY.json` `extra_channels`、`VISUALIZATION_SCHEMA.json` | 不并入 13 通道身份表 |
| C-03 | cell/face/scalar/categories 布局一致 | PASS | L1+L3 | `CHANNEL_IDENTITY.json` `layout_contract`、`schema_validator.mjs`、Python `import_glacier.py` | cell=n、face=n+1、scalar 单值、categories 四类非负；两端从唯一文件派生 |
| C-04 | SI 单位 / 物理时间 / 动画时间 / 加速比契约 | PASS | L1+L3 | `STAGE33_VISUALIZATION_DATA_CONTRACT.md` §1/§6、载荷 `time_scale` | `animation_time_s = physical_time_s / acceleration_ratio`（2400:1）；显示夸张不改物理值 |
| C-05 | 缺失数据不静默补零 | PASS | L3 | `tests/m6_visualization.mjs` M6-EXPORT-STRICT（3）、M6-TIME-STRICT（2） | 模块开启缺字段/错长度/NaN 拒绝；关闭时仅按显式契约输出并标 `contract-zero:*` |
| C-06 | 数据来源 / 真实性标签 / 时间映射可追溯 | PASS | L1+L3 | 逐帧 `channel_sources`、六项时间元数据、`interpolated` 标记 | 插值帧标 `interpolated:display-only`，不作物理证据 |
| C-07 | 本地 Schema 验证器真正解释执行 | PASS | L3 | `schema_validator.mjs`（`stage33-jsonschema-lite-v1`）、M6-SCHEMA-VALIDATOR（5） | 解释 `$ref`/`definitions`/`additionalProperties`/`uniqueItems`/`x-semantic`；"JSON.parse 成功"不算通过 |
| C-08 | 载荷确定性 | PASS | L3 | `sha256sum` 本轮复算 = `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960` | 60 帧；与 FIX-01 后历史记录一致 |

历史 FIX-01～FIX-05 报告：`STAGE33_FIX01_REPORT.md` ～ `STAGE33_FIX05_REPORT.md`。本轮未复制旧测试结果为新运行；新增执行见 §8。

---

## 5. JS/Python 双端一致性

| 编号 | 项目 | 状态 | 证据层级 | 证据路径 / 本轮检查数 | 说明 |
|---|---|---|---|---|---|
| J-01 | JS `validatePayloadDetailed()` / Python `validate_payload()` 同口径 | PASS | L3 | `tests/m6_dual_validation.mjs`，本轮 8 组 | 错误均带类别，可对应 |
| J-02 | 共享负向 fixture 双端一致 | PASS | L3 | `tests/fixtures/m6_validation/`（35 类）、M6-DUAL-FIXTURES（35） | 合法通过、非法拒绝 |
| J-03 | 21 类非法输入双端拒绝 | PASS | L3 | M6-DUAL-NEGATIVE（21） | NaN/Infinity、来源缺项/冒用、布局错、时间倒退等 |
| J-04 | 32 类畸形结构/类型边界 | PASS | L3 | M6-DUAL-FIX03-ROBUSTNESS（32） | Python 无未处理异常 |
| J-05 | 9 类数值 + 7 类布局/来源边界 | PASS | L3 | M6-DUAL-FIX04-NUMERIC（9）/LAYOUT-SOURCE（7） | bool/非有限/超大整数/布局错配双端一致 |
| J-06 | 15 项整数边界（FIX-05） | PASS | L3 | M6-DUAL-FIX05-INTEGER（15） | 拒超大整数，不引入 2^53 限制；无 `PYTHON_ENTRY` |
| J-07 | 文件/JSON 解码输入错误结构化 | PASS | L3 | M6-PY-INPUT-ERROR（2） | 标 `INPUT_ERROR`，不冒充物理校验通过 |
| J-08 | 合法样例双端通过 | PASS | L3 | M6-DUAL-POSITIVE（3） | 真实 60 帧载荷、模块关闭零值、插值显示副本 |

---

## 6. Three.js 可视化

| 编号 | 项目 | 状态 | 证据层级 | 证据路径 | 说明 |
|---|---|---|---|---|---|
| T-01 | 冰体几何 + 基底地形 | PASS | L1+L3 | `visualization/viewer/app.js` `makeRibbon`（冰体/基底双带） | 由 `frame.channels.s/z_b/H` 驱动 |
| T-02 | 冰缘与冰流方向箭头 | PASS | L1+L3 | `app.js` `THREE.ArrowHelper`（q_def/q_slide） | 方向取 sign(q)，长度归一化仅显示 |
| T-03 | SMB/ELA 信息 | PASS | L1+L3 | `app.js` SMB 点（蓝积累/橙消融）+ ELA 线 | 来自真实通道 |
| T-04 | 侵蚀与沉积信息 | PASS | L1+L3 | `app.js` 侵蚀柱/沉积柱 | 柱高归一化仅显示；`userData` 保留原始值 |
| T-05 | 时间轴 + 播放/暂停 + 倍速 | PASS | L3 | `app.js` `setFrame`/`btn-play`/`btn-pause`/`speed`；烟测 PASS | 0.25–4× |
| T-06 | 相机控制 | PASS | L3 | 烟测：左键旋转、滚轮缩放、重置视角全 PASS | 右键平移 |
| T-07 | 单位/图例/数据来源说明 | PASS | L1+L3 | `index.html` HUD + `app.js` 元数据面板；烟测 truth_label=P2 | HUD 显示当前帧物理值 |
| T-08 | 真实求解器输出驱动（非静态演示冒充实时求解） | PASS | L3 | M6-EXPORT（12）逐帧与 `solver.history` 逐字段一致（max 差 0）；烟测 `setFrame(29)` 与源 JSON 一致 | 载荷为 60 帧真实快照，无插值帧 |
| T-09 | 浏览器烟测 | PASS | L3 | `tests/m6_viewer_smoke.mjs` 本轮 **20/20 PASS**，报告 `outputs/visualization/viewer_evidence/m6_viewer_smoke.{json,md}` | 真实启动 Chrome（`C:\Program Files\Google\Chrome\Application\chrome.exe`），零控制台错误 |
| T-10 | MP4 证据 | PASS | L3 | `m6_demo_frame_step.mp4` 201026 B，30 帧/15 fps，本轮 retries=0 | **帧步进合成，非实时录屏、非成片** |

烟测不是 QC-001 五遍审片，不能替代正式成片验收。

---

## 7. Blender 数据接口

| 编号 | 项目 | 状态 | 证据层级 | 证据路径 | 说明 |
|---|---|---|---|---|---|
| B-01 | JSON 数据接口 + 校验器 | PASS（代码层） | L1+L2+L3 | `visualization/blender/import_glacier.py`、`tests/blender_static.mjs` | `python -m py_compile` 通过；纯数据校验不依赖 bpy |
| B-02 | 单位映射（1 BU=1 m） | PASS（代码层） | L1+L2 | `import_glacier.py`、`STAGE33_VISUALIZATION_DATA_CONTRACT.md` §7 | 静态检查确认 |
| B-03 | 时间映射（FPS 显式） | PASS（代码层） | L1+L2 | `import_glacier.py` `scene.render.fps=30`、`fps_base=30×duration` | 物理→动画仅由 acceleration_ratio 决定 |
| B-04 | 网格顶点逐帧更新（基底前后排 + 冰体四排） | PASS（代码层） | L1+L2 | `BLENDER-STATIC`（8）、FIX-01 报告 | 拓扑检查、逐帧元数据；静态检查通过≠实际导入通过 |
| B-05 | 冰体/基底网格拓扑与帧元数据 | PASS（代码层） | L1+L3 | `BLENDER-DATA-CHECK`（4）、`M6-BLENDER-DATA`（5） | 逐帧写入 `stage33_frame_*` 属性与文本块 |
| B-06 | Cycles 后续学习接口记录 | NOT_APPLICABLE | L1 | `STAGE33_VISUALIZATION_DATA_CONTRACT.md` §7、`STAGE33_FINAL_OPEN_ITEMS.md` | 当前阶段只提供数据接口；Cycles 深入学习归 FUTURE_LEARNING，不强制安装/执行 |
| **B-07** | **Blender 实际导入（生成 .blend 与关键帧）** | **NOT_RUN** | L5 | `outputs/blender_static_log.json`（2 PASS / 1 NOT_RUN） | **Blender 未安装/不可执行；静态检查不得写成实际导入通过** |

---

## 8. 自动化测试（本轮真实执行）

| 入口 | 执行命令 | 本轮结果 | 日志/时间戳 | 与报告一致性 |
|---|---|---|---|---|
| 全量 | `node tests/run_all.mjs` | **64 项：61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN** | `outputs/test_log.json` `meta.env.date=2026-12-19T08:24:41.015Z` | 与 `STAGE33_TEST_REPORT.md` §2/§10 一致 |
| M6 数据 | `node tests/m6_visualization.mjs` | 9 组 PASS（M6-SCHEMA/EXPORT/INTERP/REJECT/BLENDER-DATA/SCHEMA-VALIDATOR/EXPORT-STRICT/TIME-STRICT/FIX03-STRICT） | `outputs/m6_test_log.json` | 通过 |
| Blender 静态/数据 | `node tests/blender_static.mjs` | 3 项：2 PASS / 1 NOT_RUN（BLENDER-IMPORT） | `outputs/blender_static_log.json` | 通过，NOT_RUN 如实保留 |
| 双端一致性 | `node tests/m6_dual_validation.mjs` | 8 组 PASS | `outputs/m6_dual_validation_log.json` | 通过 |
| 浏览器烟测 | `node tests/m6_viewer_smoke.mjs` | **20/20 PASS** | `outputs/visualization/viewer_evidence/m6_viewer_smoke.json` `generated_at=2026-12-19T08:26:44.600Z` | 通过 |

- 未减少测试数量、未删除历史断言、未跳过测试、未修改测试结果文件制造通过状态。
- 所有 NOT_RUN（原始 V12、V12-CISM、Blender 实际导入）如实保留，未伪装 PASS。
- V12-BUELER-1D 既有数值引用 `STAGE33_V12_BUELER_VALIDATION.md` 与本轮日志；不把历史日志当成本轮新运行（本轮由 `run_all.mjs` 一并执行，日志为当前时间戳）。
- 测试数量演进：FIX-03 61=58P/3NR → FIX-04 63=60P/3NR → FIX-05/本轮 64=61P/3NR。

---

## 9. 文档与索引

| 编号 | 项目 | 状态 | 证据路径 | 说明 |
|---|---|---|---|---|
| DOC-01 | 实验 README 与实际文件树一致 | PASS | `README.md` §5 | FIX-07 已逐项校正 |
| DOC-02 | 全局 INDEX §53 / AGENT_USAGE §7 | PASS | `00_Overview/INDEX.md` §53、`00_Overview/AGENT_USAGE.md` §7 | 状态一致：开发中/等待独立审核、P2、M6 修复完成、三 NOT_RUN |
| DOC-03 | CHANGELOG 记录 | PASS | `00_Overview/CHANGELOG.md` | FIX-01～FIX-05 与本轮最终验收准备均登记 |
| DOC-04 | 测试报告与日志一致 | PASS | `STAGE33_TEST_REPORT.md`、`outputs/test_log.json` | 64=61P/3NR，时间戳一致 |
| DOC-05 | M6 文档回归口径同步 | **修订中→PASS** | `STAGE33_M6_VISUALIZATION.md` §5.1/§6 | 原文停留 FIX-02（5组29项 / 58项55PASS），本轮已同步为 FIX-05（9组 / 64=61P/3NR） |

本轮一致性修订详见 §12 与 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md`。

---

## 10. GAP 与已知限制

| 编号 | 项目 | 状态 | 证据路径 | 说明 |
|---|---|---|---|---|
| G-01 | 历史 GAP 编号无重复 | PASS | `STAGE33_GAP.md` grep `GAP-\d{3}` → 192/196/197/198/199/200/208/211/214 | 频次差异为跨章节进展追加，非重复编号 |
| G-02 | 未经授权关闭 GAP | PASS | `STAGE33_GAP.md` 各章末声明 | 全部历史 GAP 保持 OPEN，未合并/重编号 |
| G-03 | 报告声称已解决但证据不足 | PASS | 逐报告审计 | 未发现；FIX 报告均声明"不声称所有缺口消失" |
| G-04 | 影响最终验收的阻塞项 | OPEN_GAP | `STAGE33_FINAL_OPEN_ITEMS.md` | 见该文件 BLOCKER/NON_BLOCKING/FUTURE_LEARNING 分类；当前**无 BLOCKER** |
| G-05 | 章节编号 §10 缺失 | NON_BLOCKING | `STAGE33_GAP.md` §9 → §11 | 章节号跳过，非 GAP 编号；不影响 GAP 内容，披露不修补 |
| G-06 | 新增 Stage33 专属问题 | NOT_APPLICABLE | `STAGE33_FINAL_OPEN_ITEMS.md` | 本轮以审计整理为主，不新分配 GAP 编号；发现项按 BLOCKER/披露分类，不覆盖历史记录 |

---

## 11. 真实性标签与证据等级

| 编号 | 检查项 | 状态 | 证据 |
|---|---|---|---|
| R-01 | 全局真实性 `P2_TEACHING_APPROXIMATION` | PASS | `README.md`、各报告头、`outputs/test_log.json` `meta.truth_label`、载荷 `truth_label` |
| R-02 | 未升级为 `PHYSICS_VALIDATED` | PASS | 全文审计（含反向 grep），无违规肯定表述 |
| R-03 | V12-BUELER-1D 未写成完整模型验证 | PASS | `STAGE33_V12_BUELER_VALIDATION.md` §7/§8；矩阵 §3 明确局限 |
| R-04 | 网格收敛未写成物理真实性证明 | PASS | V8 4.22 标为经验自收敛指标；Bueler 0.328 标为经验趋势 |
| R-05 | Three.js 动画未写成独立验证 | PASS | `STAGE33_M6_VISUALIZATION.md` 边界；矩阵 §6 |
| R-06 | Blender 静态检查未写成实际运行 | PASS | 矩阵 §7 B-07 NOT_RUN；数据契约 §9 禁止表述 |
| R-07 | NOT_RUN 未写成已完成 | PASS | 三 NOT_RUN 在 README/INDEX/测试报告/矩阵一致标注 |
| R-08 | 教学近似未写成完整冰川模型/真实标定侵蚀 | PASS | `README.md` §3、`STAGE33_THEORY.md` 红线 |

措辞修订：`STAGE33_M6_VISUALIZATION.md` §6 旧口径（FIX-02 58项55PASS）已同步；无其他需修订的不准确措辞（详见 PREP_REPORT §4）。

---

## 12. 保护范围与归档条件

| 编号 | 保护项 | 状态 | 核验结果 |
|---|---|---|---|
| P-01 | 不修改 `main` | PASS | `origin/main` = `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`，未提交 |
| P-02 | 不修改 Stage26–32 已归档成果 | PASS | 本轮新增/修改仅位于本分支 Stage33 文档；Stage32 分支 `b4a9de7d…` 未动 |
| P-03 | 不修改 Stage28 原始文档 | PASS | 只读引用 |
| P-04 | 不修改 M1–M5 核心方程 | PASS | `src/` 未改；仅文档与审计 |
| P-05 | 不修改 V12-BUELER-1D 数值结果 | PASS | `src/physics/bueler.mjs`、`tests/v12_bueler_similarity.mjs` 未改 |
| P-06 | 不修改 M6 双端校验器实现 | PASS | `visualization/schema/*`、`exporters/*`、`blender/import_glacier.py`、`tests/m6_dual_validation.mjs` 未改；本轮未发现影响整体验收的真实严重缺陷 |
| P-07 | 不关闭/合并/重编号历史 GAP | PASS | 全部 OPEN；GAP-208 仅出现 1 次 |
| P-08 | 不将教学近似标为 PHYSICS_VALIDATED | PASS | 见 §11 |
| P-09 | 不归档 Stage33 / 不启动 Stage34 | PASS | 阶段状态仍"开发中/最终验收准备" |
| P-10 | 不进行空间清理 / 不安装大型求解器或 Blender | PASS | 本轮无安装/清理操作 |
| P-11 | 不降低断言/删除测试/改测试口径 | PASS | 测试数量 64 项守恒，断言未改 |

归档条件核验：Stage33 **不具备归档条件**——三项 NOT_RUN（原始 V12、V12-CISM、Blender 实际导入）、未做真实冰川数据标定、未通过外部专家审阅、GAP 全 OPEN。本矩阵仅为最终验收准备证据，不构成归档批准。

---

## 13. 汇总

> 下列非 PASS 项为全部例外；其余矩阵条目均为 PASS。

| 状态 | 对应条目 |
|---|---|
| PARTIAL | D-06（工具文档级核查：文档完成，工具真实环境集成 NOT_RUN） |
| NOT_RUN | D-07（工具真实环境集成）、V12-CISM、原始 V12 占位、B-07（Blender 实际导入） |
| NOT_APPLICABLE | B-06（Cycles 深入学习，当前阶段不适用）、G-06（本轮不新增 GAP 编号） |
| OPEN_GAP | G-04（开放项分类，见 `STAGE33_FINAL_OPEN_ITEMS.md`，当前无 BLOCKER） |

六层证据分级要点：L1/L2/L3 证据充分（源码、静态检查、本轮自动化测试）；L4 独立数值验证仅 V12-BUELER-1D 与独立稳定性测试具备；L5 实际软件环境验证三项 NOT_RUN（V12-CISM、原始 V12、Blender 实际导入）；L6 真实数据验证未做（P2 教学近似）。层级不可互相替代。

最终验收建议：**READY_WITH_DISCLOSED_LIMITATIONS**（可通过但需披露限制）。理由、BLOCKER/NON_BLOCKING/FUTURE_LEARNING 清单见 `STAGE33_FINAL_ACCEPTANCE_PREP_REPORT.md` 与 `STAGE33_FINAL_OPEN_ITEMS.md`。本建议不代表正式归档批准。
