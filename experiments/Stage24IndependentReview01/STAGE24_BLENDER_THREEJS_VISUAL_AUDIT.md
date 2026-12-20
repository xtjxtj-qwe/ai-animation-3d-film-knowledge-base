# Stage24 Blender、Three.js、SVG、截图与视频真实性审核（WP-05）

- 被审核分支/SHA：`learning/bridge-foundation-02` @ `7af74da443627712e10b94d992b08f886a38a01f`
- 审核日期：2026-12-20
- 审核方式：源码核查 + 独立打开 Blender 原资产 + 独立复跑 Blender/浏览器/视频检查 + 哈希比对 + 人工目视抽检截图与视频抽帧
- 声明：本审核将静态渲染、动画预览与真实三维交互严格区分；**本阶段没有结构受力的真实动画或物理仿真**，Stage24 的全部成果为程序化教学近似模型与展示。

## 1. Blender 资产审核

### 1.1 原资产身份（审核工作树，未修改）

| 项目 | 值 |
|------|-----|
| 文件 | `experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend` |
| 字节数 | 4,898,251 |
| SHA-256 | `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649`（与报告/知识文档记录一致） |
| Git blob 与审核开始时一致 | 是（`evidence/protected_assets_audit.json`：`hash-object` = target blob） |

### 1.2 独立打开与内容检查

- 使用 Blender 4.5.10 LTS `--background --factory-startup` 直接打开原 `.blend`（只读，不保存），输出 `evidence/logs/blender_independent_open.log`：
  - `BLENDER_OPEN_OK 4.5.10 LTS`；
  - 集合对象计数：`STAGE24_CS=168`、`STAGE24_CSH=168`、`STAGE24_LIB=39`、`STAGE24_SB=126`、`STAGE24_SUB=36`，合计 537；
  - `TOTAL_OBJS=537`、`MESH_OBJS=537`；所有 537 个 MESH 均为 8 顶点/6 面的闭合盒体网格，`BAD_MESH_COUNT=0`（与 GAP-170 披露的“闭合盒体网格近似”一致）。
- 独立复跑 `tests/stage24_blender_check.py`（在 detached 测试工作树内，退出码 0，日志 `evidence/logs/stage24_blender_check.py.log`，结果 `evidence/results/stage24_blender_geometry_report.json`）：
  - 5 个场景全部匹配：`CS 168 / CSH 168 / SB 126 / SUB 36 / LIB 39`；
  - `objects=537`、`expected_objects=537`、`vertices=4296`、`faces=3222`、`geometry_failures=0`、`checks=16` 全部 `ok=true`；
  - 模型与 Blender 的包围盒最大差：CS 0.001773 mm、CSH 0.001587 mm、SB 0.001904 mm、SUB 0.000916 mm、LIB 0.003052 mm，远小于 1 mm 容差；
  - 场景总体积 CS 517.891075 m³、CSH 514.949267 m³、SB 1075.89222 m³、SUB 814.252103 m³、LIB 167.710337 m³（仅作几何/体积统计，不代表结构或工程量）。
- **F-08 披露**：在测试工作树中 Blender 脚本重新保存了该测试副本，其字节 SHA-256 变为 `ac33cc41dec9685c8848d03b9a8ba38ec4815a2f69395b2db3450dc5f832de9e`（字节数仍 4,898,251）；这是 Blender 再次保存产生的二进制差异，对应同一几何/对象结构并经 16 项脚本检查通过。**审核工作树中的原始 `.blend` 未被脚本触碰，保持 `0c10a2b6…0649`**；测试工作树副本未提交。

## 2. Three.js 场景与浏览器 QA 审核

### 2.1 源码级真实性核查

`experiments/BridgeFoundation01/src/scenes/stage24.html` 与 `stage24_scene.js` 核查：

- HTML 直接加载 `three.min.js`（仓内 `Mechanical3DRenderingHyperFrames01/src/three.min.js`）、`units.js`、`stage24_params.js`、`component_library.js`、四个场景构建器与 `model24.js`、`stage24_scene.js`，没有静态替代图或预烘焙截图冒充三维场景；
- `stage24_scene.js:7-27` 创建 `THREE.WebGLRenderer`、`THREE.Scene`、`PerspectiveCamera`、半球光与两盏平行光及 `modelRoot`；
- 场景构建（约 `:40-66`）：遍历统一模型 `Model.build(...)` 的构件，按 `geometry_kind` 用 `THREE.BoxGeometry` 或基于 `obb_basis` 的旋转矩阵创建真实 `THREE.Mesh` 与 `MeshStandardMaterial`，单位转换统一为 mm→m（`/1000`），`userData` 保存构件 id/baseCenter/decompose offset；
- 提供 `window.BRIDGE24` API（`setScene`/`setVariant`/`setOverrides` 等）与 `window.__ready`，截图与 QA 通过真实浏览器执行页面脚本、WebGL 渲染与交互完成；
- 相机、灯光、材质、显隐/拆解为程序化展示控制，不是结构分析/施工模拟。

### 2.2 本轮浏览器 QA 结果

- 命令 `node tests/stage24_capture_scene.mjs`（Chrome 159 headless），退出码 0，日志 `evidence/logs/stage24_capture_scene.mjs.log`，结果 `evidence/results/stage24_browser_qa_report.json`；
- `checks=52 pass=52 fail=0 screenshots=16 ok=true`、`pageErrors=[]`；QA 覆盖 WebGL 可用性、五场景/双变体加载、模型同步、overrides 更新、显隐/拆解/恢复、查询、面板/视图切换与无页面异常；
- 16 张截图位于原始资产 `renders/stage24/views/`，在测试工作树中重现的 16 张截图与审核工作树原件逐张 SHA-256 完全一致（0 张差异），证明确为当轮真实执行结果。

