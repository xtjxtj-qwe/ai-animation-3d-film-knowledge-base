# MechanicalGenevaDrive01

外日内瓦槽轮机构：A 组 4 槽（90° 分度），B 组 6 槽（60° 分度）。

## 资产

| 类别 | 路径 |
|---|---|
| 知识 | `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md` |
| 模块 | `reusable/geneva_geometry.py`、`geneva_motion.py`、`geneva_validation.py` |
| 示例 | `examples/minimal_example.py` |
| 测试 | `validation/run_geneva_tests.py`（100 PASS） |
| Blender | `blend/MechanicalGenevaDrive01.blend` |
| 样片 | `renders/geneva_drive_01.mp4`（4.5 s，720×720，24 fps） |
| 接触表 | `renders/geneva_contact_sheet.png`、`renders/stills/` |

## 运行

```powershell
python examples/minimal_example.py
python validation/run_geneva_tests.py
blender -b -P scripts/build_geneva.py -- --render
```

## 结论

曲柄连续旋转，槽轮只在驱动销进入槽时分度，其余时间停歇；入口/出口速度比为零。锁止凸轮为近似几何，不是接触模型。
