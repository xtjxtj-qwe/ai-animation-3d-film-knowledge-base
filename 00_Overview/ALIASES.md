# 中文别名索引（自然语言 → 条目 ID / 资源）

> Agent 收到中文口语化需求时，先查本表定位条目 ID，再读 INDEX 与对应条目。机器可读版：`aliases.json`。

- 更新：2026-12-17（Stage 26 地形别名追加；V1.1）
- 规则：别名只映射到已有条目/文件；新别名随新条目一并登记；歧义词查第 3 节。

## 1. 条目别名映射

| 条目 ID | 中文别名（口语/术语/问题表述） |
|---------|--------------------------------|
| AP-001 | 动画原理、时间间距、Timing、Spacing、缓动、速度曲线、重力感、重量感、惯性、挤压拉伸、弹跳动画、错帧、过冲、动作节奏 |
| CINE-001 | 景别、焦距、镜头距离、推近、拉远、广角、长焦、全景、远景、中景、近景、特写、主体占比、构图占比、fov、50mm |
| VD-001 | 视觉层级、画面重点、主焦点、视线引导、视觉引导、色彩搭配、60/30/10、对比度、缩略图测试、灰度测试、视觉设计 |
| LMR-001 | 灯光、布光、三点布光、主光、补光、轮廓光、明暗比、光比、材质、PBR、渲染、直方图、暗部亮部 |
| DS-001 | 分镜、导演、叙事、越轴、轴线、180 度线、空间连续性、视线匹配、出画入画、场面调度、镜头衔接 |
| TA-001 | 程序化动画、时间基准、帧驱动、确定性渲染、随机种子、seeded RNG、Blender Python、Three.js 动画、GLSL、Shader |
| MG-001 | 文字动画、字幕动画、标题节奏、Remotion 动画、动态图形、转场、停留帧数、入场退场 |
| QC-001 | 审片、质检、质量检查、逐帧检查、返修、验收、交付检查、P0、P1、五遍检查 |
| QC-002 | 量化验收、阈值、机器检查、自动校验、检查脚本、指标清单、容差、硬性约束 |
| RC-001 | 参考案例、作品拆解、镜头拆解、拉片、视觉参考、官方样例 |
| RC-002 | Spring、牧羊女孩、诗性短片、Blender Studio 短片 |
| RC-003 | Sprite Fright、制作复盘、蘑菇怪、场景陈设 |
| RC-004 | Charge、动作短片、游戏过场、PBR、枪口火焰 |
| RC-005 | Cosmos Laundromat、Gooseberry、超现实空间、长镜头 |
| RC-006 | Remotion Showcase、产品视频、数据可视化、模板视频 |
| RC-007 | Three.js 角色动画、骨骼动画、动作混合、skinning |
| RC-008 | Three.js 粒子、GPGPU、群体动画、Points |
| RC-009 | Three.js 后处理、Bloom、景深、调色 LUT、EffectComposer |
| RC-010 | Big Buck Bunny、森林喜剧、风格化灯光 |
| RC-011 | 歌词同步、音乐视觉、声画同步案例、MyKaraoke、Banger Show |
| FC-001 | 失败案例、运动僵硬、线性插值、机械感、踩坑、问题复盘、防复发 |
| CA-001 | 绑定、骨骼、rig、控制器、IK、FK、蒙皮、权重、骨链 |
| CA-002 | 步态、走路、跑步、重心、重量感、滑步、身体动力学 |
| CA-003 | 面部、表情、口型、viseme、morph target、表演、眨眼 |
| VFX-001 | 粒子、火花、尘埃、发射器、生命周期、Points |
| VFX-002 | 刚体、破坏、碎片、碰撞、物理缓存、烘焙 |
| VFX-003 | Shader、GLSL、Geometry Nodes、程序化材质、噪声、节点图 |
| PP-001 | 剪辑、转场、节奏、声画同步、handle、剪辑点 |
| PP-002 | 调色、合成、镜头匹配、LUT、post-processing、示波器 |
| PP-003 | 音效、拟音、混音、空间音频、对白、Web Audio、响度 |

## 2. 非条目资源别名

| 别名 | 目标文件 |
|------|----------|
| 状态、可信度、证据等级、能不能信、降级 | `00_Overview/STATUS_SYSTEM.md` |
| 字段、元数据、metadata、schema | `00_Overview/METADATA_SCHEMA.md` |
| Agent 流程、怎么用知识库、工作流 | `00_Overview/AGENT_USAGE.md` |
| 验证矩阵、LEVEL 1/2/3/4、艺术质量 | `00_Overview/VALIDATION_MATRIX.md` |
| 版本基线、锁定版本、升级规则、API 变更 | `00_Overview/TECH_BASELINE.md` |
| 测试用例、成片验证、TC-001 | `00_Overview/TC-001_First_Production_Validation.md` |
| 缺口、待办、GAP | `00_Overview/GAPS.md` |
| 更新日志、变更记录 | `00_Overview/CHANGELOG.md` |
| 别名、自然语言检索 | `00_Overview/ALIASES.md` / `aliases.json` |
| 阈值清单、校验脚本 | `00_Overview/QC_THRESHOLDS.json` / `artifacts/TC-001/src/validate_qc.mjs` |
| 元数据校验、字段检查 | `00_Overview/metadata_validator.mjs` |
| 链接检查、失效链接 | `00_Overview/link_checker.mjs` |
| 审查报告、V1.1 审查 | `00_Overview/V1.1_REVIEW_REPORT.md` |
| 验证报告、自动化结果 | `00_Overview/V1.1_VALIDATION_REPORT.md` |
| 成片、预览视频 | `artifacts/TC-001/preview.mp4` |

