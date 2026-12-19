# Stage35 · 范围、边界与 GAP 管理

> 任务：`TASK-STAGE35-ERO-07-01`｜阶段：Stage35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」
> 本阶段不新建侵蚀求解器；只把 Stage29～34 已有成果通过适配器接入统一三维表现与动画工作流。

## 1. 范围内（In Scope）

1. **WP-00**：基线核验与 Stage29～34 资产盘点（`STAGE35_BASELINE_AUDIT.md`、`STAGE35_ASSET_INVENTORY.md`、本文件）。
2. **WP-01**：统一表现层数据契约 `stage35-visualization-v1`，独立 JSON Schema、通道标识表、可执行验证器与负向测试。
3. **WP-02**：六个跨过程适配器（Stage29/30/31/32/33/34），保留来源哈希、原始单位、物理时间、真实性标签；Stage30 只输出研究元数据。
4. **WP-03**：Stage32 风沙迁移主验证案例（真实 7 快照，不伪造求解器时间步）。
5. **WP-04**：独立 Three.js viewer（真实 WebGL 浏览器烟测；高度场、沙层、风向/输沙、侵蚀/沉积、剖面、时间轴、账本、来源/真实性）。
6. **WP-05**：Blender 同源导入 + 重开验证 + 逐帧检查 + 至少一次真实 Cycles 渲染（Cycles 仅视觉表达）。
7. **WP-06**：Remotion 综合动画编排（1920×1080、30fps、30～45s；数据驱动；记录正式/代理状态）。
8. **WP-07**：综合验证、文档、验收矩阵、GAP、视觉审查、归档准备（**不自行归档**）。

## 2. 明确不做（Out of Scope）

- 不新建/重写侵蚀、风沙、冰川、海岸或坡面求解器。
- 不修改 Stage26～34 已归档成果、Stage28 原始课程设计、`main` 或上游求解器。
- 不为 Stage30 制造不存在的求解数据/高度场。
- 不把视觉粒子/Shader/材质/波纹/显示位移当作科学计算。
- 不将不同阶段的体积、质量、孔隙率、时间单位混用。
- 不把 P0/P1/P2 升级为 P3 或 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`。
- 不把 `NOT_RUN` 写为 PASS、不把 `PARTIAL`（Stage34 V14）写为 PASS。
- 不关闭/合并/重编号任何历史 GAP；不归档 Stage35；不启动 Stage36。

## 3. 统一表现层原则

- **表现层只读消费**：适配器只读上游原始输出，不写回科学数据；视觉层不修改原始科学场。
- **父子哈希链**：每个 payload 记录 `source.source_data_hash`（上游文件/字段哈希）、`provenance.parent_hash` 与 `provenance.payload_hash`。
- **单位与口径独立**：每通道显式 `units`/`layout`/`truth`/`source_field`/`display_transform`；不同过程体积账本独立保留，不强行合并为单一物理量。
- **物理时间与动画时间分离**：`physical_time` 与 `animation_time` 独立；插值帧必须 `interpolated=true`，且不用于质量守恒验证。
- **不可用即 unavailable**：不支持/缺失字段标记 unavailable，不静默补零。
- **真实性不继承升级**：Stage35 仅做表达与跨引擎一致性验证，不改变上游真实性等级。

## 4. 工作包与 Gate 对应

| Gate | 工作包 | 放行条件 |
|---|---|---|
| A | WP-00、WP-01 | 六阶段资产盘点完整；Schema 可执行；负向测试有效；不伪造 Stage30 数据 |
| B | WP-02 | Stage29/31/32/33/34 真实输入适配；Stage30 研究元数据适配；来源哈希与真实性标签保留 |
| C | WP-03、WP-04、WP-05 | Stage32 动态展示可用；Three.js 与 Blender 同源数值对照；Cycles 实际渲染或如实 NOT_RUN |
| D | WP-06 | Remotion 正式渲染；视频帧与数据时间轴一致；过程/剖面/账本/相机运动完整 |
| E | WP-07 | 测试报告、证据齐全；真实性声明正确；保护检查通过；无未披露失败 |

## 5. GAP 管理

- 历史 GAP（含 GAP-196/197/198/199/200/211/214 等）全部保持 **OPEN**；本阶段不修改其文件与编号。
- Stage35 新发现的开放问题已在 `STAGE35_GAP.md` 中登记；WP-07 实测全仓历史最大编号为 **GAP-214**（`00_Overview/GAPS.md` 与 Stage29～34 文档一致，无 GAP-215+），故实际从 **GAP-215** 起分配（GAP-215～224，全部 OPEN）。
- 预计开放问题类别（待实际执行后确认，不提前宣称已发生）：
  - Stage35 表现层不包含真实物理求解，跨过程耦合仍为表达层编排；
  - Stage30 无求解输出，无法提供动态地形；
  - Stage31 仅单步 before/after，无连续时间序列；
  - Stage32 主案例为合成教学沙丘、参数未标定；CA 为 P0/P1；
  - Stage33 为 1D 教学模型，概念沉积账本不等同真实沉积量；
  - Stage34 V14 PARTIAL（第三类地貌缺失、无一一单元对应）；
  - Cycles 仅视觉验证，不提升真实性；
  - 真实数据标定/外部科学审阅未完成。
