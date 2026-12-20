# Stage36 启动前置审计与资产来源锁定报告（STAGE36_PREFLIGHT_REPORT）

- 任务：`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01`
- 任务性质：Stage36 启动前审计；**不属于 Stage36 正式开发，未创建 Stage36 课程/模型/动画/成片/开发分支**
- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 项目根：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库`
- 任务分支：`audit/stage36-preflight-asset-lock-01`
- 分支起点/基线 SHA：`ead265aae7d421bd09e68ffe1a27e14d0df9ce5d`（= `maintenance/project-storage-cleanup-01` 精确远程 HEAD）
- 报告版本：preserve-after-content-freeze；**内容冻结提交 SHA：`6d0c419ad547567c87c7339dc4fd581ae26cc459`**；后续收尾提交补充 `evidence/logs/`（因根 `.gitignore` 含 `*.log`，按具体目录强制纳入，未改 `.gitignore`）并记录该内容提交 SHA；最终远程 HEAD 以推送后 `git ls-remote` 输出为准（见 §10.3）
- 机器可读报告：`STAGE36_PREFLIGHT_REPORT.json`；证据清单：`EVIDENCE_MANIFEST.json`

## 0. 最终回答（摘要）

1. **Stage36 是否具备启动条件？** **否，尚未达到全部核心门槛 MET。** G1、G2、G5、G6、G7 = **MET**；G3 资产来源 = **PARTIALLY_MET**；G4 技术环境 = **PARTIALLY_MET**。因此本报告**不建议现在直接启动 Stage36 正式开发**。
2. **课程范围、教学目标和技术边界是否明确？** **明确（G2 MET）**：锁定为候选课程 `BRDG-PROD-01`“桥梁工程三维表现、Cycles 渲染与 Remotion 成片”，6 模块 M0–M5，仅做表现/渲染/成片，不重学桥基、不做力学/规范求解；全部边界分 CORE/SUPPORTING/OPTIONAL/OUT_OF_SCOPE（§2）。
3. **每项正式资产来自哪里、是否合法可靠可追溯？** 已建立 12 类、**57** 条来源台账：**42 VERIFIED**（均有归档 SHA-256 可复核、只读引用）、**12 PENDING**（待创建的 Stage36 新资产/Remotion 许可/音频等）、**3 REJECTED**（未授权外部贴图/音频/网络图）。无来源不明的资产被标为已验证（§3，`ASSET_SOURCE_LEDGER.md/json`）。
4. **是否依赖未归档阶段、未审核资产或未解决 GAP？** 无未归档/未审核的上游阶段依赖：Stage24/25/35 均已正式归档且保护核验通过；GAP 仍为 **224 条（OPEN 217 / CLOSED 7）**，Stage24/25/35 相关 GAP 全部保持 OPEN；未改 GAP（§6、`DEPENDENCY_AND_GAP_AUDIT.md`）。
5. **技术验证标准是否实际可执行？** 已定义 5 级真实性等级与 13 个测试用例（输入/输出/判定/失败处理），但截至本预检结束 **Stage36 正式测试全部 NOT_RUN**；只执行了预检级 smoke（Blender Eevee/Cycles CPU、Cycles 3 帧、Stage25 `.blend` 只读打开、Three.js r160 + Chrome WebGL2 SwiftShader、FFmpeg 编解码与 Stage35 成片完整解码）（§5、`VALIDATION_MATRIX.md`、`TECHNICAL_ENVIRONMENT_AUDIT.md`）。
6. **本地环境与存储规则是否支持后续工作？** Blender 4.5.10 LTS/Cycles CPU/Three.js r160/Chrome 159/FFmpeg 9.1/Node/npm/Python/Git 可用并完成 smoke；**Remotion 当前运行时不可用、依赖许可未本地核验、Remotion 输出 NOT_RUN**；存储合规（仅 G 盘、worktree 在项目内、无外盘残留）G7 MET（§5、§7、`STORAGE_POLICY_COMPLIANCE.md`）。
7. **最终建议**：**不建议当前直接启动 Stage36**。先完成 §9 列出的前置补齐（Remotion/React 版本与许可、Remotion smoke、Node 版本锁定、音频策略、核心派生/导出一致性方案与启动申请独立审核），再重新评估 G3/G4；本报告**不自行批准 Stage36，不启动 Stage36**。

## 1. WP-01：重新核验阶段与路线状态

### 1.1 远程引用实测（全部匹配任务书）

证据：`evidence/git_baseline.json`；命令 `git ls-remote --heads origin`（退出码 0）。详见 `ARCHIVE_PROTECTION_REPORT.md` 表 1。

| 分支 | 实测远程 HEAD | 与任务书 |
|---|---|---:|
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | MATCH |
| `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | MATCH |
| `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | MATCH |
| `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | MATCH |
| `audit/post-stage35-roadmap-fix-02` | `4f9c2f2a7c90e2bc3b22035a7d96f89070966357` | MATCH |
| `maintenance/project-storage-cleanup-01` | `ead265aae7d421bd09e68ffe1a27e14d0df9ce5d` | MATCH |

- 本任务分支从 `maintenance/project-storage-cleanup-01` 精确 HEAD `ead265a...` 创建；初始 worktree HEAD 与该 SHA 相同。
- 远程无 Stage36 开发分支（检索 `stage36|bridge-production|bridge-foundation-04` 返回空）；本地仅有 `audit/stage36-preflight-asset-lock-01` 审计分支；未创建 `experiments/BridgeProduction01/`，未创建任何 Stage36 资产。

