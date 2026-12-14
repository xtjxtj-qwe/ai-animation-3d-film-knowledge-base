# 通用机械动画帧驱动器（Stage 12 / 12.1 加固）

> 证据等级：**VERIFIED（浏览器测试 + Node 测试）**
> 源码：`experiments/MechanicalAnimationGeneralization01/src/universal_frame_driver.js`
> 配套：`template/scene_object_registry.js`、`template/coordinate_adapter.js`
> 测试：`validation/test_universal_frame_driver.js`（**124 项**，含 10 项必需负面用例与 12.1 新增的 rotation_rad / role 加固，124/124 PASS）
> 跨机构确定性：`validation/test_mechanism_determinism.js`（20 项，20/20 PASS，两机构各 144 顺序 + 30 随机 + 15×3 重复）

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
| `REQUIRED_DYNAMIC` | 必须存在的运动件 | 每帧必须有帧数据，且**帧内 role 必须是 `moving`**；绝对赋值 position / quaternion / scale |
| `REQUIRED_STATIC` | 必须存在的静止件 | 每帧必须有帧数据，且**帧内 role 必须是 `static`**；不赋值；校验世界矩阵仍等于建场时的 rest pose |
| `OPTIONAL` | 允许缺失的可选件 | 缺失即跳过（不报错）；出现则 role 仍必须是 `moving`/`static` 之一，并按数据驱动 + 校验 |
| `CAMERA` | 摄像机 | **永不出现在机械帧数据中**；只能由 `applyCamera()` 写 |

角色不是驱动器的硬编码，而是机构 manifest 声明的数据：
`{ base_frame: 'REQUIRED_STATIC', drive_crank: 'REQUIRED_DYNAMIC', ... }`。

需要区分两套词表，Stage 12.1 之前这里是混着用的，也是漏洞来源之一：

- **注册表角色**（4 个，大写）：`REQUIRED_DYNAMIC` / `REQUIRED_STATIC` / `OPTIONAL` / `CAMERA`
- **帧内角色**（2 个，小写）：`moving` / `static`

## 3. 完整性检查（全部有负面测试）

| 代码（`code@part_id`） | 触发条件 | 对应用例 |
|---|---|---|
| `MISSING_REQUIRED_DYNAMIC` | 帧数据缺少必需运动件 | n01 |
| `MISSING_REQUIRED_STATIC` | 帧数据缺少必需静止件 | n02 |
| `UNKNOWN_FRAME_PART` | 帧里出现注册表没有的 id | n03 / ro08 |
| `INVALID_QUATERNION` | 四元数不可归一化 / 轴为零长 / 角度非有限 | n04 |
| `INVALID_POSITION` | position 非 3 个有限数 | n05 |
| `INVALID_SCALE` | scale 非有限正数 | n06 |
| `STATIC_PART_MOVED` | 静止件世界矩阵偏离 rest pose（1e-9） | n07 |
| `CAMERA_OVERWRITE`（别名 `CAMERA_IN_MECHANISM_PARTS`） | 机械帧数据里出现摄像机对象 | n08 / ro07 |
| `ROLE_MISMATCH_DYNAMIC_PART_DECLARED_STATIC`（别名 `ROLE_MISMATCH_DYNAMIC_PART`） | 注册为运动件、帧里写 `static` | n09a / ro03 |
| `ROLE_MISMATCH_STATIC_PART_DECLARED_MOVING`（别名 `ROLE_MISMATCH_STATIC_PART`） | 注册为静止件、帧里写 `moving` | n09b / ro04 |
| `MISSING_PART_ROLE` | 帧内零件**没有** role 字段 | ro01 / ro02 |
| `INVALID_PART_ROLE` | 帧内 role 不是 `moving`/`static`（如 `wiggling`、`helper`） | ro05a / ro05b |
| `INVALID_ROTATION_RAD` | `rotation_rad` 不是 3 个有限数：长度 0/2/4、含 `NaN`、`±Infinity`、字符串、`null`、整体非数组 | r02–r07d |
| `MISSING_ROTATION` | 三种旋转表示（`rotation_rad` / `rotation_axis+angle_rad` / `quaternion`）一个都没有 | r01 |

