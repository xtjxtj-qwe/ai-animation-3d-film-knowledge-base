# assembly_structure — 机械装配树与坐标变换模块

纯 Python（标准库），无 Blender 依赖。长度 m，角度 rad，四元数 `(x,y,z,w)`。

## 模块

| 文件 | 职责 |
|------|------|
| `transform.py` | `Transform`、齐次矩阵、四元数、父子合成、逆、点变换、pivot 旋转 |
| `datum.py` | `Axis` / `Plane` / `Point` 基准、平行/同轴/距离检查 |
| `joint.py` | `Joint` 数据模型（fixed / revolute / prismatic + cylindrical/rigid 声明）、DOF、限位 |
| `assembly_tree.py` | `Node` / `AssemblyTree`：Part/SubAssembly/Assembly、父子层级、局部/世界变换、JSON |
| `assembly_solver.py` | `AssemblySolver`：约束驱动、世界变换重算、冲突检查、导出/重建 |
| `assembly_schema.json` | JSON Schema draft 2020-12（装配树 + joints） |
| `../../examples/assembly_minimal_example.py` | 最小可运行示例 |
| `test_assembly_structure.py` | 单元测试 51 项 |

## 最小调用

```python
from assembly_tree import Node, AssemblyTree
from transform import Transform
from datum import Axis
from joint import Joint
from assembly_solver import AssemblySolver

tree = AssemblyTree.create("Machine")
base = tree.root.add(Node.subassembly("Base"))
base.add(Node.part("Crank", local_transform=Transform.from_translation(0.2, 0, 0)))
joint = Joint("J1", "revolute", "Base", "Crank", datum=Axis((0.2,0,0), (0,1,0)))
solver = AssemblySolver(tree, [joint])
pose = solver.solve({"J1": 1.5707963})
print(pose.world["Crank"].position)   # 世界变换由树计算，不读 Blender
```

## 关键边界

- **Blender 父子 ≠ 机械约束**：本模块独立表达约束，`.blend` 只做可视化/回读。
- 驱动是非破坏性的：`solve()` 返回位姿，`apply()` 才写回，`reset_states()` 恢复。
- 过约束/欠约束是"明显冲突提示"，不是完整自由度求解器。
- Cylindrical / Slider / Rigid 只在知识文档声明数学含义，未实现求解。
- `world_transform` 每次从树重算；手动写世界坐标不算装配结果。

## 复现

```bash
python test_assembly_structure.py     # TOTAL 51: PASS 51 / FAIL 0
python examples/assembly_minimal_example.py  # ASSEMBLY_MINIMAL_EXAMPLE_OK
```
