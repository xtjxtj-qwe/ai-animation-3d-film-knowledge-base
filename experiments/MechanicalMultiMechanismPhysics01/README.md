# Stage 15 · 多机构协同 + 真实物理交互（MechanicalMultiMechanismPhysics01）

Geneva 分度机构（Stage 11/13 数据，kinematic）+ 曲柄滑块送料机构（Stage 13 数据，kinematic）+ 动态工件（Rapier dynamic）+ 静态导向/端挡，跑在同一个 Three.js 场景与同一条主时间轴上。工件的每一个位置都来自物理积分，代码里没有任何对动态刚体的位置写入。

- 分支：`learning/mechanical-multi-mechanism-physics-01`（基础 `learning/mechanical-physics-interaction-01`）
- 时间基准：固定物理步长 **1/120 s**、输出 **24 fps**、每帧 **5 子步**、144 帧 = 6.000 s
- 状态：Node 33/33（421 断言）、浏览器 18/18、确定性 7/7、6 个场景矩阵；样片为自研逐帧适配器渲染（**非**官方 HyperFrames Runtime）

## 目录

```
config/scene_config.js              唯一数据源（时序/工件/导轨/推头/Geneva/工艺阈值/接收区/视角）
src/adapters/geneva_kinematic_bridge.js   Geneva 角度→位姿桥，支持 delay 相位
src/coordination/                  工件状态检测 + 工艺状态机（互锁/违规/周期结论）
src/validation/                    2.5D SAT、接触分类、逐帧场景校验
src/runtime/                       runtime：boot/reset/advance/gotoFrame/walk/snapshot/summary + 逐帧哈希
src/scenes/                        Three.js 场景（固定相机、四视角、seekFrame 钩子）
src/scenarios/                     6 个场景矩阵 + 结果落盘
src/util/reuse.js                  只读定位 Stage 13/14 目录与 Rapier
tests/                             Node 测试、浏览器 QA、逐帧抓取、渲染清单
validation/                        机器可读结果（JSON）
logs/                              运行日志（*.log 被 .gitignore 忽略，需 git add -f）
renders/                           MP4 / 联系表 / 关键帧
knowledge/                         5 份知识文档
```

## 运行

```bash
npm install                     # 只装 @dimforge/rapier3d-compat@0.21

npm test                        # Node 33 项 / 421 断言
npm run test:scenarios          # 6 场景 → validation/scenario_results.json 等
npm run test:determinism        # 7 项确定性检查
npm run test:browser            # headless Chrome QA 18 项（需要本机 Chrome）
npm run test:all                # 上面四步串联；任一步失败即非零退出

npm run capture:keyframes       # 8 张关键帧 + validation/keyframe_manifest.json
npm run capture:video           # 144 帧 PNG → renders/frames（不进 git）
npm run render:manifest         # 汇总 sha256 / ffprobe / 相机探针
```

MP4 编码（`capture:video` 之后）：

```bash
ffmpeg -y -framerate 24 -i renders/frames/frame_%04d.png \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -r 24 renders/physics_multi_6s.mp4
```

## 证据在哪

| 想确认什么 | 看哪里 |
|------------|--------|
| 工件是被物理推动的 | `validation/nominal_trace.json` 的 `workpiece.x` 逐帧序列、`step_samples`（120 Hz） |
| 互锁依据真实状态 | `validation/process_cycles.json` 的 `transitions[].reason` |
| 接触不是伪造的 | `validation/scenario_results.json` 的 `contact_intervals_120hz` + `summary.validation` |
| 确定性 | `validation/determinism.json`（7 检查 + 144 个基线哈希） |
| Node/浏览器一致 | `tests/browser_test_results.json`（B2/B3 组 144/144 哈希一致） |
| 视频真伪 | `validation/render_manifest.json`（sha256、ffprobe、相机探针、明确标注非官方渲染） |

## 环境

Node v22.23.2 / npm 10.9.8 / ffmpeg 9.1 / HeadlessChrome（本机 `C:\Program Files\Google\Chrome\Application\chrome.exe`，`--headless=new` + swiftshader）/ Rapier `@dimforge/rapier3d-compat@0.21.0`。

## 排错记录（都真实踩过）

1. `reservedIds` 是"禁用名单"不是"允许名单"，误把 `workpiece`/`pusher` 放进去会导致刚体不创建 → 保持 `['indexer','feeder','payload']`。
2. `scene_validator` 里 `forEach` 内的 `this` 不指向实例 → 用 `var self = this`。
3. 导轨内面初始压进工件 3.5 mm，推头接触了但工件推不动（位移仅 −0.092 mm）→ 修正导轨 y 与高度（12 mm）。
4. 导轨穿过 Geneva 轮盘体积（视觉与几何都不合理）→ 导轨起点改到 x=0.172，避让轮缘 2 mm。
5. `rail_low` 与 Stage 13 滑枕包络冲突 → 下半导轨只保留到 x=0.232，并在文档中说明"单侧为主"（GAP-088）。
6. 把"工件停在送料通道内"当拒绝理由 → Geneva 第一周期后被永久拒绝；真实规则是"推头必须退出"。
7. `zone_at_start=true` 的周期仍宣称 DELIVERED → 第二循环误报成功；改为不可宣称。
8. 面间隙判据忽略 Y 向 → 停放区的工件被当成"一直接触"（`no_blank_in_lane` 出现 0–714 步的全域接触）；加同通道判据后消失。

## 明确不做

不改 Stage 13/14 归档代码与运动学公式、不改 `main`、不用逐帧设位置或人工插值伪造动态运动、不把摄像机运动伪装成机构运动、不把 UNKNOWN 当 SAFE、不把碰撞事件当接触力、不宣称官方 HyperFrames Render 通过、不为通过测试而删测试或降断言。