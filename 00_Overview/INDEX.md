# 知识库总索引（V1.1）

> Agent 首读入口。任务开始 → 读本文件 → 判断领域 → 读条目 → 按状态与规则类别使用 → 验证后交付。

- 版本：V1.1（架构审查与专业化升级）
- 最后更新：2026-12-12
- 主规范：[../AI%20代码动画与%203D%20影视制作知识库.md](../AI%20代码动画与%203D%20影视制作知识库.md)（V1.0，追加 V1.1 说明）
- 当前分支：`knowledge-base-v1.1`（不修改 main）

## 0. 必读入口

| 文件 | 用途 |
|------|------|
| [STATUS_SYSTEM.md](./STATUS_SYSTEM.md) | 状态体系、证据等级、升级/降级条件、TC-001 边界 |
| [METADATA_SCHEMA.md](./METADATA_SCHEMA.md) | 统一字段、冲突规则、迁移示例 |
| [AGENT_USAGE.md](./AGENT_USAGE.md) | Agent 十步工作流与规则类别处理 |
| [VALIDATION_MATRIX.md](./VALIDATION_MATRIX.md) | 11 领域 × LEVEL 1-4 验证任务 |
| [QC_THRESHOLDS.json](./QC_THRESHOLDS.json) | 通用 QC 规则 v2（12 项；跨项目复用，不含项目路径/帧数） |
| [QC_PROFILES/TC-001.json](./QC_PROFILES/TC-001.json) | 项目 QC Profile 示例：TC-001 参数 + 13 项项目专用检查 |
| [tests/](./tests/) | 自动化用例：metadata 22 项、QC 边界 17 项、最终汇总 14 项 |
| [TECH_BASELINE.md](./TECH_BASELINE.md) | 工具版本范围、验证锚点、升级触发 |
| [ALIASES.md](./ALIASES.md) / `aliases.json` | 中文自然语言 → 条目 ID |
| [GAPS.md](./GAPS.md) / [CHANGELOG.md](./CHANGELOG.md) | 未解决缺口与变更记录 |
| [V1.1_REVIEW_REPORT.md](./V1.1_REVIEW_REPORT.md) | 本轮审查发现与修改理由（含第二轮修复） |
| [V1.1_VALIDATION_REPORT.md](./V1.1_VALIDATION_REPORT.md) | 自动化校验结果与未完成验证（含 V1.2 14/14） |
| [V1.2_FILE_CHANGES.md](./V1.2_FILE_CHANGES.md) | 第二轮修复文件变更清单 |

## 1. 状态定义（摘要）

| 状态 | 含义 | 证据 |
|------|------|------|
| DRAFT | 草稿，未审核 | E0 |
| REVIEWED | 内容审查完成，缺实践验证 | E1 |
| VERIFIED | 来源或技术验证通过 | E2 |
| LIMITED_PRODUCTION | 有限场景验证，范围必须写明 | E3 |
| PRODUCTION | 完整生产流程验证 | E4 |
| DEPRECATED | 过时或被替代 | — |

V1.2 起状态与证据为**严格一一映射**（DRAFT=E0 / REVIEWED=E1 / VERIFIED=E2 / LIMITED_PRODUCTION=E3 / PRODUCTION=E4）；DEPRECATED 独立，必须指向存在的替代 ID。完整规则见 `STATUS_SYSTEM.md`。禁止只看状态不看 `verification_scope`。

## 2. 领域索引

| 编号 | 领域 | 前缀 | 条目数 |
|------|------|------|--------|
| 00 | Overview | — | — |
| 01 | Animation_Principles | AP | 1 |
| 02 | Cinematography | CINE | 1 |
| 03 | Visual_Design | VD | 1 |
| 04 | Lighting_Materials_Rendering | LMR | 1 |
| 05 | Directing_Storytelling | DS | 1 |
| 06 | Technical_Art | TA | 1 |
| 07 | Motion_Graphics | MG | 1 |
| 08 | Quality_Control | QC | 2 |
| 09 | Reference_Cases | RC | 11 |
| 10 | Failure_Cases | FC | 1 |
| 11 | Character_Animation_Rigging | CA | 3 |
| 12 | Visual_Effects_Simulation | VFX | 3 |
| 13 | Post_Production_Sound_Design | PP | 3 |

