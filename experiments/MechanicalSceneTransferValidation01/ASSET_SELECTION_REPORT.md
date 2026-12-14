# 第七阶段 · 资产检索与选型报告

> 目标：证明这台新机器是**从知识库检索出来的**，不是照着第六阶段的名字手写的。
> 全部数据来自 `scripts/discover_transfer_assets.py` 写出的 `validation/asset_discovery_results.json`。

## 1. 检索前提：注册表是不是"活的"

| 项 | 值 |
|---|---|
| `discover_assets()` 重新扫描的资产数 | 24 |
| 重新计算 fingerprint | `0e5a77360f11c49c` |
| 第六阶段归档 registry 的 fingerprint | `0e5a77360f11c49c` |
| 是否一致 | 是 |
| `validate_registry()` 问题数 | 0 |

也就是说，下面所有候选集都来自对 `experiments/` 的**当场重扫**，并且与第六阶段冻结的 `reusable/asset_registry.json` 完全一致；没有通过手写名单绕过检索。

## 2. 功能 → 能力 → 候选 → 选择

查询串只写进报告供人工核对，**不参与选型**；选型的唯一依据是 registry 的 `capabilities` + 端口匹配 + 证据等级 + 评分。

| 功能 | 能力过滤 | 候选（资产 ID） | 选中 | 分工 |
|---|---|---|---|---|
| F1 `continuous_motor_input` | 内置运动源 | —（不查库） | `motor` | 提供连续转角，9 s 内 48 rpm |
| F2 `speed_reduction` | `rotation_reduction` | 6：`MECH-BLT-001`、`MECH-BVL-001`、`MECH-CHN-001`、`MECH-GPR-001`、`MECH-PLG-001`、`MECH-WRM-001` | `MECH-GPR-001` | 主动 12 齿 / 从动 24 齿外啮合直齿轮副，减速 2:1、转向反转，运动学比值 −0.5 |
| F3 `reciprocating_transfer` | `quick_return` | 1：`MECH-WQR-001` | `MECH-WQR-001` | Whitworth 急回，把连续转动变成慢去快回的滑座往复 |
| F4 `clamping` | `clamping` | 1：`MECH-TGL-001` | `MECH-TGL-001` | 肘节过中心夹紧，3.41 mm 夹紧行程 |
| F5 `workpiece_locating` | `positioning` | **0** | 无 → GAP | 知识库没有独立定位/夹具类资产 |

覆盖度：5 个功能中 4 个满足，1 个明确记为 `UNMET_REQUIREMENT`；没有把"滑座行程终点"伪装成一个定位机构来满足 F5。

### 2.1 为什么是 Whitworth，而不是更眼熟的曲柄滑块

曲柄滑块 `MECH-SLC-001` 的声明是 `rotation_to_translation` + `linear_push`，**没有** `quick_return`；它的等级还是 `APPROXIMATION`，而本场景 spec 写了 `forbid_approximation: true`。因此它根本不会进入 F3 的候选集——这不是"淘汰记录"里有它，而是能力过滤就把它挡在外面（`rejected` 只记录被评分器淘汰的候选，本场景每个功能都只有唯一候选，故 `rejected` 为空）。

这一设计选择有物理后果，而不只是名称偏好：本机构要求回程明显快于去程，让工件在工作位有足够的停留时间完成夹紧，去程 1.500 s / 回程 1.000 s 是 Whitworth 的 β 角直接给出的（见 `VALIDATION_REPORT.md`）。

### 2.2 为什么是直齿轮，而不是其他 5 个减速候选

6 个候选都能减速，但只有 `MECH-GPR-001` 既有 `gear_pair` adapter、又是 `DERIVED`。其余 5 个在第六阶段就是"有资产、无 adapter"的状态；本阶段在 `scene_planner._score` 里对"无 adapter 的资产"扣 8 分（注释说明了这是 `MECH-WQR-001` 例外之外的通用规则），使选型自然落到可执行资产上。该改动对所有第六阶段场景的选型结果**没有改变**（回归 55 项见迁移报告），只是把"选了却接不上图"的失败挡在规划阶段。

### 2.3 必须补的胶水，以及它为什么不算"新机构"

`MECH-WQR-001` 在第六阶段注册表中 `adapter: null`——知识库**有这个机构的几何和运动学**（`experiments/MechanicalWhitworthQuickReturn01/`），但没有把它接入通道图的适配器。本阶段新增的唯一机构侧胶水是 `transfer/whitworth_adapter.py`：

- 声明输入 `crank_angle_rad`、输出 `crank_angle_rad / lever_angle_rad / lever_end / slider_point / ram_x_m / phase / return_ratio`；
- 直接调用 `experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_geometry / whitworth_motion`，**不复制几何公式**；
- 用 `phase_offset = π − β` 把周期零点移到慢行程起点，并断言 `lever_angle ∈ (−π, 0]`，实际参数下恒为负；
- `register()` 幂等，只向第六阶段 `module_adapter` 的注册表加一个条目。

齿轮副和肘节夹紧的 adapter 是**原封不动复用**第六阶段的 `gear_pair` / `toggle`。

## 3. 证据等级

注册的 24 条资产在本场景中被选中的三条均为 `DERIVED`（刚体运动学推导，可由公式复算）；没有把任何资产标成 `VERIFIED`。工件搬运模型 `carriage_transfer` 不是知识库资产，而是一个由机制通道驱动的**模型**，它自身不宣称机构级证据等级；它的位姿可以逐帧回读验证，见 `VALIDATION_REPORT.md`。

## 4. 没有的东西怎么处理

| 缺口 | 记录位置 | 严重度 |
|---|---|---|
| 没有定位/夹具类资产（F5） | `asset_discovery_results.json → requirement_gaps`，`scene_plan.json → gaps` 的 `UNMET_REQUIREMENT` | P1 |
| 料仓取料机构、上料动力学 | `scene_plan.json` 的 `SCENE_LEVEL` GAP | P3 |
| 导轨摩擦、倾覆、接触力 | `scene_plan.json` 的 `SCENE_LEVEL` GAP | P2 |
| Whitworth 近端点停歇过短 | `scene_plan.json` 的 `SCENE_LEVEL` GAP | P2 |

详见 `KNOWN_LIMITATIONS.md`。

## 5. 可复现命令

```bash
cd experiments/MechanicalSceneTransferValidation01
python scripts/discover_transfer_assets.py
# 输出 validation/asset_discovery_results.json，并打印 fingerprint / 候选数
```
