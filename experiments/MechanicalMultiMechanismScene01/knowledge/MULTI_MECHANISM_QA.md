# 多机构场景 QA 与确定性验证（Stage 13）

> 目录：`experiments/MechanicalMultiMechanismScene01/`
> 一键入口：`python qa/run_qa.py`（浏览器 QA + 独立进程重载 + 成片校验，**16/16 PASS**）
> Node 四套：`validation/test_{scene_structure,determinism,interlock,performance}.js`
> 原始数据：`validation/*_results.json`、`validation/interlock_event_log.json`、
> `validation/spatial_results.json`、`qa/qa_report.json`、`qa/reload_consistency.json`

所有结论均以 JSON 原始数据为准；下面的数字全部可在对应文件复算。

## 1. 总览

| 套件 | 检查项 | 结果 | 产物 |
|---|---:|---|---|
| A 场景完整性 `test_scene_structure.js` | 27 | 27 PASS / 0 FAIL | `validation/scene_structure_results.json` |
| B 时间轴确定性 `test_determinism.js` | 15 | 15 PASS / 0 FAIL | `validation/determinism_results.json` |
| C 工艺互锁 `test_interlock.js` | 16 | 16 PASS / 0 FAIL | `validation/interlock_results.json`、`interlock_event_log.json` |
| D 空间检查 `run_spatial_check.py` | 228 条记录（19 帧 × 12 对） | 见 §5（分级，不汇成单一 PASS） | `validation/spatial_results.json`、`validation/data/spatial_frames.json` |
| E 性能 `test_performance.js` | 4 | 4 PASS / 0 FAIL | `validation/performance_results.json` |
| 浏览器 QA `qa/run_qa.py` | 16 | 16 PASS / 0 FAIL | `qa/qa_report.json`、`qa/browser_qa.json`、`qa/reload_consistency.json` |
| 官方 HyperFrames `check` | lint/runtime/layout/motion/contrast/craft/audio | `ok:true`、errorCount 全 0、`browserSkipped:false` | `validation/official_check_multi_mechanism.json` |
| 官方 HyperFrames `render` | exit 0 / 15.5 s / 1280×720 / 24 fps / 144 帧 / 6.000 s | 通过 | `renders/official_multi_mechanism_scene_6s.mp4`、`validation/official_render_multi_mechanism.log` |

## 2. A · 场景完整性（27 项）

覆盖：两实例注册且同挂一个 Scene、各自独立根节点、根节点携带安装变换
（indexer `rotZ=45.000°`；feeder `rotZ=180.000°`、`z=0.022`）、14 个全局 ID 唯一且带命名空间、
5 个重名局部 ID 已消歧且为不同 `Object3D`、重复命名空间被拒（`DUPLICATE_NAMESPACE`）、
角色表来自 Stage 12 manifest（`IDX` 3 动 3 静 1 可选；`FEED` 4 动 2 静 1 可选；无 `CAMERA`）、
场景级灯光 3 盏且机构不自建灯、12 帧不写相机（相机四元数恒 `[0,0,0,1]`）、5 个静件零漂移
（`max drift 0.000e+0`）、必需件齐全（`indexer driven 3 static 3`、`feeder driven 4 static 2`）。

全有或全无（负向）：

| 注入 | 结果 |
|---|---|
| 删 `feeder/slider`（`REQUIRED_DYNAMIC`） | 抛 `MISSING_REQUIRED_DYNAMIC@FEED::slider` |
| 拒绝前后哈希比对 | **不变**（`1e59f731` → `1e59f731`，`rejected_frame_writes_nothing`） |
| 删 `indexer/geneva_wheel` | `MISSING_REQUIRED_DYNAMIC@IDX::geneva_wheel` |
| 相机/工件混入机构 parts | `UNKNOWN_FRAME_PART@IDX::IDX__camera` |
| 零旋转轴 | `INVALID_QUATERNION@FEED::drive_crank` |
| 非有限工件位姿 | `INVALID_PAYLOAD_POSE` |
| 缺实例帧 | `MISSING_INSTANCE_FRAME` |
| 同名局部件同帧写入 | `IDX::drive_pin (0.110,0.110,0.011)` 与 `FEED::drive_pin (-0.049,-0.008,0.015)` 互不影响 |
| 工件归属 | `SCENE::payload` 不在任何机构注册表；计数 `{instances:2, registered_objects:14, required_dynamic:7, required_static:5, optional:2, meshes:18, driven_per_frame:8}` |

## 3. B · 时间轴确定性（15 项）

