# MechanicalClutchBrake01 · 多片摩擦离合器与盘式制动器

> 第五阶段任务 4 | 分支 `learning/mechanical-clutch-brake-01` | 资产 ID `MECH-CLB-001` | 状态 `VERIFIED`（运动学与理想容量）/ `LIMITED`（真实摩擦动力学未验证）

多片摩擦离合器的接合—同步过程，与盘式制动器的夹紧—停止过程，放在同一根轴上。

- 离合器：3 片从动盘 → `z = 6` 个摩擦面 → 7 片片包；
- 制动器：φ190 制动盘 + 两侧摩擦块（`z = 2`）；
- 两者共轴：同一惯量，两个摩擦装置互相竞争，谁赢由转矩比算出。

## 快速开始

```powershell
python experiments\MechanicalClutchBrake01\examples\minimal_example.py       # 容量 / 接合 / 制动 / 组合
python experiments\MechanicalClutchBrake01\validation\run_clutch_brake_tests.py   # 76 项
blender -b -P experiments\MechanicalClutchBrake01\scripts\check_clutch_brake.py  # 108 帧回读
```

```python
import sys; sys.path.insert(0, REPO)
from experiments.MechanicalClutchBrake01.reusable import ClutchSpec, BrakeSpec, CombinedDrive
ClutchSpec().capacity()          # 251.16 N*m（均匀磨损假设）
BrakeSpec().torque()             # 93.708 N*m（两侧）
```

## 数字速览

| 项目 | 值 |
| --- | --- |
| 摩擦面数 z / 片包成员 | 6 / 7 |
| `r_mean` 磨损 / 压力 | 57.500 / 59.275 mm（+3.09%） |
| 容量 磨损 / 压力假设 | 251.160 / 258.915 N·m |
| 片包长 开 / 闭 / 活塞行程 | 31.7 / 24.5 / 7.2 mm |
| 制动 `r_eff` / 转矩（两侧） | 68.500 mm / 93.708 N·m |
| 接合同步（I=0.045，Δω=25） | 解析 4.48 ms / 积分 4.40 ms |
| 制动停止（同工况） | 解析 12.01 ms / 积分 12.00 ms，转角 8.58° |
| 测试 | 76 PASS / 0 FAIL |
| Blender 回读 | 8 PASS / 0 FAIL，角度 1.5e−05°，位置 1e−06 mm |
| 样片 | 108 帧 / 4.5 s / 720×720 / 24 fps / 372 KiB |

## 三类资产

| 类型 | 位置 |
| --- | --- |
| 可复用知识 | [PRINCIPLES](knowledge/PRINCIPLES.md) · [GEOMETRY](knowledge/GEOMETRY.md) · [KINEMATICS](knowledge/KINEMATICS.md) · [IMPLEMENTATION_GUIDE](knowledge/IMPLEMENTATION_GUIDE.md) |
| 可调用模块 | [reusable/README.md](reusable/README.md)（`ClutchSpec`/`ClutchDrive`/`BrakeSpec`/`BrakeDrive`/`CombinedDrive`）+ [minimal_example.py](examples/minimal_example.py) |
| 验证证据 | [VALIDATION_REPORT](validation/VALIDATION_REPORT.md) · [KNOWN_LIMITATIONS](validation/KNOWN_LIMITATIONS.md) · [test_results.txt](validation/test_results.txt) · [validation_results.json](validation/validation_results.json) · [blender_readback.json](validation/blender_readback.json) · [source_metrics.json](validation/source_metrics.json) |

## 样片

`renders/clutch_brake_01.mp4`（4.5 s）。画面依次为：片包张开 → 压紧（关闭 24 mm）→ 输出轴与制动盘同步转（盘上 6 个螺栓凸台可读转角）→ 摩擦块夹住 → 输出轴减速停住 → 松开仍静止 → 再次接合重新转动。

场景参数与模块默认值不同（教学放大，已在文档声明）：片厚 4 mm、片间气隙 4 mm、制动惯量 2.5 kg·m²、夹紧力 400 N、摩擦块行程 8 mm。

## 明确不声明的事

- 251 N·m 是**理想容量**（代数），不是实测夹紧力；
- 4.4 ms 接合、12 ms 停止是**教学级 1-DOF 模型**结果，不是摩擦动力学仿真；
- 未验证：热衰退、粘滑、压力建立曲线、片间弹性、磨损寿命、真实标定（GAP-034）。