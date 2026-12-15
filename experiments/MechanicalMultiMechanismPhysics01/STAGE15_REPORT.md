# STAGE15_REPORT · 多机构协同与真实物理交互场景

- 实验目录：`experiments/MechanicalMultiMechanismPhysics01/`
- 分支：`learning/mechanical-multi-mechanism-physics-01`
- 基础提交（第十四阶段最终提交，`git ls-remote` 核验）：`cccc083e31df889c02eb5050a16d9b498ca44019`
- 本阶段功能+证据提交：`47fb7e0b3d8ac9ea1ca6e152f378d9e5b89ab778`
- 本阶段 SHA 回填提交：`3c881cedff64fe12cb5f7b6b48c33eb6cedb6642`
- STAGE15-FIX（2026-12-15）：互锁真实化 + 渲染日志补齐 + GAP 编号统一，修正前 HEAD 即 `3c881ce`
- STAGE15-FIX 最终提交：`a1203c799e94d6b1d3aad0a66ebe59d742fb9a56`（本条为 SHA 回填提交）
- 未修改：`main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、第十三阶段归档目录、第十四阶段归档目录
- 性质：知识库能力建设 / 教学级验证，不是最终成片，也不是工程级机械设计验证

---

## 1. 结论先行

1. 第十三阶段的"多机构 + 统一时间轴 + 工艺互锁"和第十四阶段的 Rapier 物理世界已经真正接上：**工件位置 100% 来自物理积分**，机构仍是冻结数据驱动的 kinematic 刚体。
2. 工艺互锁**不再依赖帧号或动画播放时间**，每条许可条件都由实测机构位姿与实测工件状态构成；工件状态缺失时一律拒绝（`state_unknown` 场景 144 帧全程拒绝分度）。
3. 固定时基完全沿用第十四阶段：**1/120 s、24 fps、5 子步、144 帧 = 6.000 s**（实测 715 物理步，f0 为初始态）。
4. 测试：Node **42/42（483 断言）**、浏览器 **20/20**、确定性 **9/9**、场景矩阵 **6 个**、异常时序 **4 个（61 项断言全过）**；浏览器与 Node 的 144 帧状态哈希**逐帧完全一致**。
5. 样片：1280×720 / 24 fps / 144 帧 / 6.000 s，**固定单相机**（探针在 f0 与 f143 完全相同的数值），由**自研 CDP 逐帧适配器**渲染，**不是官方 HyperFrames Render**（GAP-093 保持 OPEN）。
6. **STAGE15-FIX 要点**：送料/分度互锁从"只记录违规"改为"机构时钟保持"——禁止窗口内送料不推进、推头未退干净分度不起步，且不冻结行程中段、不瞬移工件；`logs/render_ffmpeg.log` 从空文件补为真实执行日志，并用同一命令重编码得到与入库 MP4 逐字节相同的文件。

---

## 2. 场景与复用

### 2.1 场景组成

| 组成 | 类型 | 说明 |
|------|------|------|
| Geneva 槽轮分度机构 | KINEMATIC_POSITION（sensor 圆柱碰撞体） | 复用 Stage 11 角度数据；间歇分度，4 槽 |
| 曲柄滑块送料机构 | KINEMATIC_POSITION（推头） | 复用 Stage 13 滑枕数据（`dataIndex = f + 29`） |
| 动态工件 | DYNAMIC | 90×24×14 mm，μ 0.45，e 0.05，起点 x = 0.26127 |
| 停放的下一件 | DYNAMIC | 证明重建/随机访问不污染无关刚体 |
| 静态导向 + 端挡 + 台面 | STATIC | `rail_high` x∈[0.172,0.400]、`rail_low` x∈[0.172,0.232]、`backstop` 面 x=0.176 |
| 统一场景与时间轴 | Three.js + MasterTimeline | 单一场景、固定相机、四视角、`seekFrame` 确定性寻帧 |

### 2.2 复用的既有模块（只读，未改一行）

| 来源 | 模块 | 用途 |
|------|------|------|
| Stage 14 | `src/physics/physics_world_manager.js` | 刚体创建/推进/快照/重建 |
| Stage 14 | `src/physics/physics_frame_driver.js` | 帧 → 5 子步推进，`onStep` 采样 |
| Stage 14 | `src/physics/physics_body_registry.js`、`physics_event_collector.js`、`constants.js` | 注册表、事件旁证、常量 |
| Stage 14 | `src/physics/contact_geometry.js` | `signedXGap`、`projectedHalfX`、`yawFromQuatZ` |
| Stage 14 | `src/adapters/feeder_kinematic_bridge.js` | 推头 `poseAt(f)`、`leadingFaceX(f)` |
| Stage 14 | `src/adapters/physics_three_adapter.js` | 物理→渲染单向同步参考 |
| Stage 13 | `scene/feeder_data.js` | 送料滑枕全周期数据（144 帧两次冲程） |
| Stage 13 | `config/scene_config.js` | 机构实例 mount（`indexer` Rz180 / `[0.495,0,0.022]`） |
| Stage 11 | `scene/geneva_data.js` | 轮几何、槽角、销轨道半径 |

未复用/未改动：Stage 13 的 `process_interlock.js`、`payload_carrier.js`、`multi_mechanism_scene_manager.js` —— 本阶段的工艺层是**新写**的，因为它要读物理状态而不是运动学位置；旧模块保留原状不动。

---

## 3. 物理与工艺结果

### 3.1 名义运行（`validation/nominal_trace.json`）

| 量 | 值 |
|----|-----|
| 工件 x | 0.261270 → 0.222633 m（**−38.637 mm**） |
| 峰值速度 | 0.13717 m/s；末速 0 |
| 最大 \|yaw\| | 0.2193°（接收区限值 5°） |
| 工件 z | 0.006578–0.007 m（始终在台面） |
| 推头几何接触（120 Hz） | step 167–231（f33.4–46.2）、step 500–520（f100–104，再接触） |
| 护栏最大穿透 | 0 mm |
| 轮盘最小间隙 | 6.813 mm |
| 停放件漂移 | 7.0 µm / 144 帧 |

### 3.2 工艺周期

| 周期 | 结论 | 判定帧 | 关键量 |
|------|------|--------|--------|
| #0 | `DELIVERED` | 59 | 接触 f34、入区 f38、停稳 f49、推头退出 f55 |
| #1 | `BLOCKED_NO_WORKPIECE` | 117 | 通道无料（`empty_stroke`），工件已在接收区（`zone_at_start`）→ 不得宣称交付 |

`delivered_count = 1`；违规 0 条；Geneva 延迟 0 帧。

### 3.3 场景矩阵（`validation/scenario_results.json`）

| 场景 | 结论 | 关键证据 |
|------|------|----------|
| `nominal` | DELIVERED + BLOCKED_NO_WORKPIECE | delivered 1，delay 0 |
| `no_blank_in_lane` | 两周期 BLOCKED_NO_WORKPIECE | delivered 0，工件位移 −0.007 mm，**不瞬移补料** |
| `lateral_drift_guard` | DELIVERED（含 GUARD_CONTACT） | 横向 0.30 m/s 被导轨挡住，穿透 0.0662 mm |
| `backstop_impact` | 探针场景（49 帧） | 0.60 m/s 撞端挡，停靠 0.221041 m，穿透 0.0162 mm |
| `feed_during_index` | **0 违规**、送料未在分度中推进、分度推迟 29 帧后才执行 | 修正前该场景靠"记录 `FEED_ADVANCE_DURING_INDEX` + delay 29"收场（推头照走）；现在第一次分度整体推迟，`index_starts=[30,88]`，`delivered=0`、`BLOCKED_NO_WORKPIECE@88` |
| `state_unknown` | 违规 `WORKPIECE_STATE_UNKNOWN` + delay 143 | 观测丢失时 144 帧全程拒绝分度，delivered 0 |

### 3.4 异常时序四场景（`validation/abnormal_scenarios.json`，STAGE15-FIX）

四场景逐帧审计 144 行/场景，共 61 项断言全部通过（15/15、15/15、15/15、16/16）。

| 场景 | 构造 | 互锁行为（逐帧证据） | 工艺结论 |
|------|------|--------------------|----------|
| A `feed_during_index` | `feeder_offset_override=55`（用户指定保留） | `deferrals` f1–29（29 帧，`FEEDER_ADVANCING+FEEDER_NOT_CLEAR`）；`geneva.moving_frames=28` 全部落在 `[30,43]`、`[88,101]` 两个完整分度段内；推头推进帧（rate 超阈）与分度段零交集（重叠帧 0）；`mid_stroke_holds=0`、`teleport_violations=0` | `index_starts=[30,88]`、`delay_frames=29`；零件在第一周期开始前已在接收区（`zone_at_start`），无周期可认领 → `BLOCKED_NO_WORKPIECE@88`，`delivered=0` |
| B `index_while_feeder_not_retracted` | `feeder_offset_override=16` | 请求分度时推头面 0.2679 < 0.30 → `deferrals` f1–10（仅 `FEEDER_NOT_CLEAR`），推头单调退回 0.2679→0.3068，f11 才起第一次分度 | `index_starts=[11,69,127]`、`delay_frames=10`；`BLOCKED_INCOMPLETE@69` + `DELIVERED@127`，`delivered=1` |
| C `feed_request_during_index` | nominal 相位 + `feed_request_frames:[62,63]` | 两次请求均 `granted:false / deferred:true / reason:GENEVA_INDEXING`，`resolved_frame=74`；请求到解析之间无任何推进帧 | `index_starts=[1,59,117]`、`delay_frames=0`、`delivered=1`（请求被记录并延后，不丢） |
| D `feed_gate_hold` | `feeder_offset_override=40` | `feed_holds` f6–14（9 帧，`impact:STROKE_START`）与 f72（1 帧）；9 帧面位恒为 0.367492（Δ ≤ 1e-9），同期轮子 9/9 帧在分度；解除后 rate −0.00028→−0.00148 继续推进 | `frames_feed_held=10`、`delivered=1`、`DISPLACEMENT −38.724 mm` |

四场景共同指标：`worst_status=SAFE`、`max_guard_penetration_mm=0`、`min_wheel_clearance_mm` 6.76–6.813、`teleport_violations=0`、`unresolved_requests=0`。

**位姿连续性**（不靠"看起来平滑"，靠导出峰值对照）：推头逐帧最大面位变化 5.749 mm/帧（等于送料导出的单帧峰值 5.749 mm，未超），Geneva 逐帧最大角变化 14.790°（导出峰值 14.925°，未超）。也就是说，调度器保持时位姿**不变**，恢复时**按原速**继续，没有任何一帧出现超出数据本身的跳变。

**工件物理状态**：四个异常场景的工件位移分别为 −38.607 / −38.710 / −38.637 / −38.724 mm，均来自 Rapier 积分（源码守卫 + `teleport_violations=0` 双证），末速均为 0，`max_abs_yaw` ≤ 0.2551°。

---

## 4. 测试结果

| 套件 | 结果 | 产物 |
|------|------|------|
| Node 单元/集成 | **42/42，483 断言**，exit 0 | `tests/node_test_results.json`、`logs/node_tests.log` |
| 浏览器 QA（headless Chrome + CDP） | **20/20** | `tests/browser_test_results.json`、`logs/browser_tests.log` |
| 确定性 | **9/9** | `validation/determinism.json`、`logs/determinism.log` |
| 场景矩阵 | **6/6 按预期** | `validation/scenario_results.json`、`logs/scenarios.log` |
| 异常时序矩阵 | **4/4 场景、61 项断言全过** | `validation/abnormal_scenarios.json`、`logs/abnormal_scenarios.log` |

测试覆盖（A 协同 / B 物理 / C 空间 / D 确定性 / F7 互锁调度）：

- A：Geneva 停歇允许送料；分度禁止送料；送料未退回禁止下一次分度；非法状态转换被拒绝。
- B：两台 kinematic 同时驱动；工件发生真实位移；渲染层不得传送工件（源码守卫 + 哈希）；导向能限制工件；碰撞与停止可检测。
- C：非预期碰撞不得判为设计接触；UNKNOWN 不得判为 SAFE；不得通过扩大间隙掩盖穿透。
- D：顺序/随机访问/重复访问/独立重放/快照续跑逐帧哈希一致；哈希包含工艺状态；调度器状态可随快照恢复；nominal 与修正前基线逐位一致。
- **F7（STAGE15-FIX 新增，9 项）**：送料导出还在推进时索引不得起步；已开始的分度段必须走完、改由送料保持；"中途保持"分类器存在但实际运行从未触发；送料时钟越界时报数据长度上限而不是跑飞；nominal 与修正前基线逐位一致；推头还在通道内时索引请求被延后到面位清空；会落进分度窗口的冲程被保持在行程起点；分度窗口内的送料请求进队列而不是执行；异常场景产物完整且全过。

浏览器 20 项含**逐帧 parity**：`window.__stage15.runAll()` 的 144 个哈希与 `validation/nominal_trace.json` 完全相等；B6 两项在浏览器里复现了互锁（offset 55 分度被推迟 29 帧、offset 40 推头在行程起点被保持 9 帧）。

---

## 5. 渲染结果

| 项 | 值 |
|----|-----|
| MP4 | `renders/physics_multi_6s.mp4`，322'997 字节，sha256 `475daee7e14b1a748a8e1a4b41724cb0beacb630c4ccada5397fbe94a18b2214` |
| 规格 | 1280×720、24 fps、144 帧、6.000 s、h264/yuv420p、crf 18 |
| 联系表 | `renders/contact_sheet.png`（8 关键帧 4×2） |
| 关键帧 | `renders/keyframes/` 8 张（≥4 要求满足），清单 `validation/keyframe_manifest.json` |
| 渲染参数 | `validation/render_manifest.json`（相机探针、Chrome flags、ffmpeg 命令、sha256、编码可复现性） |
| 真实编码日志 | `logs/render_ffmpeg.log`（8.6 KB，由 `tests/encode_video.mjs` 采集的真实 stdout/stderr/退出码/耗时/哈希/ffprobe） |
| 编码证据 | `validation/render_encode.json`（参数搜索表 + 最终命令 + 文件规格 + 哈希） |
| 相机 | 全程单一固定相机（`view=clip`）；f0 与 f143 探针数值完全相同；每隔 12 帧复检 |
| 逐帧证据 | `validation/video_frame_trace.json`（144 帧的 x/state/hash/validation） |

**诚实标注**：该 MP4 由 `tests/capture_scene.mjs`（自研 CDP 逐帧适配器）+ ffmpeg 生成，**没有运行官方 HyperFrames Runtime**，不得表述为官方渲染通过。

复检：用当前代码重渲染 f45，与 MP4 源帧逐字节相同（sha256 一致），证明样片与提交代码状态一致。

### 5.1 空日志缺陷的修复（STAGE15-FIX）

修正前 `logs/render_ffmpeg.log` 是 **0 字节**：那次编码的 stdout/stderr 被丢弃，manifest 只是"声明"了命令，没有执行证据。修复方式不是补写日志，而是**重跑同一条命令**：

1. `tests/encode_video.mjs` 重新实现编码步骤，逐条采集子进程输出（stdout、stderr、exit code、起止时间、耗时）；
2. 由于原命令的 `crf/preset` 已写在 manifest 里，先做参数搜索确认：`preset=slow / crf=18 / yuv420p / 24 fps`、**不带** `-movflags +faststart` 时得到的产物与入库 MP4 **逐字节相同**（322997 B，sha256 `475daee7…2214`），32 个候选组合（4 个 preset × 8 档 crf）中只有这一组匹配；另外 7 种封装变体对照确认 `+faststart` 会改变字节布局，因此原命令确实是"不 remux"的写法；
3. 最终编码写入 `renders/physics_multi_6s.mp4`，`exit_code=0`，大小/哈希与入库一致，git 视图里该文件**没有被修改**；
4. 日志与 `validation/render_encode.json` 由脚本写出，任何人可重跑复现。

**是否需要重渲 6 秒样片：不需要，且有证据。** 互锁修正没有改变 nominal 轨迹——`validation/determinism.json` 的 `nominal_matches_prefix_baseline` 显示 144 帧哈希与修正前（`3c881ce`）逐位相同；重编码又复现了同一 MP4 的字节。因此关键帧、逐帧轨迹、manifest 都无需重生成，只是把编码日志从"空"补成"真实"。

---

## 6. 知识库文档

| 文件 | 内容 |
|------|------|
| `knowledge/MULTI_MECHANISM_PHYSICS_ARCHITECTURE.md` | 七层数据流（含调度器层）、模块清单、**互锁修正前后对照**、轮盘角色、Agent 调用方式 |
| `knowledge/PHYSICS_PROCESS_COORDINATION.md` | 状态机、五类拒绝码（含 `FEEDER_ADVANCING`）、拒绝如何变成真实动作、四场景互锁结果、三值周期结论、名义时间线 |
| `knowledge/MULTI_BODY_CONTACT_RESEARCH.md` | 多 kinematic 共存、几何接触 vs 接触力、稳定性指标、摩擦参数现状、互锁保持期间不产生接触 |
| `knowledge/PHYSICS_STATE_VALIDATION.md` | 8 组配对分类、悲观聚合、UNKNOWN 规则、场景校验结果 |
| `knowledge/PHYSICS_DETERMINISM_LIMITS.md` | 哈希定义、**9 项检查**、机构时钟对确定性的影响、浏览器 parity、明确不宣称项、自研适配器 vs 官方 Runtime、编码可复现性 |
| `README.md` | 目录、运行命令、证据索引、12 条真实排错记录、明确不做清单 |

根索引已更新：`00_Overview/INDEX.md`（Stage15 资产段 + 链接）、`00_Overview/CHANGELOG.md`（本阶段条目 + STAGE15-FIX 条目）、`00_Overview/GAPS.md`（GAP-086~096 新增，STAGE15-FIX 重写 091 并新增 GAP-097/098，全部 OPEN）。

---

## 7. 未解决缺口（全部 OPEN，未因交付关闭）

| ID | 主题 | 优先级 |
|----|------|--------|
| GAP-086 | 跨平台/跨浏览器物理位级确定性未验证 | P1 |
| GAP-087 | Geneva 槽/锁止弧未建模，轮为 sensor，分度不携带工件 | P1 |
| GAP-088 | 下半导轨受滑枕包络限制，只到 x=0.232（单侧导向为主） | P2 |
| GAP-089 | 摩擦/恢复参数未做敏感性扫描（单组教学值） | P2 |
| GAP-090 | 接触力/接触流形仍未验证（多体场景扩展） | P1 |
| GAP-091 | 互锁已实现（时钟保持），但两台机构都不能中途抢占，也无硬件互锁对照 | P2 |
| GAP-092 | 随机访问为 O(f) 全量重放，长周期成本未测 | P2 |
| GAP-093 | 官方 HyperFrames Render 仍未接入 | P1 |
| GAP-094 | 接收区/工位为矩形坐标判据，无真实料道/传感器/夹具 | P2 |
| GAP-095 | 浏览器矩阵仍为单版本 headless Chromium | P2 |
| GAP-096 | 教学级：单盒体工件、无柔性/颗粒/真实材料，不可用于产线结论 | P1 |
| GAP-097 | 机构导出表长度限制相位可达范围（feeder 200 帧，offset ≥ 60 越界） | P2 |
| GAP-098 | 互锁延后没有相位恢复/节拍补偿，延后量只增不减 | P2 |

GAP-091 的口径变更（如实区分"已实现"与"仍开放"）：**已实现**——分度窗口内送料不推进（延后到合法窗口）、推头未安全退回不分度、保持只在运动边界且零位姿漂移、请求进队列不丢；**仍开放**——R2 规定已开始的行程必须走完，因此两侧都不可在行程中途被抢占，延后量取决于对侧剩余行程（A 29 帧、B 10 帧），没有伺服减速/力矩限制式的中止手段，也没有硬件互锁/安全回路对照。

同时保留既有缺口不关闭：GAP-076（跨平台确定性）、GAP-077（接触力事件）、GAP-083（Stage14 官方渲染）、GAP-084（入槽携带）、GAP-085（浏览器矩阵）、GAP-027（Geneva 锁止共轭）、GAP-068/073/075（Stage13 场景与样片）等。

---

## 8. 遵守的禁止事项

- 未修改第十三阶段源码、配置、数据与归档产物。
- 未修改第十四阶段适配层、物理模块与归档产物（新增的 `feeder_clock_bridge.js` 只在外面包时间基）。
- 未修改 `main`，未合并分支。
- 未重写 Geneva / Slider-Crank 运动学公式（数据只读复用；`geneva_kinematic_bridge.js` 只改时间基注入，公式与几何一字未动）。
- 未使用视频生成模型，未用人工位置插值替代动态刚体运动，未用镜头运动伪装工件运动（固定相机 + 探针证据）。
- 未删除任何测试、未降低任何断言（33 → 42 项、421 → 483 断言，全部为新增/强化；异常场景 4 个、61 断言全过）。
- 未把 UNKNOWN 当 SAFE，未把碰撞事件当接触力，未宣称官方 HyperFrames Render 通过。
- **未把违规记录当成功拦截**：场景 A 的验收依据是逐帧 `geneva_moving × pusher_advancing` 交叉表与 0 重叠帧，不是"违规数=0"。
- **未用突然冻结推头制造假互锁**：保持只发生在行程起点（`impact:STROKE_START`，`mid_stroke_holds=0`），保持期间面位恒为同一值（Δ ≤ 1e-9），恢复后按原速继续。
- **未用直接设位置的方式伪造工件运动**：四场景 `teleport_violations=0`，且源码守卫扫描确认无对动态刚体的位置写入。
- **未手写伪造渲染日志**：`logs/render_ffmpeg.log` 由 `tests/encode_video.mjs` 采集真实子进程输出生成，并附可复现的字节级哈希。
- 未将教学级实验表述为工程级机械设计验证。
- 未进入第十六阶段。

## 9. 下一步建议（不自动执行）

1. GAP-089：μ 三档扫描（工件 0.2/0.45/0.8），观察停稳时间与滑移差异，补 `scenario_defs`。
2. GAP-088：与 Stage 13 协商推头包络收窄（或把下半导轨改为侧向滚轮），恢复双侧导向。
3. GAP-087/094：把 Geneva 槽与料道建成真实碰撞体，验证入槽携带（这是 GAP-084 的前置）。
4. GAP-093：按 Stage 13 `assemble_official_project.py` 模式接入官方 HyperFrames，保留官方 CLI 日志。
5. GAP-086/095：至少补一个非 Windows 平台与一个 Firefox 的哈希对照。
6. GAP-097：给送料/Geneva 数据加参数化生成器，让相位偏移不依赖导出表长度。
7. GAP-098：互锁延后后的相位重同步或节拍补偿，并测 >1 循环的漂移累积。
8. GAP-091：用速度斜坡式可中止驱动（替代"必须走完"）做抢占实验，对照真实伺服/硬件互锁。

---

## 10. STAGE15-FIX 交付清单

### 10.1 修正前 vs 修正后的互锁行为

| 维度 | 修正前（`3c881ce`） | 修正后 |
|------|--------------------|--------|
| 拒绝分度的实现 | `genevaBridge.setDelay(delay+1)`，轮角取 `dataAngleAt(f − delay)` | `mechanism_scheduler` 让 Geneva 时钟保持，恢复时从同一姿态继续 |
| 结果 | delay 只在"每帧都拒绝"时有效；角度一停 `moving` 变假 → 下一帧又走一格 → "走一帧停一帧"爬行 | 时钟不前进 = 真正的停；恢复无需重同步，无跳变 |
| 分度窗口内的送料 | 推头照走，只记 `FEED_ADVANCE_DURING_INDEX` | 送料时钟在行程起点保持，等分度结束才起步（`impact:STROKE_START`） |
| 推头未退就请求分度 | 只判 `FEEDER_NOT_CLEAR` 记录 | 分度被推迟到面位 ≥ 0.30 m（B 场景 10 帧） |
| 异常场景 A（offset 55） | 29 帧重叠 + 违规 1 条 + delay 29 | 重叠 0、违规 0、分度整体推迟 29 帧后执行 |
| 送料请求 | `requestFeed()` 存在但运行时不使用 | 请求进 `scheduler.requests`，返回 `deferred` + `resolved_frame` |
| 快照 | 只恢复刚体与状态机 | 额外恢复 `genevaClocks`/`feedClocks`/`scheduler`（有专门测试） |

### 10.2 新增调度器设计（`src/coordination/mechanism_scheduler.js`）

- 状态：`clocks = {geneva, feeder}`（单位=输出帧）、`deferrals[]`、`feedHolds[]`、`requests[]`；
- 每帧一次 `plan({ permits, genevaMovingNow, feederAdvancingNow, feederWouldAdvance })`，只返回"前进/保持"两个决定，不碰位姿、不碰物理；
- 三条规则：R1 无 index permit 不得进入运动段；R2 已进入运动段必须走完；R3 只有 Geneva 本帧不动时送料才可推进，退回永远允许；
- 保持记录区分 `STROKE_START` 与 `MID_STROKE`，后者被分类器标为"不该发生"，四个场景实测 0 次；
- `snapshot()/restore()` 覆盖全部内部状态，供确定性检查使用；
- 时间基通过 `clockAt(f)` 注入两个桥（`geneva_kinematic_bridge` 重写为时钟语义、`feeder_clock_bridge` 包住 Stage 14 桥），运动学数据与公式零改动。

### 10.3 复跑命令（全部真实执行）

```bash
npm test                  # Node 42/42，483 断言
npm run test:browser      # 20/20
npm run test:determinism  # 9/9
npm run test:scenarios    # 6/6
npm run test:abnormal     # 4/4，61 断言
npm run encode:video      # 真实编码 + logs/render_ffmpeg.log
npm run render:manifest   # 重建 manifest（含编码可复现性字段）
```

### 10.4 交付索引

| 类别 | 位置 |
|------|------|
| 新源码 | `src/coordination/mechanism_scheduler.js`、`src/adapters/feeder_clock_bridge.js`、`src/scenarios/abnormal_defs.js`、`src/scenarios/run_abnormal.js`、`tests/encode_video.mjs` |
| 改写源码 | `src/adapters/geneva_kinematic_bridge.js`（时间基）、`src/runtime/multi_mechanism_physics_runtime.js`（时钟/调度器/requestFeed）、`src/coordination/process_state_machine.js`（`FEEDER_ADVANCING`）、`src/scenes/multi_mechanism_physics.{html,js}`（渲染跟随调度时钟） |
| 测试 | `tests/run_node_tests.js`（F7）、`tests/browser_checks.js`（B6）、`validation/run_determinism.js`（+2 检查）、`validation/baseline_prefix_hashes.js` |
| 机器可读产物 | `validation/abnormal_scenarios.json`、`validation/determinism.json`、`validation/render_encode.json`、`validation/render_manifest.json` |
| 日志 | `logs/abnormal_scenarios.log`、`logs/render_ffmpeg.log`、`logs/{node_tests,browser_tests,determinism,scenarios}.log` |