# Stage36 学习路线与阶段路线图（STAGE36_ROADMAP）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-01 / WP-03 路线与波次规划）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 性质：**路线与计划文档，不是 Stage36 正式开发**。未创建 Stage36 开发分支（`learning/bridge-production-01` 仍为候选名，未创建）、未创建 `experiments/BridgeProduction01/`、未开始正式课程/模型/视频制作。

---

## 1. Stage36 在 3D 学习路线中的位置

```
Stage23 (BRDG-01~04, 归档)  ─┐
Stage24 (BRDG-05~08, 归档)  ─┼─ 桥梁基础域（桥型/构件/装配/施工/环境/Three.js）
Stage25 (BRDG-09~14, 归档)  ─┘        │ 只读资产与语义
                                      ▼
Stage28 (ERO 课程体系设计) ──► Stage29~35 (地貌侵蚀 ERO-01~07, Stage35 归档)
                                      │ 方法参考：同源契约/双引擎/Cycles 静帧/Remotion 45 s
                                      ▼
                        **Stage36 / BRDG-PROD-01（本阶段，候选）**
                        桥梁工程三维表现、Cycles 渲染与 Remotion 成片
                                      │ 契约方法/检查器/成片模板
                                      ▼
Stage37~39 (CITY-01~11 城市环境基础) ─► Stage40~41 (ACT-01~10 人物与车辆) ─► 跨领域统一进阶（另立审计）
```

- 依赖关系（来自 `audit/post-stage35-roadmap-fix-02` 路线提案）：Stage36 依赖 Stage24/25 归档资产与 Stage35 归档基线；Stage37 依赖 Stage35/36；Stage39 复用 Stage36 契约与跨引擎方法；Stage41 依赖 Stage36 管线。
- 与 Stage28 路线兼容性：Stage28 定义的是 ERO-01～07（L1→L5 五层递进）与 Stage29～35；**Stage28 未定义 Stage36**，Stage36 是 Stage35 之后路线审计的新增候选阶段，不冒充 Stage28 既定课程，也不修改 Stage28 任何文档。
- 与 Stage35 的区别：Stage35 是地貌侵蚀表达层（数据契约 `stage33-visualization-v1`、Cycles 2 张静帧、Three.js 300 帧离线镜头、Remotion 45 s）；Stage36 是桥梁域表现/成片，使用桥梁域契约 `bridge-visualization-v1`，不重用地貌场景/结果，不继承 Stage35 的 GAP 或归档结论作为自身验证。

## 2. Stage36 前置条件与当前门槛状态

