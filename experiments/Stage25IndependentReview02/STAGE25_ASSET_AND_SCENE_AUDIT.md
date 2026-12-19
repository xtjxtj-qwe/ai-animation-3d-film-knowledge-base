# Stage 25 资产、场景与跨引擎实物审核

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`（WP-05）
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`（分支 `audit/stage25-review-fix-01`）
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Blender `4.5.10 LTS`、Node `v22.23.2`、Chrome `159.0.8154.108`（headless SwiftShader）、FFmpeg `9.1-full_build-www.gyan.dev`
- 证据：`evidence/recompute_results.json`、`evidence/model_dump_crosscheck.json`、`evidence/blender_asset_probe.json`、`evidence/browser_probe.json`、`evidence/camera_probe.json`、`evidence/camera_ssim_psnr.txt`、`evidence/browser_samples/*.png`

## 1. 实际执行的独立探针与退出码

| 探针 | 实际命令（审核 worktree 脚本） | 退出码 | 输出证据 |
|---|---|---|---|
| 模型/资产复算与哈希 | `review02_recompute.mjs`（`TEST_WT=E:\stage25-review02-test-wt`） | `0` | `evidence/recompute_results.json` |
| Blender 只读资产核对（提交 blend） | `& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b "E:\stage25-review02-wt\experiments\BridgeFoundation01\assets\BRIDGE01_stage25_library.blend" --factory-startup --python experiments\Stage25IndependentReview02\scripts\review02_blender_probe.py -- <dump.json> <out.json>` | `0` | `evidence/blender_asset_probe.json`；stdout `REVIEW02_BLENDER_PROBE {...}` |
| dump 与独立 Model.build 交叉核对 | `node experiments/Stage25IndependentReview02/scripts/review02_dump_crosscheck.mjs` | `0` | `evidence/model_dump_crosscheck.json` |
| 浏览器实物探针（ENVV wide / CMP / ANIM） | `$env:TEST_WT='E:\stage25-review02-test-wt'; node experiments\Stage25IndependentReview02\scripts\review02_browser_probe.mjs` | `0` | `evidence/browser_probe.json`、`evidence/browser_samples/{ENVV_wide_probe,CMP_assembly_p0,CMP_assembly_p05,CMP_assembly_p1,ANIM_t6.5_*}.png` |
| 相机运动视图影响探针（默认视图对照） | `$env:TEST_WT='E:\stage25-review02-test-wt'; node experiments\Stage25IndependentReview02\scripts\review02_camera_probe.mjs` | `0` | `evidence/camera_probe.json`、`evidence/browser_samples/CAM_camera_{on_override,off_default,off_after_reset}.png`；SSIM/PSNR 见 `evidence/camera_ssim_psnr.txt` |

- 浏览器探针复用 test worktree 的 `tests/browser_harness.mjs` 启动同一静态 Three.js 页面（`src/scenes/stage25.html`），但断言与采样逻辑为审核独立编写；`pageErrors=[]`。
- Blender 以 `-b --factory-startup` 打开审核 worktree 中与提交 blob 一致的 blend，脚本不保存、不修改 blend；只读统计对象/集合/包围盒。

## 2. 9 个标准场景与 1594 构件统计口径

独立 `Model.build` 与提交 dump 逐场景核对（`evidence/model_dump_crosscheck.json`，`all_match=true`）：

| 场景 | 课程 | standard 构件 | standard 关系 | standard hash | wide 构件 | wide hash | Blender 网格对象 | Blender collection 对象（含 Empty） |
|---|---|---:|---:|---|---:|---|---:|---:|
| DECK | BRDG-09 | 123 | 85 | `18774164` | 125 | `990aa4c0` | 123 | 123 |
| ASM | BRDG-10 | 147 | 123 | `b8939fcd` | 149 | `f0d2bcec` | 147 | 148（+1 Empty） |
| CONB | BRDG-11 | 62 | 96 | `5192b810` | 62 | `da483877` | 62 | 62 |
| CONC | BRDG-11 | 58 | 93 | `602a6e43` | 58 | `3a6c3d96` | 58 | 58 |
| ENVP | BRDG-12 | 219 | 125 | `a2c21364` | 237 | `180c4c37` | 219 | 219 |
| ENVV | BRDG-12 | **301**（标准最大） | 190 | `7efd2cbf` | **320**（wide 最大） | `e009f81c` | 301 | 301 |
| ENVU | BRDG-12 | 248 | 125 | `f8223d27` | 266 | `3a30db12` | 248 | 248 |
| ANIM | BRDG-13 | 215 | 125 | `339bc016` | 233 | `528feb13` | 215 | 215 |
| CMP | BRDG-14 | 221 | 125 | `1b3e315f` | **239** | `22cb8283` | 221 | 222（+1 Empty） |
| **合计** | | **1594** | | | **1689** | | **1594** | **1596** |

