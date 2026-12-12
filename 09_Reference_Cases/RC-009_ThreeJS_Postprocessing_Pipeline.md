---
id: "RC-009"
title: "Three.js 官方后处理示例 · 合成与调色线索"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 列有 postprocessing、postprocessing/3dlut、unreal/bloom、dof、sao/ssao 等条目。"
  - "未验证：pass 顺序、参数值、跨镜头一致性。"
applicable_tools: ["Three.js r160+", "EffectComposer", "GLSL"]
applicable_scenarios: ["轻量合成", "风格化后处理", "实时景深/辉光"]
principles: ["后处理顺序必须可审查。", "效果服务于视觉层级，不替代灯光设计。"]
exceptions: ["风格化画面可强化效果，但须说明风格目标。"]
implementation_methods: ["先渲染原图基线。", "按 RenderPass → 效果 Pass → 输出顺序添加。", "逐个 Pass 开关对比。"]
acceptance_criteria: ["Pass 顺序记录存在。", "主体未被效果淹没。"]
common_failures: ["多个效果叠加导致脏画面。"]
source: ["https://threejs.org/examples/"]
last_reviewed: "2026-12-12"
verification: "官方示例列表核验；未逐例源码验证"
tech_version: "Three.js r160+"
related: ["RC-001", "PP-002", "VD-001"]
supersedes: null
---

# RC-009 · Three.js 后处理示例

- **作品名称**：Three.js Examples · postprocessing / 3dlut、unreal bloom、dof、ssao
- **原始来源**：https://threejs.org/examples/
- **作者 / 团队**：three.js authors
- **类别**：后期合成 / 调色线索 / 实时视觉

## 为什么好 / 好在哪里
官方示例把后处理拆成独立 pass，便于理解「每一步改变了什么」。对 Agent 的价值是建立**可审查的合成顺序**，而不是把一堆滤镜叠加到画面上。

## 镜头语言
后处理不应改变镜头空间关系；用 DS-001 检查轴线与方向未受影响。

## 构图与视觉设计
Bloom / DOF 会改变视觉权重，须回到 VD-001 检查主焦点是否唯一。

## 动画节奏
效果强度若随时间变化，必须由帧号驱动（TA-001），参数属项目级。

## 灯光与材质
官方 3dlut 示例提示调色可显式配置；本库未核验具体 LUT。

## 技术实现线索
`EffectComposer`、`RenderPass`、`UnrealBloomPass`、`SSAOPass`。顺序与参数需在项目文档中记录。

## 可复现的制作方法
1. 导出无后处理基线帧。
2. 每次只加一个 Pass，保存对比帧。
3. 记录 Pass 顺序与参数表。
4. 缩略图检查主焦点。

## 可转成 Agent 规则的经验
- 合成顺序必须可解释；每步必须能单独关闭验证。
- 后处理不能用来掩盖灯光/构图问题。

## 版权与素材使用说明
引用官方示例列表；不复制示例资产或 LUT，使用须遵循 three.js 许可。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方列表核验。
