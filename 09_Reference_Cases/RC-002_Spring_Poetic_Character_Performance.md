---
id: "RC-002"
title: "Spring · 诗性角色表演与开放制作"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Studio 官方作品页与公开制作文章链接存在，官方描述为牧羊女孩与狗、生命循环主题。"
  - "未验证：逐镜头拉片、具体帧数与镜头参数。"
applicable_tools: ["Blender", "通用 3D 动画流程"]
applicable_scenarios: ["诗性短片", "角色与动物互动", "开放素材学习"]
principles: ["表演节奏服务主题，而非展示技术。", "角色与环境共同叙事。"]
exceptions: ["仅作观察与规则提炼，不复制官方资产。"]
implementation_methods: ["按 RC-001 五层拆解。", "把观察转成 beat 表与镜头目的表。"]
acceptance_criteria: ["每条观察关联条目 ID 或可核对来源。"]
common_failures: ["只收藏视频链接。", "把官方资产直接用于商业项目。"]
source: ["https://studio.blender.org/films/spring/", "https://studio.blender.org/blog/spring-spring-open-content-overview/"]
last_reviewed: "2026-12-12"
verification: "官方页面访问核验；未逐镜头验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品研究（未逐镜头）"
tech_version: "Blender（官方未在本库锁定版本）"
related: ["RC-001", "CA-002", "DS-001"]
supersedes: null
---

# RC-002 · Spring（Blender Studio）

- **作品名称**：Spring
- **原始来源**：https://studio.blender.org/films/spring/
- **作者 / 团队**：Blender Studio；编剧/导演 Andy Goralczyk（官方页说明）
- **类别**：专业 3D 动画短片 / 角色表演 / 开放制作

## 为什么好 / 好在哪里
官方描述为「牧羊女孩与狗面对古老精灵、延续生命循环」的诗性短片。价值在于把**主题**放在动作之前：角色的迟缓、停顿与景别选择都服务于「循环与敬畏」，而不是表演技巧展示。

## 镜头语言
可研究点：环境镜头与角色镜头如何交替建立空间；角色视线与动物伙伴的呼应（关联 DS-001）。未逐镜头测量，需按 RC-001 拉片后补数据。

## 构图与视觉设计
可研究点：自然环境中主体占比与留白，主焦点是否唯一（VD-001）；开放内容中的角色更新资料可用于角色比例观察。

## 动画节奏
可研究点：诗性节奏依赖长停留与缓慢重心转移（CA-002、AP-001），不是「更流畅」就更好。

## 灯光与材质
可研究点：自然环境光的层次与角色材质区分；本库未核验具体参数。

## 技术实现线索
官方公开 Open Content Overview 与更新角色资料；可作为绑定/角色库结构参考（CA-001），但需遵守素材授权。

## 可复现的制作方法
1. 写一句主题陈述。
2. 为每个镜头写「主题如何可见」。
3. 用 beat 表控制停留与动作幅度。
4. 用缩略图检查视觉焦点。

## 可转成 Agent 规则的经验
- 先写主题，再写动作；动作不能脱离主题炫技。
- 角色与伙伴的互动是空间连续性的检查点（DS-001）。

## 版权与素材使用说明
仅引用官方页面与公开描述；**不复制**影片画面、模型、贴图或音频。官方素材使用须遵循 Blender Studio 页面授权条款。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验，未逐镜头拉片。
