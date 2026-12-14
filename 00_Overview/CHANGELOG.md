# 知识库更新日志

> 按日期倒序。每次新增/修改必须记录以下字段：更新日期、知识来源、新增或修改内容、验证方式、适用技术版本、是否实际项目验证。

格式模板：

```markdown
## YYYY-MM-DD
- 变更类型：新增 / 修改 / 废弃 / 状态升级
- 涉及条目：ID 列表
- 知识来源：链接或资料名
- 变更内容：一句话说明
- 验证方式：来源核验 / 示例可运行 / 视觉检查 / 成片验证
- 适用技术版本：Blender x / Three.js rx / Remotion x
- 实际项目验证：是（项目路径）/ 否
```

---

## 2026-12-14（MechanicalClutchBrake01 · 多片摩擦离合器与盘式制动器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-CLB-001`；复用约定来自 `MECH-UJ-001` / `MECH-OLH-001`；下游 `MechanicalDrivetrainAssembly01`（第五阶段任务 5）
- 知识来源：本轮 `MechanicalClutchBrake01` 的 z 派生与两种平均半径推导、76 项测试、108 帧样片与逐帧回读、场景转矩竞争时间线
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/clutch_geometry.py`、`clutch_torque.py`、`brake_geometry.py`、`brake_torque.py`、`clutch_brake_drive.py`、`clutch_brake_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_clutch_brake_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_clutch_brake.py`、`scripts/check_clutch_brake.py`、`blend/MechanicalClutchBrake01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 27 节、本 CHANGELOG、`GAPS.md`（新增 GAP-034）。
- 验证方式：`76 PASS, 0 FAIL`；Blender 108 帧回读 8 项全 PASS（输入角 `1.5e-5°`、输出角 `1.2e-5°`、压力盘 `1e-6 mm`、摩擦块间隙 `6e-6 mm`、同步帧角增量差 `0.0229°/帧`、静止帧角增量 `0.0°`、打滑 49 帧、片包关闭 24.0 mm）；解析-积分对照：接合 4.48 vs 4.40 ms、制动 12.01 vs 12.00 ms、转角 8.598° vs 8.584°、热量 14.039 J vs 动能 14.062 J
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（理想容量 + 教学级 1-DOF；无摩擦动力学、热衰退、粘滑、压力建立、磨损与夹紧力标定）
- 分支：`learning/mechanical-clutch-brake-01`；基线 `18bb8002c0abe9cb896d488ec6e7f6d988617656`
- 本轮修掉的问题：回读用绝对角判"同步"（161.18° 假误差）与用帧差判"静止"（0.403° 假爬行）→ 改增量口径；片堆对称居中拖走固定背板 → 成员 0 锚定；摩擦块释放方向写反；制动热量积分 0.83% 偏差 → 制动 `dt=10 μs` + 梯形积分；静止后离合器每步推轴 0.286 rad/s → 加静态保持分支；光轴/光盘无可读特征 → 加输入轴径向键与制动盘 6 个螺栓凸台；首版相机使 24 mm 压缩几乎不可见 → 相机 `(0.345, −0.315, 0.190)` / lens 48

---

## 2026-12-14（MechanicalOldhamCoupling01 · Oldham 十字滑块联轴器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-OLH-001`；复用约定来自 `MECH-UJ-001`；下游 `MechanicalDrivetrainAssembly01`
- 知识来源：本轮 `MechanicalOldhamCoupling01` 两槽约束求交的闭式解、A/B/C 三组偏心对照、48 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/oldham_geometry.py`、`oldham_motion.py`、`oldham_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_oldham_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_oldham.py`、`scripts/check_oldham.py`、`blend/MechanicalOldhamCoupling01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 26 节、本 CHANGELOG、`GAPS.md`（新增 GAP-033）。
- 验证方式：`48 PASS, 0 FAIL`；三组偏心（2/5/10 mm）输出比值恒 1，盘心轨迹半径恒为 e/2（误差 0），滑动幅值 = e，峰值滑速 = e·ω，盘心位置周期 = π；Blender 108 帧回读扭转 `1.1e-5°`、盘心/轨道半径/两向滑动 `0.0 mm`、榫—槽共线 `6e-8`、两榫正交 `0.0`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无摩擦磨损、间隙空程、盘不平衡、扭矩容量）
- 分支：`learning/mechanical-oldham-coupling-01`；基线 `58f9198b9f20568fc58a106881237b4cfb94b1df`
- 本轮修掉的问题：`slide_in_output_slot` 符号与自身"沿 v 投影"的声明差 2e（回读差 20 mm 才暴露）；关键帧四元数写成 `(x,y,z,w)` 导致三个对象 twist 差 180°；C 组 e=10 mm 触发 `R_jaw ≥ e + R_disc` 异常

---

## 2026-12-14（MechanicalDoubleUniversalJoint01 · 双万向节等速补偿）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-DUJ-001`；复用 `MECH-UJ-001`；下游 `MechanicalDrivetrainAssembly01`
- 知识来源：本轮 `MechanicalDoubleUniversalJoint01` 两节串联闭式解、A/B/C 三工况对照、52 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/double_universal_geometry.py`、`double_universal_kinematics.py`、`double_universal_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_double_universal_joint_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_double_universal_joint.py`、`scripts/check_double_universal_joint.py`、`blend/MechanicalDoubleUniversalJoint01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 25 节、本 CHANGELOG、`GAPS.md`（新增 GAP-032）。
- 验证方式：`52 PASS, 0 FAIL`；A 组（20°/20°/ψ=0）比值恒 1、偏移恒 −90°（极差 1.8e-15）；B 组（ψ=90°）波动 0.249452；C 组（15°/25°）波动 0.127502；中间轴 0.9397…1.0642；Blender 108 帧回读中间轴 1.8e-5°、输出 1.7e-5°、正交性 1.6e-5°、耳轴方向 0.021°
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无二次力矩、中间轴弯振、承载）
- 分支：`learning/mechanical-double-universal-joint-01`；基线 `a87f63604341a534a2b7fbf256e40edd556fb0c6`

