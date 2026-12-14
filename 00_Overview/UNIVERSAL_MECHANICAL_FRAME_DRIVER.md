# 通用机械动画帧驱动器（Stage 12）

> 证据等级：**VERIFIED（浏览器测试 + Node 测试）**
> 源码：`experiments/MechanicalAnimationGeneralization01/src/universal_frame_driver.js`
> 配套：`template/scene_object_registry.js`、`template/coordinate_adapter.js`
> 测试：`validation/test_universal_frame_driver.js`（39 项，含 10 项必需负面用例，39/39 PASS）

## 1. 它解决什么问题

Stage 10 建立了 `evaluate_frame()`（Python 侧确定性帧求值），Stage 11 建立了只服务单一机构的
`frame_driver.js`。当机构从一种变成两种时，最大的风险不是"再写一个驱动器"，而是：

- 帧数据缺字段时**悄悄沿用上一帧**，画面看起来正常但状态已经错了；
- 某帧出错后场景停在半更新状态，后续帧继续在这个脏状态上叠加；
- 把摄像机对象混进机械对象表，镜头一动就"看起来像机构在动"；
- 把静止件当运动件驱动，或反过来。

通用驱动器把这些风险变成**可失败的显式契约**：每帧先校验、后赋值、全有或全无。

## 2. 对象角色（唯一权威在注册表）

| 角色 | 含义 | 驱动器行为 |
|---|---|---|
| `REQUIRED_DYNAMIC` | 必须存在的运动件 | 每帧必须有帧数据；绝对赋值 position / quaternion / scale |
| `REQUIRED_STATIC` | 必须存在的静止件 | 每帧必须声明为 `static`；不赋值；校验世界矩阵仍等于建场时的 rest pose |
| `OPTIONAL` | 允许缺失的可选件 | 缺失即跳过（不报错）；出现则按数据驱动并校验 |
| `CAMERA` | 摄像机 | **永不出现在机械帧数据中**；只能由 `applyCamera()` 写 |

角色不是驱动器的硬编码，而是机构 manifest 声明的数据：
`{ base_frame: 'REQUIRED_STATIC', drive_crank: 'REQUIRED_DYNAMIC', ... }`。

## 3. 十项完整性检查（全部有负面测试）

| 代码 | 触发条件 | 对应负面用例 |
|---|---|---|
| `MISSING_REQUIRED_DYNAMIC` | 帧数据缺少必需运动件 | n01 |
| `MISSING_REQUIRED_STATIC` | 帧数据缺少必需静止件 | n02 |
| `UNKNOWN_FRAME_PART` | 帧里出现注册表没有的 id | n03 |
| `INVALID_QUATERNION` | 四元数不可归一化 / 轴为零长 / 角度非有限 | n04 |
| `INVALID_POSITION` | position 非 3 个有限数 | n05 |
| `INVALID_SCALE` | scale 非有限正数 | n06 |
| `STATIC_PART_MOVED` | 静止件世界矩阵偏离 rest pose（1e-9） | n07 |
| `CAMERA_OVERWRITE` | 机械帧数据试图驱动摄像机对象 | n08 |
| `ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC` | 注册为运动件、帧里写 `static` | n09a |
| `ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING` | 注册为静止件、帧里写 `moving` | n09b |

另有 `MALFORMED_FRAME`（`mechanism.parts` 缺失）。

**失败语义**：校验在任何 `Object3D` 写入之前完成；失败抛 `FrameIntegrityError`（`err.code === 'FRAME_INTEGRITY'`，
`err.report.violations` 可机读）。测试同时断言"失败前后场景哈希完全一致"，即**不存在半更新状态**。

## 4. 确定性保证

1. 每次 `applyFrame()` 都是**绝对赋值**：position / quaternion / scale 三个分量整体覆盖。
2. 不读上一帧的 `Object3D` 状态，不使用 delta time，不累加角度，不读墙上时钟。
3. 测试证据（`validation/universal_frame_driver_test_results.json`）：
   - 144 帧顺序执行 → 144 个互不相同的状态哈希；
   - 20 帧乱序访问（中间插入干扰帧）→ 与顺序结果逐帧一致；
   - 10 帧 ×3 次重复访问（中间插入干扰帧）→ 三次一致；
   - `n10_absolute_assignment_independent_of_history`：同一帧从两个不同前驱状态到达，哈希相同。

## 5. 与摄像机的关系

`applyFrame()` 从不写摄像机；`applyCamera()` 从不写机械件。浏览器端补充证据：
两个机构 QA 中 `camera_independent_of_mechanism` 均 PASS（改摄像机后机械哈希不变）。

对"用镜头欺骗运动"的防止是**结构性**的：机械件与摄像机在注册表里是不同角色，
一旦机械帧数据里出现摄像机 id 直接报 `CAMERA_OVERWRITE`。

## 6. 明确边界（不夸大）

- 只验证**变换契约**，不验证运动学正确性；运动学由各自的已验证模块负责。
- `STATIC_PART_MOVED` 是**外部漂移检测**，不是碰撞/干涉检测。
- 帧率与时间只用于把帧号换成秒（`frame_index / fps`），不参与任何插值。
- 采样点之间的行为（亚帧）不可见；不做连续碰撞、动力学或公差分析。

## 7. 最小用法

```js
// 浏览器：脚本顺序 coordinate_adapter → scene_object_registry → universal_frame_driver → 机构几何/manifest
var ctx = MechanismSceneFactory.build({ canvas: canvas, mechanismId: 'slider_crank_inline' });
ctx.driver.applyFrame(data.frames[48]);                       // 绝对帧状态
ctx.driver.applyCamera(data.frames[48], { enabled: true, views: ctx.views });
ctx.driver.render();
```

```js
// Node（测试/工具）：注册表校验可脱离渲染独立运行
globalThis.CoordinateAdapter = require('../template/coordinate_adapter.js');
globalThis.SceneObjectRegistry = require('../template/scene_object_registry.js');
globalThis.UniversalFrameDriver = require('../src/universal_frame_driver.js');
```