## 2.1 Stage 26 地形资源别名（新增）

| 条目/资源 | 中文别名（口语/术语/问题表述） |
|---|---|
| TERR-01 | 地形坐标、高程数据、经纬度、投影、DEM、DSM、DTM、高程栅格、等高线、等高距、坡度、坡向、起伏度、垂直夸张、重采样、坐标转换、地形数据清洗 |
| TERR-02 | 地貌学、地貌分类、内营力、外营力、风化、侵蚀、搬运、沉积、山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特、峰林、冰川谷、U形谷、V形谷、地貌模型 |
| TERR-03 | 地形网格、规则网格、TIN、Delaunay、三角网、顶点、法线、网格拓扑、网格质量、LOD、地形分块、接缝、UV、Blender地形、Three.js地形 |
| TerrainFoundation01 | 地形基础、Stage 26、地形阶段、TerrainFoundation01、地形领域总索引 |

## 2.2 Stage 27 地形资源别名（新增）

| 条目/资源 | 中文别名（口语/术语/问题表述） |
|---|---|
| TERR-04 | 峡谷、V形峡谷、U形峡谷、箱形峡谷、悬崖、陡坡、崖壁、崖顶、崖脚、崩积坡、碎石堆、峡谷横断面、峡谷纵断面、陡坡网格、地形高度场局限 |
| TERR-05 | 河流、河谷、河道、河床、河岸、上游、下游、河网、汇流、湖泊、湖盆、岸线、水位、水库、海岸、沙滩、潮间带、岩石海岸、海岸悬崖、水面网格、水体材质、流向、水流 |
| TERR-06 | 岩石、岩层、节理、裂隙、碎石、裸岩、裸土、草地、沙地、土壤、地表材质、PBR、Base Color、Roughness、Normal、Displacement、三平面投影、Triplanar、UV、材质混合、高程混合、坡度混合、朝向混合、高度坡度混合 |
| TerrainFoundation02 | Stage 27、地形第二阶段、峡谷河流地表材质、TerrainFoundation02、terrain-foundation-02 |
| TASK-A | 真实 DEM、公开 DEM、Copernicus DEM、GLO-90、Open-Meteo Elevation、DEM 接入、DEM 对照 |
| TASK-B | 地形网格进阶、特征线约束 TIN、断裂线 TIN、陡峰法线连续性、面积加权法线、局部网格细分、红绿细分、悬崖垂直面 |
| TASK-C | 地形与通用模块组合、GEN-TER 组合、GEN-ROAD 组合、GEN-WAT 组合、GEN-CMP 组合、跨模块集成 |
## 3. 歧义词处理

| 用户输入 | 首选条目 | 加读条目 | 判定依据 |
|----------|----------|----------|----------|
| 镜头太僵硬 | AP-001 | CINE-001、FC-001 | 运动问题先查 Timing；机位问题才查 CINE |
| 动作机械 / 运动僵硬 | FC-001 | AP-001、CA-002 | 先查失败根因，再查角色重心 |
| 画面不聚焦 | VD-001 | CINE-001 | 视觉权重优先，景别次之 |
| 太暗/太亮 | LMR-001 | PP-002、VD-001 | 布光优先，调色与层级次之 |
| 方向乱了 | DS-001 | CINE-001 | 越轴属空间连续性 |
| 渲染不稳定/每次不一样 | TA-001 | VFX-002、QC-002 | 先看帧基准与缓存 |
| 粒子 | VFX-001 | TA-001 | 效果本身看 VFX；确定性看 TA |
| 字幕读不完 | MG-001 | PP-001 | 停留帧数优先 |
| 音效/混音不同步 | PP-003 | PP-001、MG-001 | 声音事件表优先 |
| 调色不好看 | PP-002 | VD-001、LMR-001 | 先做镜头匹配，再谈风格 |
| 检查不过 | QC-001 | QC-002 | 人工结论 + 自动阈值 |
| 这条知识可信吗 | STATUS_SYSTEM | METADATA_SCHEMA、条目 frontmatter | 先看状态/证据等级/范围 |

## 4. 使用流程

1. 用户描述需求 → 提取关键词。
2. 在本表或 `aliases.json` 查到 1 个或多个 ID。
3. 多 ID 时按第 3 节判定主次；不确定则同时读取。
4. 回到 `INDEX.md` 按 ID 找路径，读取条目正文。
5. 若新说法未登记 → 补别名，并写入 CHANGELOG。
