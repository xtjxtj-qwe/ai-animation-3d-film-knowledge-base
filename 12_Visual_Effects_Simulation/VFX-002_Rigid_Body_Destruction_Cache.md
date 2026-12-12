---
id: "VFX-002"
title: "刚体与破坏效果的确定性缓存"
category: "12_Visual_Effects_Simulation"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender 4.5 LTS `Rigid Body World ‣ Cache` 官方选项（Bake / Delete Bake / Calculate to Frame / Current Cache to Bake / Bake All Dynamics）；glTF 2.0 导出仅支持 transform/pose bone/shape key 动画，physics 动画会被忽略。"
  - "未验证：真实破坏镜头、Alembic 缓存在 Three.js 中的原生播放、跨工具缓存一致性、艺术化碎片控制。"
applicable_tools: ["Blender 4.5 LTS Rigid Body World", "Alembic（Blender 缓存导出）", "Three.js 逐帧 transform 驱动（有限）"]
applicable_scenarios: ["碎片飞散", "道具碰撞", "可控坍塌"]
principles: ["物理求解负责可信度，艺术定向负责可读性；二者需分层控制。", "交付必须使用烘焙缓存，不在渲染时重算。"]
exceptions: ["实时互动场景可用轻量物理，但需单独定义质量边界。"]
implementation_methods: ["先定破坏触发帧与关键碎片轨迹。", "再设置刚体/约束/碰撞并烘焙。", "导出缓存后逐帧检查穿模。"]
acceptance_criteria: ["缓存帧序列完整。", "关键碎片轨迹符合分镜。", "无未设计穿模。"]
common_failures: ["未烘焙导致每次渲染不同。", "碰撞过敏感导致抖动。"]
source:
  - "https://docs.blender.org/manual/en/4.5/physics/rigid_body/index.html"
  - "https://docs.blender.org/manual/en/4.5/physics/rigid_body/world.html"
  - "https://docs.blender.org/manual/en/4.5/addons/import_export/scene_gltf2.html"
last_reviewed: "2026-12-12"
verification: "Blender 4.5 官方手册核验；未做项目验证"
tech_version: "Blender 4.5 LTS"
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
Blender：`Scene ‣ Rigid Body World ‣ Cache`，设定 Start/End 后执行 `Bake`；约束用 Rigid Body Constraints。官方说明未保存 blend 文件时缓存只在内存中，可能丢失。

**三种缓存不可混为一谈**：
1. Rigid Body Cache：刚体求解的点缓存，作用在 Blender 仿真内部。
2. Alembic：Blender 的网格/对象缓存导出格式，可由缓存系统导出几何/变换；它不是「刚体求解器的运行时状态」。
3. glTF 2.0：只导出 object transform / pose bone / shape key 动画；physics 动画被忽略。

Three.js：核心库不提供 Alembic 原生播放器（本库未发现官方 loader，**待验证**）。可行链路是把烘焙结果转成逐帧 transform（或位置表），在浏览器按帧号设置对象变换，不在浏览器重算刚体。不得把「Blender 烘焙成功」写成「Three.js 已验证播放 Alembic」。

## Blender / Three.js / Remotion 实现示例

```python
# 烘焙前检查帧范围与场景设置一致；UI 路径为 Scene > Rigid Body World > Cache > Bake
scene.frame_start, scene.frame_end = 0, 149
# 具体 operator 名随 Blender 版本变化，使用前须核对当前版本 API
```

**待验证**：真实破坏镜头、Alembic 跨工具缓存一致性、Three.js 侧实际播放方案。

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
