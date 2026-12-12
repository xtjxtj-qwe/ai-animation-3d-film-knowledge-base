---
id: "CA-002"
title: "身体动力学、重心与步态"
category: "11_Character_Animation_Rigging"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：动画原则官方资料关于 Timing/Spacing、重量与跟随的通用描述；步态阶段划分逻辑自检。"
  - "未验证：真实角色表演、不同体型/材质的重量差异、动捕修整。"
applicable_tools: ["Blender 4.x", "Three.js r160+（有限）", "GSAP 3.x（有限）"]
applicable_scenarios: ["角色行走/奔跑循环", "重物搬运动作", "简单角色表演"]
principles: ["动作由重心转移驱动，而非仅移动四肢。", "接触帧、过渡帧、重心高低构成步态节奏。"]
exceptions: ["风格化漂浮角色可弱化重力，但须在方案中说明体重设定。"]
implementation_methods: ["先画重心轨迹与接触帧表。", "再定关键姿态，最后补中间帧。", "用慢放与倒放检查滑步。"]
acceptance_criteria: ["支撑脚在接触段无滑移。", "重心转移与脚步接触同步。", "关键姿态可读。"]
common_failures: ["只动腿不动重心导致滑步。", "所有部位同时起停导致僵硬。"]
source: ["https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/", "https://docs.blender.org/manual/en/latest/animation/armatures/posing/index.html"]
last_reviewed: "2026-12-12"
verification: "来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x / GSAP 3.x"
related: ["CA-001", "AP-001"]
supersedes: null
---

# 身体动力学、重心与步态

## 所属专业领域
11_Character_Animation_Rigging · 与 AP-001 的 Timing/Spacing 直接衔接，但关注角色重心与表演。

## 核心原理
可信动作来自重心（center of mass）的连续转移。脚部接触地面时，身体必须把重量压到支撑脚上；否则会出现「滑步」和「漂浮」。

## 解决什么问题
- 动作看起来像木偶，腿在动但身体没有重量。
- 循环步态接缝处跳变。
- 角色与地面接触缺少冲击反馈。

## 专业制作方法
1. 先写 beat 表：触地 → 压低 → 蹬地 → 摆动 → 触地。
2. 画重心轨迹（前后、左右、上下），标注最低点落在触地帧。
3. 定 4 个关键姿态：接触、下沉、通过、上升。
4. 补中间帧；支撑脚锁定，摆动脚用缓入缓出。
5. 检查循环首尾：第 0 帧与第 N 帧姿态与速度连续。

## 视觉效果标准
脚掌接触段不滑；重心高低可见；动作有明确重量与节奏；倒放仍可读。

## 技术实现方法
Blender：Pose Mode 关键帧 + Graph Editor 调曲线；约束脚部 IK 到地面空物体。
Three.js：用 `AnimationMixer` 播放烘焙 clip；循环用 `LoopRepeat`，接缝处校验首尾帧。
GSAP：只用于轻量程序化次级运动，不替代步态关键帧。

## Blender / Three.js / Remotion 实现示例

```js
// Three.js：确认循环 clip 首尾姿态连续
const clip = THREE.AnimationClip.findClip(clips, "Walk");
mixer.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity).play();
```

## 常见失败案例
- **现象**：角色像在冰上滑。根因：支撑脚未锁定。修正：触地帧固定脚部 IK 目标。
- **现象**：重量感不足。根因：重心没有下沉。修正：在触地后 2-4 帧加入压低。

## Agent 执行规范
先给重心轨迹表，再写关键帧。不得用「走路动画」笼统需求直接生成四肢摆动。风格化设定必须写明体重/重力假设。

## 验收标准
- [ ] 接触帧表存在
- [ ] 支撑脚无滑移
- [ ] 循环首尾连续
- [ ] 慢放与倒放检查通过

## 参考来源
- Animation Mentor · 12 Principles（访问 2026-12-12）
- Blender Manual · Posing（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