- 144 帧顺序应用：0 拒绝、**144 个唯一变换哈希**；`evaluate(77)` 两次字节相同；`mapTable()` 重算一致。
- 映射全覆盖：indexer 0→0…143→143（144/144）；feeder 29→29…143→172（200 帧中未用 56）；
  `max |raw − round(raw)| = 0`（无小数帧）。
- 随机访问：固定种子 `20261214`，30 帧
  `74 97 94 25 123 73 129 99 115 36 28 61 103 86 140 11 2 107 116 8 58 13 52 35 71 135 4 100 136 49`
  与顺序态逐实例**0 差异**（`per_instance_hashes` 144 项、`payload_hashes` 144 项记录在 JSON）。
- 重复：前 15 帧 × 3 次（中间穿插无关帧）每次哈希塌缩为 1 个。
- 随机后回原帧：10 个目标 0 差异。
- 实例隔离：双机构场景 vs 单机构场景（只装 indexer / 只装 feeder）逐件 `matrixWorld` 比对，
  15 对实例-帧 **0 mismatch**。
- 全部 `matrixWorld` 元素有限（0 个非有限值）。

## 4. C · 工艺互锁（16 项）

正向（144 帧 walk，0 违规）：状态 `INDEXING 44 / DWELL 55 / FEEDING 20 / RETRACTING 17 / READY 8`；
12 次合法转移（见 `MASTER_TIMELINE_AND_COORDINATION.md` §4.3）；分度帧最小推料面间隙
**95.77 mm** ≥ 阈值 75.00 mm（余量 **20.77 mm**）；送达帧 **44**，该帧状态 `FEEDING`；
工件 `mode` 恒 `'fed'`（0 个 carried 帧，GAP-13-02）。

负向（每例断言错误码 + 首帧 + `instance_ids=['indexer','feeder']`）：

| 例 | 结果 |
|---|---|
| offset=16 错相位（28 帧 `FEED_DURING_INDEX`、2 帧 `INDEX_START_NOT_RETRACTED`、1 次 `ILLEGAL_TRANSITION`，首帧 0） | 拒绝；`assertFrame(0)` 抛 `PROCESS_INTERLOCK` 带 `err.frame=0` 与 violations |
| feeder speed=1.03（41 `FEED_DURING_INDEX`、7 `PAYLOAD_PUSHED_DURING_INDEX`、2 `INDEX_START_NOT_RETRACTED`、1 `ILLEGAL_TRANSITION`，首帧 0） | 拒绝 |
| 缺事实（`facts` 不可用） | `INTERLOCK_MISSING_STATE` |
| 11 组状态转移分类（合法/非法/自转/未来源/`INTERLOCKED` 出边） | 11/11 正确 |
| 分度期推工件 | `INTERLOCK_PAYLOAD_PUSHED_DURING_INDEX` |
| 分度起点未退回（前置间隙 40 mm） | `FEED_DURING_INDEX` ×2 + `ILLEGAL_TRANSITION` + `INDEX_START_NOT_RETRACTED` |

互锁是**可测试状态数据**（`walk().events` 逐帧含 `state/clearance_m/dclearance_m/payload_mode/...`），
HUD 的 `interlock FEEDING/INDEXING/...` 直接读 walk 事件，不是颜色或文案伪造。

## 5. D · 空间检查（复用 `MechanicalSpatialAssembly01/reusable/spatial_validation`）

流程：`node scripts/export_spatial_frames.js`（19 个检查帧
`0,7,14,21,29,36,43,50,58,65,72,80,94,108,116,123,129,137,143`，导出局部顶点/三角面 +
`matrixWorld`/四元数）→ `python scripts/run_spatial_check.py`（`SpatialValidator.check_pair`）。

分级定义（原样保留，不升级）：

| 等级 | 含义 |
|---|---|
| `COLLISION` | 三角面相交或实体包含（精确级） |
| `APPROXIMATION` | AABB/OBB 重叠但精确级未解决，或间隙低于阈值 `0.004 m`——只是**候选** |
| `UNKNOWN` | 开放/非流形网格，包含判定不可靠 |
| `SAFE` | 已分离（AABB 命中被真实 OBB 排除，或 AABB 不相交） |

结果（228 条 = 19 帧 × 12 对）：**COLLISION 3、APPROXIMATION 0、UNKNOWN 19、SAFE 206**。