## 3. 条目总表（30 条）

> 状态分布：9 `LIMITED_PRODUCTION` / 2 `VERIFIED` / 19 `REVIEWED`。**当前无 PRODUCTION**：TC-001 只支撑有限验证。

| ID | 标题 | 状态 | 路径 |
|----|------|------|------|
| AP-001 | Timing 与 Spacing | LIMITED_PRODUCTION | `01_Animation_Principles/AP-001_Timing_and_Spacing.md` |
| CINE-001 | 景别与焦距的选择 | LIMITED_PRODUCTION | `02_Cinematography/CINE-001_Shot_Size_and_Focal_Length.md` |
| VD-001 | 视觉层级与视觉引导 | LIMITED_PRODUCTION | `03_Visual_Design/VD-001_Visual_Hierarchy_and_Guidance.md` |
| LMR-001 | 三点布光 | LIMITED_PRODUCTION | `04_Lighting_Materials_Rendering/LMR-001_Three_Point_Lighting.md` |
| DS-001 | 180 度线与空间连续性 | LIMITED_PRODUCTION | `05_Directing_Storytelling/DS-001_180_Degree_Rule_and_Spatial_Continuity.md` |
| TA-001 | 程序化动画的时间基准与确定性 | LIMITED_PRODUCTION | `06_Technical_Art/TA-001_Procedural_Animation_Time_Base.md` |
| MG-001 | 文字动画的节奏与可读性 | LIMITED_PRODUCTION | `07_Motion_Graphics/MG-001_Text_Animation_Rhythm.md` |
| QC-001 | 逐帧审片与交付前质量检查 | LIMITED_PRODUCTION | `08_Quality_Control/QC-001_Frame_by_Frame_Review.md` |
| QC-002 | 量化视觉验收阈值清单 | LIMITED_PRODUCTION | `08_Quality_Control/QC-002_Quantitative_Acceptance_Thresholds.md` |
| RC-001 | 参考案例拆解方法 | VERIFIED | `09_Reference_Cases/RC-001_Reference_Dissection_Method.md` |
| RC-002 | Spring · 诗性角色表演 | REVIEWED | `09_Reference_Cases/RC-002_Spring_Poetic_Character_Performance.md` |
| RC-003 | Sprite Fright · 制作复盘 | REVIEWED | `09_Reference_Cases/RC-003_Sprite_Fright_Production_Lessons.md` |
| RC-004 | Charge · 动作/PBR/VFX | REVIEWED | `09_Reference_Cases/RC-004_Charge_Action_PBR_VFX.md` |
| RC-005 | Cosmos Laundromat · 空间与镜头 | REVIEWED | `09_Reference_Cases/RC-005_Cosmos_Laundromat_Cinematic_Space.md` |
| RC-006 | Remotion Showcase · 动态图形 | REVIEWED | `09_Reference_Cases/RC-006_Remotion_Showcase_Motion_Graphics.md` |
| RC-007 | Three.js 角色动画示例 | REVIEWED | `09_Reference_Cases/RC-007_ThreeJS_Skinning_Realtime_Character.md` |
| RC-008 | Three.js 粒子与 GPGPU 示例 | REVIEWED | `09_Reference_Cases/RC-008_ThreeJS_Particles_GPGPU_VFX.md` |
| RC-009 | Three.js 后处理示例 | REVIEWED | `09_Reference_Cases/RC-009_ThreeJS_Postprocessing_Pipeline.md` |
| RC-010 | Big Buck Bunny · 灯光材质 | REVIEWED | `09_Reference_Cases/RC-010_Big_Buck_Bunny_Lighting_Material.md` |
| RC-011 | Remotion Showcase · 声画同步 | REVIEWED | `09_Reference_Cases/RC-011_Remotion_Showcase_Sound_Sync.md` |
| FC-001 | 全程线性插值导致运动僵硬 | VERIFIED | `10_Failure_Cases/FC-001_Linear_Interpolation_Stiff_Motion.md` |
| CA-001 | 角色绑定层级与控制层设计 | REVIEWED | `11_Character_Animation_Rigging/CA-001_Rig_Hierarchy_and_Control_Layer.md` |
| CA-002 | 身体动力学、重心与步态 | REVIEWED | `11_Character_Animation_Rigging/CA-002_Body_Mechanics_Weight_and_Walk.md` |
| CA-003 | 面部绑定与表演节奏 | REVIEWED | `11_Character_Animation_Rigging/CA-003_Facial_Rig_and_Performance.md` |
| VFX-001 | 有向粒子效果与生命周期控制 | REVIEWED | `12_Visual_Effects_Simulation/VFX-001_Directed_Particle_Effects.md` |
| VFX-002 | 刚体与破坏效果的确定性缓存 | REVIEWED | `12_Visual_Effects_Simulation/VFX-002_Rigid_Body_Destruction_Cache.md` |
| VFX-003 | 程序化 Shader 与 Geometry Nodes | REVIEWED | `12_Visual_Effects_Simulation/VFX-003_Procedural_Shader_Geometry_Nodes.md` |
| PP-001 | 剪辑节奏与声画连续性 | REVIEWED | `13_Post_Production_Sound_Design/PP-001_Editing_Rhythm_Audio_Visual_Continuity.md` |
| PP-002 | 镜头匹配调色与分层合成 | REVIEWED | `13_Post_Production_Sound_Design/PP-002_Shot_Matching_Grade_and_Compositing.md` |
| PP-003 | 声音设计、拟音与混音层级 | REVIEWED | `13_Post_Production_Sound_Design/PP-003_Sound_Design_Foley_and_Mix.md` |

