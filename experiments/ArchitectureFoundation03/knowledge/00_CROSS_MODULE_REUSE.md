# Stage 18 跨模块复用说明：门窗、材质与室内如何共用同一套底座

> 本文件是 ARCH-10 / ARCH-11 / ARCH-12 三课的**共用约定**。三课不是三个独立小程序，而是同一套坐标、对象注册、参数、验证与证据系统上的三种表达。任何一课引入新机制时，必须满足这里的约束，否则"综合场景"会散架。

## 1. 复用清单（不许重复造轮子）

| 能力 | 唯一实现位置 | Stage 18 如何复用 | 是否新建过第二套 |
|------|--------------|-------------------|------------------|
| 单位与容差 | `ArchitectureFoundation01/src/core/units.js`（`TOL_MM = 0.5`） | 全部几何比较走同一容差 | ❌ 未新建 |
| 几何判定 | `ArchitectureFoundation01/src/validation/geometry.js`（`spanOverlap / pair / contact / containedIn`） | `checks.js` 全部 25 项都调这一套 | ❌ 未新建（也未扩展 OBB/SAT，故 GAP-116/GAP-118 保留） |
| 哈希 | `units.js` `hashOf()`（FNV-1a） | 几何 `hash` + `hash_full` 双哈希 | ❌ 未新建 |
| 主体结构 | `ArchitectureFoundation02/src/core/model.js` | 作为 `base` 直接调用，不改一行 | ❌ 未重建 |
| 对象注册与关系 | Stage 17 的 `components` / `relations` schema | 新构件用同一 schema（类型 + AABB + attrs） | ❌ 未改 schema |
| 坐标与标高 | 轴网 x 0/6000/13800/19800、y 0/6000/12600/18600；层高 3900；板 120 | 所有新构件按同一轴网定位 | ❌ 未另立坐标系 |
| 浏览器 QA 骨架 | `tests/browser_harness.mjs`（从 Exp02 复制） | `run_browser_qa.mjs` / `capture_scene.mjs` 共用 | 复制（非并行实现） |
| 渲染清单与负向校验 | `write_render_manifest.mjs` + `manifest_negative.mjs` | 绑定 Exp03 模型身份 | 复制并适配模型字段 |
| 参数配置 | `config/demo.js` | 三课参数同文件分区（`facade` / `curtain` / `interior` / `material_samples` / `timeline`） | ❌ 未分三份 |

## 2. 三课的接口边界

```
config/demo.js（唯一参数真值）
        │
        ├── facade + curtain ──→ model.js ──→ facade_wall / opening / door_* / window_* / curtain_*
        ├── interior        ──→ model.js ──→ interior_partition / interior_ceiling / interior_floor_layer / furniture
        └── material_samples──→ model.js ──→ assembly_layer
                                        │
                     materials/library.js（类型 → 材质，唯一绑定真值）
                                        │
                     checks.js（DW / M / IN 三组，共 25 项）
                                        │
                     demo_scene.js（材质驱动外观 + 真实物体运动 + 7 视图）
```

**边界规则：**

1. **门窗不直接管材质。** `buildDoor()` 只产出几何与类型，材质由 `TYPE_MAP` 在最后统一绑定。这样 `M4`（改材质不改几何哈希）才成立。
2. **材质不直接管几何。** `library.js` 里没有任何尺寸，只有 PBR 参数。改粗糙度不会改墙厚。
3. **室内不复制外墙。** 隔墙用独立的 `interior_partition` 类型（厚 120），不复用外墙类型（厚 250）。理由是类型决定材质、材质决定检查语义，混用会让 `M5` 与 `IN2` 同时失真。
4. **三课共用同一个 `refit()` 变异工具。** 负向测试统一走 `checksMod.refit(mutateFn)`，保证"变异 → 重算 → 判定"的流程一致。

## 3. 坐标对齐的三条硬约束

| 约束 | 具体口径 | 检查 |
|------|----------|------|
| 外墙洞口沿 x 绝对定位 | 洞口表里的 `x0/x1` 是全球坐标，不是相对某片墙 | `DW1` |
| 室内构件 z 用本层标高 + 相对偏移 | 完成面 = 楼面 + 80，吊顶底面 = 楼面 + 3900 − 120 − 620 − 20 | `IN7` |
| 幕墙沿 y 外挑固定量 | 结构边 y = `base.D`；立柱 y = `D+100…D+200`；连接件 y = `D…D+100` | `DW7`/`DW8` |

