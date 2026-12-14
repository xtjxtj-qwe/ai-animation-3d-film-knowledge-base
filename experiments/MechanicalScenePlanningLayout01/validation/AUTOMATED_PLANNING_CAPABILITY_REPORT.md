# AUTOMATED_PLANNING_CAPABILITY_REPORT · 第九阶段自动规划能力评估

> 分支：`learning/mechanical-scene-planning-layout-01`
> 基线：`bbdba1deea7fa982fe9a26f677d9edffd0a11cdd`
> 功能提交 SHA：`eb28df0663d5ec49a5def9cc0de0160ba90413fe`
> SHA 回填提交：见 `CHANGELOG.md` 2026-12-14 第九阶段条目
> 结论：**规划链路已自动化并可解释；定位能力缺失被诚实保留；不宣称完整工程可行性。**

## 1. 五个核心验收问题

| 问题 | 结论 | 证据 |
|---|---|---|
| 用户没告诉机构名，规划器能否自己检索和选择？ | **能** | 10 需求文本均无机构名；`recommended` 由 `assets_with_capability` + 评分产生；测试 `mechanism_names_not_in_raw_text` 全 PASS |
| 用户没告诉世界坐标，布局器能否推导安装位置？ | **能** | 144 个 placement 全 `position_source=computed`；`gap` 参数变化必然改变 X 位置（真算法）；局部偏移来自基准，非手工世界坐标 |
| 机构不兼容时能否拒绝错误方案？ | **能** | 拒绝码 `ASSET_NOT_EXECUTABLE` / `NO_VERIFICATION_EVIDENCE` / `IO_KIND_MISMATCH` / `UNMET_REQUIREMENT`；凸轮固定升程对 0.5 m 行程降为不兼容 |
| 空间冲突时能否给出原因和替代方案？ | **能（几何层面）** | 7 类冲突检查 + compact-gap 重算；OBB SAT 驳回 AABB 假阳性；给原因与 severity |
| 知识库没有对应资产时能否诚实承认缺失？ | **能** | `workpiece_locating` 0 候选 → CASE_B `INFEASIBLE` + `UNMET_REQUIREMENT`；未生成 Locator 零件 |

## 2. 八项最终报告问题

1. **哪些能力已自动化？** 需求结构化（12 功能类 / 13 参数 / 5 分类桶）、机构检索与候选评分、方案组合与拒绝、自动空间布局（约束+BBox+图 BFS+失败重试）、11 类冲突检测与部分自动解决、装配树与 Blender 场景生成、96+ 帧真实回读。
2. **哪些步骤仍需人工？** 新增机构资产（尤其定位）、未提供参数的目标行程/工件尺寸/空间边界、需求内部冲突的取舍、真实动力学/强度/制造/维护验证、对 VERIFIED 升级的人工审核。
3. **机构选择是否真正由规划器完成？** 是。需求文本仅含功能词；`plan()` 从注册资产检索、评分、排序、检查 IO 轴族后输出。评分带 `all_scores_are_heuristics: true` 与逐维 `basis`，不冒充工程结论。
4. **空间布局是否真正由算法计算？** 是。BFS 分层 → 注册参数推 footprint → 累积 gap 排 X → 层深排 Y → 统一轴高排 Z → 包络居中 → 超限用 compact gap 重解。位置来源强制标注；测试证明参数敏感且可复现。
5. **冲突能否被检测？** 能。需求冲突、参数冲突、功能争轴、空间重叠、运动包络、轴线、安装面、维护空间、工件路径、资产缺失、约束不足均已实现。
6. **冲突能否自动解决？** 部分能。gap/层深/轴高/安装面/换候选可自动重试；资产缺失、约束不足、需求内部冲突**不可**自动解决，保持原状态。
7. **哪些情况必须询问用户？** `workpiece_locating` / `workpiece_processing` / `release` 能力缺失；缺目标行程、工件尺寸、空间边界；需求内部 CONFLICT；需要提升验证等级时缺 Blender/测试证据。
8. **哪些需求仍无法满足？** 精确定位、加工执行、释放的完整方案；真实接触/载荷/摩擦/强度/寿命；连续碰撞检测；任意机构参数范围（当前仅注册参数附近可靠）；非凸实体包含确定判定。

