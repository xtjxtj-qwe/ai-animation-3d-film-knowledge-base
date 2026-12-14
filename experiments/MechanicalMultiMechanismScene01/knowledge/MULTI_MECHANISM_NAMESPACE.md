# 多机构命名空间（Stage 13）

> 实现：`experiments/MechanicalMultiMechanismScene01/src/scene_namespace.js`（183 行）
> 测试：`validation/test_scene_structure.js` 中 8 项命名空间/隔离断言（27/27 PASS 的一部分）

## 1. 问题

Stage 12 的两个机构几何是冻结模块，各自的零件局部 ID 是**按机构内部语义**命名的，两边天然重名：

| 局部 ID | 日内瓦槽轮 `geneva_external_4slot` | 曲柄滑块 `slider_crank_inline` |
|---|---|---|
| `base_frame` | 底座板（STATIC） | 底座板 + 导轨（STATIC） |
| `drive_axis` | 驱动轴（STATIC） | 驱动轴（STATIC） |
| `drive_pin` | 槽轮驱动销（DYNAMIC） | 曲柄销（DYNAMIC） |
| `drive_crank` | 曲柄（DYNAMIC） | 曲柄（DYNAMIC） |
| `axis_reference` | 参考轴（OPTIONAL） | 参考轴（OPTIONAL） |
| `wheel_axis` / `geneva_wheel` | 轮轴 / 槽轮（STATIC/DYNAMIC） | — |
| `connecting_rod` / `slider` | — | 连杆 / 滑块（DYNAMIC） |

直接把两个机构的零件塞进同一个 `SceneObjectRegistry` 或按局部 ID 建索引，同名的 5 个件会互相覆盖，
且帧数据（Stage 12 导出，仍说局部 ID）无法区分属于谁。

## 2. 规则

**每个被机构拥有的 `Object3D` 一律用全局 ID `<namespace>::<local id>` 寻址。**

- 分隔符：`::`（`SceneNamespace.SEPARATOR`）
- 命名空间正则：`/^[A-Za-z][A-Za-z0-9_]{0,15}$/`（`IDX`、`FEED`）
- 局部 ID 正则：`/^[A-Za-z][A-Za-z0-9_]{0,63}$/`
- 一个命名空间只属于一个实例（`DUPLICATE_NAMESPACE`）
- 全局 ID 全局唯一（`DUPLICATE_GLOBAL_ID`）

**为什么不重命名零件**：机构几何/manifest 是 Stage 12 冻结文件，导出数据的 `parts` 键也是局部 ID；
一旦在几何里改名字，就等于同时改了两份已验证资产和它们的数据契约。前缀化只发生在**注册时**：

```
registerInstance({ instance_id, namespace, parts: { localId: Object3D } })
  ├─ 校验 namespace / 每个 localId 的格式
  ├─ 生成 gid = namespace + '::' + localId，写入 byGlobal
  ├─ parts[localId].name = gid        ← 场景图从此说全局 ID
  └─ 记录跨命名空间重名的局部 ID（collisions_prevented，信息性，证明冲突真实存在且已被消歧）
```

`namespaceFrameState(instance, frameState)` 负责把**一帧数据**（局部 ID 键）翻译成全局 ID 键，
再交给 `SceneObjectRegistry.validate()`；注册表本身只认识全局 ID 与角色，完全不知道命名空间。

## 3. 接入位置

`mechanism_instance_registry.add(cfg)`：

1. `MechanismRegistry.get(cfg.mechanism_id)` → manifest（roles/basis/geometry_global）
2. `geometryModule.build(data)` → `geometry.objects`（局部 ID → Object3D）
3. 为每个局部 ID 取 `gid = NS.globalId(cfg.namespace, localId)`，设 `obj.name = gid`，调用 `NS.registerInstance`
4. 按 manifest roles 建全局 ID 的 `defs`，交给 `SceneObjectRegistry.create({ objects: defs })`
5. `registry.captureRest()`（rest 位姿包含 `mountRoot` 安装变换）

因此命名空间出现在三处且只在三处：`obj.name`、`registry` 的键、`frame_state.mechanism.parts` 的键。
`MechanismInstanceRegistry` 的 `stats()` / `drivenCount()` / `instances[].roles_global` 都按全局 ID 表。

## 4. 实际登记结果（`manager.describe().namespace`）

```json
{
  "namespaces": ["FEED", "IDX"],
  "instances": { "IDX": "indexer", "FEED": "feeder" },
  "total_objects": 14,
  "count_by_namespace": { "IDX": 7, "FEED": 7 },
  "shared_local_ids_disambiguated": ["base_frame", "drive_axis", "drive_crank", "drive_pin", "axis_reference"],
  "separator": "::"
}
```

- 14 个机制零件 + 1 个场景级工件 `SCENE::payload` = 15 个场景对象；命名空间只管理机制件（场景对象不由机构拥有）。
- 5 个同名局部 ID 全部被消歧；测试 `same_local_id_two_objects` 断言 `IDX::base_frame` 与
  `FEED::base_frame` 是**不同**的 `Object3D`，且 `shared_local_id_transforms_independent` 断言
  同帧写 `IDX::drive_pin` 与 `FEED::drive_pin` 后两者位姿互不影响
  （`IDX` 销 `(0.110, 0.110, 0.011)` vs `FEED` 销 `(-0.049, -0.008, 0.015)` m）。
- `duplicate_namespace_rejected`：第二个实例声明 `IDX` → `DUPLICATE_NAMESPACE`。
- `global_ids_unique` / `global_ids_namespaced`：14 个键全部含 `::` 且唯一。

## 5. 错误码与触发条件

| 错误码 | 触发 |
|---|---|
| `INVALID_NAMESPACE` | 命名空间为 `""`、含 `-`、超 16 字符、非字母开头 |
| `INVALID_PART_ID` | 局部 ID 非法/超 64 字符/空 |
| `DUPLICATE_NAMESPACE` | 同一命名空间被第二个实例注册 |
| `DUPLICATE_GLOBAL_ID` | 同一 `gid` 被注册两次 |
| `MALFORMED_GLOBAL_ID` | `parse()` 输入非字符串/无 `::`/`get()` 查不到、`namespaceFrameState()` 帧缺 `mechanism.parts` |
| `INVALID_INSTANCE` | `registerInstance` 缺 `instance_id` |

## 6. 边界

- 命名空间只解决**同场景多实例的标识冲突**，不提供权限/访问控制，也不改变机构内部语义。
- 两机构各 1 个实例；同一 `mechanism_id` 的两个实例（`IDX_A`/`IDX_B`）在机制上可行
  （命名空间 + 配置各自 mount/time_map），但未测试、未出样片 → GAP-13-06。
- 全局 ID 字符串未做长度上限治理（当前最长 24 字符）；未引入 UUID/层级路径。
- 命名空间信息不写回 Stage 12 导出数据：`feeder_frames.json` / `geneva_data.js` 仍是局部 ID，
  翻译只在 `namespaceFrameState` 一处发生。