---
## 2026-12-14（MechanicalUniversalJoint01 · 十字轴万向节）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-UJ-001`；第五阶段入口项；下游 `MechanicalDoubleUniversalJoint01`
- 知识来源：本轮 `MechanicalUniversalJoint01` 相交轴闭式运动学、耳轴相位约束、50 项测试、108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/universal_joint_geometry.py`、`universal_joint_kinematics.py`、`universal_joint_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_universal_joint_tests.py`、`test_results.txt`、`validation_results.json`、`blender_motion.json`、`blender_readback.json`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`。
  - 新增 `scripts/build_universal_joint.py`、`scripts/check_universal_joint.py`、`blend/MechanicalUniversalJoint01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、6 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 24 节、本 CHANGELOG、`GAPS.md`（新增 GAP-031）。
- 验证方式：`50 PASS, 0 FAIL`；三组夹角 ratio 极值 `cosα`/`secα` 与解析式一致；解析 vs 数值微分差 `1.01e-12`；`∫ratio dθ=2π`；Blender 108 帧回读叉耳方向 `0.0237°`、耳轴正交性 `0.000024°`、比值误差 `0.00044`；最小示例实际输出三组表
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（纯运动学；无二次力矩、承载、摩擦、面级干涉）
- 分支：`learning/mechanical-universal-joint-01`；基线 `342bfbfe6fae0a1b3cbe964bf8516e9ac6ea7a29`

---

## 2026-12-14（MechanicalIndexingAssembly01 · 间歇送料组合）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-INDEX-001`；复用 `MECH-GENEVA-001`、`MECH-CAM-001`；阶段综合任务
- 知识来源：本轮 `MechanicalIndexingAssembly01` 相位控制、四槽 Geneva 台角、3-4-5 凸轮推料、192 帧样片与 9 帧回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/indexing_assembly_geometry.py`、`indexing_assembly_motion.py`、`indexing_assembly_validation.py`、`phase_controller.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_indexing_tests.py`、`indexing_assembly_validation_results.json`、`indexing_assembly_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`blender_readback.json`、`source_metrics.json`。
  - 新增 `scripts/build_indexing.py`、`scripts/check_indexing.py`、`blend/MechanicalIndexingAssembly01.blend`、720×720 / 24 fps / 192 帧 / 8.000 s MP4、6 帧接触表与 9 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 23 节、本 CHANGELOG、`GAPS.md`（新增 GAP-030）。
- 验证方式：`44 PASS, 0 FAIL`；五周期台角 `-450°`；分度期推料杆保持 `0.318 m`；工件推出 `0.490 m` 并下落；Blender 回读台角误差 `5.01e-6°`、推料杆 `1.32e-8 m`、工件 `1.09e-8 m`；最小示例实际 `INDEXING_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（刚性运动学与相位；无接触力、摩擦、节拍精度）
- 分支：`learning/mechanical-indexing-assembly-01`；基线 `b359ecbb232d02f7a705fe76384963c63bd6fb1b`

---

## 2026-12-14（MechanicalToggleLinkage01 · 肘节与过中心锁止）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-TOGGLE-001`；关联 `MECH-WITHWORTH-001`（对照，不复用代码）、`MECH-GENEVA-001`（后续组合）
- 知识来源：本轮 `MechanicalToggleLinkage01` 两圆交点闭式解、虚功位移比、Blender 108 帧样片与回读
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/toggle_geometry.py`、`toggle_motion.py`、`toggle_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_toggle_tests.py`、`toggle_validation_results.json`、`toggle_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_toggle.py`、`scripts/check_blender.py`、`blend/MechanicalToggleLinkage01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与 6 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 22 节、本 CHANGELOG、`GAPS.md`（新增 GAP-029）。
- 验证方式：`69 PASS, 0 FAIL`；A 组止于死点、B 组 `Jx=+0.008569 m`；Blender 回读最大位置误差 `4.63e-10 m`、角误差 `6.83e-7°`；最小示例实际 `TOGGLE_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（刚性平面运动学与关键帧一致性；未做摩擦、弹性、夹紧力标定）
- 分支：`learning/mechanical-toggle-linkage-01`；基线 `477379e7baf0b77a8e817a31355ece0f54136b5c`

---

## 2026-12-14（MechanicalWhitworthQuickReturn01 · Whitworth 急回机构）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-WITHWORTH-001`；关联 `MECH-SLIDER-CRANK-001`（对照，不复用代码）与 `MECH-GENEVA-001`（间歇运动对照）
- 知识来源：本轮 `MechanicalWhitworthQuickReturn01` 长槽摇杆闭链几何、`sinβ=r/h`、`K=(π+2β)/(π-2β)`、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/whitworth_geometry.py`、`whitworth_motion.py`、`whitworth_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_whitworth_tests.py`、`whitworth_validation_results.json`、`whitworth_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_whitworth.py`、`blend/MechanicalWhitworthQuickReturn01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与静帧。
  - 更新 `00_Overview/INDEX.md` 第 21 节、本 CHANGELOG、`GAPS.md`（新增 GAP-028）。
