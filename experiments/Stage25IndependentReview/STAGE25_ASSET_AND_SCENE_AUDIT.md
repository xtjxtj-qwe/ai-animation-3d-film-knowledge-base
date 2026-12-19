# Stage 25 三维模型与资产审核

> 审核对象：`learning/bridge-foundation-03` @ `03b745f1b84bd53221c5451332bc27abe4ed5219`
> 审核环境：Windows / PowerShell 7.6.4；Node v22.23.2；Blender 4.5.10 LTS（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）；Chrome 无头 CDP；ffmpeg
> 资产审核总结论：**PASS**。Stage 25 全部跟踪资产真实存在、可在对应工具中打开/运行，模型数量、尺寸、朝向与文档一致，Blender 文件与 Three.js 运行时均无损坏或缺失依赖；存在 2 张截图的非字节级渲染差异与若干报告数字口径问题（低严重度，非阻塞，见 §6）。

## 1. 资产清单与哈希

### 1.1 总览

Stage 25 提交相对 Stage 24 基线 `7af74da` 涉及 73 个文件（清单与 Git blob/worktree 双份 SHA256 见 `evidence/asset_manifest.tsv`，74 行含表头，15,530 bytes；worktree 字节数因 `core.autocrlf` 与 Git blob 不同）：

| 类别 | 数量 | 位置（相对 `experiments/BridgeFoundation01/`） |
|---|---|---|
| 三维资产 | 2 | `assets/BRIDGE01_stage25_library.blend`、`assets/stage25_model_dump.json` |
| 渲染/捕获产物 | 14 | `renders/stage25/`：3 个 MP4 + `views/` 11 个 PNG |
| 验证输出 | 6 | `validation/stage25_{model_structure_checks,extra_tests,browser_qa_report,blender_geometry_report,video_report,document_check_report}.json` |
| 原始日志 | 7 | `logs/stage25_*.log` |
| 源码 | 18 | `src/core/stage25/**`、`src/validation/stage25_checks.js`、`src/scenes/stage25.{html,js}` |
| 参数配置 | 1 | `config/stage25_params.js` |
| 自动化测试 | 8 | `tests/stage25_*`（7 个主测试 + README/辅助） |
| 课程/导读/文档 | 21 | `knowledge/` 7、`lessons/` 6、`STAGE25_REPORT.md`、`STAGE25_GAPS.md`、`GENERIC_MODULES_INDEX.md`、`BRDG_01_14_TOTAL_INDEX.md`、根 `README.md` 等 |

### 1.2 关键资产哈希（Git blob 规范 LF；`evidence/asset_manifest.tsv`）

