# Stage35 · GAP 登记（WP-07）

> 规则：不关闭、不合并、不重编号任何历史 GAP；历史 GAP 全部保持 OPEN。
> 编号核对：全仓历史最大编号为 **GAP-214**（`00_Overview/GAPS.md` 与 Stage29～34 文档一致，无 GAP-215+），因此 Stage35 新增从 **GAP-215** 起分配。
> 以下 GAP 全部为 **OPEN**，仅登记本阶段真实执行中确认的限制，不提前宣称关闭。

| 缺口 ID | 主题 | 关联领域 | 发现日期 | 优先级 | 状态 | 关闭条件 / 当前说明 |
|---|---|---|---|---|---|---|
| GAP-215 | 表现层不含物理求解，跨过程耦合仅表达层编排 | 地貌/三维表达 | 2026-12-19 | P1 | OPEN | 现状：Stage35 只读适配 Stage29～34 已有输出，六个过程各自独立展示（Stage32 主案例逐帧；Stage29/31 静态或单步；Stage33/34 为 1D 教学模型），不存在统一时间步下的风沙—坡面—冰川—海岸耦合求解，也不生成跨过程合成场。关闭条件：建立共享网格/时间步的多过程耦合求解与守恒账本，并经独立科学审阅；在此之前不得把综合动画称为耦合模拟。 |
| GAP-216 | Stage30 R0 研究阶段无求解输出，无法提供动态地形或数值通道 | 三维表达/数据契约 | 2026-12-19 | P2 | OPEN | 现状：`stage30_research_payload.json` 为 `research_only`（0 帧、0 通道、`grid_layout=none`），只暴露研究文档哈希、算法/工具目录、GAP-208～214 与能力边界；Viewer 显示研究目录，Blender/Remotion 不为其生成几何。关闭条件：Stage30 研究落地为可执行、可验证的求解器并产出数值输出后，再接入同一契约。 |
| GAP-217 | Stage29 静态单帧与 Stage31 单步 before/after 无连续时间序列 | 时间轴/动画 | 2026-12-19 | P2 | OPEN | 现状：Stage29 仅 1 个静态 DEM 帧（17×17 非等距节点，账本 unavailable）；Stage31 仅 1 帧 before/after 双场（不虚构时间轴）。二者无法生成真实过程动画，只能静态或前后对比展示；若为动画补帧将违反“不伪造快照”规则。关闭条件：上游提供经审核的多时相/多步真实输出后，按同一契约扩展。 |
| GAP-218 | Stage32 主案例为合成教学沙丘、参数未标定；CA 对照为 P0/P1 | 风沙过程/参数标定 | 2026-12-19 | P1 | OPEN | 现状：主案例 `P2_EMPIRICAL_PROCESS`、`UNCALIBRATED_SYNTHETIC_TEACHING`；`u*=0.45 m/s`、`qSat=0.01707 kg/(m·s)`、粒径 0.25 mm 等为教学参数，未用实测风况/输沙数据标定；CA 对照为 P0/P1 教学近似；`dtMax` 为参考启发式（`dtMaxGuarantee=none_reference_heuristic_only`）。Stage35 表现层不改变该真实性等级。关闭条件：真实野外观测标定、敏感性/不确定性分析、AeoLiS/Landlab 等成熟工具对照与独立审阅。 |
| GAP-219 | Stage33 上游动画时间元数据矛盾且账本为 conceptual | 冰川过程/时间轴 | 2026-12-19 | P2 | OPEN | 现状：Stage33 上游 `animation_time.frame_duration_s=0.2` 与 `acceleration_ratio=2400` 及逐帧 `animation_time_s=physical/2400` 不一致；Stage35 适配器采用 `ANIMATION_FPS=12`（60 帧 = 5.0 s）并在 `process_metadata.animation_time_note` 披露，未修改上游；沉积账本为 `conceptual`（V_transit/V_deposit/V_export/V_ice），不做闭合强断言。关闭条件：上游统一动画时间口径并给出可核验的沉积账本；在此之前动画时间仅为显示约定。 |
| GAP-220 | Stage34 V14 仍 PARTIAL（第三类地貌缺失、无一一单元对应） | 海岸过程/几何映射 | 2026-12-19 | P2 | OPEN | 现状：继承 Stage34 归档状态（V14 PARTIAL）；Stage27 海岸资产仅 beach/rock_cliff 两类，与 Stage34 单元无一一对应；Stage35 只读适配，未改变上游或 V14 状态。关闭条件：补齐第三类地貌并建立单元级一一映射后重新验收 V14。 |
| GAP-221 | Cycles 仅视觉渲染 2 帧，未做全序列/动画渲染 | 渲染/视觉验证 | 2026-12-19 | P2 | OPEN | 现状：Blender 4.5.10 LTS + Cycles GPU（CUDA，GTX 1060 6GB，48 samples，OIDN，1280×720，AgX）实际渲染 frame 6 与 frame 0 两张 PNG；未渲染 7 帧全序列视频，未做不同设备/采样数对比或性能基准；Cycles 仅视觉表达，不提升真实性。关闭条件：全序列渲染、跨设备一致性与性能日志、目视审查记录。 |
| GAP-222 | Remotion 动画为 2D 数据驱动技术展示，未录制实时三维视角 | 动画/编排 | 2026-12-19 | P2 | OPEN | 现状：`Stage35Lesson` 以平面图/剖面/账本/跨引擎证据画面（真实 Cycles 与 Three.js 静帧）编排，1920×1080、30 fps、36.0 s；地图与剖面随真实快照跳转，无帧间数值插值；未使用 WebGL 实时三维录制，未输出 ProRes/透明通道/多语言字幕。关闭条件：接入实时三维渲染或逐帧 Blender 渲染序列，补充交付编码与字幕。 |
| GAP-223 | 跨引擎全量逐帧对照仅覆盖 Stage32，其余阶段为契约+冒烟 | 跨引擎一致性 | 2026-12-19 | P2 | OPEN | 现状：Blender↔Three.js↔payload 三向对照（83/83）仅覆盖 Stage32 7 帧；Stage29/31/33/34 在 WP-04 浏览器 QA 与 Blender 通用导入路径做了加载/几何冒烟，未做逐帧三向数值对照；Stage30 无几何。关闭条件：为其余阶段补齐 Blender 导入对象与逐帧三向对照证据。 |
| GAP-224 | 真实数据标定、外部科学审阅与工程/预测用途验证未完成 | 科学有效性 | 2026-12-19 | P1 | OPEN | 现状：Stage35 全部自动化验证只证明契约/结构/几何投影/跨引擎数值一致，不构成物理验证；无外部地貌/风沙/冰川/海岸专家审阅，无实测数据标定，不可用于预测、工程或决策。关闭条件：独立科学审阅 + 实测数据验证 + 明确的适用范围与不确定度报告。 |

## 历史 GAP 保护

- Stage29～34 与全局 `00_Overview/GAPS.md` 中既有 GAP（含 GAP-195/197/198/199/200/201～214 等）全部保持 OPEN，未关闭、未合并、未重编号、未修改其原文。
- 本阶段仅新增 GAP-215～224（同步追加到 `00_Overview/GAPS.md`），并在 `STAGE35_SCOPE_AND_GAP.md` 修正编号盘点说明（实测最大为 GAP-214，故从 GAP-215 起）。