- 验证方式：`70 PASS, 0 FAIL`；A 组 K=2.1784、B 组 K=2.6394；滑块过中心连续；连杆闭合误差 < `1e-12 m`；最小示例实际 `WHITWORTH_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅刚性平面闭链与 Blender 逐帧姿态；未做受力、冲击、惯性、寿命）
- 分支：`learning/mechanical-whitworth-quick-return-01`

---

## 2026-12-14（MechanicalGenevaDrive01 · 外日内瓦槽轮）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无领域条目状态升级）
- 涉及条目：实验资产 `MECH-GENEVA-001`；复用关系为任务 5 提供 `index/dwell` 相位；不改其他状态
- 知识来源：本轮 `MechanicalGenevaDrive01` 纯 Python 外日内瓦精确槽线几何、`Δθ=2π/n`、速度比、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/geneva_geometry.py`、`geneva_motion.py`、`geneva_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_geneva_tests.py`、`geneva_validation_results.json`、`geneva_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_geneva.py`、`blend/MechanicalGenevaDrive01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与静帧。
  - 更新 `00_Overview/INDEX.md` 第 20 节、本 CHANGELOG、`GAPS.md`（新增 GAP-027）。
- 验证方式：`100 PASS, 0 FAIL`；A 组 4 槽 90° 分度、B 组 6 槽 60° 分度；入口/出口速度比 0；分度积分误差 `5.1e-8 rad`；最小示例实际 `GENEVA_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅理想槽线运动学与 Blender 逐帧姿态；未做接触、间隙、冲击、摩擦、惯性、寿命）
- 分支：`learning/mechanical-geneva-drive-01`

---

## 2026-12-14（MechanicalRatchetPawl01 · 棘轮与棘爪）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-RATCHET-001`；关联 `MECH-CAM-001`（间歇运动对照）与 `MECH-GENEVA-001`（待建）；不改其状态
- 知识来源：本轮 `MechanicalRatchetPawl01` 纯 Python 锯齿棘轮/棘爪教学几何、`δθ=2π/N`、驱动—保持周期、Blender 108 帧样片
- 变更内容：
  - 新增 `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增 `reusable/ratchet_geometry.py`、`ratchet_motion.py`、`ratchet_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_ratchet_tests.py`、`ratchet_validation_results.json`、`ratchet_test_results.txt`、`VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`blender_motion.json`、`source_metrics.json`。
  - 新增 `scripts/build_ratchet_pawl.py`、`blend/MechanicalRatchetPawl01.blend`、720×720 / 24 fps / 108 帧 / 4.500 s MP4、5 帧接触表与 5 张静帧。
  - 更新 `00_Overview/INDEX.md` 第 19 节、本 CHANGELOG、`GAPS.md`（新增 GAP-026）。
- 验证方式：`83 PASS, 0 FAIL`；A 组 24 齿 15°/步，B 组 36 齿每次 2 齿 20°/步；Blender 最大轮角误差 `1.58e-6°`；最小示例实际 `RATCHET_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 逐帧姿态；未做接触力、冲击、弹跳、弹簧、寿命）
- 分支：`learning/mechanical-ratchet-pawl-01`

---

## 2026-12-14（MechanicalDifferential01 · 开放式锥齿轮差速器）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-DIFF-001`；复用 `MECH-BEVEL-001` 的锥齿轮几何；关联 `MECH-GEAR-001` 与 `MECH-WORM-001`；不改其状态
- 知识来源：本轮 `MechanicalDifferential01` 纯 Python 45° 节锥差速器教学几何、`ω_L+ω_R=2ω_C`、四工况运动学、Blender 96 帧样片
- 变更内容：
  - 新增 `knowledge/DIFFERENTIAL_PRINCIPLES.md`、`DIFFERENTIAL_GEOMETRY.md`、`DIFFERENTIAL_KINEMATICS.md`。
  - 新增 `reusable/differential_geometry.py`、`differential_motion.py`、`differential_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_differential_tests.py`、`differential_validation_results.json`、`differential_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`、`make_source_metrics.py`。
  - 新增 `scripts/build_differential.py`、`blend/MechanicalDifferential01.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 18 节、本 CHANGELOG、`GAPS.md`（新增 GAP-025）。
- 验证方式：`157 PASS, 0 FAIL`；工况 B `k=-0.5`，壳体 2 圈、左 1 圈、右 3 圈、行星轮相对自转 1 圈；最大残差 `2.73e-5°`；最小示例实际 `DIFFERENTIAL_EXAMPLE_OK`
- 复用关系：`differential_geometry.py` 运行时加载 `MechanicalBevelGear01/reusable/bevel_geometry.py`，复用 `BevelSpec`、`build_bevel_gear`、`build_shaft`、`MeshData`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做扭矩、摩擦、效率、寿命、NVH）
- 分支：`learning/mechanical-differential-01`

---

## 2026-12-14（MechanicalBevelGear01 · 标准直齿锥齿轮）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-BEVEL-001`；关联 `MECH-GEAR-001`（平行轴齿轮副对照）与 `MECH-WORM-001`（交错轴对照）；不改其状态
- 知识来源：本轮 `MechanicalBevelGear01` 纯 Python 90° 相交轴直齿锥齿轮教学几何、`tanδ=z1/z2`、`R=m/2*sqrt(z1²+z2²)`、Blender A 组 96 帧样片
- 变更内容：
  - 新增 `knowledge/BEVEL_PRINCIPLES.md`、`BEVEL_GEOMETRY.md`、`BEVEL_KINEMATICS.md`。
  - 新增 `reusable/bevel_geometry.py`、`bevel_motion.py`、`bevel_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_bevel_tests.py`、`bevel_validation_results.json`、`bevel_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`、`make_source_metrics.py`。
  - 新增 `scripts/build_bevel_gear.py`、`blend/MechanicalBevelGear01_A.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 17 节、本 CHANGELOG、`GAPS.md`（新增 GAP-024）。
- 验证方式：`108 PASS, 0 FAIL`；A 组 `δ1=26.565°/δ2=63.435°/R=.447214 m/i=2`；B 组 `δ1=δ2=45°/R=.530330 m/i=1`；A 组样片主动 2 圈、从动 -1 圈，最大角度误差 `3.81e-5°`；最小示例实际 `BEVEL_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做共轭接触、强度、效率、噪声、寿命）
- 分支：`learning/mechanical-bevel-gear-01`

