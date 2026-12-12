---
id: "RC-007"
title: "Three.js 官方角色动画示例 · 实时绑定与动作混合"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 列表存在 animation/skinning/blending、skinning/ik、skinning/morph、animation/walk 等条目。"
  - "未验证：逐示例源码阅读、模型资产授权细节、性能数据。"
applicable_tools: ["Three.js r160+", "glTF 2.0", "AnimationMixer"]
applicable_scenarios: ["浏览器实时角色", "动作混合", "轻量角色表演"]
principles: ["Web 端角色动画优先复用烘焙 clip。", "动作混合参数必须可解释。"]
exceptions: ["实时 IK 仅用于交互演示，不替代离线生产动画。"]
implementation_methods: ["用 AnimationMixer 播放 clip。", "用 crossFade 做状态切换。", "检查 morph target 与骨骼动画同步。"]
acceptance_criteria: ["切换无跳帧。", "首尾循环连续。"]
common_failures: ["用真实时间驱动 clip 导致不可复现。", "混合时间过长造成动作黏滞。"]
source: ["https://threejs.org/examples/", "https://threejs.org/docs/#api/en/objects/SkinnedMesh"]
last_reviewed: "2026-12-12"
verification: "官方示例列表核验；未逐例源码验证"
tech_version: "Three.js r160+"
related: ["RC-001", "CA-001", "TA-001"]
supersedes: null
---

# RC-007 · Three.js 官方角色动画示例

- **作品名称**：Three.js Examples · animation / skinning / blending、skinning / ik、skinning / morph、animation / walk
- **原始来源**：https://threejs.org/examples/
- **作者 / 团队**：three.js authors
- **类别**：Three.js 实时 3D / 角色动画 / 技术案例

## 为什么好 / 好在哪里
官方示例覆盖了角色动画的核心能力面：骨骼动画、动作混合、IK、morph target、行走循环。它不是「作品」，而是**可运行的技术参考**：Agent 可以直接对照 API 用法，而不是猜。

## 镜头语言
示例本身不以叙事为主；可研究点是如何用最少机位让角色动作可读（CINE-001）。

## 构图与视觉设计
可研究点：角色占画幅比例与背景简化，避免动作被干扰（VD-001）。

## 动画节奏
可研究点：walk 循环的循环接缝（CA-002）；blending 的过渡帧长度（AP-001）。

## 灯光与材质
基础照明即可支撑动作观察；复杂材质不是示例重点。

## 技术实现线索
`AnimationMixer`、`SkinnedMesh`、`morphTargetInfluences`、glTF loader。具体参数须读源码后记录，本条未做。

## 可复现的制作方法
1. 从官方示例提取最小可运行骨架。
2. 只保留一个角色、一个动作。
3. 用帧号驱动播放进度（TA-001）。
4. 记录切换帧与循环接缝检查结果。

## 可转成 Agent 规则的经验
- Web 角色动画先验证 clip 与循环，再加混合。
- 所有时间参数最终映射到帧号，以便离线复现。

## 版权与素材使用说明
引用官方示例页面；不复制示例模型、贴图或音频，实际使用须遵循 three.js 仓库许可。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方列表核验。
