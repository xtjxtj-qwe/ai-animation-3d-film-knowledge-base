---
id: "RC-004"
title: "Charge · 高强度动作、PBR 与特效"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Studio 官方作品页存在；官方描述为 3 分钟高视觉冲击动作短片，追求写实与实时 PBR 工作流。"
  - "未验证：镜头参数、特效缓存、逐帧数据。"
applicable_tools: ["Blender", "PBR 工作流", "Geometry Nodes", "实时渲染"]
applicable_scenarios: ["动作短片", "游戏过场风格", "特效密集镜头"]
principles: ["动作镜头以冲击帧组织剪辑。", "写实感来自材质一致性与接触反馈。"]
exceptions: ["风格化动作可弱化写实材质，但须统一风格。"]
implementation_methods: ["按冲击帧写剪辑表。", "用 PBR 材质库保持跨镜头一致性。", "特效按触发帧与缓存管理。"]
acceptance_criteria: ["冲击帧剪辑点可核对。", "材质参数表可审查。"]
common_failures: ["特效掩盖动作因果。", "逐镜材质不一致。"]
source: ["https://studio.blender.org/films/charge/", "https://studio.blender.org/projects/charge/"]
last_reviewed: "2026-12-12"
verification: "官方页面核验；未逐镜头验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品研究（未逐镜头）"
tech_version: "Blender（官方实时 PBR 工作流）"
related: ["RC-001", "VFX-002", "PP-001", "LMR-001"]
supersedes: null
---

# RC-004 · Charge（Blender Studio）

- **作品名称**：Charge
- **原始来源**：https://studio.blender.org/films/charge/
- **作者 / 团队**：Blender Studio（第 14 部 Open Movie）
- **类别**：高强度动作 / 电影摄影 / PBR / VFX

## 为什么好 / 好在哪里
官方明确目标：3 分钟、高视觉冲击、受游戏过场与实时 demo 启发，挑战 Blender 的写实与交互式 PBR 工作流。它展示了「动作—材质—特效」三者必须同时成立，而不是单靠特效堆冲击。

## 镜头语言
可研究点：动作镜头的剪辑点与冲击帧对齐（PP-001）；推近/手持感是否服务威胁建立（CINE-001）。

## 构图与视觉设计
可研究点：机器人与人物体型差形成的主次关系（VD-001）。

## 动画节奏
可研究点：潜行→爆发→回落的节奏层级（AP-001、CA-002）；官方提供动画 progression 素材线索。

## 灯光与材质
官方提供材质资产库线索；可研究跨镜头 PBR 参数一致性（LMR-001、PP-002）。具体数值未核验。

## 技术实现线索
官方页面列出 Smoke & Fire FX - Geometry Nodes、Muzzle Flash FX、Animation progression 等；对应 VFX-002/VFX-003，但本库未验证其缓存与参数。

## 可复现的制作方法
1. 写冲击帧表。
2. 建立跨镜头材质锚点（中性色 + 粗糙度范围）。
3. 特效只在触发帧附近出现，避免持续噪声。
4. 逐镜头检查动作因果与视觉焦点。

## 可转成 Agent 规则的经验
- 动作片先定冲击帧，再定镜头长度。
- 特效密度必须服从主体可读性。

## 版权与素材使用说明
仅引用官方页面与公开素材线索；不复制模型、材质、贴图、镜头或音频。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