---

## 2026-12-14（MechanicalWormGear01 · 蜗轮蜗杆传动）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-WORM-001`；关联 `MECH-GEAR-001`（平行轴齿轮副对照）与 `MECH-SCREW-001`（螺旋/升角对照）；不改其状态
- 知识来源：本轮 `MechanicalWormGear01` 纯 Python 交错轴蜗杆/蜗轮教学几何、`i=z/starts` 运动学、Blender B 组 96 帧样片；标准蜗轮蜗杆公式
- 变更内容：
  - 新增 `knowledge/WORM_PRINCIPLES.md`、`WORM_GEOMETRY.md`、`WORM_KINEMATICS.md`。
  - 新增 `reusable/worm_geometry.py`、`worm_motion.py`、`worm_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_worm_tests.py`、`worm_validation_results.json`、`worm_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`。
  - 新增 `scripts/build_worm_gear.py`、`blend/MechanicalWormGear01_B.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 16 节、本 CHANGELOG、`GAPS.md`（新增 GAP-023）。
- 验证方式：`88 PASS, 0 FAIL`；A 组 1 头/30 齿/`i=30`/`λ=9.93°`；B 组 2 头/40 齿/`i=20`/`λ=19.15°`；B 组样片蜗杆 4 圈、蜗轮 72°、采样帧角度误差最大 `2.05e-6°`；最小示例实际 `WORM_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅教学几何/运动学与 Blender 关键帧；未做共轭接触、摩擦、效率、寿命、自锁实验）
- 分支：`learning/mechanical-worm-gear-01`

---

## 2026-12-14（MechanicalScrewDrive01 · 丝杆螺母传动）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-SCREW-001`；关联 `MECH-RACK-001` 的旋转—直线对照；不改其状态
- 知识来源：本轮 `MechanicalScrewDrive01` 纯 Python 螺旋线/梯形带扫掠、理想旋转—直线运动学、Blender B 组 96 帧样片；标准丝杆/多头螺纹公式
- 变更内容：
  - 新增 `knowledge/SCREW_PRINCIPLES.md`、`SCREW_GEOMETRY.md`、`SCREW_KINEMATICS.md`。
  - 新增 `reusable/screw_geometry.py`、`screw_motion.py`、`screw_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/run_screw_tests.py`、`screw_validation_results.json`、`screw_test_results.txt`、`VALIDATION_REPORT.md`、`blender_motion.json`、`source_metrics.json`、`make_contact_sheet.py`。
  - 新增 `scripts/build_screw_drive.py`、`blend/MechanicalScrewDrive01_B.blend`、720×720 / 24 fps / 96 帧 / 4.000 s MP4、5 帧接触表。
  - 更新 `00_Overview/INDEX.md` 第 15 节、本 CHANGELOG、`GAPS.md`（新增 GAP-022）。
