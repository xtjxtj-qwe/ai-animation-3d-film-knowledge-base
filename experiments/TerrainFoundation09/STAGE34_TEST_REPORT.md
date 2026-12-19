# Stage34 测试报告（Gate 4，FIX-02 完整回归）

> 任务：`TASK-STAGE34-01-FIX-01` / `TASK-STAGE34-01-FIX-02`｜日期：2026-12-19｜Node v22.23.4
> 真实执行：`node tests/run_all.mjs` → `outputs/test_log.json` / `outputs/test_summary.md` / `outputs/fix02_regression.txt`
> **总计：50 项 = 49 PASS / 0 FAIL / 1 PARTIAL（V14 跨模块一致性）/ 0 NOT_RUN**
> FIX-01 的 FA1–FA8、FB1–FB2、FC1–FC8、FD1–FD6、FH1–FH3、DC1–DC3 全部保持 PASS，无回退。

## 1. 核心验证 V1–V14

| ID | 名称 | 状态 | 关键证据 |
|---|---|---|---|
| V1 | 零输沙静止基准 | PASS | max|dxs|=0，Q=0，V_error=0 |
| V2 | 恒定输沙均匀基准 | PASS | 均匀 Q=0.05，max|dxs|=0 |
| V3 | 输沙通量梯度方向 | PASS | ∂Q/∂y>0 侵蚀、<0 淤积，符号正确 |
| V4 | Pelnard-Considère 高斯解析解 | PASS | eps=0.033640 m²/s；L1=6.32e-5 / L2=1.27e-4 / L∞=4.68e-4；阈值收紧为 L2<5e-4；假设：小角度线性化、常数 eps/Dc、无限域、单一波向 |
| V5 | 封闭边界质量守恒 | PASS | 使用非零 bump 初值 V_initial=8021.208 m³，V_error=1.46e-11 |
| V6 | 开放边界质量守恒 | PASS | V_in=360 / V_out=270，V_error=-5.68e-14 |
| V7 | 波向变化与输沙反转 | PASS | 155°→Q=+0.10308；205°→Q=-0.10308 |
| V8 | 波高敏感性 | PASS | Hs=0.5/1.5/2.5 → Q=0.0085/0.1325/0.4752（倍率 55.9，符合 Q~Hb²·cgb） |
| V9 | 沙源供给受限与账本 | PASS | V_source_in=2050，V_error=-9.10e-13，供给上限截断 |
| V10 | 海平面敏感性与非 Bruun | PASS | SL 0→1 m 剖面 z 平移 -6→-5；is_real_slr_prediction=false |
| V11 | 网格/时间步收敛趋势 | PASS | dy=100/50/25 → L1=2.15e-5/5.06e-6/8.22e-7，L2=3.84e-5/8.97e-6/1.46e-6，L∞=1.24e-4/2.88e-5/4.67e-6；t∈[0,72000] s，y∈[0,4000] m；严格单调且末项≤首项 35%（经验自收敛，非理论阶） |
| V12 | 非法输入拒绝 | PASS | 10 类非法输入全部 REJECTED |
| V13 | 确定性 | PASS | 双跑 SHA256=12f777b9d72810cfa3dd953c3fd0a15bcc82c7937bc5bd7067f181961a43fab7 |
| V14 | Stage27 只读 + 跨模块几何映射 | **PARTIAL** | 恒真断言已删除；26 项可失败断言通过（SHA256、接口实跑、类型覆盖、原点/尺度/方向、几何基准对照）；beach (x=140,y=155.062)→(y34=130,xs34=-2.099)、rock_cliff (x=390,y=163.673)→(y34=380,xs34=-10.710)；Stage27 仅 2 类 coast_type（无第三类）；dy/cell=10，470 m 合成岸段与 4000 m 岸段无一一单元对应；GEOMETRY_VALIDATED 不传递。证据 `evidence/v14_geometry_mapping_fix02.json` |

## 2. FIX-A 逐帧账本（FA1–FA8）

| ID | 名称 | 状态 | 关键证据 |
|---|---|---|---|
| FA1 | 多帧开放边界输入 | PASS | V_in=36→72→108→144→180 m³，逐帧累积 |
| FA2 | 多帧开放边界输出 | PASS | V_out=36→72→108→144→180 m³ |
| FA3 | 多帧沙源输入 | PASS | V_source_in=369→738→1107→1476→1845 m³ |
| FA4 | 多帧沙源流失 | PASS | V_sink_out 同上，逐帧非零 |
| FA5 | 中间帧 V_final 与当帧 xs 一致 | PASS | 6 帧 V_final 全部由当帧 `Dc·dy·Σxs` 重算；中间帧≠初始帧 |
| FA6 | 每帧 V_error 独立计算 | PASS | 误差 -1.71e-13 … 0，快照 `Object.freeze()` |
| FA7 | lambda 改动后固体因子正确 | PASS | lambda=0.3→solid_final=50.4；lambda=0.5→36.0 m³ |
| FA8 | 后续步不修改前帧快照 | PASS | frame0 快照与嵌套 solids/mass 冻结且保持不变 |