## 4. 验证用例

| ID | 标题 | 状态 | 证据边界 |
|----|------|------|----------|
| TC-001 | 首个成片验证用例 · Bounce & Title | PASSED | 150 帧、3 镜头、单球 + HTML 标题；仅支撑 LIMITED_PRODUCTION |

详见 [TC-001](./TC-001_First_Production_Validation.md) 与 `STATUS_SYSTEM.md` 第 6 节。

## 5. 按任务类型推荐阅读路径

| 用户任务 | 必读 | 加读 |
|----------|------|------|
| 角色/物体动画 | 01、11 | 08、09 |
| 镜头与运镜设计 | 02、05 | 03 |
| 整体视觉风格 | 03、04 | 09 |
| 灯光/渲染/材质 | 04、12 | 03、08 |
| 分镜与叙事 | 05、13 | 02、01 |
| Blender 程序化 | 06、12 | 01、04 |
| Three.js / Web 动画 | 06、12 | 01、02、09 |
| Remotion 动态图形 | 07、13 | 01、03、09 |
| 成片审查/返修 | 08、13 | 10、09、VALIDATION_MATRIX |
| 失败复盘 | 10 | 对应专业领域 |
| 判断某条知识是否可用 | STATUS_SYSTEM | METADATA_SCHEMA、条目 frontmatter |

## 6. 中文检索

用户口语描述 → 先查 `ALIASES.md` / `aliases.json` → 得到 ID → 回本表找路径。歧义词按 `ALIASES.md` 第 3 节判定主次。

## 7. 命名与写入流程

- 条目文件：`{前缀}-{三位序号}_{英文短名}.md`。
- 元数据：按 `METADATA_SCHEMA.md`，宁缺勿编。
- 新条目：DRAFT → REVIEWED → VERIFIED → LIMITED_PRODUCTION → PRODUCTION，每级需证据。
- 降级：证据不足或字段冲突即降级，见 `STATUS_SYSTEM.md`。
- 参考案例新增 `research_progress`（DISCOVERED → SOURCE_VERIFIED → CONTENT_REVIEWED → SHOT_ANALYZED → REPRODUCTION_TESTED）与 `study_type`（作品研究 / 技术示例研究）；模板见 `09_Reference_Cases/_TEMPLATE_参考案例.md`。
- 每次变更更新 `CHANGELOG.md`、`GAPS.md`、本 INDEX；自动校验：
  - `node 00_Overview/metadata_validator.mjs`
  - `node 00_Overview/tests/test_metadata_validator.mjs`
  - `node 00_Overview/link_checker.mjs`
  - `node artifacts/TC-001/src/validate_qc.mjs --project TC-001`（通用 runner 读取 Profile）
  - `node 00_Overview/tests/run_final_tests.mjs`（汇总 14 项）
