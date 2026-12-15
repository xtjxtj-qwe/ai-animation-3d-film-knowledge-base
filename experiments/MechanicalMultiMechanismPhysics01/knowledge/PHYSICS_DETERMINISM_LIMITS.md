# 确定性与随机访问：验到了哪一步，没验到什么（Stage 15）

> 代码：`src/runtime/multi_mechanism_physics_runtime.js`（`hashObservation`、`snapshot/restore`、`gotoFrame`）
> 数据：`validation/determinism.json`、`validation/nominal_trace.json`、`tests/browser_test_results.json`

## 1. 状态哈希包含什么

每输出帧计算一个 FNV-1a 32 位哈希，输入是规范化字符串：

```
f<frame>; s<state>; c<cycle>; v<validation.status>; dc<delivered_count>; cy<cycle_count>; dl<delay_frames>
; <bodyId>:<translation×3>|<rotation×4>|<linearVel×3>|<angularVel×3>   (按 bodyId 排序)
```

三个刻意的选择：

1. **包含工艺状态**（`dc`、`cy`、`dl`、`v`）。否则"工件位置一样但工艺结论不同"会被判成一致。测试 `hash_covers_process_state` 直接篡改 `delivered_count` 验证哈希会变。
2. **包含静态体**。静态体不动，但它们的位置进了哈希，意味着**改布局必须重算全部基线**——这在本阶段真实发生过（导轨避让 Geneva 轮缘、导轨高度 12 mm），也是"基线不能手改"的原因。
3. **浮点按固定小数位量化**（`q()`），避免打印噪声影响比较；量化后仍能分辨 1e-6 量级变化，而工件的物理差异远大于此。

## 2. 七个确定性检查（全部通过）

| 检查 | 内容 | 结果 |
|------|------|------|
| `sequential_repeat` | 两个独立 runtime 各自跑 144 帧，逐帧哈希比较 | 144/144 一致 |
| `random_access_rebuild` | 固定种子 20261215 抽 30 帧，每帧从初始 spec 重建世界并重放 | 30/30 一致 |
| `repeat_access` | 15 帧 × 3 次全新世界访问 | 45/45 一致 |
| `independent_rebuild_replay` | 新建 runtime 实例，11 个目标帧 | 11/11 一致 |
| `snapshot_resume` | f50 取快照 → 恢复到第二个 runtime → 续跑到 f80 | 一致 |
| `unrelated_body_not_polluted` | 停放件（`workpiece_staged`）在顺序运行中的位姿 | 完全一致（漂移 7.0 µm） |
| `hash_covers_process_state` | 篡改 `delivered_count` 后哈希是否变化 | 变化（哈希不是纯位置哈希） |

随机访问的实现是**从初始 spec 重放**（`gotoFrame(f, {replay:true})` → `reset()` 后逐帧推进），不是快照跳转。快照只用于 `snapshot_resume` 这一个检查。原因：快照恢复在 Stage 14 已被证明对**无关节**世界有效，但含关节的世界需要 rebuild（GAP-080）；本阶段没有关节，但仍保留"重放为主、快照为辅"的策略，代价是 O(f)（GAP-081）。

## 3. 浏览器 / Node 一致性（这一条比"两次跑一样"更强）

`tests/run_browser_qa.mjs` 把 Node 写出的 `validation/nominal_trace.json` 传进真实场景页，然后：

- `seekFrame(0/40/143)` 的哈希必须逐字节相等；
- `window.__stage15.runAll()` 走完 144 帧，144 个哈希必须全等（B3 检查）；
- 工件位置与 `bodyState` 的差 ≤ 1e-6 m（trace 量化误差），证明渲染用的是物理值而不是另一套插值。

结果：**144/144 哈希在 Node 与 HeadlessChrome 之间完全一致**（18/18 项浏览器检查通过）。

这比"Node 两次一致"强，但**仍然不是跨平台**：两边跑的是同一个 WASM 构建、同一台机器、同一份 JS 引擎家族。

## 4. 明确不宣称的内容

| 不宣称 | 原因 |
|--------|------|
| 跨 OS / CPU / 浏览器的位级一致 | 没有第二平台数据；Rapier 官方 deterministic 特性未启用（GAP-076） |
| 跨版本的位级一致 | Rapier 求解器/排序细节可能变；升级必须重算基线 |
| 接触流形/接触力一致 | 引擎不给出可靠的接触力事件（GAP-077），本阶段也没有流形级哈希 |
| 快照能恢复一切 | 无关节场景通过；关节包装、接触流形、solver warm-start 缓存未纳入（GAP-080） |
| "最终位置相同 ⇒ 全状态相同" | 正是哈希包含速度/角速度/工艺状态的原因 |

另外：物理子步数是 715 而不是 720，因为 f0 是初始态（`reset()` 只建世界不推进），f1..f143 各推进 5 步 = 715。任何"每帧 5 子步 ⇒ 720 步"的说法都与实测不符，报告统一写 715。

## 5. 时间步长与"不许改比例"

1/120 s、24 fps、5 子步是 Stage 14 已验证的组合，本阶段完全保留：

- 改 dt 会改变接触求解结果，需要重跑全部基线与 6 个场景；
- 改帧率而不改子步数会破坏"帧边界对齐物理步"的假设；
- 用"提高子步数"掩盖穿透属于禁止事项。

浏览器侧不依赖真实渲染帧率：`seekFrame` 是同步推进物理，`requestAnimationFrame` 只负责重绘当前帧，物理结果与显示器刷新率无关（`tests/browser_checks.js` 的 B5 组用相机与渲染信息旁证这一点）。

## 6. 自研逐帧渲染适配器 vs 官方 HyperFrames Runtime

本阶段的 MP4 由 **自研 CDP 逐帧适配器** 生成：

```
node tests/capture_scene.mjs --mode=video --view=clip
  → 静态 HTTP 服务 + headless Chrome(swiftshader) + CDP Page.captureScreenshot
  → renders/frames/frame_0000..0143.png（每帧一次 seekFrame）
  → ffmpeg -framerate 24 → renders/physics_multi_6s.mp4
```

它与官方 HyperFrames Runtime 的区别必须写清楚：

| 项 | 自研逐帧适配器 | 官方 HyperFrames Runtime |
|----|----------------|--------------------------|
| 是否实际运行 | 是（本阶段 MP4 来源） | **否，本阶段未运行** |
| 物理与渲染解耦 | 是（物理在 seekFrame 内推进，与截图无关） | 由官方 runtime 保证 |
| 证据 | `render_manifest.json`（含 sha256、ffprobe、相机探针） | 需要官方 CLI 日志与版本钉版 |
| 风险 | 依赖本机 Chrome/WASM 行为，无版本管控 | 需要历史环境权限（未解决） |

因此：**不得**把本阶段样片表述为"官方 HyperFrames Render 通过"（GAP-083/095 保持 OPEN）。

## 7. 复现命令

```bash
node validation/run_determinism.js        # 7/7，写 validation/determinism.json + logs/determinism.log
node tests/run_browser_qa.mjs             # 18/18，写 tests/browser_test_results.json + logs/browser_tests.log
node tests/capture_scene.mjs --mode=video --view=clip
```