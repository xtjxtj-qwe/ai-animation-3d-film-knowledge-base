# Stage 19 跨模块复用说明：场地、施工、街区与程序化如何共用同一底座

> 本文件是 ARCH-13 / ARCH-14 / ARCH-15 / ARCH-16 四课的共用约定。四课不是四个独立 demo，而是同一套参数、坐标、对象注册、关系、验证与渲染链上的四种表达。

## 1. 复用清单

| 能力 | 唯一实现位置 | Stage 19 用法 | 是否新建第二套 |
|------|--------------|---------------|----------------|
| 单位 / 容差 / 哈希 | `ArchitectureFoundation01/src/core/units.js` | 全部几何比较走 `TOL_MM`；双哈希走 `hashOf()` | 否 |
| AABB 空间判定 | `ArchitectureFoundation01/src/validation/geometry.js` 范式；本目录 `overlap2()` | 退界、间距、道路接出入口、街区避让、压主楼判定 | 否；仍无 CSG/OBB/SAT |
| 对象 schema | Stage16–18 的 `{id,type,group,system,role,bbox,size,attrs}` | 新构件按同一 schema 注册 | 否 |
| 关系 schema | Stage17/18 的 `{id,kind,from,to,...}` | `gate_to_road` / `column_on_foundation` / `beam_end_on_column` / `slab_on_beam` / `building_on_parcel` | 否 |
| 参数真值 | `config/demo.js` | 四课参数分区：`site` / `construction` / `urban` / `buildings` / `cameras` | 否 |
| 浏览器骨架 | `tests/browser_harness.mjs`（由 Exp03 复制适配） | QA 与截图共用 | 复制薄粘合层，非并行实现 |
| 渲染链 | CDP `seekFrame` → PNG → ffmpeg → manifest | 240 帧 / 8 s / 1280×720 | 复制并适配 Stage19 字段 |
| 负向机制 | `checks.js refit()` + Node 变异测试 | 26 项 Node 负向 + 5 项清单负向 | 沿用范式 |

## 2. 接口边界

```
config/demo.js（唯一参数真值）
        ├── site       → model.js → 红线/控制线/台地/道路/出入口/广场/绿地
        ├── buildings  → model.js → 基础/柱/梁/板/围护/室内（ARCH-16 构件级）
        ├── urban      → model.js → 4 地块 + 12 个 box-only 体量（ARCH-15）
        └── construction → model.js → componentPhase / dependencies / lifts / tempIds
                                │
                    checks.js：SP / CS / UB / PG 各 8 项
                                │
                    demo_scene.js：阶段显隐 + 物体运动 + 相机路径 + 6 视图
```

边界规则：

1. **场地不定义结构。** 场地只给边界、台地、道路与开放空间；建筑基底从台地推导，但柱梁板由 ARCH-16 生成器负责。
2. **施工不改写几何。** 施工阶段只给 `componentPhase` / `depends_on` / `lifts`，不生成新的永久构件几何。
3. **街区不冒充建筑。** 街区体量只有 AABB 与模块元数据，不能进入 `column_on_foundation` 等结构关系。
4. **相机不冒充物体。** 物体运动来自 `kinematics`，相机运动来自 `cameras.path`，两者分别探测、分别验证。
5. **变异走同一入口。** 所有负向证据通过 `refit()` 变异后重算，不手改检查期望值。

## 3. 坐标与层序硬约束

| 约束 | 口径 | 验证 |
|------|------|------|
| 数据层单位 | mm，+Z up；场景层 m，Y up，映射 `W(x,y,z)=[(x−90000)×0.001, z×0.001, −(y−70000)×0.001]` | `B02`/`B06` |
| 建筑基底 | 由中心 y 所属台地推导 z，不写死 | SP6 |
| 红线/控制线 | 模型是边界占位，渲染必须是 `LineSegments` | B15 |
| 场地平面要素 | 道路/广场/绿地/坡道按台地标高 + 层序偏移绘制 | B15 |
| 塔吊臂 | 作为 `tower_crane` 子构件，随父节点旋转 | B16 |
| 出入口 | 与道路几何投影重叠才有 `gate_to_road` 关系 | SP4 |

## 4. 验证分组归属

| 组 | 课程 | 项数 | 判定对象 |
|----|------|------|----------|
| SP1–SP8 | ARCH-13 | 8 | 红线、退界、间距、道路出入口、朝向、高程、开放空间、布局变体 |
| CS1–CS8 | ARCH-14 | 8 | 阶段状态机、依赖链、临设、吊装、竣工完整性、时间窗、真实运动 |
| UB1–UB8 | ARCH-15 | 8 | 地块、高度分布、退界、实例位置、混合体量、分布变体、压主楼、LOD |
| PG1–PG8 | ARCH-16 | 8 | 轴网/楼层/体量变体、LOD、实例统计、哈希一致、镜头、装配关系 |

总共 32 项，全部在 Node 与浏览器内运行。Node 另有 26 项负向，证明检查不是“永远通过”。

## 5. 综合场景为什么不会散架

综合场景共用一份模型。`seekFrame(f)` 同时推进施工阶段、物体运动、相机位置和布局切换；`setLayout()` / `setDistribution()` 会重建场景并重算哈希。任何一处参数变化都会影响：

- 模型身份（hash / hash_full）；
- 32 项检查；
- 关键帧清单与渲染清单；
- 浏览器 QA 与视频 SHA。

因此渲染清单必须绑定模型身份，不允许用旧帧配新模型。

## 6. 复用带来的限制

- 内核仍是 AABB，无 CSG/OBB/SAT：街区避让是平面投影搜索，不是网格级碰撞（GAP-118 延续）。
- 所有尺寸仍是教学假设，不引用规范条文（GAP-109 延续）。
- 街区是 box-only，不是真实城市资产库（GAP-104 延续）。
- 材质仍为简单 Lambert 色块，不是 PBR 材质库（GAP-120 延续）。
- 施工动画是状态机 + 插值，不是动力学或施工安全仿真。

 Stage19 不关闭任何既有 GAP；真实性等级保持 `STRUCTURE_VALIDATED`。
