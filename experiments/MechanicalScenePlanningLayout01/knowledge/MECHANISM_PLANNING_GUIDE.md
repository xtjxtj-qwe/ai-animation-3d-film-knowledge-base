# MECHANISM_PLANNING_GUIDE · 机构能力检索与方案规划

> 证据等级：**DERIVED**（规划流程为第九阶段设计；评分是启发式，不是工程结论）
> 实现：`../reusable/mechanism_planner.py` · `../reusable/candidate_evaluation.py`

## 1. 复用边界

只读取第六阶段资产注册系统，不复制机构公式：

| 复用项 | 来源 | 用法 |
|---|---|---|
| `load_registry()` | `MechanicalSceneAutoAssembly01/reusable/asset_registry.py` | 默认读取 24 条已验证注册资产 |
| `discover_assets()` | 同目录 `asset_discovery.py` | `use_discovery=True` 时重扫，测试已验证可调用 |
| `assets_with_capability()` / `search_assets()` | 同目录 | 按能力/文本/验证等级检索 |
| `AssetRecord.inputs/outputs/parameters/limitations/verification_level` | 同上 | 生成能力视图，不重新推导运动学 |

## 2. 能力需求推导

从 `functions[].category` + `parameters.input_type/output_type` 推导，不读机构名：

| 功能 | 所需能力 | 注册资产情况 |
|---|---|---|
| locating | `workpiece_locating` | **0 候选** → UNMET_REQUIREMENT |
| clamping | `clamping` | MECH-TGL-001 |
| indexing / intermittent | `intermittent_indexing` | MECH-GNV-001（另有 MECH-RAT-001 单向分度） |
| transport / output_unload | `workpiece_transfer` | MECH-IDX-001（参考装配，非独立机构） |
| rotation → linear(_reciprocating) | `rotation_to_translation` | CAM / SLC / RKP / WQR / SCR（丝杆按 `linear_advance` 等价纳入） |
| processing | `workpiece_processing` | **0 候选** → UNMET_REQUIREMENT |
| release | `release` | **0 候选** → UNMET_REQUIREMENT |

## 3. 候选比较（必做）

旋转输入 → 直线往复必须同时比较：

| 候选 | 注册参数 | 参数兼容依据 |
|---|---|---|
| 曲柄滑块 `MECH-SLC-001` | `r=1, scale_m=0.05` | 固定行程 `2r·scale=0.100 m` |
| Whitworth 急回 `MECH-WQR-001` | `ratio=0.5` | 行程未注册 → 降置信，不猜测 |
| 齿轮齿条 `MECH-RKP-001` | `module=0.004` | 齿条长度未固定 → 中性偏正，需下游设计 |
| 丝杆 `MECH-SCR-001` | `lead=0.004` | `stroke/lead` 圈数推导 |
| 凸轮 `MECH-CAM-001` | `lift=0.110` | 固定升程，偏差 >50% 判不兼容 |

评分对行程偏差、节拍、往返特征、验证等级做**启发式**打分；无动力学、负载、强度结论。

## 4. 评分机制

权重默认：

| 维度 | 权重 | 依据 |
|---|---:|---|
| function_match | 0.30 | 能力集合交集，DERIVED |
| parameter_compat | 0.25 | 行程/导程/圈数，DERIVED，仅运动学 |
| io_match | 0.15 | 端口 kind 检查 |
| space_fit | 0.10 | 注册资产无包络数据 → 中性 0.5，UNVERIFIED |
| verification_level | 0.10 | VERIFIED=1.0 / DERIVED=0.7 / APPROXIMATION=0.4 |
| complexity | 0.07 | 是否有 adapter 绑定（启发式） |
| known_gap | 0.03 | 限制条目数罚分 |

- 权重通过 `plan(req, weights={...})` 覆盖，必须和为 1.0，否则抛错。
- 每项分数带 `basis` 与 `detail`；输出显式字段 `all_scores_are_heuristics: true`。
- 往复优先急回、长行程优先丝杆等追加 `adjustments.bonus`，单独记录，不混入权重。

## 5. 输出契约

```
status: FEASIBLE | FEASIBLE_WITH_WARNINGS | NEEDS_INPUT | INFEASIBLE | UNVERIFIED
recommended / alternatives / rejected[].reason_code / unmet_requirements
needs_user_input / conflicts / confidence{basis} / candidates_by_capability
```

拒绝原因：`ASSET_NOT_EXECUTABLE` / `NO_VERIFICATION_EVIDENCE` / `IO_KIND_MISMATCH` / `UNMET_REQUIREMENT`。
冲突需求直接 `NEEDS_INPUT`；缺失能力直接 `INFEASIBLE`，**禁止**改写为 FEASIBLE。
定位缺失时仍可输出只含夹紧的**不完整方案**，但 `status=INFEASIBLE` 且 `unmet_requirements` 保留。

## 6. 禁止事项

1. 不从 `raw_text` 读机构名填进 `recommended`。
2. 不因为资产存在就选它——必须进候选比较并给理由。
3. 不把 clamp 冒充 locator；不把 AABB/评分当工程验证。
4. 不把 `APPROXIMATION` / `UNVERIFIED` 资产标成 `VERIFIED`。
5. 不把"运动学可行"当动力学/制造可行。

## 7. 验证

`../validation/planning_test_results.json`：10 案例 / 120 检查 / 120 PASS。
覆盖候选比较（曲柄滑块/急回/齿条/丝杆/凸轮）、定位能力缺失、矛盾需求、需求不完整、规划器自主选择。