| 对（a | b） | 19 帧分级 | 最小采样间隙 | 解释 |
|---|---|---:|---|
| `SCENE::payload | FEED::slider` | COLLISION 3（帧 0/36/43），SAFE 16 | 0.000 mm | **设计接触**：推料领先面顶住工件外端面（面重合 → 三角面相交）；其余帧实测分离（帧 29 14.19 mm、帧 50 10.96 mm、帧 65 85.72 mm） |
| `SCENE::payload | FEED::base_frame` | **UNKNOWN 19** | 8.00–14.83 mm | OBB 重叠候选、三角面不相交、开放网格包含不可判 → 保持 UNKNOWN（GAP-13-04） |
| `SCENE::payload | FEED::connecting_rod` | SAFE 19 | 24.58 mm | 连杆在工件平面以上 |
| `SCENE::payload | IDX::geneva_wheel` | SAFE 19 | 9.09 mm | 工件在轮缘外 |
| `SCENE::payload | IDX::base_frame` | SAFE 19 | 56.44 mm | — |
| `IDX::geneva_wheel | FEED::slider` | SAFE 19 | 100.80 mm | 滑块在轮盘外 |
| `IDX::geneva_wheel | FEED::connecting_rod` | SAFE 19 | 129.04 mm | — |
| `IDX::geneva_wheel | FEED::drive_crank` | SAFE 19 | 275.67 mm | 曲柄在外（180° 安装） |
| `IDX::geneva_wheel | FEED::drive_pin` | SAFE 19 | 272.01 mm | — |
| `IDX::geneva_wheel | FEED::base_frame` | SAFE 19 | 81.47 mm | 底座板不进轮盘（0.495 安装半径） |
| `IDX::base_frame | FEED::base_frame` | SAFE 19 | 42.40 mm | — |
| `IDX::drive_pin | FEED::slider` | SAFE 19 | 337.14 mm | — |

另：`payload_inside_wheel_solid_frames = []`（19 帧工件中心均不在槽轮实体内）。静态包络（仅 AABB，
`envelopes.level='APPROXIMATION'`，不是碰撞结论）：`indexer` x/y `[-0.364612, 0.209049]`、z `[-0.075, 0.075]`；
`feeder` x `[0.250, 0.543]`、y `[-0.055, 0.075]`、z `[-0.033, 0.0595]`；包络 X 间隙 `x_gap_m = 0.040951`（40.95 mm）。

**能力边界（必须随结果一起引用）**：离散 19 帧采样，非连续扫掠体；间隙为顶点-三角面采样，非有符号距离场；
无穿透深度/接触力/动力学；几何为教学级程序化模型。`COLLISION` 在设计接触上出现是**预期且已标注**
（`per_pair[].designed_contact=true`），不解释为“发生碰撞故障”；也不把 `SAFE` 说成“连续时间无碰撞”。

## 6. E · 性能（Node v22.23.4 / win32 x64）

对象：`instances 2, registered_objects 14, required_dynamic 7, required_static 5, optional 2,
meshes 18, lights 3, payload 1, driven_per_frame 8`。

| 场景 | 运行数组（ms） | 中位（ms） | 每帧（ms，中位/帧数） |
|---|---|---:|---:|
| 双机构 144 帧（evaluate+validate+TRS 写入+`updateMatrixWorld`，不含渲染） | 8.539 / 9.106 / 10.276 / 12.857 / 13.045 | 10.276 | **0.0714 ms/帧** |
| 双机构 576 帧（144 帧数据 4× 拼接） | 26.272 / 29.682 / 31.209 | 29.682 | 0.0515 ms/帧 |
| 仅 indexer 144 帧 | 3.568 | 3.568 | 0.0248 ms/帧 |
| 仅 feeder 144 帧 | 3.558 | 3.558 | 0.0247 ms/帧 |

边际成本：双机构 − 仅 indexer = 0.0466 ms/帧；双机构 − 仅 feeder = 0.0467 ms/帧；
工件 + 额外校验 = 0.0219 ms/帧。

**长时轴说明（已写入 JSON `long_timeline_note`）**：576 帧是 144 帧数据 4× 拼接（每周期 57.6 帧，不整除 144），
不是有效工艺周期，**不施加互锁**，只用于证明每帧成本随轴长保持稳定（0.0714 → 0.0515 ms/帧）；
被验证的工艺跨度是 144 帧。数据总帧 800（200×4）、偏移沿用配置 offset 29（首→29、尾→604，均在范围内）。

**浏览器侧实测**（`qa/browser_qa.json`，WebGL2）：顺序应用 144 帧 + 渲染前校验，`apply_ms_total=27.2`、
`apply_ms_per_frame=0.1896`（Chrome，含页面构建后首次调用开销）；与 Node 数值不同属正常（引擎/环境不同）。

