# 多机构同场景架构（Stage 13）

> 实验目录：`experiments/MechanicalMultiMechanismScene01/`
> 分支：`learning/mechanical-multi-mechanism-scene-01`（基线 `learning/mechanical-animation-generalization-01` @ `a8d4fb137b87dc4358c829c233edac0b751a79b7`）
> 证据等级：**VERIFIED（本机 Node v22.23.4 + Chrome 真实 WebGL）**；工程级边界见文末 GAP。

## 0. 一句话结论

一个 `THREE.Scene`、一个主时间轴、一台场景级相机/灯光/HUD，装下两个**未修改**的 Stage 12 机构
（日内瓦槽轮 `IDX` + 曲柄滑块 `FEED`）与一个场景级工件 `SCENE::payload`：机制零件 14 个（7+7）、
每帧被驱动对象 8 个（7 个 `REQUIRED_DYNAMIC` + 1 个工件），全局 ID 无冲突、同名局部件互不覆盖、
缺失必需件时整帧拒绝且不写任何对象。

## 1. 模块分层与复用

### 1.1 原样复用（只读，未改一行）

| 模块 | 路径（相对仓库 `experiments/`） | 复用点 |
|---|---|---|
| 坐标适配器 | `MechanicalAnimationGeneralization01/template/coordinate_adapter.js` | `partToTRS()`：单位/基/轴角 → 位置+四元数 |
| 对象注册表 | `MechanicalAnimationGeneralization01/template/scene_object_registry.js` | 角色表、`validate()`、`captureRest()`、静件 rest 比对 |
| 机构清单 | `MechanicalAnimationGeneralization01/template/mechanism_registry.js` | `get(mechanism_id)` → roles/basis/geometry_global/hud |
| 时间轴工具 | `MechanicalAnimationGeneralization01/template/timeline_controller.js` | 固定种子 LCG `sampleFrames()`（随机列表与浏览器共用） |
| 相机控制器 | `MechanicalAnimationGeneralization01/template/camera_controller.js` | orbit 轨迹 |
| HUD 渲染 | `MechanicalAnimationGeneralization01/template/hud_renderer.js` | 按 manifest `hud.readouts` 输出读数行 |
| 日内瓦机构 | `MechanicalAnimationGeneralization01/template/mechanisms/geneva_external_4slot/{geometry,manifest}.js` | 几何 + 角色 + 数据（`scene/geneva_data.js`，144 帧） |
| 曲柄滑块机构 | `MechanicalAnimationGeneralization01/template/mechanisms/slider_crank_inline/{geometry,manifest}.js` | 几何 + 角色（数据本阶段重采样） |
| 空间检测 | `MechanicalSpatialAssembly01/reusable/spatial_validation/` | `SpatialValidator.check_pair()`、`Mesh.from_local()`、`point_in_solid_multi()` |
| 运动学 | `MechanicalSliderCrank01/scripts/slider_kinematics.py::solve` | 送料导出的唯一数据源 |
| 浏览器 three | `Mechanical3DRenderingHyperFrames01/src/three.min.js` | 唯一 vendored 副本 |
| Node three | `artifacts/TC-001/node_modules/three/build/three.cjs` | 测试时把 `require('three')` 指到它，不复制入库 |

### 1.2 本阶段新增（`experiments/MechanicalMultiMechanismScene01/`）

