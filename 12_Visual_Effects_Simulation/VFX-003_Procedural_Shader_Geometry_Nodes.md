---
id: "VFX-003"
title: "程序化 Shader 与 Geometry Nodes 效果"
category: "12_Visual_Effects_Simulation"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Geometry Nodes/Shader 与 Three.js ShaderMaterial 官方能力边界。"
  - "未验证：电影级材质、复杂节点图性能、跨设备 GPU 一致性。"
applicable_tools: ["Blender 4.x Geometry Nodes / Shader Editor", "Three.js r160+ ShaderMaterial", "GLSL"]
applicable_scenarios: ["程序化纹理", "可控噪声动画", "轻量风格化效果"]
principles: ["程序化效果先定视觉目标，再选节点/Shader。", "所有随时间变化的参数必须由帧号或显式时钟驱动。"]
exceptions: ["纯静态材质不需要时间基准。"]
implementation_methods: ["先用参考图定义目标特征。", "用最小节点图复现，再逐步加细节。", "记录参数表与影响范围。"]
acceptance_criteria: ["节点图参数可审查。", "缩略图与目标特征一致。", "性能在目标设备上达标。"]
common_failures: ["节点图过深难以维护。", "时间参数用真实时钟导致重渲染不一致。"]
source: ["https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/index.html", "https://threejs.org/docs/#api/en/materials/ShaderMaterial"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x / Three.js r160+"
related: ["VD-001", "TA-001"]
supersedes: null
---

# 程序化 Shader 与 Geometry Nodes 效果

## 所属专业领域
12_Visual_Effects_Simulation · 兼顾艺术控制与程序化复用。

## 核心原理
程序化效果的价值是「参数可复现、可批量变体」。节点/Shader 图不是越复杂越好；可维护的参数边界比节点数量更重要。

## 解决什么问题
- 效果无法批量调整或复用。
- 参数散落在代码与界面，难以复现。
- 时间由真实时钟驱动，渲染与预览不一致。

## 专业制作方法
1. 用参考图列出 3-5 个视觉特征（纹理尺度、对比、运动方向等）。
2. 建立最小节点图，只暴露必要参数。
3. 将时间统一为帧号输入，按 TA-001 纯函数求值。
4. 输出参数表：参数名、范围、默认值、影响对象。
5. 做缩略图与性能抽检。

## 视觉效果标准
缩略图与目标特征一致；参数改动可预测；无意外闪烁。

## 技术实现方法
Blender：Geometry Nodes 做分布/形变；Shader Editor 做材质；属性暴露到对象层便于脚本控制。
Three.js：`ShaderMaterial` + uniform `uFrame`；噪声函数必须确定性。

## Blender / Three.js / Remotion 实现示例

```glsl
// GLSL：帧号作为唯一时间输入
uniform float uFrame;
float t = uFrame / 24.0;
```

## 常见失败案例
- **现象**：节点图无法复用。根因：参数硬编码在深层节点。修正：暴露为组输入并记录表。
- **现象**：预览与渲染不同。根因：使用 `Date.now()`。修正：改用 `uFrame`。

## Agent 执行规范
先写视觉特征表与参数表，再写节点。不得为「看起来高级」堆叠未使用节点。

## 验收标准
- [ ] 视觉特征表存在
- [ ] 参数表可审查
- [ ] 时间由帧号驱动
- [ ] 性能记录存在

## 参考来源
- Blender Manual · Geometry Nodes（访问 2026-12-12）
- Three.js Docs · ShaderMaterial（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