| 文件 | 大小（bytes） | SHA256（Git blob） | 核验结果 |
|---|---:|---|---|
| `assets/BRIDGE01_stage25_library.blend` | 12,645,437 | `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` | worktree 实测一致；Blender 4.5.10 LTS 后台打开成功 |
| `assets/stage25_model_dump.json` | 4,880,395 | `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0` | worktree CRLF 5,085,064 bytes SHA `3c0f504f...`；fresh 导出 blob 同 SHA，除 `generated_at` 外语义完全一致 |
| `renders/stage25/stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | 独立重捕获 SHA 完全一致；报告一致 |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` | 独立重捕获 SHA 完全一致；报告一致 |
| `renders/stage25/stage25_assembly_demo.mp4` | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` | 独立重捕获 SHA 完全一致；报告一致 |
| `renders/stage25/views/ANIM_animation_t6.5.png` | 154,095 | `97def9b90900df60b95d308929bc7004102cccd30748a76855bf8a2bb003b194` | 重捕获字节一致 |
| `renders/stage25/views/ANIM_standard_overview.png` | 164,861 | `54096ee5d6ac8411a8998036cf36d69eaeea0233fd86166a24c89314f59f75cc` | 重捕获字节一致 |
| `renders/stage25/views/ASM_standard_overview.png` | 144,836 | `570db0542d3dfd748d301e93a8a0daa0f01ed6e49caea233cf78a2097fe72751` | 重捕获字节一致 |
| `renders/stage25/views/CMP_animation_t6.5.png` | 138,459 | `9677baeb17429951de79ecdace2713c3793bb92609ef089dcf64f75f51c253c5` | **重捕获 SHA 不同（同字节数）**，见 F-07 |
| `renders/stage25/views/CMP_standard_overview.png` | 160,156 | `528f198e90d53e50412372b21d4b14976fccf4487bc459335b9b8c1022c10dc8` | 重捕获字节一致 |
| `renders/stage25/views/CONB_standard_overview.png` | 120,545 | `731054fdb7ed4e5e5f75737b3310354a9b549e6d87fe24c5e937464c0024d8e1` | 重捕获字节一致 |
| `renders/stage25/views/CONC_standard_overview.png` | 127,164 | `20d132efcc779d221d1299f6f2b3d80f2a82bee3470eb8da06100a20bad865cf` | 重捕获字节一致 |
| `renders/stage25/views/DECK_standard_overview.png` | 177,291 | `5b798e8faea1a1102db5102584ef93eb661e5a0f2a628d3cc4a390267e0d7750` | 重捕获字节一致 |
| `renders/stage25/views/ENVP_standard_overview.png` | 163,874 | `246f37f7f2ccb59e378606c50ffc23c5338c26172f9069458b577028128a54ca` | 重捕获字节一致 |
| `renders/stage25/views/ENVU_standard_overview.png` | 180,290 | `057ea72fc4ab7f9ce33e44b2edfaf278062cb20f2784c7bb27d64647cd75ed37` | **重捕获 SHA 不同（同字节数）**，见 F-07 |
| `renders/stage25/views/ENVV_standard_overview.png` | 174,049 | `e534894e3daad3c921182fc44d0a0d0574cdd883172f431be39777cbe614458c` | 重捕获字节一致 |

（PNG 的 SHA256 为工作树文件值；Git blob 哈希另见 `evidence/asset_manifest.tsv`。11 张视图中 9 张独立重捕获后**字节级完全一致**，2 张差异见 §5。）

## 2. Blender 资产实测（直接打开已提交 `.blend`）

以只读方式用 Blender 4.5.10 LTS 后台打开审核对象中的 `assets/BRIDGE01_stage25_library.blend`，实测记录在 `evidence/blend_open_summary.json`：

| 检查项 | 实测结果 |
|---|---|
| 打开结果 | 成功；scene `Scene`，Blender 版本 4.5.10 LTS |
| collection | 9 个：`STAGE25_DECK` 123、`STAGE25_ASM` 148、`STAGE25_CONB` 62、`STAGE25_CONC` 58、`STAGE25_ENVP` 219、`STAGE25_ENVV` 301、`STAGE25_ENVU` 248、`STAGE25_ANIM` 215、`STAGE25_CMP` 222 |
| 对象总数 | 1596（`MESH` 1594 + `EMPTY` 2） |
| EMPTY 根节点 | `ASM_ROOT_ASM`、`ASM_ROOT_CMP`（各位于 `STAGE25_ASM`、`STAGE25_CMP` 集合） |
| 父子关系对象 | 368 |
| 材质 | 45 |
| 外部依赖 | `missing_libraries=[]`、`images=[]`（无外部库/图片） |
| 异常几何 | `meshes_with_zero_verts=[]`、`meshes_non_manifold_hint=0` |
| 真实性属性 | `truthfulness_props=["STRUCTURE_VALIDATED"]` |
| 构件合计 | 1594 个网格构件（与 9 场景 standard 模型合计 123+147+62+58+219+301+248+215+221=1594 一致） |

说明：

- `STAGE25_REPORT.md` 称 `BRIDGE01_stage25_library.blend`“1594 对象”，实际 `bpy.data.objects` 总数为 1596（1594 个 MESH 构件 + 2 个组织用 EMPTY 根节点）；报告所指为网格构件数，与 Blender 报告 `totals` 口径一致，但表述应补充说明（主报告 F-04 相关说明/建议）。
- 重建 `stage25_blender_check.py` 新生成的 `.blend` 与提交件大小同为 12,645,437 bytes，但 SHA256 为 `f707d91e2a819cd507265bdb904ea5dc557356fd773c0d31e61308f22c682f9f`，与提交件 `1bfb62a4...` 不同；原因为 `.blend` 内部元数据/时间非确定。独立直接打开**提交版**已确认集合/对象/几何均正常，此非确定性不影响资产可用性。
- `.blend` 保存的是 9 场景 standard 库（1594 构件）；wide 变体（125/149/62/58/237/320/266/233/239）由 Stage 25 生成器与 Three.js 运行时按参数生成并已验证，未单独存入 `.blend`。这是既定资产组织方式，报告已说明，不构成阻塞。

## 3. Three.js 场景实际运行（浏览器无头实测）

`stage25_browser_qa.mjs` 在独立工作树启动内置 HTTP 服务，用 Chrome 无头打开 `src/scenes/stage25.html` 并逐场景验证（`evidence/fresh_validation/stage25_browser_qa_report.json`）：

| 场景 | 浏览器实测构件/关系/图层 | 模型 hash_full（对应模型） | 运行结果 |
|---|---|---|---|
| DECK | 123 / 85 / 16 | `6526fba5`（`18774164`） | 加载/渲染/显隐/时间轴正常；DECK 无装配/施工/动画 |
| ASM | 147 / 123 / — | `b8939fcd` | 加载正常；装配演示 `p=0` 147 件离位 → `p=0.5` 74 件离位（`assembled_count=73/147`）→ `p=1` 0 件离位；`disassemble(0.25)` 与 `assemble(0.5)` 差异 38 个节点 |
| CONB | 62 / 96 / — | `5192b810` | 施工时间轴 14 s：`moved0=62`、`movedMid=37`、`movedEnd=0`；播放/暂停/继续/重播正常 |
| CONC | 58 / 93 / — | `602a6e43` | 施工时间轴 16 s：`moved0=58`、`movedMid=28`、`movedEnd=0`；动画演示正常 |
| ENVP | 219 / 125 / — | `a2c21364` | 加载/渲染/显隐/相机/时间轴正常 |
| ENVV | 301 / 190 / — | `7efd2cbf` | 加载/渲染正常 |
| ENVU | 248 / 125 / — | `f8223d27` | 加载/渲染正常 |
| ANIM | 215 / 125 / — | `339bc016` | 动画 15 s：`moved0=0`、`movedMid=22`、`movedEnd=0`；对象关闭 `movedMeshes=0`、相机关闭 `camera_override_defined=false` |
| CMP | 221 / 125 / — | `1b3e315f` | 装配 `p=0` 209/221 件离位（12 个环境占位节点零向量：8 树 + 4 建筑）→ `p=0.5` 99 件离位 → `p=1` 0 件；施工 7 s `moved0=8/movedMid=5/movedEnd=0`；动画 8 s `moved0=0/movedMid=10/movedEnd=0`，相机轨道定义正常 |

- 46/46 检查通过；9 场景全部加载，`page_errors=0`、`fatal=0`；与提交报告 46 项 `id/scene/passed/actual` 完全一致。
- 验证内容包括：`probe()` 构件/关系/图层数、canvas 尺寸与像素非空、构件显隐、场景切换、`setTime`、`setAssemblyState`、`setObjectMotion`/`setCameraMotion`、play/pause/resume/replay、镜头轨道与物体轨道分离。Three.js 场景确为运行时真实渲染与几何求值，不是静态图片冒充。
- 局限：本次浏览器运行验证的是 standard 变体；wide 变体由 Node 模型检查覆盖（444/444），未逐场景做浏览器 wide QA。

## 4. 动态样片与逐帧证据

| 文件 | 帧信息 | 尺寸 | 独立重捕获结果 |
|---|---|---|---|
| `renders/stage25/stage25_anim_showcase.mp4` | 151 帧（10 fps 捕获→30 fps 编码）；111/151 帧有位移；单构件 31 个位姿；最多 25 物体同时运动；15.1 s | 995,037 B | `ok=true`，SHA256 与提交件完全一致 |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 85 帧；84/85 帧有位移；14.17 s | 283,322 B | `ok=true`，SHA256 与提交件完全一致 |
| `renders/stage25/stage25_assembly_demo.mp4` | 30 帧；`p=0` 147 件离位 → `p=1` 归位；6 s | 151,597 B | `ok=true`，SHA256 与提交件完全一致 |

- 逐帧图像序列（`.gitignore` 忽略的中间产物）在独立工作树捕获为 266 个 PNG、35,988,260 bytes（ANIM 151 + CONB 85 + ASM 30）；`STAGE25_REPORT.md` L170 所写“280 文件 / 37.3 MB”与实际不符（F-03），但 MP4 成品与报告中的帧数（151+85+30）一致。
- 视频由浏览器真实场景逐帧读取并编码；镜头/构件位移来自场景对象状态变化，不是静态截图拼接。视频证据仅证明程序化运动学表现，不等同于物理/工程正确（真实性上限 `KINEMATICS_VALIDATED`）。

## 5. 截图核验（`renders/stage25/views/`，11 张）

- 独立重新运行 `stage25_browser_qa.mjs` 生成的 11 张截图与原提交同名文件比较（`evidence/gate2_artifact_hash_comparison.txt`）：
  - **9 张字节级一致**（`SAME`）。
  - **2 张不同**（`DIFF`）：`CMP_animation_t6.5.png`（原/新均 138,459 B，SHA256 不同）、`ENVU_standard_overview.png`（原/新均 180,290 B，SHA256 不同）。
- 差异属 Chrome 无头/GPU 渲染的像素级非确定性（文件名、字节大小、场景内容一致；同一批中其余截图和全部 3 段 MP4 哈希完全一致）。未发现截图与场景不符、使用独立示意图冒充 Three.js 截图或截图缺失的情况。
- 截图与视频仅作为 visual 证据，核心几何/构件数/装配/动画结论由自动化检查、模型 dump 与 Blender 实测共同支撑，不单凭截图判定。

## 6. 资产/场景问题与小节结论

| 编号 | 严重度 | 位置 | 问题 | 影响与建议 |
|---|---|---|---|---|
| F-07 | 低 | `CMP_animation_t6.5.png`、`ENVU_standard_overview.png` | 独立重捕获 2/11 截图 SHA 不同（字节数相同），像素级非确定性 | 不影响几何与动态验证；如需逐字节复现截图，应固定软件渲染/环境并在文档披露 |
| F-03 | 低 | `STAGE25_REPORT.md` L170 | 逐帧序列写 280 文件/37.3 MB；实测 266 PNG/35,988,260 bytes | 修正报告；帧序列未入库，不影响已提交资产 |
| F-04 | 低 | `STAGE25_REPORT.md` L126/L146 | 写“321 构件场景”；最大为 ENVV wide 320 构件；blend 对象“1594”实际总对象 1596（1594 MESH + 2 EMPTY） | 明确“网格构件”与“对象总数”口径并修正 320 |
| F-08 | 低 | `assets/stage25_model_dump.json` | LF blob 4,880,395 bytes；Windows CRLF 检出 5,085,064 bytes | 说明 Git blob/导出与工作树字节差异；内容一致 |
| F-09 | 低 | `CMP` 浏览器 `assembly_demo` | `p=0` 时 `assembled_count=12/221`、`moved=209`（12 个零向量节点为 8 树 + 4 建筑），但 `state_label=separated` | 不违反当前检查规则；建议文档注明静态环境占位不参与拆解位移 |

**GATE 2 资产与场景审核结论：PASS（无阻塞问题）。** 所有关键资产真实存在、可打开/可运行、哈希可复核；模型数量、结构、组件命名与课程/配置/验证一致；Stage 25 技术资产本身未发现损坏、缺失或伪造情形。资产使用上限为 `STRUCTURE_VALIDATED`（静态几何/装配）+ `KINEMATICS_VALIDATED`（程序化动画），不包含工程仿真或 Cycles/Remotion 成片渲染能力。