| 文件 | 行数 | 职责 |
|---|---:|---|
| `config/scene_config.js` | 200 | **唯一**知道两机构按名字存在的地方：安装、时间映射、工艺阈值、相机/灯光、空间检查帧 |
| `src/scene_namespace.js` | 183 | 命名空间注册表 `<NS>::<local>`，冲突即抛错 |
| `src/mechanism_instance_registry.js` | 180 | 配置项 → manifest/geometry → 唯一 `mountRoot` → 全局 ID 的 `SceneObjectRegistry` |
| `src/master_timeline.js` | 244 | 单一主时间轴与显式整数时间映射（`data_frame = round(f*speed+offset)`） |
| `src/payload_carrier.js` | 203 | 工件承载件：领先面坐标、running-min 推料表、纯查表 `poseAt` |
| `src/process_interlock.js` | 322 | 基于实测事实的工艺状态机 + 6 条互锁规则 + 严格闸门 |
| `src/multi_mechanism_frame_driver.js` | 248 | 帧驱动器：全员校验（全有或全无）+ 只写被驱动件 + 快照/哈希 |
| `src/multi_mechanism_scene_manager.js` | 187 | 组装：场景灯光 → 实例 → 时间轴 → 承载件 → 工件 → 互锁 → 驱动器 |
| `template/multi_mechanism_scene_factory.js` | 72 | 浏览器侧 renderer/scene/camera 一次创建 |
| `scene/index.html` | 204 | 唯一页面：`?mode=frame|qa`、`?frame=`、`?view=`、`?camera=` |
| `scripts/export_feeder_frames.py` | 250 | 送料数据导出（200 帧、6.25°/帧、150°/s）+ 与 Stage 12 交叉核验 |
| `scripts/export_spatial_frames.js` | 132 | 导出 19 帧 × 12 对的局部网格 + `matrixWorld`/四元数 |
| `scripts/run_spatial_check.py` | 216 | 复用 `spatial_validation` 做分级三角面检测 |
| `scripts/assemble_official_project.py` | 256 | 隔离官方 HyperFrames 项目（资产 SHA-256 清单） |
| `scripts/render_samples.py` | 216 | 自研逐帧样片 + 联系表 + 静帧 |
| `scripts/layout_probe.js` | 102 | 逐子网格 AABB 布局探针（布局数字可复算） |
| `scripts/screenshot.js` | 50 | 单帧无头浏览器截图 |
| `validation/test_{scene_structure,determinism,interlock,performance}.js` | 863 | 四套 Node 验证（27+15+16+4 = **62 项**） |
| `qa/run_qa.py` | 261 | 浏览器页内 QA + 独立进程重载 + 成片校验 |

共享层（新增 4 个运行时模块 `namespace/registry/timeline/driver/manager/factory`）不含任何机构名；
机构差异全部在 `config/scene_config.js` 与冻结的 Stage 12 manifest 里。

## 2. 场景图与层级

```
Scene (THREE.Scene)
├─ scene_light_ambient / scene_light_directional × 2        ← 场景级灯光（manager 创建，config 3 盏）
├─ [PerspectiveCamera]                                      ← 场景级相机（工厂创建，driver 按 preset 摆位）
├─ instance:indexer   (Group, position=(-0.15556,-0.15556,0), rotZ=+45°)   ← 唯一承载安装变换
│   └─ geometryRoot (Group, 日内瓦局部系)
│       ├─ IDX::base_frame / IDX::drive_axis / IDX::wheel_axis        (STATIC)
│       ├─ IDX::axis_reference                                        (OPTIONAL)
│       └─ IDX::drive_crank / IDX::drive_pin / IDX::geneva_wheel      (DYNAMIC)
├─ instance:feeder    (Group, position=(0.495, 0, 0.022), rotZ=180°)
│   └─ geometryRoot (曲柄滑块局部系)
│       ├─ FEED::base_frame / FEED::drive_axis                        (STATIC)
│       ├─ FEED::axis_reference                                       (OPTIONAL)
│       └─ FEED::drive_crank / FEED::drive_pin / FEED::connecting_rod / FEED::slider (DYNAMIC)
└─ SCENE::payload     (Mesh 0.090×0.024×0.014)              ← 场景级对象，不属任何机构
```

规则：

1. **一个实例一个 `mountRoot`**：安装变换只在这里；运动学输出仍是机构**局部** TRS（写在子对象上），
   世界位姿由父子链（`updateMatrixWorld`）计算，驱动器从不把场景偏移写进运动学输出。
2. **场景图说全局 ID**：`obj.name = <NS>::<local>`，用全局 ID 定位零件不需要知道它属于谁。
3. **角色来自 Stage 12 manifest**：`indexer` 3 动 3 静 1 可选；`feeder` 4 动 2 静 1 可选；
   没有任何机构声明 `CAMERA` 角色，相机不在机构 parts 中。
