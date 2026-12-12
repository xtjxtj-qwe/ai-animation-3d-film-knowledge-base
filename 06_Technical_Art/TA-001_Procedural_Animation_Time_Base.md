---
id: "TA-001"
title: "程序化动画的时间基准与确定性"
category: "06_Technical_Art"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 evaluateFrame(f) 纯函数、seeded RNG、第 60 帧双渲染逐像素一致。"
  - "未验证：长片累积误差、GPU 粒子确定性、跨设备一致性。"
applicable_tools: 
  - "Three.js 0.160.1"
  - "Node 22.23.4"
  - "Remotion 4.x（范围未验证）"
applicable_scenarios: 
  - "离线逐帧渲染"
  - "可复现程序化动画"
principles: 
  - "帧号是唯一时间源。"
  - "状态由纯函数求值，禁止累积。"
exceptions: 
  - "实时交互可用 Clock，但离线交付须切换为帧号求值并注明。"
implementation_methods: 
  - "evaluateFrame(f) 返回完整状态。"
  - "固定 seed，禁止 Date.now 驱动动画。"
acceptance_criteria: 
  - "同帧两次渲染像素差为 0。"
  - "源码可执行部分无随机源。"
common_failures: 
  - "累积状态导致重渲染不一致。"
  - "Math.random 未固定 seed。"
source: 
  - "https://threejs.org/docs/#api/en/core/Clock"
  - "https://www.remotion.dev/docs/"
  - "https://docs.blender.org/manual/en/latest/animation/drivers/index.html"
last_reviewed: "2026-12-12"
verification: "TC-001 determinism.json + frames/frame-0060-a/b.png"
tech_version: "Three.js 0.160.1 / Node 22.23.4"
related: 
  - "AP-001"
  - "MG-001"
  - "QC-002"
supersedes: null
---

# 程序化动画的时间基准与确定性

程序化动画必须把「时间」作为唯一输入源，保证任意时间点可直接求值、重复渲染结果一致。时间基准混乱是画面抖动、渲染不一致、音画不同步的主要技术根因。

## 所属专业领域

06_Technical_Art · 支撑 01_Animation_Principles 的落地，是 Three.js / Remotion 动画实现的基础约束。

## 核心原理

1. **纯函数原则**：对象状态 = f(时间)，不依赖上一帧状态。任意帧跳转（seek）应得到相同结果。
2. **固定帧率基准**：以 24fps 为设计基准，所有时长用帧数表达再换算为秒，避免浮点秒数漂移。
3. **时间归一化**：把当前帧映射到局部时间 t ∈ [0,1]，所有缓动函数只接受 t，与全局帧号解耦。
4. **确定性随机**：需要随机效果时使用带 seed 的伪随机函数，禁止 `Math.random()` 直接进入可渲染路径。
5. **渲染与预览同源**：预览与最终渲染走同一套求值函数，禁止"预览用简化版、渲染用完整版"。

## 解决什么问题

- 同一帧多次渲染结果不同（随机源未固定）。
- 改变帧率后动画速度变化，时长失控。
- 跳转到任意帧时状态错误（依赖累积状态）。
- 音画不同步（时间基准来自 wall clock 而非帧号）。

## 专业制作方法

1. 定义全局 FPS 常量，所有时长以帧为单位。
2. 为每个动画元素声明 `[startFrame, endFrame]` 与缓动函数。
3. 求值函数只接受 `frame` 参数，返回完整状态；禁止内部累加。
4. 需要随机时实现 seeded RNG（如 mulberry32），seed 作为常量写入条目。
5. 预览与渲染共用同一求值函数；调试时打印指定帧的状态核对。
6. 交付前做「确定性测试」：渲染第 N 帧两次，比对结果一致。
7. 音画同步用帧号对齐音频时间戳，而非真实时间计时器。

## 视觉效果标准