- 验证方式：`97 PASS, 0 FAIL`；A 组 `p=5 mm, lead=5 mm, λ=4.94°`；B 组 `p=4 mm, starts=4, lead=16 mm, λ=10.38°`；B 组样片 2 圈、螺母行程 `0.032 m`、采样帧位置误差最大 `1.79e-9 m`；最小示例实际 `SCREW_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅刚体运动学/几何与 Blender 关键帧；真实接触/摩擦/效率/寿命/自锁未验证）
- 分支：`learning/mechanical-screw-drive-01`

---

## 2026-12-14（MechanicalChainPolygonRefine01 · 链多边形相位细化）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；不重渲染、不改历史实验）
- 涉及条目：实验资产 `MECH-CHAIN-001` 的细化；关联 GAP-020、GAP-021；不改 30 条领域条目状态
- 知识来源：本轮 `MechanicalChainDrive01` 相位一致多边形位移推导、62 项自动测试与数值积分；旧平均速度 `ChainDrive` 对照
- 变更内容：
  - 新增 `knowledge/POLYGON_REFINEMENT.md`。
  - `reusable/chain_geometry.py` 增加 `polygon_phase`、`polygon_displacement`、`inverse_polygon_displacement`、`PolygonChainPath`、`make_polygon_chain_path`。
  - `reusable/chain_motion.py` 增加 `PolygonChainDrive`、`PolygonChainState`；新增 `chain_motion_average.py` 保留 `AverageSpeedChainDrive` 对照。
  - `reusable/chain_validation.py` 增加 `validate_polygon_chain`；修复追加时被截断的 `validate_chain_pair` 定义。
  - 新增 `validation/run_polygon_tests.py`、`polygon_test_results.txt`、`polygon_refine_results.json`、`POLYGON_REFINE_REPORT.md`、`plot_polygon_phase.py`、`polygon_phase_curves.png`；新增 `examples/polygon_minimal_example.py`。
  - 更新 `README.md`、`reusable/README.md`、`00_Overview/INDEX.md` 第 14.8 节、本 CHANGELOG、`GAPS.md`（新增 GAP-021）。
- 验证方式：`62 PASS, 0 FAIL`；A 组 `N=70,L=0.889 m,C_fit=0.300092 m`；B 组 `N=78,L=1.23825 m,C_fit=0.402230 m`；一圈积分 `0.1904999998 m` 对 `0.1905 m`；有限差分速度误差 `1.18e-8 m/s`；最小示例实际 `POLYGON_EXAMPLE_OK`
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS（本轮未调用 Blender 重渲染）
- 实际项目验证：否（仅代码/运动学验证；未做滚子接触、载荷、磨损、寿命验证）
- 分支：`learning/mechanical-chain-polygon-refine-01`

---

## 2026-12-14（MechanicalChainDrive01 · 链传动实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-CHAIN-001`；关联 `MECH-BELT-001`、`MECH-GEAR-001`、`MECH-PLANET-001`、`MECH-RACK-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalChainDrive01` 纯 Python 节圆/切线路径、整数链节、刚性多边形效应、Blender 工程与 96 帧 B 组样片；标准滚子链公式
- 变更内容：
  - 新增 `knowledge/CHAIN_PRINCIPLES.md`、`CHAIN_GEOMETRY.md`、`CHAIN_KINEMATICS.md`。
  - 新增纯 Python `reusable/chain_geometry.py`、`chain_motion.py`、`chain_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`chain_validation_results.json`、`blender_motion.csv`、`blender_metrics.json` 与可复现测试脚本。
  - 新增 `scripts/build_chain_drive.py`、`scripts/make_chain_stills.py`、`blend/MechanicalChainDrive01_B.blend`、4 s MP4、contact sheet 与关键帧。
  - 更新 `00_Overview/INDEX.md` 第 14 节、本 CHANGELOG、`GAPS.md`（新增 GAP-020）。
- 验证方式：A/B 两组 `54 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；A 组 `N=70`、`L=0.889 m`、`C=0.299576 m`；B 组 `N=78`、`L=1.238250 m`、`C=0.401703 m`；B 组 Blender 96 帧链节位置误差 `1.36e-8 m`、朝向误差 `1.12e-5°`；视频 1080×1080 / 24 fps / 4.000 s
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；滚子接触/张力/摩擦/寿命未验证）
- 分支：`learning/mechanical-chain-drive-01`

---

## 2026-12-14（MechanicalBeltDrive01 · 带传动实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-BELT-001`；关联 `MECH-GEAR-001`、`MECH-PLANET-001`、`MECH-RACK-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalBeltDrive01` 纯 Python 切线/圆弧几何、无滑动运动学、Blender 工程与两条 96 帧样片；标准带传动公式
- 变更内容：
  - 新增 `knowledge/BELT_PRINCIPLES.md`、`BELT_GEOMETRY.md`、`BELT_KINEMATICS.md`。
  - 新增纯 Python `reusable/belt_geometry.py`、`belt_motion.py`、`belt_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`belt_validation_results.json`、开/交叉两组 `blender_motion_*.csv`、`blender_markers_*.json`、`blender_metrics.json` 与可复现测试/分析脚本。
  - 新增 `scripts/build_belt_drive.py`、`scripts/render_belt_drive.py`、`blend/MechanicalBeltDrive01_open.blend`、`blend/MechanicalBeltDrive01_crossed.blend`、两条 4 s MP4、两条 contact sheet 与关键帧。
  - 更新 `00_Overview/INDEX.md` 第 13 节、本 CHANGELOG、`GAPS.md`（新增 GAP-019）。
- 验证方式：A/B 两组 × 开/交叉 `66 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；A 组开口近似带长相对误差 `3.44e-5`；Blender 两条 96 帧样片的带轮角度误差 `5.23e-5°` / `2.61e-5°`，带标记路径误差 `2.94e-8 m` / `2.93e-8 m`；视频 1080×1080 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；带体柔性/打滑/张力/摩擦未验证）
- 分支：`learning/mechanical-belt-drive-01`

---

## 2026-12-14（MechanicalPlanetaryGear01 · 行星齿轮实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-PLANET-001`；关联 `MECH-GEAR-001`、`MECH-RACK-001`、`MECH-CAM-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalPlanetaryGear01` 纯 Python 几何、Willis 运动学、Blender 工程与 96 帧样片；标准简单行星排公式
- 变更内容：
  - 新增 `knowledge/PLANETARY_PRINCIPLES.md`、`PLANETARY_GEOMETRY_AND_ASSEMBLY.md`、`PLANETARY_KINEMATICS.md`。
  - 新增纯 Python `reusable/planetary_geometry.py`、`planetary_kinematics.py`、`planetary_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`planetary_validation_results.json`、`blender_motion.csv`、`blender_metrics.json` 与可复现测试/分析脚本。
  - 新增 `scripts/build_planetary_gear.py`、`scripts/render_planetary_gear.py`、`blend/MechanicalPlanetaryGear01.blend`、`renders/MechanicalPlanetaryGear01_4s.mp4`、5 张关键帧与 contact sheet。
  - 更新 `00_Overview/INDEX.md` 第 12 节、本 CHANGELOG、`GAPS.md`（新增 GAP-018，修正 GAP-015 描述）。
- 验证方式：A/B 两组纯 Python 测试 `34 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；Willis 三态残差 0；A/B 组 24 步干涉 `0/0`；Blender 96 帧太阳角度误差 `2.61e-5°`、行星架 `6.53e-6°`、行星轮自转 `1.31e-5°`、行星中心半径 `1.84e-8 m`；视频 1080×1080 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；真实接触/载荷/内渐开线未验证）
- 分支：`learning/mechanical-planetary-gear-01`