4. **工件是场景对象**（`SCENE::payload`），不属于任一机构注册表，因此不会被静件漂移检查误判；
   其位姿由 `driver.applyFrame` 从 `state.payload` 直接写入。

## 3. 帧应用管线（每帧一次，绝对帧号）

`manager.applyMasterFrame(frameIndex, opts)`：

1. `timeline.evaluate(f)` → 每个实例的数据帧（整数映射，越界抛 `TIME_MAP_OUT_OF_RANGE`）
2. `state.payload = carrier.poseAt(f)`（纯查表）
3. `interlock.assertFrame(f)`（严格闸门：无状态规则失败 → 抛 `PROCESS_INTERLOCK`，整帧不写）
4. `driver.applyFrame(state)`：
   - `validateAll()`：逐实例 `SceneObjectRegistry.validate(nsFrame)`（角色、数值、有限性、rest 位姿、
     未知件、缺件）+ 工件位姿有限性检查；
   - 任何违规 → 抛 `SCENE_FRAME_INTEGRITY`，**不写任何 Object3D**（测试断言拒绝前后哈希相同）；
   - 通过后**只写** `report.per_instance[].driven` 列出的全局 ID（`REQUIRED_DYNAMIC`），
     静件保持几何/挂载姿态；写入 `position`/`quaternion`/`scale` 并 `updateMatrix`；
   - 写工件位姿；`scene.updateMatrixWorld(true)` 一次。
5. `driver.applyCamera(state, {view|orbit|enabled:false})`（只碰相机）
6. 调用方 `driver.render()`。

`driver.snapshot()` 逐件记录 `position/quaternion/scale/matrixWorld`（12 位小数）与工件、相机；
`driver.hash()` 为 FNV-1a 32 位。

## 4. 灯光 / 相机 / HUD（场景级统一管理）

- 灯光：`config.scene.lights` 3 盏（ambient `0x9fb4d0`×1.25；directional `0xffffff`×2.1 @
  `[0.35,-0.45,0.85]`；directional `0x6f9dff`×0.85 @ `[-0.50,0.60,0.35]`）。由 manager 创建，
  因此 Node 无头构建与浏览器场景图**同一盏数/同一位姿**；两机构几何模块均不创建灯。
- 相机 preset（`config.scene.views`，z 轴向上，站点位于 X-Y 平面）：

| 视图 | position | look_at | up | fov | 用途 |
|---|---|---|---|---:|---|
| `wide` | `[0.062,-0.600,0.600]` | `[0.067,-0.037,0.005]` | `[0,0,1]` | 44 | 全景/协调过程（两机构+工件+HUD） |
| `index_closeup` | `[0,-0.075,0.470]` | `[0,-0.005,0]` | `[0,0,1]` | 42 | 分度特写（销入槽） |
| `feed_closeup` | `[0.160,-0.150,0.255]` | `[0.300,0,0.020]` | `[0,0,1]` | 42 | 送料特写（推料面-工件） |
| `top` | `[0.060,-0.030,0.790]` | `[0.060,-0.030,0]` | `[0,1,0]` | 44 | 诊断/检查视图（近似正交俯视） |

`orbit`：`turn 0.22 / radius 1.02 / height 0.72 / look_at [0.045,-0.030,0] / fov 46`（`camera=orbit` 可用，样片未用）。
- HUD：标题（主帧/两机构同场景）、读数（两机构 manifest `hud.readouts` + 数据帧）、
  `payload <mode> x=`、`interlock <真实状态> clearance=<mm>`（来自 `interlock.walk()` 的事件，
  不是按 phase 重猜）。图例为固定颜色语义。

## 5. 空间布局推导（全部由冻结几何量出，`scripts/layout_probe.js` 可复算）

