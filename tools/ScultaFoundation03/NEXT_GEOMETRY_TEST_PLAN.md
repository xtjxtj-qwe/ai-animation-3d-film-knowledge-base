# 下一阶段几何验证计划（候选模型，按当前顺序）

- 版本：`sculta-3d@0.4.7`
- 说明：本文件只制定计划，**不在本任务中生成任何模型**。所有验收指标应在实际测试时以真实观测填写；此处为预期指标，不构成结果。
- 排序原则：先低风险、能力覆盖清晰、已有 0.4.7 证据的模型，逐步过渡到高复杂、多边界风险的模型。

## 顺序总览

| 序 | 模型 | 主要能力 | 已知支持 | 主要风险 | 为何此时测 |
|---|---|---|---|---|---|
| 1 | 法兰 | 基础实体 + 孔阵列 + 尺寸参数 | 高（源码/文档/实测齐备）| 低 | 复现已知基线，校准环境与验收脚本 |
| 2 | 轴承座 | 复杂轮廓 + 孔 + 圆角 + 加强结构 | 高 | 中（bevel 边界、圆角近似）| 在可靠基线上引入倒角/圆角与布尔组合 |
| 3 | 管道弯头 | 曲线 + 截面 + 扫掠 + 实体连接 | 中 | 中高（sweep 曲率鲁棒性）| 验证曲线/扫掠族，能力边界 UNVERIFIED 项 |
| 4 | 机械壳体 | 复杂布尔 + 薄壁 + 多特征组合 | 中高 | 高（thin-wall、多特征、拓扑）| 最后压测整体能力上限与失败率 |

## 1. 法兰（Flange）

- **测试目的**：建立可复现基线，验证基础实体、圆周孔阵列、尺寸参数与导出链路。
- **所需几何能力**：`cyl`/`pipe` 原语、`cut(b,at=[...])` 批量孔、`radial`/列表推导、`bevel`、`units("mm")`、`--scene`。
- **已知 API 支持**：全部 SUPPORTED（0.4.7 DOC + FOUND 实测：基础 16 图元、孔阵列、法兰套筒）。
- **主要风险**：孔径/PCD 精度依赖 segs；多部件原点语义（GAP-018）；边缘倒角顺序。
- **验收指标**：外径/厚/中心孔/6×孔/PCD/60° 均在公差内；watertight=true、NM=0、B=0、degenerate=0、components=1；GLB 被 Blender/Three.js 解析尺寸一致。
- **拓扑理论预期（非实测结果）**：按设计规格（1 个中心通孔 Ø30 + 6 个 Ø10 螺栓通孔，PCD 72 mm、均布 60°），7 个独立贯穿孔对应 `genus` 的理论预期值 = 7（`genus` 为 Sculta 原生不变量）。该数值仅为测试设计的理论预期，不是实测结果；若模型存在其他连通结构、盲孔/非贯穿孔或附加通道，必须重新计算预期；实际验收以真实模型拓扑与观测值为准，并在测试报告中如实记录。
- **为何先测**：已有可对照的真实证据（EXEC-04 用户本机 GLB），可立即校验测试脚本本身是否正确，排除环境误差。

## 2. 轴承座（Bearing Housing）

- **测试目的**：验证复杂轮廓、多轴孔、圆角与加强筋一体建模。
- **所需几何能力**：`box`/`extrude2d`、`cut`、`add`、`bevel`（含圆角近似）、`mirror`、倒角选择器。
- **已知 API 支持**：主体 SUPPORTED；**独立 fillet 为 PARTIAL**（以多段 bevel 近似）；bevel 边界见 FOUND 反例。
- **主要风险**：`bevel(vertical)` 曾出现折叠（FOUND L 支架反例）；圆角曲率精度 UNVERIFIED；相切/近共面布尔鲁棒性（GAP-009）。
- **验收指标**：外形尺寸、孔 Ø/贯通、加强筋体积并入；bevel 距离符合设计；watertight 等不变量全通过；与独立解析参考体积偏差在阈值内。
- **为何此时测**：在已校准的法兰基线上增加“倒角/圆角 + 布尔组合”，难度增量可控，能暴露倒角边界问题而不至于多重风险叠加。

## 3. 管道弯头（Pipe Elbow）