- 任意帧两次求值结果完全一致（位置/旋转/颜色误差 = 0）。
- 帧率从 24 切到 30，动作总帧数按比例换算，视觉时长误差 ≤ 1 帧。
- 随机元素可复现：同 seed 同帧号结果一致。
- 跳转帧后画面无状态残留（如速度累积未清零）。
- 音画同步误差 ≤ 1 帧（约 42ms @24fps）。

## 技术实现方法

- Three.js：使用 `Clock` 或基于帧号计算 `elapsed`，但渲染必须基于显式 `frame` 求值；`useFrame` 中避免 `+=` 累积。
- Remotion：`useCurrentFrame()` 是唯一时间源，所有插值用 `interpolate(frame, ...)`, 天然满足确定性。
- Blender：关键帧 + 驱动器（Driver）表达程序化关系；驱动器表达式不得引用帧间累积状态。

## Blender / Three.js / Remotion 实现示例

Remotion（确定性求值 + seeded RNG）：

```tsx
import { useCurrentFrame, interpolate, Easing } from "remotion";

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42); // 固定 seed
const frame = useCurrentFrame();
const x = interpolate(frame, [0, 24], [0, 500], {
  easing: Easing.bezier(0.42, 0, 0.58, 1),
  extrapolateRight: "clamp",
});
const offset = rand() * 20; // 同 seed 同结果
```

Three.js（显式帧号，避免累积）：

```js
const FPS = 24;
function evaluateFrame(frame) {
  const t = frame / FPS;
  // 纯函数：只依赖 frame，不读上一帧状态
  return {
    x: Math.sin(t * Math.PI * 2) * 2,
    rotation: (frame / 24) * Math.PI * 2,
  };
}
// 渲染循环：用累积时间推进帧号，对象状态每帧由 evaluateFrame 重算
let frame = 0;
renderer.setAnimationLoop(() => {
  frame = (frame + 1) % 240;
  const s = evaluateFrame(frame);
  mesh.position.x = s.x;
  mesh.rotation.z = s.rotation;
  renderer.render(scene, camera);
});
```

## 优秀参考案例

- Three.js Docs · Clock — https://threejs.org/docs/#api/en/core/Clock
- Remotion Docs — https://www.remotion.dev/docs/
- Blender Manual · Drivers — https://docs.blender.org/manual/en/latest/animation/drivers/index.html

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 使用 `Math.random()` 直接渲染 | 每次渲染结果不同 | seeded RNG + 固定 seed |
| 每帧 `+=` 累积位置 | 跳转帧后状态错误、漂移 | 由 frame 直接求值 |
| 用 `Date.now()` 作动画时间 | 渲染帧不一致、音画不同步 | 用帧号/统一时间源 |
| 预览与渲染两套代码 | 交付画面与预览不符 | 共用求值函数 |
| 硬编码秒数 | 改帧率后时长漂移 | 帧数表达 + 换算 |

## Agent 执行规范

1. 所有程序化动画必须声明 FPS 与帧数时间轴。
2. 状态求值必须是纯函数，接受 frame 参数。
3. 禁止在可渲染路径使用无 seed 的随机数。
4. 预览与渲染共用同一函数，不得分叉。
5. 交付前做确定性测试（同帧两次渲染一致）并报告。
6. 代码运行成功不等于视觉正确；必须对照 AP-001 的 Timing/Spacing 标准。

## 质量检查标准

- [ ] FPS 与帧数时间轴已声明
- [ ] 状态求值函数为纯函数
- [ ] 随机元素有固定 seed
- [ ] 同帧两次求值结果一致
- [ ] 跳转帧无状态残留
- [ ] 预览与渲染使用同一函数
- [ ] 音画同步误差 ≤ 1 帧

## 参考来源

- Three.js Docs · Clock — https://threejs.org/docs/#api/en/core/Clock （访问 2026-12-12）
- Remotion Docs — https://www.remotion.dev/docs/ （访问 2026-12-12）
- Blender Manual · Drivers — https://docs.blender.org/manual/en/latest/animation/drivers/index.html （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
