---
id: "RC-010"
title: "Big Buck Bunny · 场景空间与灯光材质"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Studio 官方作品页存在，官方描述为森林喜剧短片。"
  - "未验证：逐镜头光比、材质参数、空间测量。"
applicable_tools: ["Blender", "通用 3D 动画"]
applicable_scenarios: ["风格化自然环境", "角色与场景比例", "喜剧动作空间"]
principles: ["场景深度服务动作可读性。", "材质风格统一比真实度更重要。"]
exceptions: ["混合风格需有明确设计理由。"]
implementation_methods: ["先画前景/中景/背景分层图。", "再定主体与环境的明度差。", "最后检查动作路径不被遮挡。"]
acceptance_criteria: ["空间分层可画出。", "主体在缩略图中可辨。"]
common_failures: ["环境细节抢主体。"]
source: ["https://studio.blender.org/films/big-buck-bunny/"]
last_reviewed: "2026-12-12"
verification: "官方页面核验；未逐镜头验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品研究（未逐镜头）"
tech_version: "Blender（版本未锁定）"
related: ["RC-001", "VD-001", "LMR-001", "DS-001"]
supersedes: null
---

# RC-010 · Big Buck Bunny（Blender Studio）

- **作品名称**：Big Buck Bunny
- **原始来源**：https://studio.blender.org/films/big-buck-bunny/
- **作者 / 团队**：Blender Foundation（官方页）
- **类别**：电影级灯光和材质 / 场景空间深度

## 为什么好 / 好在哪里
官方描述为森林喜剧：小动物欺负兔子，兔子反击。参考价值在于**风格化自然场景仍有清晰的前中后景与主体明度差**，动作路径不会被环境吞没。

## 镜头语言
可研究点：喜剧动作的空间建立与反击镜头调度（DS-001）。

## 构图与视觉设计
可研究点：大角色与小角色的体型对比、主体明度差与缩略图可读性（VD-001）。

## 动画节奏
可研究点：欺负—忍耐—反击的节奏升级（AP-001、CA-002）。

## 灯光与材质
可研究点：卡通材质统一性与环境明暗层次（LMR-001）；具体数值未核验。

## 技术实现线索
官方页面为作品入口；本库不推断未公开实现参数。

## 可复现的制作方法
1. 画前景/中景/背景三层图。
2. 标注主体行动路径与遮挡风险。
3. 用灰度图检查主体与环境明度差。
4. 缩略图检查喜剧动作是否可读。

## 可转成 Agent 规则的经验
- 风格化不等于随便打光；明度层级仍要明确。
- 环境细节不得抢走动作主体。

## 版权与素材使用说明
仅引用官方页面；不复制角色、场景、贴图、音频或影片画面。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