### 2.3 截图人工目视抽检

已直接目视抽检 4 张原始 overview 截图（副本已收录于 `evidence/screenshots/`）：

| 截图 | 观察到的内容 | 与课程/模型对应 |
|------|--------------|------------------|
| `CS_standard_overview.png` | 深色背景前的双塔斜拉桥三维模型：双塔柱/横梁、由塔向主梁扇形展开的斜拉索、桥面梁体、过渡墩、承台、群桩与地面/引道占位；左侧面板显示 Stage24 / BRDG-05、CS、standard、构件 168 等信息 | 与 CS 168 构件/2 装配及 BRDG-05 双塔扇形斜拉桥一致 |
| `SB_standard_overview.png` | 双塔悬索桥：双塔与鞍座、主跨下凹主缆、竖直吊索、加劲梁、两侧边跨主缆与重力式锚碇、墩台/桩基；左侧面板显示 BRDG-06、SB、standard、126 构件 | 与 SB 126 构件及主缆/吊索/鞍座/锚碇组成一致 |
| `SUB_standard_overview.png` | 梁桥下部结构：主梁、盖梁/墩帽、双柱墩、支座、承台、群桩、桥台/翼墙/背墙、引道与路基/地层占位；左侧面板显示 BRDG-07、SUB、standard、36 构件 | 与 SUB 36 构件及下部结构组成一致 |
| `LIB_standard_overview.png` | 构件库目录：按列排列的梁/索塔/拉索/下部结构/支座/附件等 28 个展示实例（含 H/A/门形/塔柱+横梁组合索塔装配）；左侧面板显示 BRDG-08、LIB、standard、39 构件 | 与 LIB 39 构件/4 装配/28 项 covered_types 一致 |

- 未目视全部 16 张（其中包含 wide/exploded/hidden 等变体视图）；已确认全部 16 张存在且哈希与原始基线逐张一致，并由浏览器 QA 52/52 覆盖其生成路径。未发现静态替代图、白屏、缺面或明显错误比例；该抽检不等于对每个视角/每个构件逐像素审查。

## 3. SVG 图纸审核

- 本轮复跑 `stage24_generate_drawings.mjs` 生成 `drawings=17` 个 SVG；复跑 `stage24_check_drawings.mjs` 得 `files=17 checks=22 pass=22 fail=0 ok=true`，结果 `evidence/results/stage24_svg_parameter_report.json` 与 `stage24_svg_drawing_manifest.json`。
- 17 个 SVG 是二维投影参数示意（非施工图，GAP-173），检查内容为参数/标注/视图与模型量对应；审核工作树中 17 个原始 SVG 的 blob 与目标提交一致（未修改）。
- 未逐一人工目视全部 17 个 SVG 的图形质量；其生成与参数对应关系由脚本检查及本轮真实生成验证。

## 4. 视频资产审核

| 项目 | 实际值/核验 |
|------|-------------|
| 文件 | `experiments/BridgeFoundation01/renders/stage24/stage24_validation_preview.mp4` |
| 字节数 | 1,095,850 |
| SHA-256 | `67ed2cf1b1189db1addc400de050385f4d45cf96799155bbddb4b9de60a4a14b`（审核工作树原件与测试工作树重新生成文件完全一致） |
| 容器/编码 | MP4（mov,mp4,m4a,3gp,3g2,mj2）/ H.264 / yuv420p |
| 分辨率/帧率 | 1280×720，30/1 fps（avg 30/1） |
| 时长/帧数 | 28.766667 s，`nb_read_frames=863` |
| 解码检查 | `ffmpeg -v error -i <mp4> -f null -` 全片解码无错误；抽取 t=1/10/20/27 s 四帧成功并收录 `evidence/screenshots/video_frame_*.png` |
| 内容性质 | 由 16 张真实浏览器截图按每张 1.8 s 合成的截图蒙太奇验证预览（16×1.8≈28.8 s；实得 28.766667 s，符合帧取整），**不是施工阶段动画、结构受力动画或索力/形变动画**；`validation/stage24_video_report.json` 的 `kind=screenshot_montage_validation_preview` 与 GAP-171 均如实披露 |
| 人工抽检 | 目视 `video_frame_t1s.png`、`video_frame_t20s.png`：画面为带标题/参数标注的截图蒙太奇帧，与截图资产内容一致，无花屏/黑帧/明显损坏；未逐帧人工观看全部 863 帧，以全片解码 + 资产哈希 + 脚本来源验证补足 |

- 结论：视频真实性表述准确（它是验证预览蒙太奇而非结构动画/物理仿真）；不将“视频成功渲染”解释为物理或工程验证通过。

## 5. 视觉/资产边界结论

- Blender 原资产可独立打开，对象/集合/网格数（537）与报告、模型 dump、检查脚本一致；几何为教学尺度闭合盒体近似，无错误法线/退化/缺失检查异常（脚本 0 failures），但这只是教学几何完整性，不是真实工程建模质量认证。
- Three.js 场景真实加载同源模型并以 WebGL 渲染，52 项 QA 通过、16 张截图真实且哈希可追溯；不是静态替代图。
- 原截图、原 SVG、原 `.blend`、原 MP4 在审核工作树中均未被修改；仅测试工作树重生成副本（未提交）。
- 视觉验证范围局限：抽取 4 张截图 + 4 帧视频人工目视，其余依赖哈希、脚本与 QA；未做逐张全量目视、未检验真实施工/受力/运动学表现（本阶段亦不宣称达到这些等级）。