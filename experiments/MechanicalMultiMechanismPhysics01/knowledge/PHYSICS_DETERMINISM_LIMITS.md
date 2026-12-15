# 确定性与随机访问：验到了哪一步，没验到什么（Stage 15）

> 代码：`src/runtime/multi_mechanism_physics_runtime.js`（`hashObservation`、`snapshot/restore`、`gotoFrame`）
> 数据：`validation/determinism.json`、`validation/nominal_trace.json`、`validation/abnormal_scenarios.json`、`tests/browser_test_results.json`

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

## 2. 九个确定性检查（全部通过）

| 检查 | 内容 | 结果 |
|------|------|------|
| `sequential_repeat` | 两个独立 runtime 各自跑 144 帧，逐帧哈希比较 | 144/144 一致 |
| `random_access_rebuild` | 固定种子 20261215 抽 30 帧，每帧从初始 spec 重建世界并重放 | 30/30 一致 |
| `repeat_access` | 15 帧 × 3 次全新世界访问 | 45/45 一致 |
| `independent_rebuild_replay` | 新建 runtime 实例，11 个目标帧 | 11/11 一致 |
| `snapshot_resume` | f50 取快照 → 恢复到第二个 runtime → 续跑到 f80 | 一致 |
| `scheduler_state_survives_snapshot` | **STAGE15-FIX 新增**：在 offset=55 场景 f20（`deferrals` 1–29 中间）取快照 → 恢复 → 续跑到 143 | 全帧哈希一致（时钟与调度器一起恢复） |
| `nominal_matches_prefix_baseline` | **STAGE15-FIX 新增**：nominal 144 帧哈希 vs 修正前（`3c881ce`）从 git 产物逐字导出的基线 | 144/144 逐位相同，`verbatim match: true` |
| `unrelated_body_not_polluted` | 停放件（`workpiece_staged`）在顺序运行中的位姿 | 完全一致（漂移 7.0 µm） |
| `hash_covers_process_state` | 篡改 `delivered_count` 后哈希是否变化 | 变化（哈希不是纯位置哈希） |

随机访问的实现是**从初始 spec 重放**（`gotoFrame(f, {replay:true})` → `reset()` 后逐帧推进），不是快照跳转。快照只用于 `snapshot_resume` 与 `scheduler_state_survives_snapshot`。原因：快照恢复在 Stage 14 已被证明对**无关节**世界有效，但含关节的世界需要 rebuild（GAP-080）；本阶段没有关节，但仍保留"重放为主、快照为辅"的策略，代价是 O(f)（GAP-081）。

### 2.1 机构时钟对确定性的影响

STAGE15-FIX 引入"机构时钟"后，`f` 与 `clock` 可能不等（`delay_frames = f − clock`）。三点必须记住：

1. **时钟是状态，不是渲染量**。`snapshot()` 除了刚体与状态机，还序列化 `genevaClocks` / `feedClocks` 数组与 `scheduler` 内部状态（`deferrals`、`feedHolds`、`requests`）。漏一个字段，恢复后延后量就会重算——`scheduler_state_survives_snapshot` 就是专门守这条。
2. **哈希输入没有变**。`hashObservation` 仍只含 `f<s> c<cycle> v<valid> dc<dl>` 与刚体位姿/速度，没有把 `clock` 或 `schedule` 塞进去。这是有意的：nominal 下 `clock ≡ f`，所以修正前后的 144 帧哈希必须逐位相同，否则说明运动被改了。逐帧 `clock_frames` / `delay_frames` / `schedule` 是**旁证字段**，写在 trace 里供审计，不参与哈希。
3. **延后会累积，且不会自愈**。异常场景里 `clock_lag` 只增不减（A 29 帧、B 10 帧），因为没有追赶机制（GAP-098）。所以"同一帧号"在不同场景下对应不同机构姿态——跨场景比较必须按 clock 对齐，不能按 f。

## 3. 浏览器 / Node 一致性（这一条比"两次跑一样"更强）

`tests/run_browser_qa.mjs` 把 Node 写出的 `validation/nominal_trace.json` 传进真实场景页，然后：

- `seekFrame(0/40/143)` 的哈希必须逐字节相等；
- `window.__stage15.runAll()` 走完 144 帧，144 个哈希必须全等（B3 检查）；
- 工件位置与 `bodyState` 的差 ≤ 1e-6 m（trace 量化误差），证明渲染用的是物理值而不是另一套插值。

结果：**144/144 哈希在 Node 与 HeadlessChrome 之间完全一致**（20/20 项浏览器检查通过；STAGE15-FIX 新增 B6 两项：offset 55 在浏览器同样被推迟、offset 40 在浏览器同样在行程起点被保持）。

这比"Node 两次一致"强，但**仍然不是跨平台**：两边跑的是同一个 WASM 构建、同一台机器、同一份 JS 引擎家族。

## 4. 明确不宣称的内容

| 不宣称 | 原因 |
|--------|------|
| 跨 OS / CPU / 浏览器的位级一致 | 没有第二平台数据；Rapier 官方 deterministic 特性未启用（GAP-076） |
| 跨版本的位级一致 | Rapier 求解器/排序细节可能变；升级必须重算基线 |
| 接触流形/接触力一致 | 引擎不给出可靠的接触力事件（GAP-077），本阶段也没有流形级哈希 |
| 快照能恢复一切 | 无关节场景通过；关节包装、接触流形、solver warm-start 缓存未纳入（GAP-080）。机构时钟/调度器已纳入 STAGE15-FIX 恢复范围，但"延后量跨场景可复现"只验证了同一构建 |
| "最终位置相同 ⇒ 全状态相同" | 正是哈希包含速度/角速度/工艺状态的原因 |
| "机构时钟一致 ⇒ 视觉一致" | 时钟只保证机构姿态序列，工件由物理决定；渲染帧里两者的相对关系仍需截图比对（`video_frame_trace.json`） |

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

编码这一步现在有真实执行记录：`tests/encode_video.mjs` 逐条采集 ffmpeg 的 stdout/stderr、退出码、起止时间、文件大小、SHA256 与 ffprobe 规格，写进 `logs/render_ffmpeg.log` 与 `validation/render_encode.json`。修正前 `logs/render_ffmpeg.log` 是空文件——那次编码的输出被丢掉了，属于交付缺陷，已用"重跑同一命令并比对字节"的方式修复（不是补写日志）。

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
node validation/run_determinism.js        # 9/9，写 validation/determinism.json + logs/determinism.log
node tests/run_browser_qa.mjs             # 20/20，写 tests/browser_test_results.json + logs/browser_tests.log
node src/scenarios/run_abnormal.js        # 4/4 异常场景，写 validation/abnormal_scenarios.json + logs/abnormal_scenarios.log
node tests/capture_scene.mjs --mode=video --view=clip
node tests/encode_video.mjs --expect 475daee7…2214       # 重编码并校验，写 logs/render_ffmpeg.log + validation/render_encode.json
```

STAGE15-FIX 的编码可复现性结论：用 `libx264 / preset slow / crf 18 / yuv420p / 24 fps`（无 `+faststart`）重编码 144 帧 PNG，得到 **322997 B、sha256 `475daee7…2214`**，与入库 MP4 逐字节相同。因此样片不需要重渲，也不需要在报告里"重新声明"一次渲染成功——它是这份帧序列的可复现产物。