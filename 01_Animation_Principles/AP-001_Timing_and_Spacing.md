---
id: "AP-001"
title: "Timing 与 Spacing"
category: "01_Animation_Principles"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 单球体下落段 0-24f 位移单调、过冲 6%、附属延迟 2 帧。"
  - "未验证：角色表演、复杂运动链、长片连续性与电影级重量感。"
applicable_tools: 
  - "Blender 4.x（范围未验证）"
  - "Three.js 0.160.1"
  - "GSAP 3.x（范围未验证）"
applicable_scenarios: 
  - "程序化简单物体动画"
  - "短时长弹跳/强调动作"
principles: 
  - "Timing 决定动作时长，Spacing 决定逐帧移动量。"
  - "有机运动需缓动区与错帧。"
exceptions: 
  - "风格化定格动画可刻意匀速，须在方案说明中写明创作意图。"
implementation_methods: 
  - "先输出 beat 表与逐段帧数。"
  - "再调缓动曲线并检查中间帧位移表。"
acceptance_criteria: 
  - "中间帧位移单调变化。"
  - "过冲与错帧在方案声明范围内。"
common_failures: 
  - "全程线性插值导致僵硬（见 FC-001）。"
  - "关键姿态停留不足导致不可读。"
source: 
  - "https://studio.blender.org/training/"
  - "https://docs.blender.org/manual/en/latest/animation/keyframes/introduction.html"
  - "https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/"
last_reviewed: "2026-12-12"
verification: "TC-001 成片 + motion-table.csv + qc-threshold-report.json（TH-003~005）"
tech_version: "Three.js 0.160.1 / Node 22.23.4"
related: 
  - "CINE-001"
  - "FC-001"
  - "QC-002"
supersedes: null
---

# Timing 与 Spacing

Timing（时间）决定动作**多长**，Spacing（间距）决定动作过程中**每一帧移动多少**。二者共同决定运动是否可信——不是为了"流畅"，而是为了传达重量、意图、情绪。

## 所属专业领域

01_Animation_Principles · 动画运动基础。所有角色、物体、相机动画的上层约束。

## 核心原理

1. **Timing = 关键姿态之间的帧数**。帧数少 → 快、突然、有力；帧数多 → 慢、沉重、犹豫。
2. **Spacing = 中间帧的空间分布**。间距由小变大 = 加速；由大变小 = 减速；恒定 = 机械匀速。
3. **有机运动几乎都有 Slow-in / Slow-out**。物理上来自力与阻力；视觉上让观众看清起止姿态，强调动作端点。
4. **Timing 表达重量**。同一动作，重物起步慢、停止也慢，且制动时会 overshoot（过冲）再回弹；轻物可瞬时起停。
5. **Spacing 曲线是情绪曲线**。线性 = 机械/焦虑；强缓动 = 从容/沉重；非对称缓动（快出慢入）= 果断。

## 解决什么问题

- 动画"看起来像代码插值"：所有段落匀速、没有重心。
- 动作过快看不清、过慢拖沓：缺乏以帧为单位的时长设计。
- 重量感缺失：轻物体和重物体用同一套缓动。
- 多个部位同步起停：缺少错帧（overlap），显得僵硬。

## 专业制作方法

1. **先定动作节拍（beat）**，不要先调曲线。写出动作列表：预备 → 发力 → 主体运动 → 到位 → 回弹/跟随。
2. **为每个 beat 指定帧数**（24fps 基准）：
   - 小幅度强调动作：4-8 帧
   - 常规手势/转头：8-16 帧
   - 大幅度、带重量的动作：16-32+ 帧
   - 预备动作：主行动的 25%-40%（主行动 12 帧 → 预备 3-5 帧）
3. **先摆极端姿态（extreme poses）**，再摆中间关键姿态（breakdown），最后补 inbetweens。
4. **调整 spacing 分布**：在 Graph Editor / 缓动曲线中，让起点与终点切线平缓，中段陡峭；检查中间帧位移是否单调变化。
5. **加过冲与回弹**：到位后超出目标 3%-8% 距离，再用 2-4 帧回弹到目标。
6. **错帧（stagger）**：主体先动，附属部分（头发、衣摆、手、相机抖动）延迟 1-4 帧。
7. **逐帧回放（flip book / playblast）**检查，不看静帧。至少正放、倒放各一次。
8. **倒放测试**：倒放仍觉得自然才说明 spacing 合理（重力方向除外）。

## 视觉效果标准

- 有机运动：首末各至少 2-3 帧的缓动区；中间帧位移呈单调增或单调减，**不得**出现忽大忽小的跳变。
- 位移比例：以 12 帧动作、总位移 100px 为例，逐帧位移近似 1,2,3,5,7,9,11,12,12,11,9,6,5,4,3,2,1（示意分布，非固定公式）。
- 过冲：3%-8% 位移量，回弹时长 ≤ 主行动时长的 25%。
- 重量区分：重物起步与制动缓动区比轻物长 1.5-3 倍；轻物可无过冲。
- 错帧：附属部分相对主体延迟 1-4 帧；延迟超过 6 帧会被读作"脱节"。
- 可读性：关键姿态在 24fps 下至少停留 2 帧（约 83ms），否则观众无法辨识。

## 技术实现方法

