---
id: "VFX-002"
title: "刚体与破坏效果的确定性缓存"
category: "12_Visual_Effects_Simulation"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Rigid Body、约束、碰撞与 Baking Physics 官方文档结构。"
  - "未验证：真实破坏镜头、跨工具缓存一致性、艺术化碎片控制。"
applicable_tools: ["Blender 4.x Rigid Body", "Alembic / glTF 缓存", "Three.js 播放（有限）"]
applicable_scenarios: ["碎片飞散", "道具碰撞", "可控坍塌"]
principles: ["物理求解负责可信度，艺术定向负责可读性；二者需分层控制。", "交付必须使用烘焙缓存，不在渲染时重算。"]
exceptions: ["实时互动场景可用轻量物理，但需单独定义质量边界。"]
implementation_methods: ["先定破坏触发帧与关键碎片轨迹。", "再设置刚体/约束/碰撞并烘焙。", "导出缓存后逐帧检查穿模。"]
acceptance_criteria: ["缓存帧序列完整。", "关键碎片轨迹符合分镜。", "无未设计穿模。"]
common_failures: ["未烘焙导致每次渲染不同。", "碰撞过敏感导致抖动。"]
source: ["https://docs.blender.org/manual/en/latest/physics/rigid_body/index.html", "https://docs.blender.org/manual/en/latest/physics/baking.html"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x"
related: ["TA-001", "QC-001"]
supersedes: null
---

# 刚体与破坏效果的确定性缓存

## 所属专业领域
12_Visual_Effects_Simulation · 需要可复现结果的物理类效果。

## 核心原理
物理模拟给出「可信」，分镜给出「可读」。专业流程先用物理生成候选，再用约束/关键帧把关键碎片引导到叙事需要的位置，最后烘焙成缓存。

## 解决什么问题
- 每次渲染碎片位置不同。
- 破坏镜头有物理但不可读。
- 碎片穿过主体或地面。

## 专业制作方法
1. 标记触发帧、主体安全区、关键碎片目标位置。
2. 设置刚体类型、质量、摩擦、碰撞边距。
3. 用约束或动画引导关键碎片。
4. 烘焙缓存；导出前检查帧数与命名。
5. 逐帧抽检穿模；问题帧回到第 2 步。

## 视觉效果标准
关键碎片可读；主体安全区无穿模；缓存可重复播放。

## 技术实现方法
Blender：Rigid Body World → Constraint → Bake → Alembic 导出。
Three.js：读取缓存位置，逐帧设置对象变换；不在浏览器重算刚体。

## Blender / Three.js / Remotion 实现示例

```python
# 烘焙前检查帧范围与场景设置一致
scene.frame_start, scene.frame_end = 0, 149
bpy.ops.ptcache.bake_all(bake=True)
```

## 常见失败案例
- **现象**：渲染结果每次不同。根因：未烘焙或使用实时求解。修正：烘焙并归档缓存。
- **现象**：碎片抖动。根因：碰撞边距过小/质量差异过大。修正：调边距并按材质设质量。

## Agent 执行规范
先写触发帧与安全区表，再写物理参数。物理参数是项目设定，不得写成行业定律。交付必须附缓存路径。

## 验收标准
- [ ] 缓存路径与帧范围记录
- [ ] 关键碎片轨迹可核对
- [ ] 安全区无穿模
- [ ] 重复播放一致

## 参考来源
- Blender Manual · Rigid Body / Baking（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