### 1.2 阶段状态（以归档分支与正式报告为准）

| 阶段 | 当前真实状态 | 关键证据/结论 |
|---|---|---|
| Stage24（BRDG-05～08） | **已独立审核并正式归档** | 归档分支 HEAD `7d619ea...`；独立审核分支 `audit/stage24-independent-review-01` @ `3c21fccb8b9d364ef7ec46d9d0502424f729b111`，被审核开发 `learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；正式归档报告结论 `ARCHIVE_COMPLETED_WITH_DISCLOSED_LIMITATIONS`，F-01～F-05 保持披露；GAP-166～173 全 OPEN。注：历史报告/Manifest 仍写最终 HEAD `64695f2...`，因提交不能自引用；当前远程 HEAD `7d619ea...` 为其后的普通前向同步提交，属 HEAD 引用滞后而非分支不一致。 |
| Stage25（BRDG-09～14） | **已两轮独立审核并正式归档** | 归档分支 HEAD `0deb0e13...`；审核 01 `audit/stage25-independent-review-01` @ `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6`；修复分支 `audit/stage25-review-fix-01` @ `c6724800350ec4b1cc909396a5e24240e6b4f1e6`；审核 02 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43` 结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；正式归档报告记归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2` 与状态 `ARCHIVED_WITH_DISCLOSED_LIMITATIONS`；Manifest 摘要 total_files 466 / total_bytes 57,237,577；GAP-174～181 全 OPEN。 |
| Stage35（ERO-07） | **已正式归档** | 归档分支 HEAD `0047d590...`；归档报告结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS` / `ARCHIVED`；仅地貌侵蚀表达层（Stage29 P1、Stage30 R0、Stage31 P2、Stage32 P2、Stage33 P2、Stage34 P2）；GAP-215～224 全 OPEN；历史仅 Cycles 2 张静帧、Remotion 45 s 成片（其中 CH9 为 300 帧离线 Three.js，不是实时录制）、无音频。 |
| Stage36 | **尚未启动（NOT_STARTED）** | 仅为 FIX-02 路线审计候选方向；无远程/本地开发分支，无 `experiments/BridgeProduction01/`，无正式资产/课程。 |
| Stage37 及以后 | **不得启动 / 未启动** | 本任务未创建任何后续阶段分支或资产。 |

### 1.3 历史报告与当前事实的差异/冲突（只记录，不修改历史文档）

证据：`evidence/status_conflicts.json`（逐文件/行号扫描）。