| 量 | 值 | 依据 |
|---|---:|---|
| 轮盘中心 W | `(0,0,0)` | indexer 局部 `(0.22,0)`，mount `-R(45°)·(0.22,0)` 使 W 落原点 |
| 轮盘外径 r_out | `0.16876 m` | Stage 12 几何 |
| indexer 曲柄轴 C | `(-0.15556,-0.15556)` | 局部 `(0,0)+mount`，`|W−C|=0.220` |
| indexer mount | pos `(-0.15556,-0.15556,0)`，rotZ `+45°` | 使轮盘中心落原点 |
| feeder mount | pos `(0.495,0,0.022)`，rotZ `180°` | 见下三条 |
| 推料轴 a | `+X`（W→feeder mount 方向，`align=-1`） | 由两个 mount 推导，不写死世界轴 |
| 工件半长 halfX | `0.045 m` | `size_m[0]=0.090` |
| 滑块半长 h | `0.0275 m` | `slider_len_m=0.055` |
| 行程（滑块 x） | `0.100 … 0.200 m` | 冻结曲柄滑块几何 |

三条硬约束：

1. **曲柄必须在外**：feeder 曲柄腹板/销在局部 x∈[0,0.050]，若滑块朝外（0°）则曲柄与轮盘在 XY 上重叠。
   故 rotZ=180°：滑块朝轮、曲柄在外。
2. **底座板不能进轮盘**：feeder 底座板局部 x∈[-0.048,0.245]（最长的件），180° 安装后其朝轮端位于
   `mount_radius − 0.245`；要求 `≥ r_out + 0.020` → `mount_radius ≥ 0.4338`（取 0.495 满足）。
3. **工件必须在推料领先面之外（本轮修正）**：`payload_carrier` 原先用滑块**外侧端**
   `(cx−h)·align` 当推料面，导致工件在行程中与 55 mm 滑块实体穿插（空间检测在 11/19 采样帧报
   `surface_intersection`）。现改为**领先面**（靠工位的一端）：`face = mount_radius + cx·align − h`。
   要求滑块完全退回时推料面 ≥ 工位工件外表面 + 行程余量、且滑块实体始终不越过推料面，
   取 `face(cx=0.100) = station + 0.045 + 0.100 = 0.3675` → `mount_radius = 0.495`（行程设计值）。
   于是：推料面 `0.2675…0.3675`、滑块实体 `[face, face+0.055]` 始终在工件外侧；
   工件中心 `0.2225…0.2733`（主窗口内实际平移 50.75 mm，原因见 MASTER_TIMELINE_AND_COORDINATION.md §5）。
   修正只改安装半径（+55 mm）与面公式；**全部协调派生数值不变**（面范围、间隙范围、送达帧 44、状态计数）。

结果（`validation/spatial_results.json`，19 帧 × 12 对 = 228 条）：

- `IDX::geneva_wheel | FEED::{slider,connecting_rod,drive_pin,drive_crank,base_frame}` 全部 SAFE，
  最小间隙 81.5 / 100.8 / 272.0 / 275.7 mm（轮盘-底座板 81.47 mm，轮盘-滑块 100.80 mm）。
- `SCENE::payload | FEED::slider`：3 帧 COLLISION（帧 0/36/43，设计接触：推料面与工件端面重合，
  最小间隙 0.000 mm），其余 16 帧 SAFE（如帧 29 间隙 14.19 mm、帧 65 间隙 85.72 mm）。
- `SCENE::payload | IDX::geneva_wheel`：19/19 SAFE，最小间隙 9.09 mm（工件内端面距轮缘 8.7 mm 量级）。
- `SCENE::payload | FEED::base_frame`：19/19 **UNKNOWN**（OBB 重叠候选、三角面不相交、开放网格无法判包含；
  采样最小间隙 8.00–14.83 mm，未升级为 SAFE）。见 GAP-13-04。
- `SCENE::payload | FEED::connecting_rod`：19/19 SAFE，最小 24.58 mm。

z 向叠放：工件平面 z=0.019（厚 14 mm → z∈[0.012,0.026]）；feeder 底座板 z∈[-0.033,-0.023]；
indexer 底座板 z∈[-0.060,-0.044]；feeder 导轨在 y 向偏离推料轴 20–30 mm 以让开工件。

