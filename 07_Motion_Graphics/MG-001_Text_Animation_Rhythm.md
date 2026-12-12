---
id: "MG-001"
title: "文字动画的节奏与可读性"
category: "07_Motion_Graphics"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 标题入场 10f/停留 24f/退场 6f、位移 18px 与静音可读。"
  - "未验证：多语言排版、长段落阅读、强节奏音乐同步。"
applicable_tools: 
  - "Remotion 4.x（范围未验证）"
  - "GSAP 3.x（范围未验证）"
  - "HTML overlay"
applicable_scenarios: 
  - "短标题卡片"
  - "简单字幕动画"
principles: 
  - "阅读时间优先于动画美感。"
  - "入场快、停留稳、退场快。"
exceptions: 
  - "强节奏歌词字幕可缩短停留，但须做静音阅读测试并记录理由。"
implementation_methods: 
  - "先算停留帧数 max(24,字数×2)。"
  - "再设入场/退场常量表。"
acceptance_criteria: 
  - "停留帧数达标。"
  - "任意暂停帧文字可读。"
common_failures: 
  - "退场慢于入场。"
  - "位移超过字高 30% 打断阅读。"
source: 
  - "https://www.remotion.dev/docs/"
  - "https://gsap.com/docs/"
last_reviewed: "2026-12-12"
verification: "TC-001 text-timing.md + qc-threshold-report.json（TH-014~016）"
tech_version: "HTML overlay / Three.js 0.160.1"
related: 
  - "AP-001"
  - "VD-001"
  - "TA-001"
  - "QC-002"
supersedes: null
---

# 文字动画的节奏与可读性

文字动画服务于阅读：让信息按语义顺序出现、停留足够阅读时间、退场不打断理解。动态图形中最常见的失败是"动得好看但读不完"。

## 所属专业领域

07_Motion_Graphics · 依赖 01_Animation_Principles（Timing）、03_Visual_Design（层级）、06_Technical_Art（确定性时间基准）。

## 核心原理

1. **阅读时间优先于动画美感**：每个信息单元停留帧数 ≥ 字数 × 2 帧（中文经验值），短句不少于 24 帧（1 秒）。
2. **逐层出现**：标题 → 副标题 → 正文，按语义分组，不同时涌入。
3. **入场快、停留稳、退场快**：入场 8-12 帧，停留按阅读时间，退场 6-10 帧；退场不应慢于入场。
4. **运动幅度克制**：位移 ≤ 字高的 30%，旋转 ≤ 3°，透明度 0→1；大幅度运动破坏可读性。
5. **声音卡点对齐**：重音/节拍点与文字出现帧对齐，误差 ≤ 1 帧（TA-001 确定性时间基准）。

## 解决什么问题

- 文字一闪而过，观众读不完。
- 多层文字同时出现，互相干扰。
- 文字动画与音乐/旁白错位。
- 逐处硬编码时序，风格不一致。

## 专业制作方法

1. 拆分文案为信息单元，标注优先级（主标题/副标题/正文）。
2. 为每个单元计算停留帧数：`max(24, 字数 × 2)`。
3. 设定分组入场间隔：同组元素间隔 2-4 帧（错帧），不同组间隔 ≥ 8 帧。
4. 选择入场/退场曲线：缓出（ease-out）入场、缓入缓出退场；禁止 linear。
5. 限制位移/旋转幅度；用透明度与轻微位移组合代替大幅运动。
6. 与音轨对齐：读取节拍时间点（帧号），把入场帧吸附到最近节拍。
7. 做「静音阅读测试」：静音播放能否读完所有文字；做「2 秒暂停测试」：任意暂停画面文字可读。

## 视觉效果标准

- 每个信息单元停留帧数 ≥ `max(24, 字数 × 2)`。
- 入场 8-12 帧、退场 6-10 帧。
- 同组错帧 2-4 帧；不同组间隔 ≥ 8 帧。
- 位移 ≤ 字高 30%，旋转 ≤ 3°。
- 任意暂停帧文字完整可读（无半透明不可辨状态）。
- 与节拍对齐误差 ≤ 1 帧。
- 静音阅读测试通过。

## 技术实现方法

- Remotion：用 `interpolate(frame, [start, start+duration], [0,1], { easing })` 分别控制 opacity/translateY；所有时长用帧数常量表。
- GSAP：用 timeline 的 position 参数控制错帧；`gsap.set` 初始化避免残留。
- 时间基准统一走 TA-001：禁止 `Date.now()` 与无 seed 随机。

## Blender / Three.js / Remotion 实现示例

Remotion：

```tsx
import { useCurrentFrame, interpolate, Easing } from "remotion";

const TIMING = { in: 10, hold: 48, out: 8, stagger: 3 };

function AnimatedLine({ text, start }: { text: string; start: number }) {
  const frame = useCurrentFrame();
  const opacity = interpolate(
    frame,
    [start, start + TIMING.in, start + TIMING.in + TIMING.hold, start + TIMING.in + TIMING.hold + TIMING.out],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const translateY = interpolate(frame, [start, start + TIMING.in], [18, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  return <div style={{ opacity, transform: `translateY(${translateY}px)` }}>{text}</div>;
}
```

GSAP（错帧）：

```js
const tl = gsap.timeline();
tl.from(".title", { y: 18, opacity: 0, duration: 10 / 24, ease: "power2.out" })
  .from(".subtitle", { y: 14, opacity: 0, duration: 10 / 24, ease: "power2.out" }, 3 / 24);
```

## 优秀参考案例

- Remotion Docs — https://www.remotion.dev/docs/
- GSAP Docs — https://gsap.com/docs/

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 停留帧数按动画好看设定 | 观众读不完 | 按字数计算最少停留帧数 |
| 所有文字同时出现 | 层级消失、干扰 | 分组 + 错帧 2-4 帧 |
| 位移超过字高 50% | 阅读被运动打断 | 位移 ≤ 30% 字高 |
| 退场比入场还慢 | 节奏拖沓、下一镜被占 | 退场 6-10 帧 |
| 用真实时间计时器 | 渲染与预览不一致 | 用帧号（TA-001） |

## Agent 执行规范

1. 先输出文案分组与每组的停留帧数计算表，再写代码。
2. 所有时序用帧数常量表，禁止散落硬编码。
3. 入场/退场必须使用缓动，禁止 linear。
4. 任意暂停帧文字须可读；交付前做静音阅读测试。
5. 有音轨时必须对齐节拍，误差 ≤ 1 帧。
6. 不得仅凭动画运行成功判定合格。

## 质量检查标准

- [ ] 停留帧数 ≥ max(24, 字数×2)
- [ ] 入场 8-12 帧、退场 6-10 帧
- [ ] 同组错帧 2-4 帧、不同组间隔 ≥ 8 帧
- [ ] 位移/旋转幅度在限制内
- [ ] 暂停帧可读
- [ ] 节拍对齐误差 ≤ 1 帧
- [ ] 静音阅读测试通过

## 参考来源

- Remotion Docs — https://www.remotion.dev/docs/ （访问 2026-12-12）
- GSAP Docs — https://gsap.com/docs/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