---

## 2026-12-14（MechanicalTransmissionAPI · 传动模块接口加固）
- 变更类型：修改（接口兼容性 / 方向字段语义；无样片重制）
- 涉及条目：实验资产 `MECH-API-001`；关联 `MECH-GEAR-001`、`MECH-RACK-001`
- 知识来源：对 `gear_motion.py`、`rack_motion.py` 的构造期参数检查与方向边界测试
- 变更内容：
  - `ExternalGearPair` 新增压力角、齿顶高系数、齿根高系数一致性检查；不匹配抛 `ValueError`。
  - `RackPinionPair` 新增压力角、齿顶高系数、齿根高系数一致性检查；模数检查保留。
  - `RackPinionPair.sample()` 用 `displacement_positive_x` / `velocity_positive_x` 替代 `direction_positive_x`。
  - 新增 `experiments/MechanicalTransmissionAPI/` 接口测试与报告；更新两个 reusable README。
  - 更新 `INDEX.md` 第 11 节、本 CHANGELOG、`GAPS.md`（GAP-017 CLOSED）。
- 验证方式：新增接口测试 `22 PASS, 0 FAIL`；既有齿轮测试 `21 PASS, 0 FAIL`；既有齿条测试 `23 PASS, 0 FAIL`；不重新渲染
- 适用技术版本：Python 3.13.16
- 实际项目验证：否（仅接口/参数验证）

---

## 2026-12-14（MechanicalRackPinion01 · 齿轮齿条实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-RACK-001`；关联 `MECH-GEAR-001`、`MECH-CAM-001`、TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalRackPinion01` 纯 Python 几何、Blender 工程与 96 帧样片；标准齿轮齿条公式
- 变更内容：
  - 新增 `knowledge/RACK_PINION_PRINCIPLES.md`、`RACK_GEOMETRY.md`、`RACK_KINEMATICS.md`。
  - 新增纯 Python `reusable/rack_geometry.py`、`rack_motion.py`、`rack_validation.py`、`__init__.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`rack_validation_results.json`、`blender_motion.csv` 与可复现测试脚本。
  - 新增 `scripts/build_rack_pinion.py`、`scripts/render_rack_pinion.py`、`blend/MechanicalRackPinion01.blend`、`renders/MechanicalRackPinion01_4s.mp4`、5 张关键帧与 contact sheet。
  - 更新 `00_Overview/INDEX.md` 第 10 节、本 CHANGELOG、`GAPS.md`（GAP-016）。
- 验证方式：A/B/C 三组纯 Python 测试 `23 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；Blender 96 帧实测齿轮转角误差 3.286e−6°、齿条位移误差 1.370e−8 m；视频 1280×720 / 24 fps / 4.000 s / 96 帧
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS
- 实际项目验证：否（仅实验工程与运动学/几何筛查；真实接触/导轨/负载未验证）

---

## 2026-12-14（MechanicalGearPair01 · 外啮合直齿轮实验）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：实验资产 `MECH-GEAR-001`；关联 TA-001、QC-001、QC-002，但不改其状态
- 知识来源：本轮 `MechanicalGearPair01` 纯 Python 几何、Blender 工程与 96 帧样片；标准外啮合直齿轮公式
- 变更内容：
  - 新增 `knowledge/GEAR_PRINCIPLES.md`、`INVOLUTE_GEOMETRY.md`、`GEAR_KINEMATICS.md`。
  - 新增纯 Python `reusable/gear_geometry.py`、`gear_motion.py`、`gear_validation.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt`、`gear_validation_results.json`、`blender_motion.csv` 与可复现测试脚本。
  - 新增 `scripts/build_gear_pair.py`、`scripts/render_gear_pair.py`、`blend/MechanicalGearPair01.blend`、`renders/MechanicalGearPair01_4s.mp4`、4 张关键帧与 contact sheet。
  - 更新 `00_Overview/INDEX.md` 第 9 节、本 CHANGELOG、`GAPS.md`。
- 验证方式：A/B/C 三组纯 Python 测试 `21 PASS, 0 FAIL`；最小示例实际运行 `MINIMAL_EXAMPLE_OK`；Blender 96 帧实测主动轮 360.000010°、从动轮 −240.000007°、速度比 1.500000；视频 1280×720 / 24 fps / 4.000 s
- 适用技术版本：Python 3.13.16 标准库；Blender 4.5.10 LTS 用于场景与渲染，`reusable/` 不依赖 Blender
- 实际项目验证：是（`experiments/MechanicalGearPair01/`；仅刚体运动学/离散几何筛查，不是真实接触或制造验证）

## 2026-12-14（MechanicalCamFollower01 · 压力角接口修正）
- 变更类型：接口修正（无领域条目状态变更）
- 涉及条目：实验资产 `MECH-CAM-001`；`reusable/cam_profile.py`、`reusable/cam_validation.py`
- 知识来源：本轮接口审查与 `docs/pressure_angle_analysis.csv` 回归
- 变更内容：统一压力角为 `acos(abs(dot))` 的 `0°–90°` 无符号锐角；新增 `unsigned_acute_pressure_angle_deg`；增加点积 `-1/-0.5/0/+0.5/+1` 边界测试；更新接口文档与测试记录。
- 验证方式：Test A–F 实际运行，Test F PASS；A 组解析最大压力角保持 `28.4772226848801°`；原始 CSV/Blend/视频未改
- 适用技术版本：Python 3.13.16；Blender 4.5.10 LTS 仅原实验
- 实际项目验证：是（`experiments/MechanicalCamFollower01/validation/polygon_test_results.txt`）