- **测试目的**：验证曲线路径、截面沿路径扫掠、多段实体连接。
- **所需几何能力**：`bezier`/`nurbs`/`arc_tube`、`sweep(profile2d,path3d,scale_end,twist,closed)`、`tube`、`cut`（内腔）。
- **已知 API 支持**：`sweep` SUPPORTED（DOC+FOUND 冒烟）；曲线路径 SUPPORTED；**高曲率扫掠精度 UNVERIFIED**（SCULTA-GAP-007/009）。
- **主要风险**：平行传输扫掠在急弯处的自交/退化；内腔与外壁布尔；多面体离散导致壁厚不均。
- **验收指标**：弯曲半径/管径/壁厚符合设计；扫掠段 watertight、NM=0；截面沿路径连续；无自交（`SELF_INTERSECTION=0`）；端点可与直管 `add` 连接。
- **自交检测归属与方法**：`SELF_INTERSECTION` 为 Sculta 0.4.7 **原生** lint 诊断码（warn，`sculta lint` / `eval --critique` / MCP `inspect({ lint: true })` 报告；证据 `docs/reference/cli.md §Lint codes`），并由 `--strict` 门禁拒绝自交结果（exit 3，证据 `cli.md §Exit codes`、`docs/how-to/units-and-mesh-processing.md`）。0.4.7 未暴露精确面级相交计数/位置的独立数值 API（`lib/index.d.ts` invariants 无自交字段）；若测试阶段需要独立外部复检，候选工具/方法（如 Blender 4.5.10 bmesh 自交检测）留待后续测试阶段确定，本次不执行。测试报告必须区分 Sculta 原生检查结果与外部检查结果。
- **为何此时测**：曲线/扫掠是本矩阵中“明确 API 存在但精度边界未验证”的代表，适合单独隔离测试，避免与法兰/轴承座的实体布尔风险混淆。

## 4. 机械壳体（Mechanical Enclosure）

- **测试目的**：压测复杂布尔、薄壁与多特征组合的整体能力上限。
- **所需几何能力**：`shell(t,open_top)`/`solidify`、`bevel`→shell 顺序、多特征布尔、`subsurf`/`remesh`、`THIN_WALL` lint、`--scene` 多部件。
- **已知 API 支持**：shell/solidify SUPPORTED（DOC+FOUND 冒烟）；薄壁 lint SUPPORTED；多部件 SUPPORTED。
- **主要风险**：薄壁厚度估计（lint THIN_WALL）；bevel 后再 shell 的墙厚均匀性；多特征累积导致拓扑失败；实例/层级原点语义（GAP-018）。
- **验收指标**：壁厚符合设计且均匀；开顶/闭合符合预期；watertight/NM/B/退化/自交全通过；genus/体积合理；lint 无 INVALID_SOLID/FLOATING_SHELL；多部件导出层级正确。
- **为何最后测**：它叠加了前面所有能力的最小集，且处于失败率与诊断复杂度最高区间；先完成前三类可复用已验证的脚本与指标，降低排障成本。

## 通用测试纪律（后续执行时遵守）

1. 每个模型以真实 0.4.7 CLI 执行，保存脚本、stdout/stderr、退出码、GLB 与 SHA256；不复用历史 GLB。
2. 几何/Blender/Three.js/WebGL 分层独立验收，未执行的层标 `NOT_TESTED`。
3. 尺寸断言用真实观测值，不用本报告预期值冒充实测。
4. 失败样本保留并记录诊断码；不因失败改写矩阵状态，只新增实测证据。
5. 不启动正式 12/36 次 Token 对照，不消耗 Agent Token；如需 Agent 实验另立任务。

## 执行状态登记（ARCHIVE-01，仅元数据）

| 序 | 模型 | 任务编号 | 状态 | 验收摘要 | 最终任务 HEAD |
|---:|---|---|---|---|---|
| 1 | 法兰 | TASK-SCULTA-03-GEOMETRY-01 | ARCHIVED（技术验收完成并归档）| 阶段 A/B 独立验收通过；几何 17/17 OBSERVED；Blender 4.5.10 导入通过；Three.js 0.160.0 解析通过；WebGL NOT_TESTED | `7fd971db6d7afff08d367627bd2f7e37da8db5ac` |
| 2 | 轴承座 | TASK-SCULTA-03-GEOMETRY-02 | ARCHIVED（阶段 A 技术准备完成并归档）| Stage A `ACCEPTED / ARCHIVED`；FIX-01～FIX-04 全通过、独立审核通过；静态检查 30/30、版本策略单测两侧各 30/30、FIX-01 合成 10/10；阶段 B 未启动，建模/GLB/几何/Blender/Three.js/WebGL 全 `NOT_TESTED` | `a068e886bad6c0c1a49e3d9a1681def07b7f579f` |
| 3 | 管道弯头 | — | 未开始 | 未创建任务，未执行验证 | — |
| 4 | 机械壳体 | — | 未开始 | 未创建任务，未执行验证 | — |

- 状态口径：法兰结论只覆盖本任务的尺寸、拓扑、GLB 导出、Blender 导入与 Three.js 解析；不得扩大为 Sculta 全部几何能力通过。
- 轴承座状态口径：序号 2 的 `ARCHIVED` 仅指阶段 A 技术准备与验证工具通过；不等于模型建模成功或几何验证成功，阶段 B 全部 `NOT_TESTED`。
- 尺寸依据：Sculta observation 与 GLB 独立几何观测。Blender 历史 `size_mm` 字段错误已在 `geometry/flange-01/VALIDATION_REPORT.md` 披露，不作为尺寸测量证据。
- 归档提交 SHA 见交付报告；本表不写入归档分支提交哈希。
