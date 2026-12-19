# Stage34 测试报告（Gate 4）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19｜Node v22.23.4
> 真实执行：`node tests/run_all.mjs` → `outputs/test_log.json` / `outputs/test_summary.md`
> **总计：14 项 = 14 PASS / 0 FAIL / 0 PARTIAL / 0 NOT_RUN**

## 1. 核心验证 V1–V14

| ID | 名称 | 状态 | 关键证据 |
|---|---|---|---|
| V1 | 零输沙静止基准 | PASS | max|dxs|=0，Q=0 |
| V2 | 恒定输沙均匀基准 | PASS | 均匀 Q=0.05，max|dxs|=0 |
| V3 | 输沙通量梯度方向 | PASS | ∂Q/∂y>0 侵蚀、<0 淤积，符号正确 |
| V4 | Pelnard-Considère 高斯解析解 | PASS | eps=0.033640 m²/s，L1=6.32e-5 / L2=1.27e-4 / L∞=4.68e-4；假设：小角度线性化、常数 eps/Dc、无限域、单一波向 |
| V5 | 封闭边界质量守恒 | PASS | V_error=0 |
| V6 | 开放边界质量守恒 | PASS | V_in=360 / V_out=270，V_error=-5.68e-14 |
| V7 | 波向变化与输沙反转 | PASS | 155°→Q=+0.10308；205°→Q=-0.10308 |
| V8 | 波高敏感性 | PASS | Hs=0.5/1.5/2.5 → Q=0.0085/0.1325/0.4752（倍率 55.9，符合 Q~Hb²·cgb） |
| V9 | 沙源供给受限与账本 | PASS | V_source_in=88560，V_error=-1.46e-11，供给上限截断 |
| V10 | 海平面敏感性与非 Bruun | PASS | SL 0→1 m 剖面 z 平移 -6→-5；is_real_slr_prediction=false |
| V11 | 网格/时间步收敛趋势 | PASS | dy=100/50/25 → L2=3.84e-5/8.97e-6/1.46e-6，单调下降（经验自收敛，非理论阶） |
| V12 | 非法输入拒绝 | PASS | 10 类（NaN/负波高/负周期/非法网格/非法 λ/ρs≤ρw/缺波列/错约定/错边界/Infinity）全部 REJECTED |
| V13 | 确定性 | PASS | 双跑 SHA256=122e1a2a1887f6614dbcea307b7746fb03b67945d8bbbe4ec1a9f304a653411d |
| V14 | Stage27 只读 + 跨模块一致性 | PASS | water_system.js SHA256 未变；xs 向海为正；剖面 is_hydrodynamic=false |

## 2. 真实性边界（测试能证明什么、不能证明什么）

- 通过的是**声明口径下的数值/守恒/一致性**：质量守恒、解析解误差、方向/敏感性、非法拒绝、确定性。
- **不能证明**：真实海岸物理、工程岸线预测、真实波浪标定、跨岸输沙、风暴/海平面真实预测。V4/V11 的误差趋势是经验自收敛指标，不写成理论收敛阶。
- V12 中此前发现的假通过（V4/V11 的 0-vs-0、V9 被覆盖）已修正并重跑，断言未降低、失败测试未删除。

## 3. 可视化与 Blender 专项（另见 viz_qa.json / blender_qa.json）

- 浏览器烟测 7/7 PASS（页面加载、数据一致性、账本、交互、数据集切换、几何可见）。
- Blender 静态检查 + 实际导入 + 重开验证 + Cycles 8/8 PASS。

## 4. 未运行项

本核心验证集 **无 NOT_RUN**；所有 V1–V14 真实执行。大型求解器（Badlands/Landlab/AeoLiS）仅文档调研，按任务书不作为本阶段测试项（GAP-211 保持 OPEN）。