- FIX-02 路线审计（`audit/post-stage35-roadmap-fix-02` @ `4f9c2f2a...`）在其审计时点记录 Stage24 `REVIEW_STATUS_UNVERIFIED`、Stage25 待独立审核/未归档，并据此给出五项硬门槛 1–3 `NOT_MET`。这些**在其审计时点是真实的**；其后 `TASK-STAGE24-OFFICIAL-ARCHIVE-01` 与 `TASK-STAGE25-OFFICIAL-ARCHIVE-01` 已推进远程归档，当前事实以 Stage24/25 归档分支与正式报告为准。**本任务不照抄 FIX-02 的旧 NOT_MET，也不修改 FIX-02 报告原文。**
- FIX-02 分支全局文档仍残留旧状态：`00_Overview/INDEX.md` L8 仍写“当前索引维护分支 `learning/bridge-foundation-02`（Stage 24 开发完成 / 待独立审核）”（扫描 3 处匹配）；`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 头部版本 `V1.9` 与变更记录 `V3.9` 不一致，且进度板含 Stage25 旧状态（扫描 7 处）；`00_Overview/GAPS.md` 的 Stage24/25 历史复核行仍写“开发完成/待独立审核”（扫描 3 处），Stage35 同时存在 L361 旧“开发完成未归档”与 L363 后续归档记录；Stage35 相关 `README.md`/报告首部存在旧“等待独立审核/未归档/历史 GAP 全部 OPEN”措辞（FIX-02 审计已登记 A-01～A-03）。
- Stage25 归档报告早期正文仍提及 Stage24 “未核实”；因 Stage25 归档早于 Stage24 后续独立审核，属历史滞后而非当前状态。
- 上述冲突均**未修改**（不为了让状态表整齐而改历史归档/原文）；对当前门槛判定只采用归档分支当前 SHA、归档报告/Manifest 与实时远程核验。

## 2. WP-02：Stage36 课程范围与教学目标锁定

依据：`origin/audit/post-stage35-roadmap-fix-02` 的 `STAGE36_PROPOSED_CURRICULUM.md`、`STAGE36_LEARNING_GAP_ANALYSIS.md`、`POST_STAGE35_LEARNING_ROADMAP_PROPOSAL.md`、`AUDIT_CORRECTION_RECORD.md`（以及 Stage28 `STAGE28_ROADMAP.md`/`STAGE28_CURRICULUM.md` 仅到 Stage35）。Stage28 路线没有定义 Stage36；Stage36 是 Stage35 之后路线审计的新增候选，**不得冒充已批准既定课程**。

### 2.1 课程定位（候选锁定）

- **名称/编号**：Stage36 / `BRDG-PROD-01`“桥梁工程三维表现、Cycles 渲染与 Remotion 成片”。
- **定位**：综合表现/渲染/成片阶段，不是桥梁基础重学、不是结构力学求解、不是 Stage25 重做。
- **统一候选案例**：跨平原河流三跨连续梁桥——母体为 Stage25 `CMP` 综合场景（221 构件 / 125 关系），只读引用同源 `DECK`/`ASM`/`CONB`/`ANIM`/`ENVP`；不得编造受力、载荷、索力、应力、挠度数值；传力路径仅作定性示意并标注“非力学计算、非工程依据”。
- **候选模块顺序**：
  - `M0 / S36-01`：基线、只读资产盘点、同源契约 `bridge-visualization-v1`。
  - `M1 / S36-02`：Blender 场景重建/场景组织、材质、灯光、4 类机位（不含 Cycles）。
  - `M2 / S36-03`：Cycles 静帧与短序列（可降级但必须按 §2.3 披露实际覆盖）。
  - `M3 / S36-04`：Three.js 同源浏览、QA、运行时回读、离线镜头捕获。
  - `M4 / S36-05`：Remotion 6 章节分镜、字幕、45–60 s 1920×1080 30 fps 成片。
  - `M5 / S36-06`：跨引擎一致性、回归、人工视觉验收、保护检查、GAP、交付。
- **候选新分支/目录（未创建）**：`learning/bridge-production-01`（备选 `learning/bridge-foundation-04`）、`experiments/BridgeProduction01/`；必须 Stage36 正式批准后才可创建。本轮**未创建**。

### 2.2 学员完成后应能独立完成什么 / 不教授什么

**完成后能够独立完成：**
1. 把 Stage25 参数化桥梁资产（mm、Z-up）整理为跨引擎可核对的 `bridge-visualization-v1` 同源契约，并在 Blender / Three.js / Remotion 间追踪对象、单位、坐标、层级、状态与哈希。
2. 在 Blender 中按契约重建/组织可渲染桥梁场景，配置教学级 PBR 材质、灯光与 4 类机位，并验证 `.blend` 可重开与对象/包围盒一致。
3. 使用 Cycles 实际渲染静帧和短序列，记录硬件、采样、降噪、耗时，并按降级规则透明披露覆盖范围（静态静帧 ≥3 张；短序列目标 1280×720/12 fps/≥3 s/≥36 实际帧或显式降级；完整 45 s Cycles 成片非硬门槛）。
4. 用 Three.js 加载同源契约，做无头 QA、运行时回读、离线逐帧镜头捕获和数据源逐元素对照（≥3 相机点，逐对象位置/包围盒容差≤1 mm，负向篡改检出）。
5. 用 Remotion 编排 45–60 s、1920×1080、30 fps、H.264 桥梁工程短片（≥6 章节、字幕、三维镜头与二维信息图、帧数精确、抽检≥8 时间点、完整解码）。
6. 执行自动化测试与人工视觉验收（6 项 0–5 分且 0 阻断），如实区分已验证/未验证/GAP，不宣称物理或工程正确。

**本阶段不教授 / 不处理：**
- 桥梁基础重新建模（桥型分类、构件库入门、基础结构推导）与 Stage24/25 既有课程重教；
- 结构力学求解、索力/找形/应力/挠度/荷载计算、规范符合性验算、施工组织/安全/进度仿真；
- 真实 DEM/GIS/水文/道路平竖曲线设计、地貌侵蚀求解（属 Stage35 或更上游）；
- 商业级 PBR 贴图/HDRI 采购、外部未授权图片/模型/音频使用、AI 生图/生视频作为课程资产；
- IFC/BIM 交换、跨 GPU 性能基准、大规模桥群/多环境扩展、施工图/报审图。

### 2.3 Cycles 边界（进入正式学习但不成为主线额外阻塞）

- Cycles 是 Stage36 正式学习内容（M2），但**不是 Stage25 桥梁基础主线或既有课程结论的替代品**，不得因 Cycles 渲染质量被误当作结构正确或物理真实。
- 允许按提案 §7.1 降级：必须记录源时间点、帧率、采样间隔、实际渲染帧数、分辨率、采样、降噪器、设备、每帧耗时；允许降级但须披露；未渲染帧/插值状态必须注明来源；相机插值与结构/施工状态插值分开管理；Remotion 补帧仅视频表现，不提升真实性、不作 Cycles 实际覆盖证明；降级须如实披露实际渲染源时间点/区间/帧率/采样间隔/实际帧数/未渲染区间处理并记 GAP。
- 若 Remotion 运行时/许可未解决，Cycles/Blender/Three.js 的已测试部分也不能使 G4 变为完全 MET；Remotion 的缺失必须如实阻塞而非绕开。

### 2.4 边界分类表（CORE / SUPPORTING / OPTIONAL / OUT_OF_SCOPE）

| 边界项 | 分类 | 说明 |
|---|---|---|
| Blender 建模和场景组织 | **CORE** | M1：按 `bridge-visualization-v1` 派生/组织可渲染桥梁场景；不重教基础建模 |
| 桥梁结构的三维视觉表现 | **CORE** | 结构空间关系可读、构件细节与教学材质；非力学计算/非工程依据 |
| 材质、灯光与摄影机 | **CORE** | 教学级 PBR 材质（混凝土/钢/沥青/水/地形等）、灯光配置、4 类机位与新配置（Stage25 归档无 camera/light） |
| Cycles 静帧和动画渲染 | **CORE** | M2：≥3 静帧 + 短序列；允许按 §2.3 降级并披露；非额外主线阻塞 |
| Three.js 实时预览或动态展示 | **CORE** | M3：同源契约加载、交互检查、运行时回读、QA、离线镜头捕获；不承诺 GPU 硬件性能/实时录制 |
| Remotion 视频包装、字幕、章节和输出 | **CORE** | M4：45–60 s、1920×1080、30 fps、H.264、≥6 章节、字幕、抽检与完整解码 |
| 多软件之间的资产传递及一致性检查 | **CORE** | M0/M5：Blender↔Three.js↔Remotion 对象/单位/坐标/相机/帧映射、三向对照、负向篡改；只证明表现层一致 |
| Three.js 交互式调试/检查器界面（辅助 UI 细节） | **SUPPORTING** | 辅助 QA/浏览；不作为独立核心交付门槛 |
| 自动化文档/路径/哈希一致性检查脚本 | **SUPPORTING** | 支撑回归与证据管理 |
| 声音、配乐、配音、音效 | **OPTIONAL** | 现有归档音频存量 0；如加入成片须原创合成或取得明确许可，不得默认无版权风险；不作为核心硬门槛 |
| 多语言字幕/ProRes/透明通道等扩展输出 | **OPTIONAL** | 基础要求为 H.264 成片；扩展需另行测试并披露 |
| 多桥型/多环境扩展、wide 轨道扩展 | **OPTIONAL / 后续扩展** | 主案例锁定 Stage25 CMP 梁桥+平原河流；扩展范围超出当前候选基线 |
| 施工阶段真实物理/连续梁悬臂浇筑/悬索桥施工仿真 | **OUT_OF_SCOPE** | 属 Stage25 GAP-174 边界；Stage36 只做表现层程序化运动学并标注 |
| 结构力学、载荷、索力/找形、应力/挠度、抗震/抗风/疲劳计算 | **OUT_OF_SCOPE** | Stage24/25 GAP-166/167/168/181 保持 OPEN；不得编造数值 |
| 工程规范/施工图/审图/IFC/BIM 交换/跨 GPU 性能基准 | **OUT_OF_SCOPE** | GAP-170/173/181；不得宣称 ENGINEERING_VALIDATED |
| 地形 DEM/GIS/水文/道路设计/侵蚀过程求解 | **OUT_OF_SCOPE** | 属 Stage35 与更上游；Stage36 仅作环境背景，不替代 Stage35 |
| 外部商业贴图/HDRI/素材采购与非授权网络图片使用 | **OUT_OF_SCOPE** | 台账中外部候选已 REJECTED；如未来需要须另立授权/许可证审批 |
| AI 生图/AI 视频模型作为 Stage36 课程正式素材 | **OUT_OF_SCOPE** | 当前候选为代码/CG 教学流程；且 AI 生成素材不自动免除版权/授权风险 |

### 2.5 与 Stage24、Stage25、Stage35 的衔接与区别；新增 vs 复用

- **衔接 Stage24**：Stage24（BRDG-05～08）已教授斜拉/悬索/下部结构/构件库基础；Stage36 不重教，只读引用其模型/源码/课程作为桥型与构件参考，不作为主案例。
- **衔接 Stage25**：Stage25（BRDG-09～14）已教授桥面系、空间装配、施工阶段、环境综合、展示动画与综合验证；Stage36 直接以 Stage25 `CMP` 221 构件为统一案例，**复用上游资产并派生新契约，不复制声称为新原始资产**，并补齐渲染/成片/跨引擎一致性交付。
- **区别于 Stage35**：Stage35 是地貌侵蚀表达层（Stage29～34 数据、地形 DEM/过程）；Stage36 是桥梁域表现/渲染/成片，不重用地貌场景/结果。Stage35 的管线模式（跨引擎数据契约、Cycles 静帧、Three.js 查看器、Remotion 45 s 成片）只作只读方法参考；Stage35 的 GAP-215～224 不关闭，Stage36 不继承其“已归档”作为自身验证。
- **新增能力**：`bridge-visualization-v1` 同源桥梁契约、Blender 桥梁场景重建与材质/灯光/相机、Stage36 实际 Cycles 静帧/短序列、Three.js 桥梁查看器与运行时回读/离线镜头、Remotion 桥梁 6 章节成片与字幕、三向跨引擎桥梁一致性对照、人工视觉验收。
- **复用能力（只读/参考）**：Stage24/25 构件库/模型/配置/验证文档；Stage35 Blender Cycles/Three.js r160/Remotion 模板/FFmpeg 编码与数据契约做法；已安装且 smoke 的 Blender/Chrome/FFmpeg。
- **防止误认**：渲染质量/画面写实 ≠ 结构正确性或物理真实性；所有 Stage36 结论只到 `VISUAL_VALIDATED` 与声明的 `STRUCTURE_VALIDATED`/`KINEMATICS_VALIDATED`，不得声称 `PHYSICS_VALIDATED`/`ENGINEERING_VALIDATED`。

## 3. WP-03：Stage36 资产来源台账（摘要）

完整交付：`ASSET_SOURCE_LEDGER.md`、`ASSET_SOURCE_LEDGER.json`（每条均含 asset_id、asset_name、category、source_type、source_location、source_revision、license、attribution、modification、target_use、dependency、integrity、status）。

- **条目**：57 条；**12 类全覆盖**（桥梁模型 5、结构构件模型 7、材质和贴图 4、场景及环境资产 3、灯光和摄影机配置 3、动画及运动数据 5、Blender工程文件 2、Three.js演示资产 4、Remotion视频素材 5、声音及音乐素材 3、参考图片和教学资料 8、测试样例及验证数据 8）。
- **状态**：**VERIFIED 42 / PENDING 12 / REJECTED 3**。
- **关键 VERIFIED（只读引用，均有 SHA-256/归档分支/SHA）**：Stage25 `.blend`（`1bfb62a4...`）、Stage24 `.blend`（`0c10a2b6...`）、Stage25/24 模型 dump、Stage25/24/35 源码与配置、Stage35 Three.js r160 vendor（MIT 头，`76dea815...`）、Stage35 历史 45 s 成片（`cb90f6b6...`，仅历史参考）、Stage25/35 课程/归档报告/验证证据等。
- **关键 PENDING**：Stage36 新契约/Blender 工程/材质灯光相机/Three.js 查看器/Remotion 成片/验证套件尚未创建；Remotion 4.0.550 + React 18.3.1 运行时依赖许可与版本锁定未核验（`REM-LIC-001`）；归档音频存量为 0，原创/授权音频策略待定（`AUD-000`、`AUD-NEW-001`）。
- **REJECTED**：外部贴图/HDRI 候选（`MAT-EXT-001`）、外部音频候选（`AUD-EXT-001`）、网络搜索图片/外部参考图候选（`REF-EXT-001`）均无来源/许可证记录，未下载、不得进入正式交付。
- **合规声明**：未把来源不明资产标 VERIFIED；未把网络图片当可商用；未把 Stage24/25/35 归档成果复制为新原始资产（全部只读引用/声明派生）；缺乏许可证/来源记录的外部资产均为 REJECTED/PENDING；AI 生成素材不自动视为无版权风险；项目自有内容未发现根 LICENSE，按内部教学资产（非 OSI/CC 许可）记录，不声称 MIT/CC0；Three.js r160 保留 MIT @license；Stage25 旧页面引用的 `three.min.js` 为未锁版本/弃用警示遗留，只读参考，不建议 Stage36 继承，优先使用已核验 r160。
- 授权风险未清项：Remotion/React 第三方许可（PENDING）→ 是 G3 只能 `PARTIALLY_MET` 的原因之一；外部音频/贴图/图片（REJECTED，除非另行授权）。

## 4. WP-04：软件与技术路线可行性核验（摘要）

完整交付：`TECHNICAL_ENVIRONMENT_AUDIT.md`、`evidence/environment_checks.json`、原始日志/结果在 `evidence/logs/`、`evidence/threejs_smoke_result.json`、`evidence/stage35_video_ffprobe.json`、`evidence/smoke_video_ffprobe.json`、`evidence/blender_smoke/`。

- **实际版本**：Blender 4.5.10 LTS；Chrome 159.0.8154.108；FFmpeg/ffprobe 9.1-full_build-www.gyan.dev；Node PATH v22.23.2（Program Files v26.11.1，双轨未锁）；npm 10.9.8；Python 3.13.16；Git 2.56.0.windows.3；Three.js r160 vendor（MIT）。
- **实际执行且退出码 0**：Blender Eevee static smoke（PNG 12,647 B）、Cycles CPU static smoke（27,315 B，8 samples）、Cycles 3 帧 sequence（3×27,313 B，0.45 s）、Stage25 归档 `.blend` 只读打开（9 collections / 1596 objects / 1594 meshes / 2 empties / 0 cameras / 0 lights / 45 materials；打开前后 SHA 一致）、Three.js r160 模块加载 + WebGL2 SwiftShader + 两相机位置 checksum 改变、FFmpeg 3 帧 H264 编码/解码、Stage35 历史 45 s MP4（1920×1080/30 fps/1350 帧）完整解码、远程基线与归档哈希独立重算。
- **NOT_RUN / UNAVAILABLE**：Remotion/React 当前环境未安装（无 `node_modules`、无 CLI、`require.resolve('remotion')` → `MODULE_NOT_FOUND`），**Remotion 视频输出 NOT_RUN/BLOCKED**；Cycles GPU（CUDA/OPTIX 设备检测到 GTX 1060 6GB，但本轮只跑 CPU，GPU 渲染 NOT_RUN）；Blender→Three.js Stage36 资产传递 NOT_RUN；Blender→Remotion 交付链 NOT_RUN；Stage36 跨引擎一致性、相机验收、动画导出 NOT_RUN。
- **结论**：软件**可用不等于整个生产流程已验证**；核心路线中 Blender/Cycles CPU/Three.js/FFmpeg 有预检 smoke 基础；Remotion 目标链当前不可执行/未测，故 G4 = `PARTIALLY_MET`。

## 5. WP-05：真实性与教学验证标准（摘要）

完整交付：`VALIDATION_MATRIX.md`。

- 建立 5 个真实性等级：`STRUCTURE_VALIDATED`、`KINEMATICS_VALIDATED`、`VISUAL_VALIDATED`、`PHYSICS_VALIDATED`、`ENGINEERING_VALIDATED`，逐项规定最低证据、允许声称与禁止推断。
- 显式规则：Blender 能打开 ≠ 结构正确；Cycles 逼真 ≠ 物理正确；Three.js/Blender 一致 ≠ 工程验证；Remotion 能输出 ≠ 动画逻辑正确；静态图不能替代完整序列；未运行必须标 NOT_RUN；教学近似不得标 PHYSICS_VALIDATED；工程结论必须有数据/边界/来源。
- 定义 **13 个可执行测试用例（TV-01～TV-13）**：Blender 静态场景与结构契约、Cycles 静帧、Cycles 短序列、Three.js 场景加载与回读、相机运动、Remotion 输出、输出视频完整解码、三向跨软件一致性、Blender→Three.js 资产传递、Blender→Remotion 交付链、人工视觉验收（6 项 0–5 分 0 阻断）、契约/负向测试、静态抽检；每项写明输入、输出/证据、判定条件、失败处理和当前状态。
- **当前实际状态**：Stage36 资产不存在，TV-01～TV-13 全部 `NOT_RUN`；仅有预检 smoke ENV-T01～T08（不计入 Stage36 正式验证）。Stage36 预期最高真实性为声明范围的 STRUCTURE/KINEMATICS/VISUAL + 表现层一致性，**不预期 PHYSICS/ENGINEERING_VALIDATED**。
- G5 门槛判定：测试输入/输出/判定标准已明确 = **MET（设计层面）**；执行结果全部 NOT_RUN，待 Stage36 批准后按矩阵真实运行并记录。

## 6. WP-06：GAP 与历史资产保护（摘要）

完整交付：`DEPENDENCY_AND_GAP_AUDIT.md`、`ARCHIVE_PROTECTION_REPORT.md`、`evidence/gap_audit.json`、`evidence/archive_protection.json`。

- **GAP 只读解析**：`00_Overview/GAPS.md`（FIX-02 @ `4f9c2f2a...`）共 **224** 条：**OPEN 217 / CLOSED 7**（CLOSED：GAP-001～005、GAP-017、GAP-063）；无重复/非法状态；与 Stage35 归档同文件逐字节一致。Stage24/25 的 GAP-166～181 全 OPEN；Stage35 的 GAP-215～224 全 OPEN；GAP-225～231 仅建议未登记。**未关闭/合并/重编号/删除任何 GAP；未改 GAPS.md。**
- **无单独前置阻断 GAP**；但 GAP-174/179/221/222/223 等提醒 Stage36 不可越过教学近似边界、不可把程序化运动/画面一致/Remotion 输出当作物理/工程验证；推进不关闭历史 GAP。
- **历史资产保护**：受保护远程引用全部与任务书一致；关键归档资产（Stage24/25 `.blend`、Stage25 dump、Stage35 成片/代理/3D 片段/blend/2 张 Cycles PNG/three r160 等）SHA-256 全部与预期一致；Stage25 `.blend` 只读打开前后 SHA 不变；Stage35 成片只读完整解码。未修改 main、Stage24、Stage25、Stage35、历史报告、GAP、正式视频/模型/测试数据；根工作区未 stage/未删除任何文件。
- 历史说明：Stage24 报告内记 `64695f2...` vs 当前 HEAD `7d619ea...` 为同步提交导致的 HEAD 引用滞后；Stage25 dump 归档 LF blob `46671bca...` vs CRLF 检出 `3c0f504f...` 为同一 blob 的 EOL 差异，均已在保护报告与台账记录。

## 7. WP-07：存储与工作区约束复核（摘要）

完整交付：`STORAGE_POLICY_COMPLIANCE.md`。

- 唯一写入磁盘 G 盘；worktree `G:\...\.worktrees\stage36-preflight-asset-lock-01` 位于项目根内；`git worktree list` 仅 2 个（根工作区 + 本任务）。
- 系统 TEMP/TMP=E:\Temp，但所有测试显式重定向到 worktree `.scratch/tmp`；外部扫描（E:\Temp、LocalAppData Temp、用户目录顶层）未发现 `Stage36Preflight`/`stage36-preflight`/`BridgeProduction01` 匹配项；无 `node_modules`、未下载外部模型/贴图/依赖。
- 未删除课程/源码/正式成果/有效证据；未做 `git clean -fdx`、`git reset --hard`、历史重写、激进 GC；未恢复 Stage25 已清理 worktree。
- `.scratch/`（临时导出参考、Chrome profile、tmp，约 30.6 MB，452 文件）在提交前永久删除；提交树仅含 `experiments/Stage36Preflight/`。根工作区保持任务开始时状态（5 个 tracked 修改 + untracked 条目，详见 `STORAGE_POLICY_COMPLIANCE.md` §1）。

## 8. WP-08：Stage36 启动门槛判定

> 状态仅取 `MET` / `PARTIALLY_MET` / `NOT_MET` / `NOT_APPLICABLE`；每项均有文件/SHA/命令输出等证据。**所有核心门槛全部 MET 也只代表具备提交启动申请资格，不代表自动获得 Stage36 启动授权。**

| 门槛 | 判定要求 | 状态 | 证据 | 未满足/说明 |
|---|---|---|---|---|
| **G1 阶段状态** | Stage24、25、35 正式状态已核实 | **MET** | `evidence/git_baseline.json`、`ARCHIVE_PROTECTION_REPORT.md`、Stage24/25/35 归档报告与审核记录（§1）；远程 6 项基线 SHA 全匹配；无 Stage36 开发分支 | 全局旧索引/历史报告存在过期状态文字，已记录于 `evidence/status_conflicts.json`，未修改历史原文；以归档分支/正式报告为准 |
| **G2 课程范围** | Stage36 教学目标和边界明确 | **MET** | §2 课程定位、6 模块、学员能力、不教授项、CORE/SUPPORTING/OPTIONAL/OUT_OF_SCOPE 边界表；依据 FIX-02 候选课程文档 | 这是候选范围锁定，非启动批准；正式启动仍需独立审核/用户授权 |
| **G3 资产来源** | 所有核心资产来源、授权和版本可追溯 | **PARTIALLY_MET** | `ASSET_SOURCE_LEDGER.md/json`：57 条（42 VERIFIED / 12 PENDING / 3 REJECTED），12 类全覆盖；42 条只读归档引用有分支 SHA + SHA-256 | 42 条归档只读资产可追溯且已验证；但 **Remotion/React 运行时版本/第三方许可未本地核验（REM-LIC-001 PENDING）**、归档音频存量 0 且外部音频未授权、Stage36 新资产（契约/Blender/材质灯光相机/Three.js/Remotion/测试）尚未创建均为 PENDING；不能将 PENDING 当已锁定 |
| **G4 技术环境** | 核心技术路线具备可执行条件 | **PARTIALLY_MET** | `TECHNICAL_ENVIRONMENT_AUDIT.md`、`evidence/environment_checks.json`：Blender 4.5.10/Eevee/Cycles CPU、Stage25 `.blend` 只读打开、Three.js r160/Chrome WebGL2 SwiftShader、FFmpeg 编解码与 Stage35 成片解码（均 exit 0）；CUDA/OPTIX 设备检测到 | **Remotion/React 当前运行时不可用，Remotion 输出 NOT_RUN**；Cycles GPU 实际渲染 NOT_RUN；Blender→Three.js/Blender→Remotion Stage36 传递与跨引擎一致性 NOT_RUN；Node v22/v26 双版本未锁定；软件可用≠端到端路线已验证 |
| **G5 验证体系** | 测试输入、输出及判定标准明确 | **MET** | `VALIDATION_MATRIX.md`：5 级真实性等级、13 个测试用例（输入/输出判定/失败处理）；全部 Stage36 测试标 NOT_RUN | 设计/判据已具备可执行标准；实际执行留待 Stage36 批准后，当前无 Stage36 测试通过 |
| **G6 历史保护** | 正式归档和 GAP 状态不受影响 | **MET** | `ARCHIVE_PROTECTION_REPORT.md`、`evidence/gap_audit.json`、`evidence/archive_protection.json`：6 项远程基线与关键 SHA 全匹配；GAP 224/217 OPEN/7 CLOSED 未变；Stage25 `.blend` 只读前后哈希不变；未修改 main/归档/GAP | 历史报告旧状态文字仅记录未改；Stage24 HEAD 引用滞后与 Stage25 dump EOL 差异已披露 |
| **G7 存储治理** | 工作目录与输出规则符合存储政策 | **MET** | `STORAGE_POLICY_COMPLIANCE.md`：仅 G 盘、worktree 在项目根内、TEMP 重定向、无外盘残留/无 node_modules/无下载、未违规清理；`.scratch` 提交前删除 | 根工作区用户改动未触碰；项目根当前占用非清理成果基线 |

### 8.1 总判定与建议

- **核心门槛结果**：MET = G1、G2、G5、G6、G7（5 项）；**PARTIALLY_MET = G3、G4（2 项）**；NOT_MET = 0。
- **是否具备启动条件**：**尚不具备（未达到“所有核心门槛 MET”）**。
- **是否建议进入 Stage36 正式开发**：**不建议当前直接启动**。建议按以下顺序补齐后重新提交独立审核，不降低标准：
  1. **Remotion/React 许可与运行时锁定**：核验 Remotion 4.0.550 及 React 18.3.1 的许可证/使用条款，锁定精确版本与 lockfile，在 G 盘项目内安装并实际跑通 Remotion smoke/输出测试；同步锁定 Node 版本（v22 或 v26）。
  2. **音频策略锁定**：明确 Stage36 核心成片是否无音频；如需要声音/配乐/配音，采用项目自制合成或取得明确授权并在台账登记许可证/署名/SHA-256，不得带入未授权外部音频。
  3. **核心派生与导出可行性**：在不创建 Stage36 正式开发资产的前提下，补充 `bridge-visualization-v1` 派生映射草案与 Blender→Three.js 导出格式选型的验证计划；或由独立审核明确“新自制资产属于启动后交付物”，对 G3 的“核心资产”范围给出裁定（本报告不自行改判）。
  4. **独立审核**：由 ChatGPT/独立审核方复核本报告及证据，确认是否批准 Stage36 启动申请或要求补测；**本任务不自行宣布 Stage36 启动/审核通过**。

## 9. 遗留问题（Unresolved / PENDING）

1. Remotion/React 当前运行时不可用且许可条款未本地核验（`REM-LIC-001` PENDING）；Remotion 视频输出/Stage36 成片 TV-06/TV-07 未执行。
2. 音频存量 0，音频/配乐/配音策略 PENDING；外部音频/贴图/图片候选已 REJECTED，未获授权不得进入课程。
3. Stage36 新资产（同源契约、Blender 工程、材质/灯光/相机、Three.js viewer、Remotion 工程、测试套件）尚未创建，全部 PENDING；Stage36 启动授权前不应创建。
4. Blender→Three.js 导出格式未选择/未测试；Cycles GPU 仅检测到设备未实际渲染；跨引擎 Stage36 一致性、相机运动正式验收、Blender 动画导出均 NOT_RUN。
5. Node 版本双轨（PATH v22.23.2 / Program Files v26.11.1）未锁定。
6. 历史/全局文档中存在旧阶段状态冲突（见 `evidence/status_conflicts.json`），本任务未修改历史文档，等待后续归档一致性治理。
7. Stage24 历史报告 HEAD 引用 `64695f2...` 与当前远程 `7d619ea...`、Stage25 dump 的 LF/CRLF 字节口径差异已记录；后续审核引用时需使用归档 blob/正式报告口径。

## 10. 执行记录、证据与 SHA 语义

### 10.1 主要实际命令与退出码（均在 G 盘项目/本任务 worktree 内；TEMP/TMP 指向 worktree `.scratch/tmp`）

| 步骤 | 命令/脚本（摘要） | 退出码 | 证据位置 |
|---|---|---:|---|
| 基线核验/创建分支 | `git ls-remote --heads origin`；`git worktree add ... -b audit/stage36-preflight-asset-lock-01 ead265a...`；`git rev-parse HEAD` | 0 | `evidence/git_baseline.json` |
| 证据生成（归档/GAP/状态冲突） | `node experiments/Stage36Preflight/scripts/build_preflight_data.mjs` | 0 | `evidence/archive_protection.json`、`gap_audit.json`、`status_conflicts.json` |
| 资产台账生成 | `node experiments/Stage36Preflight/scripts/build_asset_ledger.mjs` | 0 | `ASSET_SOURCE_LEDGER.md/json` |
| Blender Eevee/Cycles/序列 smoke | `blender.exe -b --python scripts/blender_smoke.py -- --mode eevee|cycles|sequence ...` | 0 | `evidence/logs/blender_*.log`、`evidence/blender_smoke/` |
| Stage25 `.blend` 只读打开 | `blender.exe -b "...BRIDGE01_stage25_library.blend" --python-expr <只读统计>` | 0 | `evidence/logs/blender_open_stage25_blend.log` |
| Three.js r160/Chrome smoke | `node scripts/three_smoke.mjs` | 0 | `evidence/threejs_smoke_result.json`、`logs/threejs_smoke.log` |
| FFmpeg 3 帧编解码 smoke | `ffmpeg` 编码；`ffprobe`；`ffmpeg -v error ... -f null -` | 0 | `evidence/smoke_video_ffprobe.json`、`logs/ffmpeg_*.log` |
| Stage35 成片 ffprobe/完整解码 | `ffprobe`；`ffmpeg -v error -i stage35_lesson_full_45s.mp4 -f null -` | 0 | `evidence/stage35_video_ffprobe.json`、`logs/ffmpeg_full_decode_stage35.log` |
| Remotion 依赖检查 | 检查 package.json/node_modules/CLI/`require.resolve('remotion')`（只读） | 0（检查命令成功，结论缺失） | `evidence/logs/remotion_dependency_check.log` |
| 项目外残留/大小检查 | `Get-ChildItem` 扫描 Temp/用户目录；`Get-PSDrive G`；`git worktree list`；`git status` | 0 | `evidence/environment_checks.json`、`STORAGE_POLICY_COMPLIANCE.md` |

### 10.2 证据与不可谎报边界

- 所有 smoke 输出（PNG/MP4/log/JSON）均在 `experiments/Stage36Preflight/evidence/`；证据文件清单与 SHA-256/字节数由 `EVIDENCE_MANIFEST.json` 记录（不包含自身）。
- 未执行的测试全部在 `VALIDATION_MATRIX.md`、`TECHNICAL_ENVIRONMENT_AUDIT.md`、`evidence/environment_checks.json` 标 `NOT_RUN`/`NOT_TESTED`/`UNAVAILABLE`；未伪造任何测试日志、退出码或版本。
- 本报告只证明上述已列出的预检事实；不证明 Stage36 生产链已跑通，不证明任何工程/物理正确性。

### 10.3 最终 SHA 语义（避免自引用）

- **任务分支起点/基线 SHA**：`ead265aae7d421bd09e68ffe1a27e14d0df9ce5d`（精确，可直接在报告内引用）。
- **内容冻结提交 SHA**：`6d0c419ad547567c87c7339dc4fd581ae26cc459`（首次提交全部主报告/台账/证据/脚本；31 文件）。
- **收尾提交（本报告当前所在提交）**：补充 `evidence/logs/`（9 个实际 `.log` + `README.md`；因根 `.gitignore` 第 11 行 `*.log` 默认忽略，仅按具体目录 `git add -f` 纳入证据，未修改 `.gitignore`），并将内容冻结提交 SHA `6d0c419...` 写入主报告/JSON，重新生成 `EVIDENCE_MANIFEST.json`。
- 由于 Git 提交不能包含其自身 SHA，本报告不预写收尾提交自身的 SHA；**最终远程 HEAD 即该收尾提交**，由推送后 `git ls-remote --heads origin audit/stage36-preflight-asset-lock-01` 返回，并在交付消息中报告。验收以远端 HEAD、提交树与本报告记录一致为准，不以预写 SHA 代替。
- 本任务停止，等待 ChatGPT 独立审核；**不启动 Stage36、不创建 Stage36 正式开发分支/目录、不修改 main 或历史归档、不自行宣布审核通过**。