通用做法：把运动拆成「关键姿态时间点 + 缓动函数」。缓动函数控制归一化时间 t ∈ [0,1] 到归一化位移 s ∈ [0,1] 的映射：

- 缓出（slow-out，减速）：`s = 1 - (1-t)^n`
- 缓入（slow-in，加速）：`s = t^n`
- 缓入缓出：`s = t<0.5 ? 2t^n : 1 - 2(1-t)^n`（n≈2-3）
- 非对称：`s = t^3 / (t^3 + (1-t)^3)` 或使用 cubic-bezier(0.2, 0.9, 0.3, 1)

关键原则：**不同部位用不同缓动曲线与起始帧**，避免整体同步。

## Blender / Three.js / Remotion 实现示例

Blender Python（关键帧插值与过冲）：

```python
import bpy
obj = bpy.data.objects["Cube"]
obj.location = (0, 0, 0); obj.keyframe_insert("location", frame=1)   # 起点
obj.location = (5, 0, 0); obj.keyframe_insert("location", frame=13)  # 终点：12 帧完成

# Graph Editor: 将插值改为 Bezier，手柄自动箝位，得到 slow-in/slow-out
for fc in obj.animation_data.action.fcurves:
    for kp in fc.keyframe_points:
        kp.interpolation = 'BEZIER'
        kp.handle_left_type = 'AUTO_CLAMPED'
        kp.handle_right_type = 'AUTO_CLAMPED'

# 过冲：15 帧到 105%，20 帧回到 100%
obj.location = (5.25, 0, 0); obj.keyframe_insert("location", frame=15)
obj.location = (5.0, 0, 0);  obj.keyframe_insert("location", frame=20)
```

Three.js + GSAP（帧长转秒，错帧）：

```js
const FPS = 24;
const toSec = (frames) => frames / FPS;

gsap.to(mesh.position, {
  x: 5,
  duration: toSec(12),
  ease: "power2.inOut",        // 有机运动缓入缓出
  delay: toSec(4),             // 预备动作 4 帧
});
gsap.to(accessory.rotation, {  // 附属部分错帧 2 帧
  z: 0.3,
  duration: toSec(10),
  ease: "power3.out",
  delay: toSec(6),
});
```

Remotion（用 interpolate + 自定义 easing，帧单位天然对齐）：

```tsx
import { interpolate, Easing } from "remotion";
const frame = useCurrentFrame();
const x = interpolate(frame, [0, 12], [0, 500], {
  easing: Easing.bezier(0.42, 0, 0.58, 1),
  extrapolateRight: "clamp",
});
const rotation = interpolate(frame, [2, 14], [0, 18], {
  easing: Easing.out(Easing.cubic), // 错帧 + 缓出
});
```

## 优秀参考案例

- Blender Studio 动画训练课程中的角色动作示范：强调 extreme pose 先行、spacing 后调。https://studio.blender.org/training/
- 传统动画十二原则中 Timing and Spacing 章节（Andreas Deja 讲解）：区分匀速机械运动与有机缓动。https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/

## 常见错误

| 错误 | 后果 | 正确做法 |
|------|------|----------|
| 全程 linear 插值 | 机械、无重量、像 UI 动画 | 有机运动用缓入缓出；机械运动才用 linear |
| 所有部位同时起止 | 僵硬、无生命感 | 附属部分延迟 1-4 帧 |
| 用 shorten duration 解决"太快" | 动作失去节奏层次 | 先分 beat，再逐段设帧数 |
| 过冲幅度过大（>15%） | 显得弹跳、失控 | 3%-8%，回弹 ≤ 主行动 25% |
| 只看静帧判断 | 漏掉中间帧抖动与速度突变 | playblast 逐帧 + 倒放检查 |
| 关键姿态不足 2 帧 | 观众看不清动作端点 | 停留至少 2 帧 |

## Agent 执行规范

1. 任何动画任务先输出 beat 表与逐段帧数，再写代码。
2. 默认 24fps；如项目使用其他帧率，先换算再设计帧数。
3. 禁止对有机运动使用 linear 插值；机械运动需用户明确要求才使用。
4. 每个可动主体至少设置一组缓动 + 一组附属错帧，除非极小幅度动作。
5. 交付前必须说明如何验证了 spacing（逐帧/倒放/曲线检查），不得仅报告"代码运行成功"。
6. 无法实际渲染时，须提供可检查的中间帧位移表或缓动曲线参数，并标注尚未视觉验证。

## 质量检查标准

- [ ] beat 表存在，每段有明确帧数
- [ ] 关键姿态停留 ≥ 2 帧
- [ ] 有机运动首末有缓动区；中间帧位移单调变化
- [ ] 过冲在 3%-8%，回弹时长合规
- [ ] 附属部分错帧 1-4 帧
- [ ] 正放与倒放检查完成
- [ ] 记录验证方式与是否实际渲染；未渲染则标注待视觉验证

## 参考来源

- Blender Studio Training — https://studio.blender.org/training/ （访问 2026-12-12）
- Blender Manual · Keyframes — https://docs.blender.org/manual/en/latest/animation/keyframes/introduction.html （访问 2026-12-12）
- Animation Mentor · The 12 Principles of Animation — https://www.animationmentor.com/news/the-12-principles-of-animation-by-andreas-degaetano/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源交叉核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
