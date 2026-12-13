# 机构说明

## 坐标与部件

| 名称 | 世界坐标 / 关系 |
|---|---|
| 固定铰链轴 H | `(-0.80, 0.00, 1.25)`，轴向世界 Z |
| 液压缸固定端 B | `(1.55, -0.95, 1.35)`，红色基座销 |
| 门体铰接点 P | 相对 H 的局部坐标 `(0.50, -0.18, 0.15)`，绿色销 |
| 门 | 1.60 × 2.20 × 0.16 m 重型板，门体原点在铰链侧，父级 `HingePivot` |
| 缸体 | 本地 Y 0–0.80 m，父级 `CylinderAim` |
| 活塞杆 | 本地 Y 0–1.0 m，网格原点在缸体前端 Y=0.80，`scale.y` 由 Driver 控制 |
| 杆端 | `RodTip` 在杆本地 Y=1.0，绿色销；杆端位置 = B + aim_dir × (0.80 + scale.y) |

## 层级

```text
HingePivot (H, Z rotation)
├── DoorLeaf
│   ├── DoorInnerPlate
│   ├── DoorRib_V0/V1/V2, DoorRib_Top/Bottom
│   └── HingeBarrel_0/1
└── DoorClevis (P local; ClevisPlate/Neck/Pin)

CylinderBase (B; BasePin red)
CylinderAim (B; TRACK_TO DoorClevis)
├── CylinderBody (Y 0..0.80; rear/front collars)
└── PistonRod (origin Y=0.80; mesh 0..1, Y scale driven)
    └── RodTip (Y=1.0; RodEndPin green)
```

`DoorClevis` 不 parent 到 `DoorLeaf` 的网格中心，而是直接 parent 到 `HingePivot`。原因是门体 object origin 在门中心，若把 clevis 以门体为父级会把它带到错误位置；直接以铰链为父级，local P 的旋转结果才是 `H + R(θ)P`。

## 铰链

- `HingePivot` 位置固定，只旋转 Z。
- 门体、门板、铰链套筒、门上的 clevis 都是它的子级。
- `HingeAxisPin` 是静态圆柱，轴向 Z，位置 H；上下各有一个端帽，便于在画面中读出轴的位置。
- `LIMIT_ROTATION` Z 0°–95°，仅作行程保护；实际运动由 F-Curve 给出。
- 数据核对：铰链世界坐标漂移最大 `7e-8 m`。

## 液压缸

- 缸体固定端在 B；缸体 mesh 的本地 Y=0 就在 B，因此缸体围绕 B 只旋转、不漂移。
- `CylinderAim` 是 B 处的空物体，`TRACK_TO` 指向 `DoorClevis`，本地 +Y 指向目标，`UP_Z` 保持滚转稳定。
- `PistonRod` 也在 `CylinderAim` 下，本地原点在缸体前端；它继承 aim 的方向，只改变 Y 向长度。
- 杆端 `RodTip` 在杆本地 Y=1.0，因此端点精确落在 `span` 的末端。

## 运动

- f1–f24：静止，门 0°。
- f24–f144：打开，门 0° → 95°；关键帧 24/36/60/90/120/138/144，对应 0/2/18/44/76/91/95°。
- f144–f192：保持 95°。
- 没有相机运动；固定侧向 3/4 机位用于检查机构。