**口径说明**：`1594` 是 **9 个标准场景（standard 变体）的网格构件总数**（123+147+62+58+219+301+248+215+221=1594）。Blender 资产同为 1594 个网格对象，另含 2 个 Empty 根节点（`ASM_ROOT_ASM`、`ASM_ROOT_CMP`），因此 `bpy.data.objects` 总数为 **1596**；`STAGE25_ASM`/`STAGE25_CMP` collection 对象计数分别为 148/222 是包含各自根 Empty 的结果。所有 9 场景 standard/wide 的构件数与 hash 均与独立 `Model.build` 一致；dump 内 9 场景无重复 ID。

## 3. Blender 提交资产只读核对

`evidence/blender_asset_probe.json`（Blender 4.5.10 LTS，只读打开提交态 blend）：

- 9 个 collection：`STAGE25_DECK 123`、`STAGE25_ASM 148`、`STAGE25_CONB 62`、`STAGE25_CONC 58`、`STAGE25_ENVP 219`、`STAGE25_ENVV 301`、`STAGE25_ENVU 248`、`STAGE25_ANIM 215`、`STAGE25_CMP 222`；对象总数 1596 = 1594 MESH + 2 EMPTY（`ASM_ROOT_ASM`、`ASM_ROOT_CMP`）。
- 将 dump 中全部 1594 个构件 ID 与 Blender 网格对象名集合比较：`missing_count=0`、`extra_meshes_count=0`；自定义属性与对象名一一对应（对象名即构件 ID）。
- 对全部 1594 个网格用 `matrix_world @ bound_box` 计算世界包围盒（mm）并与 dump `bbox` 比较：**最大误差 0.001831 mm**，超过 2 mm 阈值的不匹配数 **0**。
- 资产统计：45 个材质、12,752 顶点、9,564 多边形；对象均为闭合盒体网格（几何检查另由 Blender 测试 29 项/0 failures 复核）。
- 提交 `BRIDGE01_stage25_library.blend` 哈希：12,645,437 bytes，SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`。
- **重建差异披露**：干净 test worktree 的 `stage25_blender_check.py` 重建 blend 同为 12,645,437 bytes，但 SHA256 为 `d974f5449215e0340e0aeee1e1cf4959fea58d63366d0084a70c0a156fd0c916`；属 Blender 保存序列化非确定性，提交资产未改，几何/命名/包围盒独立核对一致。

## 4. Three.js 浏览器实物探针（实际渲染 + 网格位置）

### 4.1 标准场景切换与 ENVV wide（抽样标准/最大场景）
- 独立探针 `setScene('ENVV'); setVariant('wide')`：`variant=wide`、`components=320`、`visible=320`、**`meshCount=320`、`visibleMeshes=320`**、`triangles=7680`、`calls=640`、`nonBackgroundRatio=0.27357`、`glError=0`；页面无异常。截图 `evidence/browser_samples/ENVV_wide_probe.png` 显示真实三维山谷、河道、三跨桥、道路与护栏等几何（非平面背景/非二维贴图）。
- 9 个标准场景规模与 wide 最大场景（ENVV wide=320）、标准最大（ENVV standard=301）、CMP wide=239 均已独立复算并与 Blender/dump 对应。

### 4.2 CMP 场景：装配过程、拆解过程、零位移环境构件（真实 `meshPositions()` 位移）
独立探针在 CMP（221 构件）调用 `setAssemblyState` 并读取全部网格实际世界位置 `meshPositions()`：

| 状态 | `assembly_state` | `probe.movedMeshes` | 相对 base 真实位移网格数 | 观察 |
|---|---|---:|---:|---|
| assemble p=0 | `separated`，`assembled_count=12`，`total=221`，`offsets_applied=209` | 209 | **209** | 桥梁主体/桥面/吊装辅助共 209 件离位；12 个环境节点（8 树 + 4 建筑）原位 |
| assemble p=0.5 | `assembling`，`122/221`，`offsets_applied=99` | 99 | **99** | 中间态，部分构件就位，位置较 p0 明显变化（截图 p05 与 p0 可见差异） |
| assemble p=1 | `assembled`，`221/221`，`offsets_applied=0` | 0 | **0** | 全部构件回到静止位 |
| disassemble p=0.25 | `disassembling`，`165/221`，`offsets_applied=56` | 56 | **56**（与 p0.5 有 44 个网格不同、与 p0 有 154 个不同） | 拆解方向真实产生不同位移，不是简单复用装配态 |

- 零位移环境节点实测：`CMP-TREE-L-01`、`CMP-TREE-R-01`、`CMP-BUILDING-01` 在 p=0 位置与 base 完全相同（`movedAtP0=false`），验证了 F-09 的“零位移=环境占位不参与拆解”解释，而非构件缺失或装配失败。
- 截图 `CMP_assembly_p0.png` / `CMP_assembly_p05.png` / `CMP_assembly_p1.png` 视觉确认：p0 桥面/纵梁/护栏/支座等明显分离悬浮，p0.5 部分归位、部分仍悬浮，p1 形成完整桥梁与周边环境。

### 4.3 ANIM 场景：时间轴边界与真实构件运动

独立读取模型轨迹信息并实测 `meshPositions()`（`evidence/browser_probe.json` → `anim_timeline`）：

- 时间轴总长 `duration=15 s`，声明含 `kind='camera'` 轨道与 `ANIM-GIRDER-S1-02` 等物体轨道；窗口约束 leader 为 `ANIM-GIRDER-S1-02`、follower 为 `ANIM-HOIST-01`，活跃窗口 `[4,12.5] s`。
- `setTime(0)`：`movedMeshes=0`；纵梁 `ANIM-GIRDER-S1-02` 位置 `[6, -2.316667, -0.88]`；吊装辅助 `ANIM-HOIST-01` 位置 `[6, -2.316667, 1.42]`。
- `setTime(6.5)`（窗口内中点附近）：`movedMeshes=22`；纵梁 `[6, 1.283333, 0.52]`（相对静止位 Z +1.4 m），吊装辅助 `[6, 1.283333, 2.82]`（与纵梁同步 +1.4 m，保持固定相对高差 2.3 m），说明物体位移与 `fixed_offset` 跟随同时真实发生。
- `setTime(15)`（末态）：`movedMeshes=0`，纵梁与吊装辅助均回静止位（与 t=0 相同）。
- `setTime(100)`（越界）：`getInfo().timeline.time=15`（钳制到 duration），`movedMeshes=0`。
- `setTime(12.6)`（窗口终点后 0.05 s）：约束 follower 与 leader 已解除跟随并回静止位；`movedMeshes=16`（其他轨道如护栏/铺装/防水/纵梁协同组仍在各自运动段），不伪称为全静止；与约束窗口边界一致。
- `setObjectMotion(false)` 时 `movedMeshes=0`、纵梁回静止位 `[6,-2.316667,-0.88]`（物体运动开关真实生效；截图 `ANIM_t6.5_object_off.png`）。

### 4.4 相机运动是否真正影响三维视图

由于首次探针序列先在开启状态后关闭相机，发现实现仅在 `mode==='timeline' && cameraMotionEnabled && cameraOverride.defined` 时写入相机位姿，关闭时**不会自动复位**——因此另行做独立受控探针（`review02_camera_probe.mjs`）：

| 状态（ANIM t=6.5） | `camera_motion` | `camera_override_defined` | `nonBackgroundRatio` | 三角形/绘制调用 | 纵梁位置 | 判定 |
|---|---|---:|---:|---|---|---|
| camera off + `setView('overview')`（默认视角） | false | false | 0.310646 | 5160 / 430 | `[6,1.28333,0.52]` | 基准 |
| camera on（镜头轨道 override） | true | true | 0.696019 | 5016 / 418 | `[6,1.28333,0.52]`（不变） | 相机真实影响三维投影/视锥裁剪，构件位置未被镜头改动 |
| 再次 off + `setView('overview')` | false | false | 与基准一致 | — | — | 复位后恢复 |

- `ffmpeg` 图像相似度（`evidence/camera_ssim_psnr.txt`）：
  - **on vs off 默认视角：SSIM All `0.747133`，PSNR average `18.562 dB`**（显著视觉差异）
  - on vs off 复位后：同样 SSIM `0.747133` / PSNR `18.562 dB`
  - off 默认 vs off 复位后：SSIM `1.000000` / PSNR `inf`（完全一致）
- 视觉截图对比（`browser_samples/CAM_camera_on_override.png` vs `CAM_camera_off_default.png`）确认 on 状态下是近景桥梁特写、off 状态是默认轴测视角；且构件位置不变，说明是纯相机视图变化，符合镜头轨道定义。
- **非阻塞交互观察**：关闭镜头运动按钮后不立即恢复默认相机，需 `setView`/视图按钮或切场景；`BRDG-13` §7“关闭镜头运动后使用用户轨道视角”表述略强于实现。该行为已记录并在总报告披露；不改变“镜头运动真实影响三维视图”的结论，也不构成伪造动画。

### 4.5 场景切换、参数输入与验证系统
- 浏览器探针通过 `window.BRIDGE25.setScene` 在同一页面完成 ENVV → CMP → ANIM 切换并正确重建网格与状态，`pageErrors=[]`。
- 参数验证系统：独立复算验证 `validateParams` 拒绝非法参数（`pavement_thickness_mm=-10` -> ok=false，errors 明确）；合法覆盖改变 hash 且构件数一致（F-06 OVR）；文档与 extra 测试 81/81 通过。

## 5. 模型结构与构件关系、是否存在“伪 PASS”

- 模型由唯一 `src/core/stage25/model25.js` + 参数源生成；dump 与独立 `Model.build` 的 9 场景构件数/关系数/hash 全部匹配（`model_dump_crosscheck.json`）。
- Blender 与 Three.js 均消费同一 `stage25_model_dump.json`/同源 `model25`：Blender 1594 网格 ID/包围盒与 dump 完全对应；Three.js 场景网格数/变体/实例与 dump 一致，因此“跨引擎对应”有数据契约与实物对象名/包围盒证据支撑，**不是**因为两引擎输出相近就声称物理正确。
- 未发现依靠硬编码或恒真断言制造 PASS：
  - 模型检查 18 次运行中适用项 444 项，C06/C07/C08/T06 等均有独立负向变异触发失败（见 `STAGE25_CODE_AND_TEST_AUDIT.md`）。
  - 浏览器动画/装配位移通过 `meshPositions()` 与 `probe().movedMeshes` 实测，非仅 JSON 字段数量；ENVV wide 320 实际绘制 320 网格；CMP 实际移动 209/99/56 个网格；ANIM 实际移动 22 个网格并回位。
  - 视频与浏览器截图均实际解码/查看（见 `STAGE25_VIDEO_AND_VISUAL_AUDIT.md`）。
- 抽样覆盖检查表（WP-05 要求）：
  - 标准场景：9 场景全量复算 + 浏览器 QA 9 场景；Blender 9 collection；典型 DECK 由课程文档与 dump/Blender 核对。
  - ENVV wide：独立浏览器探针实测 320 网格非背景渲染。
  - CMP 场景：独立浏览器探针实测装配/拆解与零位移环境节点。
  - 装配过程：CMP p=0→0.5→1 真实网格位移 209→99→0。
  - 拆解过程：CMP disassemble 0.25 真实位移 56，与装配态不同。
  - 时间轴边界：ANIM t=0 / 6.5 / 15 / 100 / 12.6 及约束窗口起终点检查（另 T06 独立变异 +500 mm 触发 FAIL）。

## 6. 真实性等级与限制（保守结论）

| 等级 | 结论 | 说明 |
|---|---|---|
| `STRUCTURE_VALIDATED` | 成立 | 几何/构件/关系/装配派生位置/包围盒一致；Blender 与 Three.js 同源对应 |
| `KINEMATICS_VALIDATED` | 成立（上限） | 装配/拆解/时间轴/施工为真实网格位移与插值；受时间窗口与轨迹控制，无动力学 |
| `VISUAL_VALIDATED` | 有限成立（展示层） | 浏览器实际渲染与视频捕获真实；画面为低多边形教学示意，不代表视觉品质优秀 |
| `PHYSICS_VALIDATED` | **未达到** | 无受力/动力学/材料/接触/荷载求解；不得因跨引擎对应或动画播放正常而升级 |
| `ENGINEERING_VALIDATED` | **未达到** | 无规范/承载/稳定/排水/防撞/施工安全验算；所有参数为教学假设 |

**限制**：教学模型为盒体/定向段简化几何，尺寸与轨迹为教学假设；无网格级碰撞检测（GAP-178）；Blender 资产为静态几何库，无 Blender 动画驱动（GAP-179）；组合模块跨领域真实调用未验证（GAP-181）。