# 知识库总索引

> Agent 首读入口。任务开始 → 读本文件 → 按任务类型进入对应领域 → 读取条目 → 应用到制作方案。

- 版本：V1.0
- 最后更新：2026-12-12
- 主规范：`../AI 代码动画与 3D 影视制作知识库.md`

## 状态定义

| 状态 | 含义 | 升级条件 |
|------|------|----------|
| DRAFT | 待验证 | 新采集、未完成验证 |
| VERIFIED | 已验证 | 来源可追溯 + 示例可运行 + 通过质量检查标准 |
| PRODUCTION | 生产规范 | 至少 1 个实际项目/成片验证通过 |
| DEPRECATED | 已过时 | 被新条目替代，需注明替代 ID |

## 领域索引

| 编号 | 领域 | 前缀 | 说明 | 条目数 |
|------|------|------|------|--------|
| 00 | Overview | — | 索引、日志、缺口、模板、审阅 | — |
| 01 | Animation_Principles | AP | 动画原理、Timing、Spacing、重量感、惯性 | 1 |
| 02 | Cinematography | CINE | 摄影机、焦距、构图、运镜、景深、镜头衔接 | 1 |
| 03 | Visual_Design | VD | 视觉层级、构图、色彩、形状语言、视觉引导 | 1 |
| 04 | Lighting_Materials_Rendering | LMR | 灯光、材质、PBR、渲染、后期合成 | 1 |
| 05 | Directing_Storytelling | DS | 导演思维、分镜、场面调度、空间连续性、叙事节奏 | 1 |
| 06 | Technical_Art | TA | Blender、Three.js、Shader、GLSL、粒子、程序化动画 | 1 |
| 07 | Motion_Graphics | MG | Remotion、动态图形、文字动画、转场、声音同步 | 1 |
| 08 | Quality_Control | QC | 专业审片、逐帧检查、视觉一致性、渲染质量 | 2 |
| 09 | Reference_Cases | RC | 优秀作品、视觉参考、镜头拆解、技术实现案例 | 1 |
| 10 | Failure_Cases | FC | 失败作品、问题分析、修正方法、经验教训 | 1 |

## 条目总表（11 条 PRODUCTION）

| ID | 标题 | 路径 |
|----|------|------|
| AP-001 | Timing 与 Spacing | `01_Animation_Principles/AP-001_Timing_and_Spacing.md` |
| CINE-001 | 景别与焦距的选择 | `02_Cinematography/CINE-001_Shot_Size_and_Focal_Length.md` |
| VD-001 | 视觉层级与视觉引导 | `03_Visual_Design/VD-001_Visual_Hierarchy_and_Guidance.md` |
| LMR-001 | 三点布光 | `04_Lighting_Materials_Rendering/LMR-001_Three_Point_Lighting.md` |
| DS-001 | 180 度线与空间连续性 | `05_Directing_Storytelling/DS-001_180_Degree_Rule_and_Spatial_Continuity.md` |
| TA-001 | 程序化动画的时间基准与确定性 | `06_Technical_Art/TA-001_Procedural_Animation_Time_Base.md` |
| MG-001 | 文字动画的节奏与可读性 | `07_Motion_Graphics/MG-001_Text_Animation_Rhythm.md` |
| QC-001 | 逐帧审片与交付前质量检查 | `08_Quality_Control/QC-001_Frame_by_Frame_Review.md` |
| QC-002 | 量化视觉验收阈值清单 | `08_Quality_Control/QC-002_Quantitative_Acceptance_Thresholds.md` |
| RC-001 | 参考案例拆解方法 | `09_Reference_Cases/RC-001_Reference_Dissection_Method.md` |
| FC-001 | 全程线性插值导致运动僵硬 | `10_Failure_Cases/FC-001_Linear_Interpolation_Stiff_Motion.md` |

## 验证用例

| ID | 标题 | 状态 | 路径 |
|----|------|------|------|
| TC-001 | 首个成片验证用例 · Bounce & Title | **PASSED** | `00_Overview/TC-001_First_Production_Validation.md` |

> TC-001 于 2026-12-12 PASSED，10 条条目已升 PRODUCTION；成片见 `artifacts/TC-001/preview.mp4`。

## 中文检索入口

- 用户用自然语言描述需求 → 先查 [`ALIASES.md`](./ALIASES.md) 或机器可读的 [`aliases.json`](./aliases.json) → 得到条目 ID → 回到本文件按 ID 找路径。
- 歧义词（如"镜头太僵硬""画面不聚焦"）按 `ALIASES.md` 第 3 节判定主次条目。
- 新增说法时同步更新两个别名文件与 CHANGELOG。

## 机器检查与版本基线

| 资源 | 路径 | 用途 |
|------|------|------|
| 阈值清单（唯一事实源） | [`QC_THRESHOLDS.json`](./QC_THRESHOLDS.json) | 18 项可机器检查的验收阈值 |
| 校验脚本 | `artifacts/TC-001/src/validate_qc.mjs` | `node src/validate_qc.mjs` 输出 PASS/FAIL 报告 |
| 最新校验报告 | `artifacts/TC-001/qc-threshold-report.json` | TC-001：18/18 PASSED |
| 版本基线 | [`TECH_BASELINE.md`](./TECH_BASELINE.md) | 锁定范围、验证锚点、API 变更触发与升级闭环 |

> 交付前必须同时通过 QC-002 自动阈值检查与 QC-001 人工五遍审片；不得改阈值来过检。

## 按任务类型推荐阅读路径

| 用户任务 | 必读 | 加读 |
|----------|------|------|
| 角色/物体动画 | 01 | 08、09 |
| 镜头与运镜设计 | 02 | 05、03 |
| 整体视觉风格 | 03 | 04、09 |
| 灯光/渲染/材质 | 04 | 03、08 |
| 分镜与叙事 | 05 | 02、01 |
| Blender 程序化 | 06 | 01、04 |
| Three.js / Web 动画 | 06 | 01、02 |
| Remotion 动态图形 | 07 | 01、03 |
| 成片审查/返修 | 08 | 10、09 |
| 失败复盘 | 10 | 对应专业领域 |

## 命名规范

`{前缀}-{三位序号}_{英文短名}.md`，例：`AP-001_Timing_and_Spacing.md`。序号在领域内递增，不复用。

## 条目元数据（必填）

条目顶部以 YAML frontmatter 记录：

```yaml
---
id: AP-001
title: 知识中文名
domain: 01_Animation_Principles
status: VERIFIED          # DRAFT | VERIFIED | PRODUCTION | DEPRECATED
updated: 2026-12-12
source: [官方手册/课程/作品链接]
verification: 来源可追溯 + 示例可运行 + 视觉检查通过
tech_version: "Blender 4.x / Three.js r160+ / Remotion 4.x"
project_validated: false
related: [CINE-001, QC-001]
supersedes: null          # 若替代旧条目，填旧 ID
---
```

## 写入流程

1. 新建条目 → 状态 DRAFT → 填齐 13 项标准格式。
2. 验证：来源可核验 + 代码/参数可运行 + 视觉标准可检查 → 升 VERIFIED。
3. 实际项目使用通过 → 升 PRODUCTION，补项目路径。
4. 更新 `CHANGELOG.md`、本 INDEX 条目数与 GAPS 状态。
5. 不得仅凭"代码运行成功"升 VERIFIED；必须对照视觉效果标准。
