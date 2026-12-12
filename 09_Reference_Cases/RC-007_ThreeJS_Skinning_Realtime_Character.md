---
id: "RC-007"
title: "Three.js 官方角色动画示例 · 实时绑定与动作混合"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 索引中逐项读取到以下具体示例 URL：webgl_animation_keyframes、webgl_animation_skinning_blending、webgl_animation_skinning_ik、webgl_animation_skinning_morph、webgl_animation_walk。"
  - "未验证：示例源码逐行阅读、模型资产授权细节、性能数据、跨项目绑定一致性。"
applicable_tools: ["Three.js（版本以官方 examples 当前发布为准）", "glTF 2.0", "AnimationMixer"]
applicable_scenarios: ["浏览器实时角色", "动作混合", "轻量角色表演"]
principles: ["Web 端角色动画优先复用烘焙 clip。", "动作混合参数必须可解释。"]
exceptions: ["实时 IK 仅用于交互演示，不替代离线生产动画。"]
implementation_methods: ["用 AnimationMixer 播放 clip。", "用 crossFade 做状态切换。", "检查 morph target 与骨骼动画同步。"]
acceptance_criteria: ["切换无跳帧。", "首尾循环连续。"]
common_failures: ["用真实时间驱动 clip 导致不可复现。", "混合时间过长造成动作黏滞。"]
source:
  - "https://threejs.org/examples/webgl_animation_keyframes.html"
  - "https://threejs.org/examples/webgl_animation_skinning_blending.html"
  - "https://threejs.org/examples/webgl_animation_skinning_ik.html"
  - "https://threejs.org/examples/webgl_animation_skinning_morph.html"
  - "https://threejs.org/examples/webgl_animation_walk.html"
  - "https://threejs.org/docs/pages/AnimationMixer.html"
last_reviewed: "2026-12-12"
verification: "官方 examples 索引 URL 核验；未读源码、未运行示例"
research_progress: "SOURCE_VERIFIED"
study_type: "技术示例研究（非作品研究）"
tech_version: "Three.js 官方 examples 当前版本；本库基线见 TECH_BASELINE.md"
related: ["RC-001", "CA-001", "TA-001"]
supersedes: null
---

# RC-007 · Three.js 官方角色动画示例

- **案例类型**：技术示例研究，不是电影作品研究
- **研究进度**：`SOURCE_VERIFIED`
- **状态**：`REVIEWED / E1`

## 已实际观察（2026-12-12）

- 官方 examples 索引可访问，且逐项存在以下具体示例：
  - `webgl_animation_keyframes.html`
  - `webgl_animation_skinning_blending.html`
  - `webgl_animation_skinning_ik.html`
  - `webgl_animation_skinning_morph.html`
  - `webgl_animation_walk.html`
- 官方 docs 有 `AnimationMixer.html` 页面入口；本次抓取只得到导航内容，未取得 API 正文。

## 待研究线索（未验证）

- 每个示例的源码实现、clip 数量、混合时长、morph 权重曲线：**未读取源码**。
- `clipAction` / `crossFade` 的准确签名与版本差异：**待按官方文档正文核验**，本条不写参数值。
- 模型来源与授权、帧率/性能数据、循环接缝质量：**未验证**。
- 不提供时间码、镜头参数或性能数字。

## 可转成 Agent 规则的经验（结构层面）

- 技术示例只用于确认 API 能力边界；进入制作前仍需按 CA-001 做绑定层级与导出验证。
- 所有播放进度最终映射到帧号，避免真实时间驱动造成不可复现（TA-001）。

## 版权与素材使用说明

引用官方示例页面；不复制示例模型、贴图或音频，使用须遵循 three.js 仓库许可。

---
## 更新记录
- 2026-12-12：创建，REVIEWED / E1，官方列表核验。
- 2026-12-12（V1.2）：链接细化到具体示例 URL；新增研究进度与类型字段；未验证内容明确标注；状态不变。
