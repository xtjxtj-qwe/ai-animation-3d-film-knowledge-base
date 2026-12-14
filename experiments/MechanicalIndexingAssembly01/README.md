# MechanicalIndexingAssembly01

教学级机械间歇送料组合装置：四槽日内瓦工作台负责 90° 分度，凸轮直动推料杆负责推出工件，主输入轴每转一圈完成一次“进入 → 分度 → 停歇 → 推料 → 退回”。

## 快速开始

```powershell
cd experiments\MechanicalIndexingAssembly01
$env:PYTHONDONTWRITEBYTECODE="1"
python examples\minimal_example.py
python validation\run_indexing_tests.py
```

预期：`INDEXING_EXAMPLE_OK`、`SUMMARY: 44 PASS, 0 FAIL`。

## 模块

```python
from reusable import IndexingSpec, IndexingAssemblyDrive

spec = IndexingSpec()
drive = IndexingAssemblyDrive(spec)
state = drive.sample(1.6)
```

- `indexing_assembly_geometry.py`：参数、工位、推料行程、几何边界。
- `indexing_assembly_motion.py`：Geneva 台角、凸轮升程、推料杆、工件轨迹。
- `indexing_assembly_validation.py`：相位、五周期、几何、连续性检查。
- `phase_controller.py`：阶段常量表与无缝覆盖检查。

## 复用

```python
from experiments.MechanicalGenevaDrive01.reusable.geneva_motion import GenevaDrive
from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion
```

几何还复用 `build_geneva_wheel`、`build_lock_cam`、`build_crank_arm`。没有复制改名，也没有强塞差速器、齿轮副或肘节。

## 相位

| u | 阶段 | 台角 | 推料杆 |
| --- | --- | --- | --- |
| 0–0.04 | 工件进入 | 0°→-14° | 0.318 |
| 0.04–0.25 | 分度 | →-90° | 0.318 |
| 0.25–0.28 | 停歇定位 | -90° | 0.318 |
| 0.28–0.4167 | 接近 | -90° | →0.458 |
| 0.4167–0.5833 | 推料 | -90° | 0.458 |
| 0.5833–0.75 | 退回 | -90° | →0.318 |
| 0.75–1.0 | 空闲 | -90° | 0.318 |

## 样片

- `renders/indexing_assembly_01.mp4`：720×720、24 fps、192 帧、8.0 s；
- 两个完整分度/推料循环；
- `renders/indexing_contact_sheet.png`：6 帧接触表；
- `renders/stills/`：9 张代表帧。

## 验证摘要

- 44 项测试全部通过；
- 五个周期累计台角 `-450°`；
- 推料头前缘最大 `0.465 m`，工件推出到 `0.490 m`，越过 `0.455 m` 台面边缘；
- Blender 回读：台角误差 `5.01e-6°`，推料杆 `1.32e-8 m`，工件 `1.09e-8 m`。

## 边界

工件刚体、无摩擦、无接触力、无 Geneva 锁止共轭面、无凸轮压力角；不能用于节拍精度、寿命或驱动力计算。详见 `validation/KNOWN_LIMITATIONS.md`。
