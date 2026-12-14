# MechanicalWhitworthQuickReturn01

Whitworth 急回机构：曲柄—长槽摇杆—连杆—滑块。

## 资产

| 类别 | 路径 |
|---|---|
| 知识 | `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md` |
| 模块 | `reusable/whitworth_geometry.py`、`whitworth_motion.py`、`whitworth_validation.py` |
| 示例 | `examples/minimal_example.py` |
| 测试 | `validation/run_whitworth_tests.py`（70 PASS） |
| Blender | `blend/MechanicalWhitworthQuickReturn01.blend` |
| 样片 | `renders/whitworth_quick_return_01.mp4`（4.5 s，720×720，24 fps） |
| 接触表 | `renders/whitworth_contact_sheet.png`、`renders/stills/` |

## 运行

```powershell
python examples/minimal_example.py
python validation/run_whitworth_tests.py
blender -b -P scripts/build_whitworth.py -- --render
```

## 结论

A 组急回比 2.178：工作 246.7°、回程 113.3°；滑块行程 0.289 m。B 组增大曲柄半径后 K=2.639。急回比由极位几何计算，不是写死节奏。