## 2026-12-14（机械实验资产归档 · MechanicalCamFollower01）
- 变更类型：新增（实验知识资产 / 可复用模块 / 验证记录；无 30 条领域条目状态升级）
- 涉及条目：无（实验资产 `MECH-CAM-001`，不占 30 条计数）；关联 TA-001、QC-001、QC-002 但不改其状态
- 知识来源：已审核实验 `MechanicalCamFollower01`（基础提交 `8251d1a4c85f40d30c2254233a11cc77c404fea4`）及其 `docs/*.csv`、`docs/mechanism_summary.json`
- 变更内容：
  - 新增 `knowledge/CAM_FOLLOWER_PRINCIPLES.md`、`MOTION_LAWS.md`、`IMPLEMENTATION_GUIDE.md`。
  - 新增纯 Python `reusable/cam_motion.py`、`cam_profile.py`、`cam_validation.py`、`README.md`、`examples/minimal_example.py`。
  - 新增 `validation/VALIDATION_REPORT.md`、`KNOWN_LIMITATIONS.md`、`source_metrics.json`、`polygon_test_results.txt` 与可复现测试脚本。
  - 更新 `00_Overview/INDEX.md` 第 8 节、本 CHANGELOG、`GAPS.md`；根 README 增加实验资产入口。
- 验证方式：原始 CSV/JSON 重读 + 模块 A–E 实际测试；`minimal_example.py` 无 Blender 运行成功；`polygon_test_results.txt` 为 PASS
- 适用技术版本：Python 3.13.16 标准库；Blender 4.5.10 LTS 仅用于原实验，`reusable/` 不依赖 Blender
- 实际项目验证：是（`experiments/MechanicalCamFollower01/`，仅运动学/几何接触；不是弹簧—接触动力学）

## 2026-12-12（V1.3 · QC 防假通过修复）
- 变更类型：校验机制修复（无知识条目/状态变更）
- 涉及条目：无；仅 QC runner、通用规则验收描述、测试与报告
- 知识来源：V1.2 外部审核与本地失败用例
- 变更内容：
  - TH-001 校验帧号整数性、唯一性、连续性、声明范围与文件可读性，不再只看 `metrics.length`。
  - TH-002 取消空数组兜底；`consoleErrors` 必须存在且为数组，仅实际读取成功且为空才 PASS。
  - TH-021 逐主体校验字段存在、有限数值、至少两个有效采样点、镜头内帧连续性；区分字段缺失/无效数值/采样不足/空间跳变；跨镜头不比较。
  - 新增 18 项防假通过测试；QC 边界套件 35/35、最终汇总 32/32；TC-001 原 21 项 ID 回归通过。
- 验证方式：自动化测试实际执行，证据 `artifacts/V1.1/qc-boundary-tests.json`、`artifacts/V1.1/v1.2-final-tests.json`
- 适用技术版本：Node.js（QC runner）；无 Blender/Three.js 版本变更
- 实际项目验证：否（TC-001 最小 Web 用例回归通过，不代表完整短片或艺术质量）

## 2026-12-12（V1.1 第二轮修复 · 校验机制 V1.2）
- 变更类型：校验机制修复 + 配置分层 + 证据质量提升 + 隐私清理
- 涉及条目：RC-002~011（新增研究进度/类型）、CA-001、VFX-001/002、PP-002/003（技术准确性修订）；条目状态均未升级
- 知识来源：Blender 4.5 LTS 官方手册（glTF 导出、Rigid Body Cache、Compositing）、MDN Web Audio/OfflineAudioContext、three.js examples 索引、Remotion Showcase/Automate、GitHub Unwrapped 官方仓库
- 变更内容：
  - `metadata_validator.mjs` 改为严格 `status↔evidence_level` 映射；DEPRECATED/supersedes、related、category、空值、占位 source 全部强校验；新增 22 个自动化测试。
  - `QC_THRESHOLDS.json` 升 v2：12 项通用规则；新增 `QC_PROFILES/TC-001.json`（11 个必填字段 + 13 项项目专用检查）；`validate_qc.mjs` 改为通用 runner（`--project`）。
  - 修复空目录/缺帧/文件数/黑场豁免/多主体多镜头/跨镜头边界/像素与字节比较/确定性开关/linear 策略/非硬性 REVIEW；新增 17 个边界测试。
  - RC-006~009 链接细化到具体作品/示例 URL，新增 `research_progress`/`study_type`，未拉片不写时间码；新增参考案例模板。
  - 公开仓库移除 `.workbuddy/memory/*` 跟踪并加入 `.gitignore`；删除 TC-001 渲染脚本中的本机 Chrome 绝对路径，改为 `CHROME_PATH`。
- 验证方式：metadata 22/22；metadata 全库 30 条 0 错误；QC 边界 17/17；TC-001 原 21 项 ID 全部通过（25 项中 24 PASS / 1 SKIPPED）；链接 0 失效；9 个 JSON 解析通过；最终汇总 14/14
- 适用技术版本：Blender 4.5 LTS 文档锚点；Three.js 官方 examples 当前版本；Node 22.23.4 / sharp 0.33.5（TC-001 本地依赖未变）
- 实际项目验证：否（未新增成片；TC-001 回归仅证明最小 Web 用例）