## 6. 运行入口

- **浏览器**：`scene/index.html?mode=frame&frame=44&view=wide&camera=view`（`view∈{wide,index_closeup,feed_closeup,top}`，
  `camera∈{view,orbit,off}`）；`?mode=qa` 顺序应用 144 帧 + 跑互锁 walk，并写 `<pre id="qa-result">`。
- **Node**：`validation/_harness.js` 按与页面相同顺序加载（three→Stage 12 core→两机构 geometry/manifest→
  数据→Stage 13 src）；`freshConfig()`、`buildScene()`。
- **官方项目**：`python scripts/assemble_official_project.py` → `official_multi_mechanism_scene/`
  （22 个脚本资产 + SHA-256 `ASSEMBLY_MANIFEST.json`；页面实现 `window.__hf.buildReady` 与 `hf-seek`）。

## 7. 错误码

| 模块 | 错误码 |
|---|---|
| 命名空间 | `INVALID_NAMESPACE`、`INVALID_PART_ID`、`DUPLICATE_NAMESPACE`、`DUPLICATE_GLOBAL_ID`、`MALFORMED_GLOBAL_ID`、`INVALID_INSTANCE`、`MALFORMED_FRAME` |
| 实例注册 | `INVALID_INSTANCE`、`DUPLICATE_INSTANCE`、`MISSING_DATA`、`MISSING_GEOMETRY`、`MISSING_OBJECT3D`、`UNKNOWN_INSTANCE`、`MISSING_THREE/REGISTRY/OBJECT_REGISTRY/NAMESPACE/SCENE` |
| 主时间轴 | `INVALID_TIME_MAP`、`MISSING_INSTANCE_DATA`、`NO_INSTANCES`、`INVALID_FRAME`、`UNKNOWN_INSTANCE`、`TIME_MAP_OUT_OF_RANGE`、`MISSING_SAMPLER` |
| 承载件 | `MISSING_PAYLOAD_CONFIG`、`DEGENERATE_PUSH_AXIS`、`PAYLOAD_NEVER_DELIVERED` |
| 互锁 | `INTERLOCK_FEED_DURING_INDEX`、`INTERLOCK_INDEX_START_NOT_RETRACTED`、`INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX`、`INTERLOCK_ILLEGAL_TRANSITION`、`INTERLOCK_MISSING_STATE`、`INTERLOCK_MISSING_MECHANISM`、`PROCESS_INTERLOCK` |
| 帧驱动器 | `SCENE_FRAME_INTEGRITY`（聚合逐实例违规）、`MISSING_INSTANCE_FRAME`、`INVALID_PAYLOAD_POSE`、`MISSING_REQUIRED_DYNAMIC/STATIC`、`STATIC_PART_MOVED`、`UNKNOWN_FRAME_PART`、`INVALID_QUATERNION` 等 Stage 12 既有码 |
| 管理器 | `MISSING_THREE`、`MISSING_CONFIG` |

## 8. 已知边界（不在此文档关闭）

- 教学级程序化几何、无 CAD 公差/配合/紧固/强度（GAP-13-05、沿用 GAP-056）。
- 工件只做直线推料，不由轮盘槽携带（GAP-13-02）。
- 工件与 feeder 机架的 19/19 UNKNOWN（GAP-13-04）；空间检测为 19 离散帧采样，非连续扫掠（GAP-13-03）。
- 仅 2 机构单工位；3+ 机构、同机构多实例未验证（GAP-13-06）。
- 性能只测 Node 无渲染（GAP-13-07）。

## 9. 复现

```bash
cd experiments/MechanicalMultiMechanismScene01
node validation/test_scene_structure.js   # 27/27
node validation/test_determinism.js       # 15/15
node validation/test_interlock.js         # 16/16
node validation/test_performance.js       # 4/4
python scripts/run_spatial_check.py       # 需先 node scripts/export_spatial_frames.js
python qa/run_qa.py
```
