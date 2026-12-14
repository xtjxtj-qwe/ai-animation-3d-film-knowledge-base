# MechanicalRatchetPawl01

棘轮与棘爪：24 齿 A 组、36 齿 B 组，理想单向分度。

## 资产

| 类别 | 路径 |
|---|---|
| 知识 | `knowledge/PRINCIPLES.md`、`GEOMETRY.md`、`KINEMATICS.md`、`IMPLEMENTATION_GUIDE.md` |
| 模块 | `reusable/ratchet_geometry.py`、`ratchet_motion.py`、`ratchet_validation.py` |
| 示例 | `examples/minimal_example.py` |
| 测试 | `validation/run_ratchet_tests.py`（83 PASS） |
| Blender | `blend/MechanicalRatchetPawl01.blend` |
| 样片 | `renders/ratchet_pawl_01.mp4`（4.5 s，720×720，24 fps） |
| 接触表 | `renders/ratchet_contact_sheet.png`、`renders/stills/` |

## 运行

```powershell
python examples/minimal_example.py
python validation/run_ratchet_tests.py
blender -b -P scripts/build_ratchet_pawl.py -- --render
```

## 结论

一个周期 0.60 s：0.45 s 驱动前进一个步距角，0.15 s 抬爪复位且轮保持。反向请求不产生负位移。测试和 Blender 采样见 `validation/`。
