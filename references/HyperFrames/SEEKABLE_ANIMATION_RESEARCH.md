# Seekable Animation 研究与机械动画实现规范

> 证据标记：`[OFFICIAL]` / `[SOURCE]` / `[DERIVED]` / `[PROPOSED]` / `[UNVERIFIED]`。
> 核心问题：任意帧能否脱离播放历史被直接、重复、乱序地正确求出。

## 1. 什么是可定位动画

`[OFFICIAL]` HyperFrames 定义："rendering never plays your video. It asks for one frame at a time"，"the answer to 'what does frame 90 look like?' depends on exactly one thing that changes: the number 90"。

`[OFFICIAL]` 时间由整数运算得到：`time = floor(frame) / fps`；真实时间从不参与。frame adapter 收到 `seekFrame(frame)`，把所有动画、DOM 变更、canvas 绘制移到该确切时刻。

`[DERIVED]` 因此"可定位"的数学定义是：存在函数 `F(frame_index, fps, config) → state`，满足
- **纯函数性**：相同输入必得相同输出，与调用时刻、调用次数无关；
- **无历史性**：`F(n)` 不依赖 `F(n-1)`、`F(n+1)` 或任何累计量；
- **全序无关性**：任意访问排列的结果等于顺序访问；
- **有限性与确定性结束**：帧数有限、每帧异步工作在捕获前完成。

## 2. 为什么不能依赖上一帧累计状态

`[OFFICIAL]` 官方确定性原则明确禁止：wall clock（`Date.now`、`requestAnimationFrame`、系统计时器）、无种子随机、渲染中 fetch、可变输出尺寸、无限时长。理由：渲染是乱序/并行分块的（连续 chunk 或 `HF_DE_PARALLEL_STREAM=true` 时 round-robin），worker 数量、chunk 边界、seek 顺序都不应改变像素。

`[DERIVED]` 累计状态的失效机制：
- 若 `state_n = state_{n-1} + Δ`，随机访问 n 时无法构造 `state_{n-1}`；
- 若用真实 `delta time`，慢机器/预览帧率波动会改变积分结果；
- 若用 `delta` 但某帧被跳过，机构相位永久偏移；
- 若状态来自"上一次画到哪里"，反向 seek 与重复 seek 都不可复现。

`[DERIVED]` 机械动画尤其危险：日内瓦槽轮的 index/dwell 是相位的函数；一旦用累计角积分，停歇阶段可能漂移，输出件在应静止时转动，属于物理错误而非画面瑕疵。

## 3. 为什么直接指定时间/帧号更适合自动化渲染

`[OFFICIAL]` 好处：慢机器不会丢帧；CI 与自动编辑可信任；预览可能卡顿但渲染仍然正确（"a composition that stutters in preview still renders perfectly"）。

`[DERIVED]` 对自动化 QA 的价值：任意帧可单独重算 → 可做重复帧一致性、随机帧访问、并行渲染、失败帧单独重渲染、逐帧对比回归。播放式动画只能"再看一遍"，不能证明确定性。

## 4. 各技术如何实现 Seekable Animation

### 4.1 GSAP
`[OFFICIAL]` 用 `gsap.timeline({ paused: true })`，tween 建完后 `window.__timelines["<data-composition-id>"] = tl`；渲染器 seek，不播放。建议显式 tween 位置，端点都重要时用 `fromTo()`（在反向/随机 seek 后仍可靠）；动 transform/opacity，避免反复动 layout 属性；不要 `repeat: -1`。

### 4.2 CSS / WAAPI
`[OFFICIAL]` HyperFrames runtime 已对 CSS、Web Animations 做 seek 驱动。`[DERIVED]` 正确做法是把动画表示为"时间 → 属性值"的映射（keyframes + 显式 duration + fill），由宿主设置当前时间；错误做法是用 CSS transition 依赖真实时间或用 `animation-delay` 叠加墙钟。

### 4.3 Three.js
`[OFFICIAL]` 官方支持 Three.js seek；`@hyperframes/core` 含 frame adapter helper，`@hyperframes/engine` 可捕获。另有 path-tracing 3D 示例含 raster preview + path-traced export。`[DERIVED]` 机械场景的正确分层：运动学模块算状态 → 设置 Object3D 的 position/quaternion → 渲染；不要在 render loop 里用 `clock.getDelta()` 推进机构。

### 4.4 自定义 frame adapter
`[OFFICIAL]` 官方接口（v0 experimental，v1 前可能变更）：

```ts
type FrameAdapter = {
  id: string;
  init?: (context: FrameAdapterContext) => Promise<void> | void;
  getDurationFrames: () => number;
  seekFrame: (frame: number) => Promise<void> | void;
  destroy?: () => Promise<void> | void;
};
```

