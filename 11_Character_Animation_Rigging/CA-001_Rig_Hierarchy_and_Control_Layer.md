---
id: "CA-001"
title: "角色绑定层级与控制层设计"
category: "11_Character_Animation_Rigging"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender 4.5 LTS Armatures 文档结构；glTF 2.0 导出选项 `Export Deformation Bones only`、`Export skinning data`、`Bake All Objects Animations`、`Animation Mode`；官方文档明确仅支持 object transform / pose bone / shape key 动画，physics/light/material 动画会被忽略。"
  - "未验证：生产级绑定、权重修整、跨引擎导出一致性、IK 约束在 glTF 中的可直接重放性。"
applicable_tools: ["Blender 4.5 LTS", "Three.js SkinnedMesh/Skeleton", "glTF 2.0 导出链路"]
applicable_scenarios: ["程序化角色", "可复用角色动作库", "Web 实时角色展示"]
principles: ["形变骨骼负责变形，控制骨骼负责操作，二者分层。", "FK/IK 按肢体任务选择，不混用同一层级。"]
exceptions: ["极简角色可不做控制层，直接用形变骨骼，但须说明动画复杂度上限。"]
implementation_methods: ["先画骨骼层级图并标记 FK/IK 段。", "再建控制骨骼与约束，最后做蒙皮权重。", "导出前把 IK 结果烘焙为形变骨 action，并测试极限姿态。"]
acceptance_criteria: ["极限姿态无穿插、翻转或体积塌陷。", "控制器命名与骨骼集合一致，可由脚本遍历。"]
common_failures: ["控制骨直接参与形变导致权重污染。", "IK 链缺少极向目标造成膝关节翻转。"]
source:
  - "https://docs.blender.org/manual/en/4.5/animation/armatures/index.html"
  - "https://docs.blender.org/manual/en/4.5/addons/import_export/scene_gltf2.html"
  - "https://threejs.org/docs/#api/en/objects/SkinnedMesh"
last_reviewed: "2026-12-12"
verification: "Blender 4.5 官方手册与 glTF 导出选项核验；未做项目验证"
tech_version: "Blender 4.5 LTS / Three.js（版本见 TECH_BASELINE.md）"
related: ["CA-002", "AP-001"]
supersedes: null
---

# 角色绑定层级与控制层设计

## 所属专业领域
11_Character_Animation_Rigging · 角色动画的底层结构，决定后续动作能否稳定复用。

## 核心原理
形变骨骼（deform bones）只负责把网格带到正确形状；控制骨骼（control bones）只负责给动画师操作。二者解耦，才能同时满足「动画好调」和「渲染稳定」。

## 解决什么问题
- 动画师直接操作形变骨导致误改权重、动作不可复用。
- IK 链无极向目标，关节在极端姿态翻转。
- 导出到 Web 后控制器丢失，动作无法重放。

## 专业制作方法
1. 画层级图：脊柱、四肢、头部、手指分别标记 FK 或 IK。
2. 建立控制骨集合（ bone collection），把形变骨隐藏。
3. 为手脚 IK 设置极向目标（pole target）与角度限制。
4. 蒙皮权重先自动、后手修；重点检查肩、肘、髋、膝。
5. 用 3 个极限姿态（伸展、弯曲、扭转）验证绑定，再导出。

## 视觉效果标准
极限姿态下轮廓连续、体积合理；膝肘不反向；脚掌落地不滑移。

## 技术实现方法
Blender：Armature → Bone Collections → IK Constraint → Armature Deform Parent → Weight Paint。

glTF 2.0 导出（Blender 4.5 LTS 官方选项）：
- `Export Deformation Bones only`：只导出形变骨，控制骨不随文件导出；形变骨动画会被烘焙。
- `Export skinning data` 与 `Bone influences`：官方提示非 4 或 8 的权重影响数在许多查看器中可能显示异常。
- `Animation ‣ Mode`：`Actions (default)`（active action 或 stashed NLA action 才导出）、`Active Actions merged`、`NLA Tracks`、`Scene`。
- `Bake All Objects Animations`：受约束但自身未 keyframe 的对象需要烘焙。
- **能力边界**：glTF 动画只承载 object transform / pose bone / shape key；IK 约束、物理、灯光、材质动画不会作为可运行时求解器导出。要保留 IK 结果，必须在 Blender 中烘焙为形变骨 action。

Three.js：从 glTF 读取 `SkinnedMesh` 与 `Skeleton`，播放 clips；不在运行时重算 Blender 的 IK 约束。

**待验证**：极限姿态与权重修整效果、跨引擎导出一致性、多 armature 场景（`Export all Armature Actions` 官方注明不支持）均需项目证据，不得写成已验证。

## Blender / Three.js / Remotion 实现示例

```python
# Blender：列出形变骨，供导出前核验
rig = bpy.data.objects["HeroRig"]
deform = [b.name for b in rig.data.bones if b.use_deform]
assert "DEF_Spine" in deform and "CTRL_Hand" not in deform
```

Remotion 不参与绑定，只按帧对齐角色动作片段与字幕/镜头节奏。

## 常见失败案例
- **现象**：手臂抬起时肩部塌陷。根因：肩部权重混合过重。修正：锁定肩胛区域权重并增加校正形状键。
- **现象**：导出后 IK 行为丢失或脚部抖动。根因：glTF 不携带 Blender IK 约束，只搬运形变骨动画。修正：在 Blender 内把 IK 结果烘焙为形变骨 action（`Export Deformation Bones only` + `Bake All Objects Animations`），再重放验证。

## Agent 执行规范
先输出层级图与 FK/IK 表，再写绑定代码。不得直接把所有骨骼设为 deform。控制器命名必须可脚本读取。

## 验收标准
- [ ] 层级图与场景骨骼一致
- [ ] 3 个极限姿态通过
- [ ] 控制骨不参与形变
- [ ] glTF 导出后动作可重放

## 参考来源
- Blender Manual · Armatures（访问 2026-12-12）
- Three.js Docs · SkinnedMesh（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
