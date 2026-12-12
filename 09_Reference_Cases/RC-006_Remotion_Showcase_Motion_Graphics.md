---
id: "RC-006"
title: "Remotion Showcase · 程序化动态图形与商业视频"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Remotion 官方 Showcase 页面存在；实际读取到具名作品卡片（GitHub Unwrapped、SuperMotion、Electricity Maps、Next.js 教程、Banger Show、SportGraphics 等）及其官方描述。"
  - "未验证：逐视频拉片、时间码、镜头参数、组件源码与渲染参数。"
applicable_tools: ["Remotion 4.x", "React", "TypeScript"]
applicable_scenarios: ["产品动画", "数据动效", "批量个性化视频"]
principles: ["模板化不等于低质量；视觉层级仍要清晰。", "所有时序用帧号常量。"]
exceptions: ["一次性艺术片可不用模板；须记录理由。"]
implementation_methods: ["按 MG-001 定停留帧数。", "用组件参数化视觉变量。", "导出前做静音阅读测试。"]
acceptance_criteria: ["暂停帧可读。", "模板变量范围可审查。"]
common_failures: ["模板变量过多失去层级。", "数据动画无叙事目的。"]
source:
  - "https://www.remotion.dev/showcase/"
  - "https://www.remotion.dev/automate"
  - "https://github.com/remotion-dev/github-unwrapped-2022"
last_reviewed: "2026-12-12"
verification: "官方页面文本核验（2026-12-12）；未观看视频、未拉片"
research_progress: "SOURCE_VERIFIED"
study_type: "作品线索 / 集合页（非逐镜头研究）"
tech_version: "Remotion 4.x / React"
related: ["RC-001", "MG-001", "VD-001"]
supersedes: null
---

# RC-006 · Remotion Showcase

- **案例类型**：作品线索（集合页），非单一作品逐镜头研究
- **研究进度**：`SOURCE_VERIFIED`
- **状态**：`REVIEWED / E1`（添加分析文字不升级状态）

## 已实际观察（2026-12-12）

- 官方 Showcase 页面按用途收录产品/campaign/发布视频、教程、数据可视化与创意工具案例。
- 具名卡片与官方描述（页面文本层面）：
  - **GitHub Unwrapped**：基于用户 GitHub 活动的个性化年度回顾视频。官方仓库 `remotion-dev/github-unwrapped-2022` README 明确写有 Next.js + Remotion + AWS Lambda。
  - **SuperMotion**：产品演示视频，含设备样机、缩放动画、注释与转场，云端渲染。
  - **Electricity Maps**：欧洲电网排放数据可视化，地图 + 每日国家变化图表。
  - **Next.js 教程**：Delba Oliveira 讲解 Next.js 与 React 概念。
  - **Banger Show / SportGraphics**：音乐视觉与体育赛事图形模板化平台。
- 官方 Automate 页面把 GitHub Unwrapped、Submagic、Remotion Recorder 列为 Remotion 构建的产品案例。

## 待研究线索（不得写成已验证结论）

- 上述作品的逐镜头结构、时间码、景别、焦距、转场帧数：**未观看、未记录**。
- 具体 React 组件实现、帧号常量与渲染参数：**未读取源码**（GitHub Unwrapped 仅核验 README 描述）。
- 视觉层级、停留帧数是否达标：**未做暂停帧测试**。
- 因此本条不提供任何时间码或镜头参数。

## 可转成 Agent 规则的经验（来自页面文本，非拉片）

- 程序化视频可用于商业交付，但模板变量必须受控（MG-001）。
- 数据动效先解释数据关系，再设计运动；阅读速度优先于动画速度。
- 模板化交付仍需逐条视觉验收（QC-001）。

## 版权与素材使用说明

仅记录官方页面的文字描述与公开仓库 README；不复制视频、品牌资产、模板代码或音乐。GitHub Unwrapped README 明确音乐仅限其站点使用，不得沿用。

---
## 更新记录
- 2026-12-12：创建，REVIEWED / E1，集合页核验。
- 2026-12-12（V1.2）：改为具名作品 + 具体链接；新增 `research_progress`、`study_type`；明确区分已观察与待研究；不编造时间码；状态保持 REVIEWED / E1。
