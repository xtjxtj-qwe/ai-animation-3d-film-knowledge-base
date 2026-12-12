---
id: "RC-005"
title: "Cosmos Laundromat · 电影化空间与镜头设计"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Studio 官方作品页存在，官方描述为 Blender Foundation 第五部 Open Movie（Gooseberry），10 分钟 pilot。"
  - "未验证：镜头参数、完整拉片、声音设计细节。"
applicable_tools: ["Blender", "通用电影化 3D 流程"]
applicable_scenarios: ["超现实空间", "长镜头与空间调度", "角色与环境关系"]
principles: ["空间设计先于镜头装饰。", "镜头长度应允许观众理解空间。"]
exceptions: ["快切风格可压缩空间建立时间，须有叙事理由。"]
implementation_methods: ["先画空间平面图。", "再定轴线与机位。", "最后检查镜头是否解释空间。"]
acceptance_criteria: ["空间关系可画出。", "轴线一致性通过 DS-001。"]
common_failures: ["镜头漂亮但空间不可理解。"]
source: ["https://studio.blender.org/films/cosmos-laundromat/"]
last_reviewed: "2026-12-12"
verification: "官方页面核验；未逐镜头验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品研究（未逐镜头）"
tech_version: "Blender（版本未锁定）"
related: ["RC-001", "DS-001", "CINE-001", "LMR-001"]
supersedes: null
---

# RC-005 · Cosmos Laundromat（Blender Studio）

- **作品名称**：Cosmos Laundromat: First Cycle
- **原始来源**：https://studio.blender.org/films/cosmos-laundromat/
- **作者 / 团队**：Blender Foundation / Gooseberry 项目（官方页说明）
- **类别**：电影摄影与镜头设计 / 超现实空间

## 为什么好 / 好在哪里
官方定位是「首个开放制作长片」目标的 10 分钟 pilot。参考价值在于**超现实空间仍然需要可理解的空间逻辑**：观众要能跟着角色移动建立心理地图。

## 镜头语言
可研究点：长镜头如何交代机器与人物关系；机位是否保持轴线一致（DS-001）。未逐镜头测量。

## 构图与视觉设计
可研究点：巨大机械与小人物的比例对比形成视觉层级（VD-001、CINE-001）。

## 动画节奏
可研究点：存在主义式缓慢节奏与空间探索的关系（AP-001、DS-001）。

## 灯光与材质
可研究点：机械环境的冷调与人物区分；具体光比未核验（LMR-001）。

## 技术实现线索
官方页面为作品入口；本库不推断未公开的技术实现。可把空间调度方法映射到 DS-001。

## 可复现的制作方法
1. 先画空间平面图与关键路径。
2. 标出轴线与可机位区域。
3. 每个镜头写「解释空间的哪一部分」。
4. 缩略图检查主体与环境比例。

## 可转成 Agent 规则的经验
- 超现实不等于空间混乱；越抽象越需要轴线与路径图。
- 镜头设计的验收是「观众能否画出空间」。

## 版权与素材使用说明
仅引用官方页面与公开描述；不复制影片画面、模型、音频或素材。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