| 门槛 | 定义 | 当前状态 | 证据 |
|---|---|---|---|
| 1. Stage24 审核状态明确 | 独立审核明确 + 正式归档 | **MET** | `archive/stage24-bridge-foundation-01` @ `7d619ea0…`；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| 2. Stage25 完成独立审核 | 独立审核结论可追溯 | **MET** | 两轮审核；审核 02 结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` |
| 3. Stage25 正式归档 | 归档分支 + 归档提交 | **MET** | `archive/stage25-bridge-foundation-01` @ `0deb0e13…` |
| 4. 原始课程与 GAP 保护 | 不修改历史课程/资产/GAP | **MET（本任务再次复核）** | 本任务未改 `main`/归档/GAP；任务开始与结束远程 SHA 一致 |
| 5. 资产/分支/SHA/来源明确 | 完整资产来源清单 | **MET（用于提交启动申请）** | `Stage36Preflight` 57 条台账 → `Stage36PipelineValidation` 更新为 45 VERIFIED / 9 PENDING / 3 REJECTED；G3/G4 重评 MET |
| G1–G7（启动申请资格） | 阶段/范围/资产/环境/验证/保护/存储 | **全部 MET（用于提交申请）** | `Stage36PipelineValidation/STAGE36_PIPELINE_VALIDATION_REPORT.md` §5 |

> 说明：FIX-02 审计时门槛 1–3 为 `NOT_MET`，那是当时时点的真实状态；其后 Stage24/25 已完成独立审核与正式归档（见 `Stage36Preflight/STAGE36_PREFLIGHT_REPORT.md` §1.2）。**所有门槛 MET 仅代表具备提交启动申请资格，不代表自动获得启动授权**；仍须用户明确授权与独立任务书确认正式基线 SHA、资产来源与哈希、只读保护范围、开发分支与课程实施范围。

## 3. 能力继承与缺口（WP-01 摘要）

| 能力域 | 已掌握（只读复用/已验证） | 尚未掌握（Stage36 教学重点） |
|---|---|---|
| 桥梁结构体系与构件组织（D1–D4） | Stage23/24/25 已归档：桥型、构件库、9 场景、1594 构件、221 构件 CMP | 只读引用，不重教 |
| 施工阶段与结构状态（D6） | CONB 6 阶段程序化演示、ANIM 时间轴 | 转成成片章节，标注"非真实仿真" |
| Blender 材质/灯光/相机（D7） | 仅几何/装配验证；Stage25 无 camera/light；Cycles 仅 Stage35 2 张静帧 | **核心缺口**：教学级 PBR、灯光、4 类机位、Cycles 静帧+短序列 |
| Three.js 运行时（D8） | Stage25 46/46 QA、图层/时间轴/拆解；Stage35 300 帧离线镜头 | 同源 GLB 加载、运行时回读、逐元素数值对照、负向篡改 |
| Remotion 成片（D9） | Stage23 12 s 旧短片；Stage35 45 s 成片工程可参考 | 桥梁 45–60 s / 1080p30 / 6 章节成片、字幕、包装 |
| 跨引擎一致性（D10） | Stage35 地形域有成熟方法（六适配器、127/127 逐元素、负向篡改） | 桥梁域**从零建立** `bridge-visualization-v1` 契约、单一换算源、三向对照 |
| 受力/荷载数值（D5） | 无，只有边界声明 | **不补、不教、不宣称**；仅允许定性关系示意并标注 |

## 4. 正式开发建议波次（Wave 计划）

> 以下为**建议**范围，须在启动申请获批、独立任务书确认后才执行。每波结束提交证据并停止等待审核，不自动进入下一波。

| 波次 | 课程 | 项目阶段 | 主要交付 | 退出条件（Exit Gate） | 建议工作量 |
|---|---|---|---|---|---|
| **Wave 1：契约与 Blender 主体** | L01–L04 | P0–P4（规划→blockout→主体） | `bridge-visualization-v1` schema/清单、契约测试 ≥20 项、`.blend` 阶段快照 P1–P4、5 类材质、4 类机位与镜头表 | TV-01、TV-05（相机配置）、TV-12 通过；对象/几何/包围盒/材质检查全 PASS；保护 diff=0 | 4 课，约 11.5 学时；开发 3–5 个工作日量级 |
| **Wave 2：传递、实时与离线渲染** | L05–L07 | P5–P7（细节→传递→渲染） | GLB、传递对照 JSON、Three.js 查看器 + QA ≥30 项 + 回读 + 离线帧 ≥150、Cycles 静帧 ≥3 + 短序列 ≥36 实际帧（或降级披露） | TV-04、TV-05、TV-08（≥3 机位/≥60 构件）、TV-09 通过；TV-02/TV-03 按实际覆盖 PASS 或披露降级 | 3 课，约 8.5 学时；开发 4–6 个工作日量级（Cycles 耗时另计） |
| **Wave 3：成片、包装与收口** | L08–L10 | P8（成片与交付） | Remotion 工程、6 章节成片 45–60 s、字幕 ≥12 条、包装组件、三向一致性报告、负向测试、人工验收、`STAGE36_REPORT.md`、GAP、Manifest | TV-06、TV-07、TV-10、TV-11、TV-13 通过；全量回归；成片完整解码；6 项评分 0 阻断；manifest verify PASS | 3 课，约 8.0 学时；开发 4–6 个工作日量级 |
| **收口（阶段结束）** | — | — | 阶段归档准备材料、保护检查、停止等待独立审核 | 独立审核通过并获归档授权（本任务不归档） | — |

**总量**：10 课 / 6 模块 / 9 个项目阶段（P0–P8）/ 3 个开发波次 / 教师指导 **28.0 学时**（Wave 1 = L01–L04 = 3.0+3.0+3.0+2.5 = 11.5；Wave 2 = L05–L07 = 2.5+3.0+3.0 = 8.5；Wave 3 = L08–L10 = 3.0+2.0+3.0 = 8.0；11.5+8.5+8.0 = 28.0；M5 综合验收不单列学时）。学习者总投入 36–48 小时 = 指导 28.0 学时 + 独立练习/故障注入/项目整合约 8–20 小时（口径不同，不混淆）。建议每个波次结束即独立审核，不把问题堆积到阶段末。

## 5. 里程碑与门禁

| 里程碑 | 时点 | 门禁（必须全部满足） |
|---|---|---|
| M-0 启动获批 | 本申请通过独立审核 + 用户授权后 | 正式基线 SHA、只读保护范围、开发分支名、目录、资产来源清单、课程范围写入任务书 |
| M-1 契约冻结 | Wave 1 中段 | schema + 清单 + 契约测试 ≥20 项 PASS；源数据哈希台账 |
| M-2 Blender 主体通过 | Wave 1 末 | TV-01 结构契约、对象/层级/包围盒/材质检查、`.blend` 重开、相机配置 |
| M-3 传递与实时通过 | Wave 2 中段 | GLB 往返、Three.js QA ≥30、回读误差 ≤1 mm、负向检出 |
| M-4 Cycles 覆盖确认 | Wave 2 末 | 静帧 ≥3；短序列 ≥36 实际帧或降级披露；日志/耗时/设备完整 |
| M-5 成片可交付 | Wave 3 中段 | 帧数精确、完整解码、抽检 ≥8 时间点、字幕/包装可读 |
| M-6 阶段验收 | Wave 3 末 | 三向一致性、负向测试、人工视觉验收 0 阻断、保护检查、GAP、Manifest |
| M-7 阶段归档（另立任务） | 审核通过后 | 独立审核结论 + 归档授权；本任务不执行 |

## 6. 贯穿项目与课程的对应（详见 `FINAL_PROJECT_SPEC.md`）

| 项目阶段 | 内容 | 对应课程 | 留存快照 |
|---|---|---|---|
| P0 空间与结构规划 | 坐标/单位/原点/命名/分组/镜头方向（不建模） | L01 | `docs/SPATIAL_PLAN.md`、`docs/NAMING_AND_UNITS.md` |
| P1 场地与基准 blockout | 地面、河流带、桥轴线、墩位标记（简单几何） | L02 | `stages/P1_blockout.blend` |
| P2 下部结构 | 墩/台/承台/桩基 blockout | L02 | `stages/P2_substructure.blend` |
| P3 上部结构 | 主梁/横梁/桥面板 | L02 | `stages/P3_superstructure.blend` |
| P4 桥面系与附属 | 铺装/防水/护栏/支座/伸缩缝 | L02 | `stages/P4_deck.blend` |
| P5 材质与细节分级 | 5 类 PBR 材质 + LOD 分级 | L03 | `assets/bridge_s36.blend`（材质版） |
| P6 灯光与相机 | 太阳/环境/补光 + 4 类机位 | L04 | `contract/cameras.json` |
| P7 跨引擎与渲染 | GLB、Three.js 查看器/回读/离线帧、Cycles 静帧/短序列 | L05–L07 | `assets/bridge_s36.glb`、`reports/`、`outputs/` |
| P8 成片与交付 | Remotion 6 章节成片、验收、报告、Manifest | L08–L10 | `outputs/stage36_bridge_film.mp4`、`STAGE36_REPORT.md` |

## 7. 交付物清单（正式开发完成后，建议路径）

> 路径为建议，正式目录 `experiments/BridgeProduction01/`（候选名，**未创建**）。

| 类别 | 建议路径 | 说明 |
|---|---|---|
| 契约 | `contract/bridge-visualization-v1.json`、`schema/bridge-visualization-v1.schema.json` | 单一真源；含 source_hashes |
| 源工程 | `stages/P1–P4_*.blend`、`assets/bridge_s36.blend`、`assets/bridge_s36.glb` | 保留每阶段快照 |
| 材质/灯光/相机 | `scripts/materials.py`、`scripts/lights.py`、`contract/cameras.json` | 程序化材质，无外部贴图 |
| Three.js | `viewer/`、`scripts/three_qa.mjs`、`scripts/readback.mjs`、`scripts/offline_capture.mjs` | r160 vendor 只读引用 Stage35 归档 |
| Cycles | `scripts/cycles_render.py`、`outputs/cycles/still_*.png`、`outputs/cycles/sequence/frame_*.png`、`reports/cycles_render_report.json` | 静帧 ≥3 + 短序列 ≥36 实际帧（或降级披露） |
| Remotion | `remotion/`（源码+lockfile）、`outputs/stage36_bridge_film.mp4` | 45–60 s / 1920×1080 / 30 fps / H.264 |
| 验证 | `reports/*.json`、`docs/VISUAL_ACCEPTANCE.md`、`tests/` | TV-01～TV-13 真实状态 |
| 文档 | `STAGE36_REPORT.md`、`STAGE36_GAPS.md`、`EVIDENCE_MANIFEST.json`、`docs/` | 含真实性边界与未验证清单 |

## 8. 风险与停止条件

- 主要风险见 `RISK_REGISTER.md`（Remotion 许可资格、Cycles 时间预算、Cycles→Remotion 集成未测、跨引擎漂移、教学失效、资产合规、存储膨胀、历史保护、范围蔓延、案例复杂度等）。
- 存储约束：所有项目文件、工作树、临时目录、缓存、日志、渲染文件仅写入 G 盘项目根内；峰值统计含工作树 + `node_modules` + 缓存 + 临时帧 + 正式交付物，**预警线 3.2 GB、硬上限 3.5 GB**；长期保留目标 0.3–1.0 GB（硬上限 1.2 GB）；每波次新增入库分级：**目标 ≤ 0.4 GB、> 0.4 GB 预警并审核、硬上限 0.6 GB、> 0.6 GB 暂停并申请调整**；G 盘可用 ≥10 GB；禁止为降低统计值把文件转移到其他磁盘；不删除正式源工程、学习快照、课程、视频和验收证据（详见 `STORAGE_AND_RESOURCE_BUDGET.md` §3.3）。
- 停止条件（正式开发时）：任一 TV 项 FAIL 未修复；保护 diff 出现历史文件修改；出现未授权外部资产；出现 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED` 声称；Manifest 校验失败；每波结束即停止等待审核，不自动进入下一波或 Stage37。
- 本任务（课程设计与 FIX-01 / FIX-02 定点修正）在推送任务分支后立即停止，等待 ChatGPT 独立审核；**不启动 Stage36 正式开发，不归档**。