**为什么洞口用绝对坐标？** 因为洞口跨越多片墙段（一次洞口可能切穿 2–3 段），相对坐标会让"洞口属于哪片墙"变成歧义问题。绝对坐标下，洞口只是 x 区间，墙段按区间切分即可。

## 4. 关系表的统一表达

三课新增的关系全部沿用 Stage 17 的两元组形式 `{ from, to, kind }`：

| kind | 语义 | 使用方 |
|------|------|--------|
| `supported_by` | A 由 B 支承（面积接触） | 门窗框→墙、幕墙连接件→楼板 |
| `opens_in` | 洞口开在墙段/隔墙上 | `opening`→`facade_wall`/`interior_partition` |
| `hosted_by` | 构件挂载在宿主上（非结构） | 玻璃→窗扇、五金→门扇 |
| `bounds` | 构件围合出空间 | 隔墙→`spaces` |
| `layered_on` | 分层构件叠在基层上 | `interior_floor_layer`→楼面 |

**禁止的用法**：不得用 `supported_by` 表达"看起来挨着"。`DW8` 要求 `supported_by` 必须伴随接触面积计算，AABB 相交本身不构成连接（这也是 Stage 17 定下的口径）。

## 5. 验证分组与归属

| 组 | 归属课程 | 项数 | 判定对象 |
|----|----------|------|----------|
| DW1–DW9 | ARCH-10 | 9 | 洞口、框、扇、幕墙骨架与连接 |
| M1–M8 | ARCH-11 | 8 | 材质绑定、参数、分层、哈希分离 |
| IN1–IN8 | ARCH-12 | 8 | 房间、净高、门洞、吊顶、地面、家具 |

跨课约束（写在对应项的注释里，不另立检查组）：

- 室内门的**开启净空**归 `DW4`（与外墙门同一套扫掠算法），不归 `IN`；
- 玻璃的**材质可区分性**归 `M6`，玻璃的**位置正确性**归 `DW7`；
- 家具**不与幕墙干涉**由 `IN6` 与 `DW4` 各自覆盖各自的对象，不做重复检查。

## 6. 综合场景为什么不会散架

综合场景 = 同一个 `model` 对象上的三类构件，在同一 `demo_scene.js` 里渲染：

- **同一套材质**：幕墙玻璃与窗玻璃用同一个 `glass_clear`，混凝土柱与楼板用同一个 `concrete`；
- **同一套坐标**：室内房间在 F2 东南角（x 14300…16650），幕墙在 F2–F5 北立面（y 18600 外侧），门窗在南立面（y = 0），三者互不冲突；
- **同一套运动学**：门扇、窗扇、幕墙面板、材料层的位移都走 `applyKinematics()`，`kinematics` 表共 78 条；
- **同一套哈希**：任一课的构件被改动，`hash` 与 `hash_full` 同时变，`S01`（基底未被改动）与 `S05`（双哈希）会同时报警。

这就是"三个模块不是孤立演示"的可计算含义：**改动任何一处，整套检查都会响应**。

## 7. 复用带来的限制（必须如实记录）

| 限制 | 原因 | GAP |
|------|------|-----|
| 洞口只能靠整片墙替换 + 参数化重切 | 内核无 CSG | GAP-118、GAP-119 |
| 幕墙连接只能做面积接触 | 内核无接触力学 | GAP-121 |
| 开启净空只能采样扫掠 | 内核无连续碰撞 | GAP-122 |
| 材质只有 PBR 视觉参数 | 无本构/热工/声学 | GAP-120 |
| 斜向连续构件无法真实建模 | 内核无 OBB/SAT | GAP-116（Stage 17 遗留） |

复用 Stage 16/17 底座是正确选择——它保证了模型哈希、浏览器 QA、渲染清单、关键帧系统不需要推倒重来。代价是这些限制会一直带到 Stage 19，除非专门立项扩展验证内核。**在扩展内核之前，不得宣称任何一项已达到 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。**