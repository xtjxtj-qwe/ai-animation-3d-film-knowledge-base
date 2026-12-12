---
id: "RC-009"
title: "Three.js 官方后处理示例 · 合成与调色线索"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 索引中逐项读取到具体示例 URL：webgl_postprocessing、webgl_postprocessing_3dlut、webgl_postprocessing_unreal_bloom、webgl_postprocessing_dof、webgl_postprocessing_ssao，以及 webgpu_postprocessing 系列。"
  - "未验证：pass 顺序与参数、跨镜头一致性、色彩管理链路、最终画面质量。"
applicable_tools: ["Three.js（版本以官方 examples 当前发布为准）", "EffectComposer", "GLSL"]
applicable_scenarios: ["轻量合成", "风格化后处理", "实时景深/辉光"]
principles: ["后处理顺序必须可审查。", "效果服务于视觉层级，不替代灯光设计。"]
exceptions: ["风格化画面可强化效果，但须说明风格目标。"]
implementation_methods: ["先渲染原图基线。", "按 RenderPass → 效果 Pass → 输出顺序添加。", "逐个 Pass 开关对比。"]
acceptance_criteria: ["Pass 顺序记录存在。", "主体未被效果淹没。"]
common_failures: ["多个效果叠加导致脏画面。"]
source:
  - "https://threejs.org/examples/webgl_postprocessing.html"
  - "https://threejs.org/examples/webgl_postprocessing_3dlut.html"
  - "https://threejs.org/examples/webgl_postprocessing_unreal_bloom.html"
  - "https://threejs.org/examples/webgl_postprocessing_dof.html"
  - "https://threejs.org/examples/webgl_postprocessing_ssao.html"
  - "https://threejs.org/examples/webgpu_postprocessing.html"
last_reviewed: "2026-12-12"
verification: "官方 examples 索引 URL 核验；未读源码、未运行示例"
research_progress: "SOURCE_VERIFIED"
study_type: "技术示例研究（非作品研究）"
tech_version: "Three.js 官方 examples 当前版本；本库基线见 TECH_BASELINE.md"
related: ["RC-001", "PP-002", "VD-001"]
supersedes: null
---

# RC-009 · Three.js 后处理示例

- **案例类型**：技术示例研究，不是电影作品研究
- **研究进度**：`SOURCE_VERIFIED`
- **状态**：`REVIEWED / E1`

## 已实际观察（2026-12-12）

- 官方 examples 索引可访问，且逐项存在：
  - `webgl_postprocessing.html`
  - `webgl_postprocessing_3dlut.html`
  - `webgl_postprocessing_unreal_bloom.html`
  - `webgl_postprocessing_dof.html`
  - `webgl_postprocessing_ssao.html`
  - `webgpu_postprocessing.html` 与 WebGPU 变体
- 索引显示后处理按独立示例拆分，便于逐效果对照。

## 待研究线索（未验证）

- 每个示例的 Pass 顺序、strength/radius/threshold 等参数值：**未读源码**。
- 3dlut 示例使用的具体 LUT、色彩空间与 Blender 调色链路是否一致：**未验证**。
- 跨镜头一致性、主焦点变化、是否掩盖灯光问题：**未观看成片**。
- 不写时间码、镜头参数或具体数值。

## 可转成 Agent 规则的经验（结构层面）

- 合成顺序必须可解释；每步必须能单独关闭验证（PP-002）。
- 实时后处理不能替代镜头匹配与灯光设计；效果强度由帧号驱动（TA-001）。

## 版权与素材使用说明

引用官方示例列表；不复制示例资产或 LUT，使用须遵循 three.js 许可。

---
## 更新记录
- 2026-12-12：创建，REVIEWED / E1，官方列表核验。
- 2026-12-12（V1.2）：链接细化到具体示例 URL；新增研究进度与类型；明确未验证范围；状态不变。