## 2026-12-12（V1.1 · 架构审查与专业化升级）
- 变更类型：状态体系重构 + Metadata 统一 + QC 规则分类 + 新增领域与案例 + 验证体系
- 涉及条目：AP-001~FC-001（11 条状态重定）；CA-001~003、VFX-001~003、PP-001~003（新增 9 条）；RC-002~011（新增 10 个案例）
- 知识来源：Blender Manual（Armatures/Physics/Compositor 等）、Three.js Docs/Examples、MDN Web Audio API、Remotion Docs/Showcase、Blender Studio 官方作品页、本库 TC-001 证据
- 变更内容：建立 STATUS_SYSTEM/METADATA_SCHEMA/AGENT_USAGE/VALIDATION_MATRIX；新增 3 个专业领域与 10 个案例；QC_THRESHOLDS 升 v1.1 并分为 7 硬性/6 原则/8 项目参数；TC-001 证据边界重定义为 LIMITED_PRODUCTION；新增 GAP-006~010
- 验证方式：metadata_validator 30 条 0 错误；link_checker 21 链接 0 失效；validate_qc 21/21 PASS 且 7 项硬性约束全通过；官方来源页面访问核验
- 适用技术版本：Three.js 0.160.1 / Node 22.23.4 / sharp 0.33.5 / ffmpeg 9.1；Blender 4.x 基线（官方文档已 5.3，未升级）
- 实际项目验证：否（本轮未新增成片；基于 TC-001 证据重新界定范围）

## 2026-12-12（第五批 · GAP-002/003/004 补齐）
- 变更类型：新增条目 + 规范补强
- 涉及条目：QC-002（新增，PRODUCTION）；AP-001 等 10 条为阈值来源，状态不变
- 知识来源：本库 10 条 PRODUCTION 条目 + TC-001 成片证据 + npm 上游版本核验（2026-12-12）
- 变更内容：产出 QC_THRESHOLDS.json（18 项阈值）+ validate_qc.mjs + qc-threshold-report.json（18/18 PASSED）；锁定 TECH_BASELINE.md；建立 ALIASES.md 与 aliases.json；关闭 GAP-002/003/004
- 验证方式：自动阈值校验 18/18 PASS；别名与阈值 JSON 解析通过；TC-001 人工审片结论复核
- 适用技术版本：Three.js 0.160.1 / Node 22.23.4 / sharp 0.33.5 / ffmpeg 9.1；基线见 TECH_BASELINE.md
- 实际项目验证：是（`artifacts/TC-001/qc-threshold-report.json`）
- 复审触发规则：跨验证锚点升级；三组核心 API 变更；渲染链版本变化；官方 breaking change；无法归因的视觉变化。任一触发须重跑 TC-001 等级用例并回填基线后方可生效

## 2026-12-12（第四批 · TC-001 执行）
- 变更类型：状态升级 + 成片产出
- 涉及条目：AP-001, CINE-001, VD-001, LMR-001, DS-001, TA-001, MG-001, QC-001, RC-001, FC-001（VERIFIED → PRODUCTION）
- 知识来源：TC-001 实际渲染成片与逐帧审片证据
- 变更内容：产出 150 帧 PNG、preview.mp4、10 项证据文件；TC-001 PASSED；GAP-005 关闭
- 验证方式：成片逐帧检查 + 10 项断言 + 确定性双渲染逐像素比对 + 零控制台错误
- 适用技术版本：Three.js r160.1 / Chrome headless / ffmpeg 9.1
- 实际项目验证：是（`artifacts/TC-001/`）
- 执行修正：CINE-001 断言机位距离 5→3.5m 光学不自洽，改为 5→2.6m 后复检通过；favicon 404 修正后重渲染

## 2026-12-12（第三批）
- 变更类型：新增
- 涉及条目：TC-001（验证用例，非知识条目）
- 知识来源：本库 10 条 VERIFIED 条目
- 变更内容：产出首个成片验证用例 TC-001，定义 10 项逐条断言、执行步骤、证据清单与通过标准；GAP-005 置 IN_PROGRESS
- 验证方式：用例设计阶段，尚未执行
- 适用技术版本：Three.js r160+ / Remotion 4.x
- 实际项目验证：否（用例待执行）

## 2026-12-12（第二批）
- 变更类型：新增
- 涉及条目：VD-001, LMR-001, DS-001, TA-001, MG-001, QC-001, RC-001, FC-001
- 知识来源：Blender Manual、Three.js Docs、Remotion Docs、GSAP Docs、Wikipedia、Animation Mentor、内部条目 AP-001
- 变更内容：补齐 GAP-001 剩余 8 个领域的首批 VERIFIED 条目；更新 INDEX 条目总表与各领域 README；关闭 GAP-001
- 验证方式：官方来源核验 + 示例逻辑自检 + 视觉标准可检查；未成片验证
- 适用技术版本：Blender 4.x / Three.js r160+ / Remotion 4.x / GSAP 3.x
- 实际项目验证：否

## 2026-12-12
- 变更类型：初始化
- 涉及条目：全部（骨架）
- 知识来源：用户提供的 V1.0 规范文档
- 变更内容：建立 00_Overview 索引/日志/缺口/模板/审阅报告，10 个领域目录及 README，2 条示范条目（AP-001、CINE-001）
- 验证方式：结构核验（目录、命名、模板字段一致性）；示范条目来源为官方技术文档
- 适用技术版本：Blender 4.x / Three.js r160+ / Remotion 4.x / GSAP 3.x
- 实际项目验证：否
