---
id: "RC-006"
title: "Remotion Showcase · 程序化动态图形与商业视频"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Remotion 官方 Showcase 页面存在，列出产品视频、数据可视化、音乐视觉、字幕短视频等案例。"
  - "未验证：逐视频拉片、具体组件实现与渲染参数。"
applicable_tools: ["Remotion 4.x", "React", "TypeScript"]
applicable_scenarios: ["产品动画", "数据动效", "批量个性化视频"]
principles: ["模板化不等于低质量；视觉层级仍要清晰。", "所有时序用帧号常量。"]
exceptions: ["一次性艺术片可不用模板；须记录理由。"]
implementation_methods: ["按 MG-001 定停留帧数。", "用组件参数化视觉变量。", "导出前做静音阅读测试。"]
acceptance_criteria: ["暂停帧可读。", "模板变量范围可审查。"]
common_failures: ["模板变量过多失去层级。", "数据动画无叙事目的。"]
source: ["https://www.remotion.dev/showcase/"]
last_reviewed: "2026-12-12"
verification: "官方页面核验；未逐视频验证"
tech_version: "Remotion 4.x / React"
related: ["RC-001", "MG-001", "VD-001"]
supersedes: null
---

# RC-006 · Remotion Showcase

- **作品名称**：Remotion Showcase（集合案例）
- **原始来源**：https://www.remotion.dev/showcase/
- **作者 / 团队**：Remotion 官方展示页收录的团队与产品
- **类别**：优秀 Motion Graphics / 商业产品动画 / 数据可视化

## 为什么好 / 好在哪里
官方页面按用途展示「产品视频、教程视频、数据可视化、音乐视觉、字幕短视频」等。它的价值是证明**程序化视频可以覆盖商业交付**，而不仅是技术 demo。

## 镜头语言
可研究点：产品演示中的缩放、注释与转场是否服务信息顺序；把每段映射到镜头目的表（DS-001）。

## 构图与视觉设计
可研究点：品牌色与主体层级；对应 VD-001 的 60/30/10 只能作为项目参数而非定律。

## 动画节奏
可研究点：说明型视频的停留帧数与信息密度（MG-001）；数据动画不应快于阅读速度。

## 灯光与材质
不适用（主要为 2D/合成类）。若含 3D 元素，再按 LMR-001 检查。

## 技术实现线索
官方说明这些案例用 Remotion 构建渲染；本库未读取具体源代码，不推断实现细节。

## 可复现的制作方法
1. 选一个信息单元，写阅读时间。
2. 用 React 组件封装该单元。
3. 用帧号常量控制入场/停留/退场。
4. 静音导出并做暂停帧测试。

## 可转成 Agent 规则的经验
- 数据动效先解释数据关系，再做动画。
- 模板化交付仍需逐条视觉验收。

## 版权与素材使用说明
仅引用官方展示页描述；不复制任何视频、品牌资产、模板代码或音乐。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
