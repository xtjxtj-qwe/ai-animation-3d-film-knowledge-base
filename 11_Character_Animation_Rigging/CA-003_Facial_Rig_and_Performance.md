---
id: "CA-003"
title: "面部绑定与表演节奏"
category: "11_Character_Animation_Rigging"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js morph targets 与 Blender Shape Keys 官方文档能力边界。"
  - "未验证：电影级面部表演、viseme 口型同步、动捕面部重定向。"
applicable_tools: ["Blender Shape Keys", "Three.js morphTargetInfluences", "glTF 2.0 morph targets"]
applicable_scenarios: ["短对白角色", "表情驱动的角色反应", "Web 实时面部表情"]
principles: ["表情服务于表演意图，而非堆砌形态键。", "眼睛与眉部先于口型传达情绪。"]
exceptions: ["风格化角色可只用少量表情槽，但须说明情绪覆盖范围。"]
implementation_methods: ["先列情绪/对白 beat 表。", "再设计最小形态键集合。", "最后做眼睛—眉—口的错帧。"]
acceptance_criteria: ["静音看面部可读情绪。", "口型与对白帧对齐误差 ≤1 帧（项目参数）。"]
common_failures: ["所有表情同时峰值导致卡通化过度。", "眼睛静止导致角色无生命感。"]
source: ["https://threejs.org/docs/#api/en/objects/Mesh", "https://docs.blender.org/manual/en/latest/animation/shape_keys/index.html"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x / Three.js r160+"
related: ["CA-001", "MG-001"]
supersedes: null
---

# 面部绑定与表演节奏

## 所属专业领域
11_Character_Animation_Rigging · 角色表演的高频信息层，与 MG-001 的节奏原则互补。

## 核心原理
观众读脸时先看眼睛和眉，再看嘴。表情变化应有主次与错峰：主导情绪先到，口型随后，微表情收尾。

## 解决什么问题
- 表情形态键很多但没有表演层次。
- 对白口型与声音不同步。
- 眼睛无扫视，角色呆板。

## 专业制作方法
1. 写 beat 表：触发事件 → 情绪反应 → 口型段 → 收尾微表情。
2. 设计最小形态键集合：眉、眼睑、嘴角、下颌、脸颊。
3. 眼睛扫视提前 3-6 帧于头部转向（错帧，属项目参数）。
4. 口型按音节对齐到帧，误差超过 1 帧必须复检。
5. 静音回放，确认情绪可读。

## 视觉效果标准
静音可辨情绪；口型对白不脱节；表情峰值不互相冲突。

## 技术实现方法
Blender：Shape Keys + Drivers；导出 glTF 时保留 morph targets。
Three.js：用 `mesh.morphTargetInfluences[index]` 按帧设置权重，所有权重由帧号纯函数求值（参考 TA-001）。

## Blender / Three.js / Remotion 实现示例

```js
// Three.js：帧号驱动表情权重，避免时间累积
function faceAt(frame) {
  const blink = Math.max(0, 1 - Math.abs(frame - 48) / 3);
  mesh.morphTargetInfluences[0] = blink;
}
```

## 常见失败案例
- **现象**：角色像在「做鬼脸」。根因：多个形态键同时到 1。修正：设主次权重与错峰。
- **现象**：口型机械重复。根因：只用两种口型循环。修正：按音节建立最小 viseme 集并做静音核验。

## Agent 执行规范
先输出情绪/对白 beat 表，再设置形态键。不得默认所有形态键等权重。多语言口型属未验证范围，须明确标注。

## 验收标准
- [ ] beat 表存在
- [ ] 静音情绪可读
- [ ] 口型对齐误差在方案范围内
- [ ] 导出后 morph targets 可播放

## 参考来源
- Three.js Docs · Mesh / morph targets（访问 2026-12-12）
- Blender Manual · Shape Keys（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
