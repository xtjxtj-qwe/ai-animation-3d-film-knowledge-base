# Stage34 实现说明（Gate 3）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜真实性：P2_EMPIRICAL_PROCESS

## 1. 代码结构（零外部依赖，Node 内置模块）

```
src/config.js              配置加载/校验/默认值提升/非法拒绝（ConfigError）
src/wave/wave.js           M1 波浪边界时间序列插值、角度约定、破碎近似、局部岸线角
src/transport/cerc.js      M2 CERC I->Qbulk/Qsolid/mdot，参数检查，面通量（局部角度）
src/shoreline/one_line.js  M3 1D 网格初始化、沙源受限、面通量散度推进、边界、稳定性dt
src/beach/profile.js       M4 剖面几何表达层 + 条件性 Bruun 几何
src/ledger/ledger.js       M5 逐步泥沙账本、守恒核对、固/质量换算
src/validation/metrics.js  L1/L2/L∞、SHA256、高斯解析解
src/simulate.js            统一驱动 + stage34-coastal-v1 导出器
scripts/                   run_example / run_visualization_example
tests/run_all.mjs          V1–V14 自动化验证
visualization/viewer/       Three.js 只读数据可视化
visualization/blender/      Blender 导入接口
```

## 2. 关键实现决策与修正记录

1. **配置统一提升**：`parameters`/`initial`/`time` 嵌套组全部提升到顶层作为唯一真值源（V10/V12 暴露嵌套覆盖被忽略的问题；V4/V11 曾出现 0-vs-0 假通过），顶层显式字段优先。修正后 V4 解析解误差变为真实非零值（L2=1.27e-4）。
2. **账本边界入账**：左右端面 Q>0/Q<0 分别计入输入/输出（V6 暴露左边界重复计数），修正后开放边界误差 -5.68e-14。
3. **波向验证构造**：V7 使用跨越陆向法线的 155°/205°（原先 125°/155° 同侧，无法反转）。
4. **数据契约一致**：`source_series` 从 parameters 移到顶层，避免被嵌套默认覆盖。
5. **可视化相机**：初始相机注视原点导致千米级岸段不可见；改为注视数据域中心；生成 1000 m 短岸段数据获得可读纵横比（真实 SI 尺度，无垂直夸张）。
6. **Blender 水面**：`primitive_plane_add` 默认 XY 平面与 X-Z 地形正交穿插导致 Cycles 空白；改为 X-Z 平面网格位于海平面高程；相机改为正俯视正交。

## 3. 单位与口径

- SI：长度 m、时间 s、体积 m³、质量 kg、输沙率 m³/s。
- CERC `Q_bulk` 含孔隙；`Q_solid=(1−λ)·Q_bulk`；`m_dot=ρs·Q_solid`；账本分别记录。
- `Dc = hc + B`（配置强制校验）；`xs` 向海为正；`Q>0` 向 +y。
- 角度：`alpha_b = wrapTo90(theta_shore+90 − theta_wave)`，度与弧度双记。

## 4. 确定性

固定 dt 序列、无随机源；`canonicalStringify`（排序键）+ SHA256；V13 双跑哈希一致 `122e1a2a…`。

## 5. 与前后阶段边界

- Stage27 海岸几何只读（V14 SHA256 未变），仅静态对照，不作海岸物理真值。
- Stage30 Exner / Stage32 沙源受限仅借鉴概念与账本结构；体积口径差异显式标注。
- Stage33 冰川不强耦合，只借鉴证据分级/验收矩阵结构。