契约：有限非负帧数；支持前向、后向、随机 seek；同帧同状态；无墙钟/无种子随机；异步工作在捕获前完成；`destroy()` 释放资源。生命周期 `init → seekFrame* → destroy`。`@hyperframes/core` 提供 `createGSAPFrameAdapter({ id, fps, timeline })` helper。

### 4.5 随机跳帧处理
`[OFFICIAL]` 每次 seek 都是绝对定位；`Math.random()`/`crypto.getRandomValues()` 在每次 seek 时按帧时间用 mulberry32 重播种；字体/颜色/缩放 pin；截图模式整块栅格重绘使像素与历史无关。

### 4.6 相同帧重复渲染一致
`[OFFICIAL]` 跨机器仍需 Docker 固定 Chromium、字体、FFmpeg；motion blur 与"tween 首次渲染才解析随机值"是官方列出的例外。截图模式的帧独立性有逐像素浏览器测试，但 BeginFrame、虚拟时钟、worker、adapter、编码不在该测试覆盖内。

## 5. 容易造成状态不确定的动画方式

| 方式 | 风险 | 依据 |
|---|---|---|
| `Date.now()` / `performance.now()` / `requestAnimationFrame` 驱动内容 | 读真实时间，乱序结果不同 | `[OFFICIAL]` 禁止项 |
| `setTimeout` / `setInterval` | 渲染期间回调落在任意帧或不触发 | `[OFFICIAL]` lint `timer_in_composition` |
| 无种子 `Math.random()` | 每次渲染不同 | `[OFFICIAL]` lint `non_deterministic_code` |
| 渲染中 `fetch` / 远程资源 | 到达时间不确定、跨机失效 | `[OFFICIAL]` 禁止项 |
| `repeat: -1` | 无有限终点 | `[OFFICIAL]` lint `gsap_infinite_repeat` |
| 增量积分 `state += delta` | 依赖上一帧与播放速度 | `[DERIVED]` |
| 摄像机运动写入机械部件 | 把镜头当机械运动 | `[DERIVED]` 本项目禁令 |
| CSS `transition` / 隐式 layout 动画 | 由浏览器真实时间推进 | `[DERIVED]` |
| Motion blur / 懒解析随机 tween | 官方明确例外 | `[OFFICIAL]` |

## 6. 机械动画 Seekable 实现规范（本阶段采用）

`[PROPOSED]` 统一接口：

```
evaluate_frame(frame_index, fps, animation_config) -> {
  frame_index, time_s,
  mechanism: { input_state, parts: {part_id: {position_m, rotation_rad}},
               motion_parameters, phase, evidence_level },
  camera: {position_m, look_at_m, fov_deg, enabled},   # 与 mechanism 分离
  determinism: {history_free: true, random_free: true, wall_clock_free: true}
}
```

硬性规范：
1. **绝对求值**：`theta = theta0 + omega * (frame_index / fps)`；机构状态由 `sample(theta)` 纯函数给出，禁止 `theta += dtheta`。
2. **复用优先**：直接调用已验证模块（本阶段选 `experiments/MechanicalGenevaDrive01/reusable/geneva_motion.py`，100 PASS 证据）；不复制公式。
3. **部件分类显式**：`moving_parts` / `static_parts` 分开声明；dwell 阶段输出件必须保持静止；BasePlate 等静态件恒为零。
4. **摄像机隔离**：摄像机表单独计算；开启/关闭摄像机不得改变任何机械字段。
5. **证据等级**：每个数值附 `VERIFIED` / `DERIVED` / `APPROXIMATION` / `UNVERIFIED`；运动学本体为 `VERIFIED`（模块已有证据），呈现层为 `APPROXIMATION`。
6. **无随机、无墙钟、无 fetch**：帧数据由 Python 预先生成 JSON；浏览器/渲染端只做 `frame → 查表 → 设置 transform`。
7. **乱序可验证**：接口必须通过对 144 顺序、20 随机、10 重复帧的一致性测试。
8. **失败可见**：不确定的效果（如噪声、阴影抖动）单独记录，不能掩盖机械状态。

`[UNVERIFIED]` 本阶段自研兼容层的浏览器实现未使用官方 HyperFrames runtime；对"HyperFrames官方确定性"的结论仅为研究性推断，不作为本项目的 VERIFIED 能力。

## 7. 官方来源

- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/determinism.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/concepts/frame-adapters.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/gsap-animation.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/guides/hyperframes-vs-remotion.mdx
- https://raw.githubusercontent.com/heygen-com/hyperframes/main/docs/help.mdx