另有 `MALFORMED_FRAME`（`mechanism.parts` 缺失）。

**失败语义**：校验在任何 `Object3D` 写入之前完成；失败抛 `FrameIntegrityError`（`err.code === 'FRAME_INTEGRITY'`，
`err.report.violations` 可机读）。测试同时断言"失败前后场景哈希完全一致"（哈希含每个零件的
position / quaternion / scale / matrixWorld），即**不存在半更新状态**。

### 3.1 Stage 12.1 修复的两个真实漏洞（修复前后行为）

这两个漏洞是同一类：**校验只看"有没有字段"，不看"字段值能不能用"**，于是坏数据一路走到
three.js 内部，最终表现为"零件消失/画面空白"，而不是一条明确的错误。

| 漏洞 | 修复前行为（VERIFIED 可复现） | 修复后行为（VERIFIED） |
|---|---|---|
| `rotation_rad` 校验 | 只判断 `Array.isArray(part.rotation_rad)`。`[]`、`[0,0]`、`[0,0,0,0]`、`[NaN,0,0]`、`[0,"0",0]`、`[Infinity,0,0]` 全部通过校验；`partToTRS` 取 `r[0..2]` 得到 `undefined`/`NaN` → `eulerToQuaternion` 产出 `[NaN,NaN,NaN,NaN]` → `matrixWorld` 全 NaN，渲染时该零件不可见，**且没有任何错误抛出** | 长度必须为 3、每个元素必须是有限 `number`；`NaN`、`±Infinity`、字符串、`null`、空数组、长度错误、整体非数组一律 `INVALID_ROTATION_RAD`，并在帧应用**之前**拒绝；`detail` 指出是第几个元素、为什么 |
| 帧内 `role` 声明 | 只在"注册为静止件却写 `moving`"和"注册为运动件却写 `static`"两处判冲突。**缺少 `role` 字段**、**`role` 取值是任意未知字符串**（如 `wiggling`）都能静默通过；`OPTIONAL` 的 role 完全不检查 | 每个出现在帧里的零件都必须有 `role`，且必须是 `moving`/`static`；缺失 → `MISSING_PART_ROLE`，未知值 → `INVALID_PART_ROLE`，冲突 → 原有两个 `ROLE_MISMATCH_*`；所有违规都带具体 `part_id` |

补充两点实现细节：

- **为什么另起 `MISSING_ROTATION` 而不是复用 `INVALID_ROTATION_RAD`**：前者是"什么都没说"，后者是"说了但值坏了"，
  排障方向完全不同（缺字段通常是导出脚本/手写帧数据的错，坏值通常是序列化或计算污染）。
  旧代码在这两种情况下都报 `INVALID_QUATERNION`，会把"旋转表示缺失"误导向四元数问题。
- **错误码别名**：任务书里的通用命名（`ROLE_MISMATCH_DYNAMIC_PART`、`ROLE_MISMATCH_STATIC_PART`、
  `CAMERA_IN_MECHANISM_PARTS`）以 `violation.alias` 字段同时给出，`code` 仍是 12.0 已发布的精确码，
  既有断言不受影响；测试里对两种名字都做了匹配。

### 3.2 新增负面用例清单（12.1，共 85 项检查）

| 组 | 用例 | 断言内容 |
|---|---|---|
| `rotation_rad`（47 项） | r01 缺表示、r02 `[]`、r03 长度 2、r04 长度 4、r05 `NaN`、r06a `+Infinity`、r06b `-Infinity`、r07a 字符串元素、r07b `null` 元素、r07c 整体为字符串、r07d 整体为 `null` | 每个用例 4 条：`__code`（错误码准确）、`__part_id`（指向 `drive_crank`）、`__no_state_pollution`（失败前后全场景哈希一致）、`__thrown_named_error`（抛 `FrameIntegrityError`） |
| `rotation_rad` 正例（3 项） | r08 合法三元素数组 | 被接受 + 四元数与 `CA.eulerToQuaternion` 一致 + `matrixWorld` 全有限 |
| 角色（34 项） | ro01 动态缺 role、ro02 静态缺 role、ro03 动态写 `static`、ro04 静态写 `moving`、ro05a/b 未知 role（动态件 / 可选件）、ro06 可选件合法角色被接受、ro07 摄像机进入 parts、ro08 未知 id | 每条失败用例都断言错误码、**具体 `part_id`**、无状态污染、抛错类型；ro03/ro04 另断言通用别名存在 |
| 旧用例加固（4 项） | n09a / n09b | 除原有代码断言外，补 `part_id` 与别名断言（**只加不减**） |