## 3. 测试证据

| 测试 | 结果 |
|---|---|
| 需求解析 | 10 条 / 61 检查 / **61 PASS** |
| 机构规划 | 10 案例 / 120 检查 / **120 PASS**；注册 24 资产、discover 26 资产可调用 |
| 空间布局 | 10 案例 / 234 检查 / **234 PASS**；确定性、gap 敏感性、7 基准、限制保留 |
| 冲突处理 | 9 场景 / 52 检查 / **52 PASS**；含"资产缺失不可升级 FEASIBLE" |
| 最小示例 | `MINIMAL_EXAMPLE_OK` |
| 装配树 | 两案例 `AssemblySolver` 无违规（world-driven 标注） |

## 4. Blender 真实回读

| 案例 | 帧数 | Part | 位置最大误差 | 四元数最大角误差 | 结果 |
|---|---:|---:|---:|---:|---|
| CASE_A 旋转→往复 | 144 | 7 | 8.08e-9 m | 9.66e-6° | PASS |
| CASE_B 搬运—夹紧（定位缺失） | 144 | 7 | 1.88e-8 m | 5.02e-6° | PASS |

回读值仅来自重新打开 `.blend` 后的 `matrix_world`；`poses.json` 只作比较，不写回读记录。
样片：6.0 s / 1280×720 / 24 fps / 144 帧。关键帧按运动相位选取：CASE_A `0001/0013/0025/0037`（曲柄 0°/90°/180°/270°，滑块行程两端可见）；CASE_B `0001/0025/0049/0073`（搬运与夹紧 0°/90°/180°/270°）。摄像机未移动，画面变化全部来自机构运动。

## 5. 两个综合案例

| 案例 | 需求输入 | 规划器选择 | 状态 | UNMET |
|---|---|---|---|---|
| CASE_A | 旋转输入→直线往复，行程 100 mm，节拍 2 s，空间限制 | 曲柄滑块 `MECH-SLC-001`；候选含急回/齿条/丝杆/凸轮 | FEASIBLE_WITH_WARNINGS | 无 |
| CASE_B | 搬运+定位+夹紧，空间 800×400×300 mm，节拍 4 s | 夹紧 `MECH-TGL-001` + 搬运 `MECH-IDX-001`（不完整方案） | **INFEASIBLE** | `workpiece_locating` |

案例 B 装配树中**没有** Locator 零件；这是能力缺失的真实表达，不是遗漏。

## 6. 证据等级

- VERIFIED：本阶段可复现测试行为（解析 61/61、规划 120/120、布局 234/234、冲突 52/52、回读 PASS）。范围仅限本阶段测试字典与参数。
- DERIVED：能力映射、评分权重、冲突分类、布局算法。
- APPROXIMATION：footprint 尺寸、AABB/OBB 粗筛、启发式评分。
- UNVERIFIED：真实网格包络、动力学、载荷、制造公差、维护空间实测。

## 7. 已知 GAP（新增）

| ID | 缺口 | 影响 |
|---|---|---|
| GAP-S9-01 | 无 `workpiece_locating` / `workpiece_processing` / `release` 资产 | 案例 B 不完整，INFEASIBLE |
| GAP-S9-02 | 注册资产无真实网格包络 | 空间检查只能粗筛，不能工程干涉 |
| GAP-S9-03 | 运动检查离散采样 | 非连续碰撞检测 |
| GAP-S9-04 | 评分权重无工程标定 | 启发式，不可替代兼容性计算 |
| GAP-S9-05 | 跨项目参数未验证 | 新项目必须重新标定 footprint 与权重 |
| GAP-S9-06 | 需求 NLU 为关键词规则 | 未覆盖表述落 UNKNOWN（期望行为） |

## 8. 回归与边界

- 未修改 main、未修改第八阶段已审核模块、未覆盖前八阶段资产。
- 新增文件全部在 `experiments/MechanicalScenePlanningLayout01/`，除 INDEX / CHANGELOG / GAPS 的索引追加。
- 未新增 npm/pip 依赖；未使用真实凭据；未执行第三方代码下载。
