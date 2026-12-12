---
id: "RC-011"
title: "Remotion Showcase · 声画同步与音乐视觉案例"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Remotion 官方 Showcase 页面列有 MyKaraoke（歌词同步）、Banger Show（音乐视觉）、Submagic（字幕与音效）等案例。"
  - "未验证：逐视频声画误差、混音质量与响度。"
applicable_tools: ["Remotion 4.x", "Web Audio API", "React"]
applicable_scenarios: ["歌词/字幕同步", "音乐可视化", "短视频音效"]
principles: ["声音事件以帧号对齐。", "视觉节奏由声音事件驱动，而不是相反。"]
exceptions: ["实验性声画错位须在方案中说明。"]
implementation_methods: ["写声音事件表。", "用帧号调度视觉变化。", "静音与闭眼双测试。"]
acceptance_criteria: ["同步误差在项目参数范围内。", "静音画面仍可读。"]
common_failures: ["用秒而非帧对齐。", "音乐盖住主体信息。"]
source: ["https://www.remotion.dev/showcase/", "https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API"]
last_reviewed: "2026-12-12"
verification: "官方页面核验；未逐视频验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品线索 / 集合页（未逐镜头）"
tech_version: "Remotion 4.x / Web Audio API"
related: ["RC-001", "PP-001", "PP-003", "MG-001"]
supersedes: null
---

# RC-011 · Remotion Showcase 声画同步案例

- **作品名称**：Remotion Showcase · MyKaraoke / Banger Show / Submagic
- **原始来源**：https://www.remotion.dev/showcase/
- **作者 / 团队**：Remotion 官方展示页收录团队
- **类别**：声画同步 / 音乐视觉 / 声音设计

## 为什么好 / 好在哪里
官方页面明确列出「AI 歌词同步的卡拉 OK 视频」「无需 3D 软件的音乐视觉」「字幕 + B-roll + 缩放 + 音效的短视频」等用例。价值在于展示**声音可以作为时间轴主驱动**，而不是画面做完再贴音频。

## 镜头语言
音乐视觉中的镜头切换应由节拍/能量变化解释（PP-001），不是随机转场。

## 构图与视觉设计
歌词/字幕须保持主焦点与可读性（MG-001、VD-001）。

## 动画节奏
节拍点对应视觉事件的帧号（AP-001、PP-003）；偏差参数是项目级。

## 灯光与材质
不适用（2D/合成类为主）。

## 技术实现线索
Remotion `Audio` 组件与 Web Audio API 的高精度调度（MDN 已核验节点图与时序能力）。具体案例源码未读取。

## 可复现的制作方法
1. 提取节拍/歌词事件为帧号表。
2. 视觉变化吸附到最近事件帧。
3. 静音测试：没有声音时信息仍可读。
4. 闭眼测试：声音能表达空间与事件层级。

## 可转成 Agent 规则的经验
- 声画同步先有事件表，再有动画。
- 音乐不应覆盖主体信息的优先级。

## 版权与素材使用说明
仅引用官方展示页描述；不复制视频、音乐、歌词、品牌资产或代码。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