## 3. FIX-B/C/D/H 与契约验证（FB/FC/FH/DC）

- **FB1/FB2**：人为构造不收敛与非法误差，V11/V4 断言按预期 FAIL；证明 PASS 不是只检查有限数值。
- **FC1–FC8**：重复/倒序 wave/source 时间、初始岸线 NaN/Infinity 全部拒绝；350°→10° 与 10°→350° 中点均为 0°；单调序列与 clamp 保持。
- **FD1–FD6**：closed/open 不同、flux/open 不同；open 左/右端正负流入流出账本符号正确；三种边界均守恒；非法 q 与缺 q 拒绝。
- **FH1–FH3**：水下/前滨/后滨连续，前滨坡度 `B/Wf`；海平面只改高程不改 xc；剖面位移 `−mean(xs−xs0)` 与逐单元位移一致。
- **DC1–DC3**：可执行契约验证器 5 帧 PASS，日志 `outputs/contract_validation.json`；篡改 `V_final`/SHA256 后 FAIL；静态 Schema 文件存在且覆盖核心对象。

## 3b. FIX-02：V14 假断言删除、可失败映射验证与负向测试

- 删除旧断言 `ok(mapped[0].coast_type !== mapped[1].coast_type || true, ...)`；新增统一验证器 `tests/v14_mapping.mjs::verifyStage27Stage34Mapping()`，V14 正向与 V14-N1…N6 负向**共用同一函数**。
- 映射公式：`y34_m = x27_m − min(x27)`；`xs34_m = mean(y27) − y27`；m→m。原点由全量岸线最小 x 与 y 均值确定，不按结果挑选。特征点按沿岸排序后每类取中位点。
- 正向：26 项断言全部通过（源文件 SHA256、场景校验、类型覆盖与无伪造类别、源坐标、类型一致性、沿/横岸映射、Stage34 域内、目标几何基准偏差 ≤1e-3 m、dy/cell=10、初始基准可用）。V14 总状态为 **PARTIAL**，原因是仅存在 beach/rock_cliff 两类且 10 m/470 m 网格与 100 m/4000 m 岸段不存在一一单元对应。
- 负向（全部 PASS，表示被同一验证器拒绝）：V14-N1 缺失类别、V14-N2 轴交换、V14-N3 方向反转、V14-N4 尺度错误、V14-N5 原点偏移、V14-N6 类别错标。
- 机器可读证据：`evidence/v14_geometry_mapping_fix02.json`（含 Stage27 SHA/接口/网格、Stage34 网格、公式、特征点、目标基准、偏差、正/负向结果、最终状态、真实性边界与 OPEN_GAP）。

## 4. 真实性边界（测试能证明什么、不能证明什么）

- 通过的是**声明口径下的数值/守恒/一致性**：逐帧账本、守恒、解析解误差、方向/敏感性、严格递增输入、边界外推、非法拒绝、确定性；跨模块**特征点映射**通过，但**整体 V14 一致性为 PARTIAL**（无第三类地貌、无一一单元对应）。
- **不能证明**：真实海岸物理、工程岸线预测、真实波浪标定、跨岸输沙、风暴/海平面真实预测。V4/V11 的误差趋势是经验自收敛指标，不写成理论收敛阶。
- V5 已使用非零初值避免零值假通过；V4/V11 阈值与断言已收紧且负向测试证明会 FAIL；未删除测试、未降低断言、未把 NOT_RUN 改成 PASS。

## 5. 可视化与 Blender 专项

- 浏览器烟测 13/13 PASS（`evidence/viz_qa.json`）：155°/205° 波向箭头翻转、Q 箭头独立、数据集切换、剖面位移、显示缩放记录、控制台 0 错误。
- Blender 10/10 PASS（`evidence/blender_qa.json`）：静态检查、真实导入、SI/尺度、真实剖面与侵蚀沉积消费、逐帧显隐、关闭重开验证、元数据、同源、Cycles 视觉测试。

## 6. 未运行项

核心测试集与专项烟测 **无 NOT_RUN**。大型求解器（Badlands/Landlab/AeoLiS）仅文档调研，按任务书不作为本阶段测试项（GAP-211 保持 OPEN）。