## 7. 浏览器 QA 与独立进程重载（`qa/run_qa.py`，16/16 PASS）

页内 `?mode=qa`（真实 Chrome + WebGL2 + 与官方页相同的脚本顺序）：
`frames=144, apply_errors=0, unique_transform_hashes=144, interlock_ok=true, violations=0`，
状态计数与 Node 完全一致，`payload_delivered_frame=44` 与 Node 一致。

跨进程重载：10 个主帧（3, 17, 29, 46, 61, 77, 95, 111, 128, 141），每帧由**两个独立 Chrome 进程**
以绝对帧号（`mode=frame&camera=off`）打开；结果：10/10 两进程哈希相同，且 10/10 等于 Node 顺序哈希
（跨引擎/跨进程逐位一致）：

| 帧 | hash（进程 A = B = Node） |
|---:|---|
| 3 | `670ff481` |
| 17 | `af665359` |
| 29 | `7e671055` |
| 46 | `64ab4d25` |
| 61 | `ebdcd2b0` |
| 77 | `09cccf11` |
| 95 | `6830ac2c` |
| 111 | `d14a6fb9` |
| 128 | `8c13026a` |
| 141 | `49823451` |

成片校验：自研 MP4 与官方 MP4 均 `1280×720 / 24/1 / 144 帧 / 6.000 s`；144 张 PNG 全部 > 8000 字节
（min 59 150、max 65 068，`blank_frames=[]`）；5 张静帧存在且覆盖 `wide / index_closeup / feed_closeup / top`。

## 8. 三类证据严格区分

| 类别 | 产物 | 生成方式 |
|---|---|---|
| **官方 HyperFrames render** | `renders/official_multi_mechanism_scene_6s.mp4`、`validation/official_check_multi_mechanism.json`、`validation/official_render_multi_mechanism.log` | `npx hyperframes check/render` 作用于隔离项目 `official_multi_mechanism_scene/`（`HYPERFRAMES_BROWSER_PATH` + `--workers 1 --no-browser-gpu`），exit 0，583.8 KB，15.5 s |
| **自研逐帧测试** | `renders/multi_mechanism_scene_6s.mp4`、`renders/multi_mechanism/frames/*.png`、`renders/multi_mechanism_scene_contact_sheet.png`、`renders/stills/*.png`、`validation/render_results.json` | `scripts/render_samples.py`：每帧一个独立无头 Chrome 进程（绝对帧号，随机访问）+ ffmpeg（libx264 crf 18） |
| **人工视觉审查** | `qa/MANUAL_VISUAL_REVIEW.md` | 逐张查看联系表（12 帧）与 5 张静帧的人工记录，不是自动断言 |

两者互不冒充：官方 MP4 只证明官方链路、构图与 HUD 可渲染；运动学/互锁正确性由 Node 套件与浏览器 QA 证明；
样片可读性由人工审查记录。官方 `check` 中 1 条 runtime warning（three.js build 弃用提示）与 1 条 craft warning
为已知非阻塞项，errorCount 全 0。

## 9. 复现

```bash
cd experiments/MechanicalMultiMechanismScene01
node validation/test_scene_structure.js     # 27/27
node validation/test_determinism.js         # 15/15
node validation/test_interlock.js           # 16/16
node validation/test_performance.js         # 4/4
node scripts/export_spatial_frames.js && python scripts/run_spatial_check.py
python scripts/render_samples.py --workers 4
python qa/run_qa.py                         # 16/16

# 官方链路（隔离安装的 CLI 在 experiments/HyperFramesRuntimeValidation01）
python scripts/assemble_official_project.py
cd ../HyperFramesRuntimeValidation01
export HYPERFRAMES_BROWSER_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
npx hyperframes check  ../MechanicalMultiMechanismScene01/official_multi_mechanism_scene --json --no-cache
npx hyperframes render ../MechanicalMultiMechanismScene01/official_multi_mechanism_scene \
  --fps 24 --workers 1 --no-browser-gpu \
  --output ../MechanicalMultiMechanismScene01/renders/official_multi_mechanism_scene_6s.mp4
```

> 本机环境注意：`reg.exe` 被沙箱 Program Blacklist 拦截（Chrome 遥测）不影响 exit=0；若 `.hyperframes/`
> 或 `~/.cache/hyperframes/locks/render.lock` 残留会使 CLI 的 post-render 清理步骤报
> `SAFE_DELETE_BULK_CONFIRM_REQUIRED`（此时 MP4 已写好），重跑前清理这两个缓存即可得到干净日志。
