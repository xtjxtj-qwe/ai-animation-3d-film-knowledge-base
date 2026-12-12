---
id: "RC-008"
title: "Three.js 官方粒子与 GPGPU 示例 · 实时特效"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 索引中逐项读取到具体示例 URL：webgl_points_dynamic、webgl_points_billboards、webgl_gpgpu_birds、webgl_gpgpu_water、webgpu_compute_particles。"
  - "未验证：源码参数、性能数据、跨设备确定性、视觉成片质量。"
applicable_tools: ["Three.js（版本以官方 examples 当前发布为准）", "GLSL", "WebGPU（较新示例）"]
applicable_scenarios: ["实时粒子", "轻量流体感效果", "GPU 驱动群体动画"]
principles: ["先确定特效因果，再选 CPU/GPU 方案。", "粒子参数必须可复现。"]
exceptions: ["纯装饰背景可弱化因果，但不得压过主体。"]
implementation_methods: ["用 BufferGeometry 管理粒子状态。", "用 seeded RNG 初始化。", "按帧号求值位置与透明度。"]
acceptance_criteria: ["重复渲染一致。", "缩略图主焦点未被遮挡。"]
common_failures: ["随机源未固定。", "粒子数量掩盖动作。"]
source:
  - "https://threejs.org/examples/webgl_points_dynamic.html"
  - "https://threejs.org/examples/webgl_points_billboards.html"
  - "https://threejs.org/examples/webgl_gpgpu_birds.html"
  - "https://threejs.org/examples/webgl_gpgpu_water.html"
  - "https://threejs.org/examples/webgpu_compute_particles.html"
last_reviewed: "2026-12-12"
verification: "官方 examples 索引 URL 核验；未读源码、未运行示例"
research_progress: "SOURCE_VERIFIED"
study_type: "技术示例研究（非作品研究）"
tech_version: "Three.js 官方 examples 当前版本；本库基线见 TECH_BASELINE.md"
related: ["RC-001", "VFX-001", "TA-001"]
supersedes: null
---

# RC-008 · Three.js 粒子与 GPGPU 示例

- **案例类型**：技术示例研究，不是电影作品研究
- **研究进度**：`SOURCE_VERIFIED`
- **状态**：`REVIEWED / E1`

## 已实际观察（2026-12-12）

- 官方 examples 索引可访问，且逐项存在：
  - `webgl_points_dynamic.html`
  - `webgl_points_billboards.html`
  - `webgl_gpgpu_birds.html`
  - `webgl_gpgpu_water.html`
  - `webgpu_compute_particles.html`
- 索引把它们分在 points / gpgpu / webgpu compute 分类下；这证明存在不同实现路线。

## 待研究线索（未验证）

- 各示例的 particle count、shader 参数、初始化随机源、更新频率：**未读源码**。
- 帧率、GPU 型号差异、跨设备像素一致性：**未测试**。
- 视觉效果与主体层级关系：**未观看成片**。
- 因此不写具体性能数字与参数值。

## 可转成 Agent 规则的经验（结构层面）

- 技术路线按需求升级：先用 Points 验证因果与可读性，超出能力再考虑 GPGPU/WebGPU（VFX-001）。
- 确定性粒子必须由帧号 + seed 求值；跨设备一致性属于待验证项，不得宣称已验证（TA-001）。

## 版权与素材使用说明

引用官方示例列表；不复制示例代码之外的资产，使用须遵循 three.js 许可。

---
## 更新记录
- 2026-12-12：创建，REVIEWED / E1，官方列表核验。
- 2026-12-12（V1.2）：链接细化到具体示例 URL；新增研究进度与类型；明确未验证范围；状态不变。
