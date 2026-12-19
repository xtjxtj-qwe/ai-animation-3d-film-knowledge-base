# Stage34 验证计划（Gate 2 设计，Gate 4 执行）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19
> 原则：每条 V 有明确断言、机器可读日志；不得删除失败测试/降低断言/把 NOT_RUN 改 PASS/把经验趋势写成理论证明/只展示成功截图。

| 编号 | 名称 | 构造 | 断言 | 通过标准 |
|---|---|---|---|---|
| V1 | 零输沙静止基准 | `Hs=0` 或 `alpha_b=0` | 所有 `xs` 不变、`Q=0`、账本零误差 | max|dxs|=0 |
| V2 | 恒定输沙均匀基准 | 各面 `Q` 相同（无梯度） | 内部 `xs` 不变；封闭边界下总量守恒 | max|dxs|<1e-12 |
| V3 | 输沙通量梯度 | 构造 `Q` 线性增加 | `∂Q/∂y>0` 区侵蚀（dxs<0）、`∂Q/∂y<0` 区淤积 | 符号正确 |
| V4 | 解析解（Pelnard-Considère） | 无限岸线高斯初值 + 常 `ε` | L1/L2/L∞ 误差、网格细化趋势、时间步趋势；注明假设 | 误差有限且随细化下降（经验） |
| V5 | 封闭边界守恒 | 无源汇、closed | `V_final−V_initial=0` | 相对误差<1e-9 |
| V6 | 开放边界守恒 | `flux` 左右端面 | `V_final=V_initial+in−out` | 相对误差<1e-9 |
| V7 | 波向变化 | 波向从 125°→155° | 输沙方向反转、`xs` 响应方向改变 | sign(Q) 反号 |
| V8 | 波高敏感性 | `Hs=0.5/1.5/2.5` | `Q` 随波高增大 | Q 单调增（CERC 形式） |
| V9 | 沙源输入变化 | 0 / 有限 `q_source` | 供给受限响应、账本 `V_source_in` 一致 | 账本闭合、非负厚度 |
| V10 | 海平面敏感性 | `SL=0/±1 m` | 剖面几何/岸线表达变化，且限制声明存在 | 几何变化正确、非 Bruun 宣称 |
| V11 | 网格/时间步收敛 | 3 组 `dy`、`dt` | 报告 L2 误差变化，不虚构理论阶 | 经验趋势记录 |
| V12 | 非法输入/边界 | NaN/Inf/负波高/负周期/非法角度/非法网格/缺字段/错单位 | 配置层 `REJECTED`，运行非有限 `FAIL` | 全部按预期拒绝 |
| V13 | 确定性 | 同输入双跑 | 输出 JSON 与 SHA256 一致 | 哈希相同 |
| V14 | 跨模块一致性 | Stage27 海岸几何只读输入 vs Stage34 基准 | SHA256、接口实跑、坐标/尺度/原点/类别、几何基准对照；不允许恒真断言 | 特征点映射 PASS；整体 PARTIAL（仅两类地貌、无一一单元对应） |
| V14-N1…N6 | 映射负向 | 缺类别/轴交换/方向反转/尺度错误/原点偏移/类别错标 | 与 V14 共用 `verifyStage27Stage34Mapping()`，错误映射必须失败 | 6/6 按预期拒绝 |

测试执行：`node tests/run_all.mjs`（V1–V14 + FA/FB/FC/FD/FH/DC + V14-N1…N6）；浏览器与 Blender 专项证据见 `evidence/`。日志：`outputs/test_log.json`、`outputs/test_summary.md`、`outputs/fix02_regression.txt`、`evidence/v14_geometry_mapping_fix02.json`。汇总状态：PASS / PARTIAL / NOT_RUN / NOT_APPLICABLE / OPEN_GAP，NOT_RUN 不计入 PASS。
