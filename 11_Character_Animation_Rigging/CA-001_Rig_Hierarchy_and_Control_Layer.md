---
id: "CA-001"
title: "角色绑定层级与控制层设计"
category: "11_Character_Animation_Rigging"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Armatures 官方文档结构（骨骼链、蒙皮、姿态、约束）与 Three.js SkinnedMesh 文档。"
  - "未验证：生产级角色绑定、权重修整、跨引擎导出一致性。"
applicable_tools: ["Blender 4.x", "Three.js r160+ SkinnedMesh", "glTF 2.0 导出链路"]
applicable_scenarios: ["程序化角色", "可复用角色动作库", "Web 实时角色展示"]
principles: ["形变骨骼负责变形，控制骨骼负责操作，二者分层。", "FK/IK 按肢体任务选择，不混用同一层级。"]
exceptions: ["极简角色可不做控制层，直接用形变骨骼，但须说明动画复杂度上限。"]
implementation_methods: ["先画骨骼层级图并标记 FK/IK 段。", "再建控制骨骼与约束，最后做蒙皮权重。", "导出前冻结形变链并测试极限姿态。"]
acceptance_criteria: ["极限姿态无穿插、翻转或体积塌陷。", "控制器命名与骨骼集合一致，可由脚本遍历。"]
common_failures: ["控制骨直接参与形变导致权重污染。", "IK 链缺少极向目标造成膝关节翻转。"]
source: ["https://docs.blender.org/manual/en/latest/animation/armatures/index.html", "https://threejs.org/docs/#api/en/objects/SkinnedMesh"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 结构逻辑自检；未做项目验证"
tech_version: "Blender 4.x / Three.js r160+"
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
Three.js：从 glTF 读取 `SkinnedMesh` 与 `Skeleton`，只播放 clips，不在运行时重算绑定。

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
- **现象**：导出后脚部抖动。根因：IK 控制器未烘焙进动作。修正：导出前 bake action 到形变骨。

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