## 4. 确定性保证

1. 每次 `applyFrame()` 都是**绝对赋值**：position / quaternion / scale 三个分量整体覆盖。
2. 不读上一帧的 `Object3D` 状态，不使用 delta time，不累加角度，不读墙上时钟。
3. 合成夹具证据（`validation/universal_frame_driver_test_results.json`，124/124）：
   - 144 帧顺序执行 → 144 个互不相同的状态哈希；
   - 30 帧乱序访问（中间插入干扰帧）→ 与顺序结果逐帧一致；
   - 15 帧 ×3 次重复访问（中间插入干扰帧）→ 三次一致；
   - `n10_absolute_assignment_independent_of_history`：同一帧从两个不同前驱状态到达，哈希相同。
4. **真实机构证据**（`validation/test_mechanism_determinism.js`，`validation/mechanism_determinism_results.json`）：
   两机构各自用**真实导出帧数据 + 真实模板几何**（不是夹具）跑完整套访问模式。

   | 机构 | 顺序 144 | 唯一状态 | 30 随机 | 15×3 重复 | 返回原帧一致 | matrixWorld 有限 |
   |---|---|---|---|---|---|---|
   | `geneva_external_4slot` | 0 完整性错误 | 144/144 | 30/30 一致 | 15/15 一致 | f9 → 354f9099、f143 → 4293513f | 7/7 零件 |
   | `slider_crank_inline` | 0 完整性错误 | 144/144 | 30/30 一致 | 15/15 一致 | f9 → 53011e30、f143 → 5f607e26 | 7/7 零件 |

   固定种子：`20261214`（`TimelineController` 的默认种子，浏览器 QA 与 Node 测试因此得到**同一份 30 帧列表**）；
   重复访问取该列表前 15 帧，与 `qa_runner.js` 的策略一致，每帧重复 3 次（中间插入 +37 / +91 帧干扰）。

   随机帧列表（两机构同种子同长度，列表完全一致，可与 `qa/qa_report.json` 逐项对照）：
   `74 97 94 25 123 73 129 99 115 36 28 61 103 86 140 11 2 107 116 8 58 13 52 35 71 135 4 100 136 49`

   重复帧列表（上述列表前 15 帧）：`74 97 94 25 123 73 129 99 115 36 28 61 103 86 140`

5. **机构切换不污染**（同一进程内交替驱动两个机构）：
   - 连续 10 帧驱动滑块后，日内瓦场景哈希 `8e259550 → 8e259550`（逐位相同）；
   - 反向同理 `ff6ab04a → ff6ab04a`；
   - 24 组交替（共 48 次 apply）每一帧仍等于各自顺序哈希；
   - 40 次切换风暴后回放第 0 帧，两机构均回到各自顺序哈希。
   - 边界：这是**两个独立场景 / 两个注册表在同一进程内交替**，不等于"两个机构在同一场景内共存"（见 GAP-063）。


## 5. 与摄像机的关系

`applyFrame()` 从不写摄像机；`applyCamera()` 从不写机械件。浏览器端补充证据：
两个机构 QA 中 `camera_independent_of_mechanism` 均 PASS（改摄像机后机械哈希不变）。

对"用镜头欺骗运动"的防止是**结构性**的：机械件与摄像机在注册表里是不同角色，
一旦机械帧数据里出现摄像机 id 直接报 `CAMERA_OVERWRITE`。

## 6. 明确边界（不夸大）

- 只验证**变换契约**，不验证运动学正确性；运动学由各自的已验证模块负责。
- 不把"渲染后扫描 matrixWorld 是否 NaN"当作主要防线：那时 `matrixWorld` 已经写坏，既定位不到是哪个字段
  造成的，也无法阻止半更新状态；防线只能在 `applyFrame()` 写入之前（12.1 的 `INVALID_ROTATION_RAD` 就是这条）。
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
