# 约束与 Driver 说明

## 结论

这套机构最适合的组合是：

1. **Parent**：门体、门上的 clevis、铰链套筒全部父级到 `HingePivot`；缸体、杆父级到 `CylinderAim`。
2. **LIMIT_ROTATION**：限制门 0°–95°，只防越界，不参与主动画。
3. **TRACK_TO**：让 `CylinderAim` 的本地 +Y 始终指向 `DoorClevis`；只负责“朝向”，不负责“长度”。
4. **Driver + LOC_DIFF**：`PistonRod.scale.y = span - 0.80`，`span` 是世界空间距离 `CylinderAim ↔ DoorClevis`；负责“长度”。
5. **F-Curve**：门角是输入，使用 Bezier/AUTO_CLAMPED 关键帧；杆长是输出，不单独 K 帧。

没有使用 IK。这里只有两个刚性连接点和一个已知缸体长度；IK 会增加控制链，但对“杆长 = 两点距离 - 缸长”没有额外价值。

## 关键代码

```python
# 1. 固定端 aim
aim = empty("CylinderAim", B)
con = aim.constraints.new('TRACK_TO')
con.target = clevis
con.track_axis = 'TRACK_Y'
con.up_axis = 'UP_Z'

# 2. 杆长 Driver
fc = rod.driver_add("scale", 1)
drv = fc.driver
drv.type = 'SCRIPTED'
var = drv.variables.new()
var.name = "span"
var.type = 'LOC_DIFF'
var.targets[0].id = aim
var.targets[1].id = clevis
var.targets[0].transform_space = 'WORLD_SPACE'
var.targets[1].transform_space = 'WORLD_SPACE'
drv.expression = "span - 0.80"

# 3. 门行程保护
lim = hinge.constraints.new('LIMIT_ROTATION')
lim.use_limit_z = True
lim.min_z = 0.0
lim.max_z = math.radians(95.0)
```

Blender 4.5.10 的 DriverVariable `transform_space` 枚举是 `WORLD_SPACE`，不是 `WORLD`；写成 `WORLD` 会抛出 TypeError。

## 为什么不用直接 keyframe 杆

如果分别对门和杆 K 帧，会得到两个独立插值：门角曲线和杆长曲线不会自动满足 `span = |B-P|` 的几何关系，连接点会在中间帧漂移。即使首尾对齐，中间也会出现穿插或脱开。

Driver 把杆长变成门角的函数，任何门角变化都会立即重新计算杆长。数据里最大连接间隙 `3e-7 m`，基本是浮点误差。

## 这个方案的边界

- `TRACK_TO` 只有一个朝向解，不能表达球铰的额外自由度；本场景为平面机构，足够。
- `TRACK_TO` 在目标到原点时没有意义；本场景 B 与 P 始终相隔 2 m 左右，不会退化。
- Driver 是运动学约束，不计算油压、流量、摩擦、负载、惯性、杆的屈曲或缸内碰撞。
- `scale.y` 改变杆的视觉长度，不提供真实活塞截面或密封结构。
- 若要把这套机构扩展为真正的液压缸，应改为：缸体/杆实体 + 行程 limit + 两端球铰约束 + 物理或至少接触检查，不应只靠缩放。
