# STAGE15_REPORT · 多机构协同与真实物理交互场景

- 实验目录：`experiments/MechanicalMultiMechanismPhysics01/`
- 分支：`learning/mechanical-multi-mechanism-physics-01`
- 基础提交（第十四阶段最终提交，`git ls-remote` 核验）：`cccc083e31df889c02eb5050a16d9b498ca44019`
- 本阶段功能+证据提交：`47fb7e0b3d8ac9ea1ca6e152f378d9e5b89ab778`
- 未修改：`main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）、第十三阶段归档目录、第十四阶段归档目录
- 性质：知识库能力建设 / 教学级验证，不是最终成片，也不是工程级机械设计验证

---

## 1. 结论先行

1. 第十三阶段的"多机构 + 统一时间轴 + 工艺互锁"和第十四阶段的 Rapier 物理世界已经真正接上：**工件位置 100% 来自物理积分**，机构仍是冻结数据驱动的 kinematic 刚体。
2. 工艺互锁**不再依赖帧号或动画播放时间**，每条许可条件都由实测机构位姿与实测工件状态构成；工件状态缺失时一律拒绝（`state_unknown` 场景 144 帧全程拒绝分度）。
3. 固定时基完全沿用第十四阶段：**1/120 s、24 fps、5 子步、144 帧 = 6.000 s**（实测 715 物理步，f0 为初始态）。
4. 测试：Node **33/33（421 断言）**、浏览器 **18/18**、确定性 **7/7**、场景矩阵 **6 个**全部通过；浏览器与 Node 的 144 帧状态哈希**逐帧完全一致**。
5. 样片：1280×720 / 24 fps / 144 帧 / 6.000 s，**固定单相机**（探针在 f0 与 f143 完全相同的数值），由**自研 CDP 逐帧适配器**渲染，**不是官方 HyperFrames Render**（GAP-093 保持 OPEN）。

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
| `feed_during_index` | 违规 `FEED_ADVANCE_DURING_INDEX` + delay 29 | 工艺冲突被记录，分度被推迟而非取消 |
| `state_unknown` | 违规 `WORKPIECE_STATE_UNKNOWN` + delay 143 | 观测丢失时 144 帧全程拒绝分度，delivered 0 |

---

## 4. 测试结果

| 套件 | 结果 | 产物 |
|------|------|------|
| Node 单元/集成 | **33/33，421 断言**，exit 0 | `tests/node_test_results.json`、`logs/node_tests.log` |
| 浏览器 QA（headless Chrome + CDP） | **18/18** | `tests/browser_test_results.json`、`logs/browser_tests.log` |
| 确定性 | **7/7** | `validation/determinism.json`、`logs/determinism.log` |
| 场景矩阵 | **6/6 按预期** | `validation/scenario_results.json`、`logs/scenarios.log` |

测试覆盖（A 协同 / B 物理 / C 空间 / D 确定性）：

- A：Geneva 停歇允许送料；分度禁止送料；送料未退回禁止下一次分度；非法状态转换被拒绝。
- B：两台 kinematic 同时驱动；工件发生真实位移；渲染层不得传送工件（源码守卫 + 哈希）；导向能限制工件；碰撞与停止可检测。
- C：非预期碰撞不得判为设计接触；UNKNOWN 不得判为 SAFE；不得通过扩大间隙掩盖穿透。
- D：顺序/随机访问/重复访问/独立重放/快照续跑逐帧哈希一致；哈希包含工艺状态。

浏览器 18 项含**逐帧 parity**：`window.__stage15.runAll()` 的 144 个哈希与 `validation/nominal_trace.json` 完全相等。

---

## 5. 渲染结果

| 项 | 值 |
|----|-----|
| MP4 | `renders/physics_multi_6s.mp4`，322'997 字节，sha256 `475daee7e14b1a748a8e1a4b41724cb0beacb630c4ccada5397fbe94a18b2214` |
| 规格 | 1280×720、24 fps、144 帧、6.000 s、h264/yuv420p、crf 18 |
| 联系表 | `renders/contact_sheet.png`（8 关键帧 4×2） |
| 关键帧 | `renders/keyframes/` 8 张（≥4 要求满足），清单 `validation/keyframe_manifest.json` |
| 渲染参数 | `validation/render_manifest.json`（相机探针、Chrome flags、ffmpeg 命令、sha256） |
| 相机 | 全程单一固定相机（`view=clip`）；f0 与 f143 探针数值完全相同；每隔 12 帧复检 |
| 逐帧证据 | `validation/video_frame_trace.json`（144 帧的 x/state/hash/validation） |

**诚实标注**：该 MP4 由 `tests/capture_scene.mjs`（自研 CDP 逐帧适配器）+ ffmpeg 生成，**没有运行官方 HyperFrames Runtime**，不得表述为官方渲染通过。

复检：用当前代码重渲染 f45，与 MP4 源帧逐字节相同（sha256 一致），证明样片与提交代码状态一致。

---

## 6. 知识库文档

| 文件 | 内容 |
|------|------|
| `knowledge/MULTI_MECHANISM_PHYSICS_ARCHITECTURE.md` | 七层数据流、模块清单、拒绝分度的真实行为、轮盘角色、Agent 调用方式 |
| `knowledge/PHYSICS_PROCESS_COORDINATION.md` | 状态机、四类拒绝码、违规与拒绝的边界、三值周期结论、名义时间线 |
| `knowledge/MULTI_BODY_CONTACT_RESEARCH.md` | 多 kinematic 共存、几何接触 vs 接触力、稳定性指标、摩擦参数现状 |
| `knowledge/PHYSICS_STATE_VALIDATION.md` | 8 组配对分类、悲观聚合、UNKNOWN 规则、六场景校验结果 |
| `knowledge/PHYSICS_DETERMINISM_LIMITS.md` | 哈希定义、7 项检查、浏览器 parity、明确不宣称项、自研适配器 vs 官方 Runtime |
| `README.md` | 目录、运行命令、证据索引、8 条真实排错记录、明确不做清单 |

根索引已更新：`00_Overview/INDEX.md`（Stage15 资产段 + 链接）、`00_Overview/CHANGELOG.md`（本阶段条目）、`00_Overview/GAPS.md`（新增 GAP-086~096，全部 OPEN）。

---

## 7. 未解决缺口（全部 OPEN，未因交付关闭）

| ID | 主题 | 优先级 |
|----|------|--------|
| GAP-086 | 跨平台/跨浏览器物理位级确定性未验证 | P1 |
| GAP-087 | Geneva 槽/锁止弧未建模，轮为 sensor，分度不携带工件 | P1 |
| GAP-088 | 下半导轨受滑枕包络限制，只到 x=0.232（单侧导向为主） | P2 |
| GAP-089 | 摩擦/恢复参数未做敏感性扫描（单组教学值） | P2 |
| GAP-090 | 接触力/接触流形仍未验证（多体场景扩展） | P1 |
| GAP-091 | 送料与分度冲突只检测不冻结（数据驱动 kinematic 无法无跳变中止） | P2 |
| GAP-092 | 随机访问为 O(f) 全量重放，长周期成本未测 | P2 |
| GAP-093 | 官方 HyperFrames Render 仍未接入 | P1 |
| GAP-094 | 接收区/工位为矩形坐标判据，无真实料道/传感器/夹具 | P2 |
| GAP-095 | 浏览器矩阵仍为单版本 headless Chromium | P2 |
| GAP-096 | 教学级：单盒体工件、无柔性/颗粒/真实材料，不可用于产线结论 | P1 |

同时保留既有缺口不关闭：GAP-076（跨平台确定性）、GAP-077（接触力事件）、GAP-083（Stage14 官方渲染）、GAP-084（入槽携带）、GAP-085（浏览器矩阵）、GAP-027（Geneva 锁止共轭）、GAP-068/073/075（Stage13 场景与样片）等。

---

## 8. 遵守的禁止事项

- 未修改第十三阶段源码、配置、数据与归档产物。
- 未修改第十四阶段适配层、物理模块与归档产物。
- 未修改 `main`，未合并分支。
- 未重写 Geneva / Slider-Crank 运动学公式（数据只读复用）。
- 未使用视频生成模型，未用人工位置插值替代动态刚体运动，未用镜头运动伪装工件运动（固定相机 + 探针证据）。
- 未删除任何测试、未降低任何断言（本轮测试从 32 项增至 33 项，断言 413 → 421 全部为新增/强化）。
- 未把 UNKNOWN 当 SAFE，未把碰撞事件当接触力，未宣称官方 HyperFrames Render 通过。
- 未将教学级实验表述为工程级机械设计验证。
- 未进入第十六阶段。

## 9. 下一步建议（不自动执行）

1. GAP-089：μ 三档扫描（工件 0.2/0.45/0.8），观察停稳时间与滑移差异，补 `scenario_defs`。
2. GAP-088：与 Stage 13 协商推头包络收窄（或把下半导轨改为侧向滚轮），恢复双侧导向。
3. GAP-087/094：把 Geneva 槽与料道建成真实碰撞体，验证入槽携带（这是 GAP-084 的前置）。
4. GAP-093：按 Stage 13 `assemble_official_project.py` 模式接入官方 HyperFrames，保留官方 CLI 日志。
5. GAP-086/095：至少补一个非 Windows 平台与一个 Firefox 的哈希对照。