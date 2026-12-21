# 最小 Smoke Test 与最小渲染验证报告（WP-04 C/D）

- 状态：**SMOKE_TEST: PASS**
- 任务：`TASK-STAGE36-DEPENDENCY-INSTALLATION-AND-ENVIRONMENT-VALIDATION-01`
- 汇总证据：`evidence/smoke_results.json`（9,936 B，SHA-256 `9031c017a10801a2f20824ba4d615e5dc313f05b16e17f57c07e3bff0aee7074`，`pass=true`）
- 执行脚本：`scripts/run_smoke_tests.py`
- 范围：仅最小功能验证，不是 Stage36 正式课程、正式模型或正式作品；未启动 Stage36 Wave1。

## 1. 测试环境与隔离方式

- 临时项目目录：`<worktree>/.tasktmp/smoke`（G 盘内），测试结束后整体删除。
- 依赖隔离：临时 smoke 项目的 `node_modules` 通过 Windows junction 指向既有安装目录 `experiments/Stage36PipelineValidation/src/remotion/node_modules`，未复制 283MB 依赖。
- 环境重定向：`TEMP`、`TMP` 指向 `<worktree>/.tasktmp/temp`，`npm_config_cache` 指向 `<worktree>/.tasktmp/npm-cache`；Chrome 使用既有系统浏览器 `C:/Program Files/Google/Chrome/Application/chrome.exe`；未向 C/D/E/F 盘写入 smoke 文件。
- 清理结果：`smoke_temp_removed=true`、`node_modules_junction_removed=true`、`target_node_modules_still_exists=true`。

## 2. 汇总结果

`evidence/smoke_results.json` 共 21 项检查，全部为 `true`，`pass=true`。

| 验证项 | 命令/方式摘要 | 退出码 | 耗时 | 结果 | 日志/证据 |
|---|---|---|---|---|---|
| Three.js 最小场景 | Node ESM 导入 `three`，创建 `Scene`、`Mesh(BoxGeometry(1,1,1), MeshStandardMaterial)`，检查 revision/子对象/包围盒 | 0 | 0.274s | PASS | `evidence/logs/smoke_threejs_scene.log` |
| `@remotion/three` 导入 | Node ESM 动态 `import('@remotion/three')`，检查导出 | 0 | 0.604s | PASS | `evidence/logs/smoke_remotion_three_import.log` |
| Smoke 组合 TypeScript 编译 | `tsc --noEmit -p .tasktmp/smoke/tsconfig.json` | 0 | 4.248s | PASS | `evidence/logs/smoke_tsc_no_emit.log` |
| Remotion 最小渲染 | `remotion render src/index.ts Stage36Smoke ... --codec=h264 --gl=angle --browser-executable=<Chrome> --bundle-cache=false` | 0 | 44.615s | PASS | `evidence/logs/remotion_smoke_render.log` |
| Remotion 视频解码 | `ffmpeg -v error -xerror -i stage36_smoke.mp4 -f null -` | 0 | 0.101s | PASS | `evidence/logs/ffmpeg_decode_smoke.log` |
| FFmpeg 最小独立编码/解码 | `lavfi color 160x90 10fps 0.5s` → `libx264` → `ffprobe` + 全量解码 | 0 / 0 | 0.100s 编码 | PASS | `evidence/logs/ffmpeg_min_encode.log`、`ffmpeg_min_decode.log` |
| Blender 后台启动与最小脚本 | `blender.exe --background --factory-startup --python blender_smoke.py` | 0 | 1.158s | PASS | `evidence/logs/blender_smoke.log` |

## 3. 各 Smoke Test 明细

### 3.1 Three.js 最小场景

- `threeRevision`: `160`（对应 three `0.160.0`）
- `sceneChildren`: `1`
- `geometryType`: `BoxGeometry`
- `positionVertices`: `24`
- `boxSize`: `[1, 1, 1]`（在施加旋转前测量）
- `rotationY`: `0.25`
- 结果：PASS。

### 3.2 `@remotion/three` 导入

- 导出检查：`hasThreeCanvas=true`，可见导出包含 `ThreeCanvas`、`useOffthreadVideoTexture`、`useVideoTexture`。
- 结果：PASS。

### 3.3 React/TypeScript 编译

- 临时 smoke 工程使用 TypeScript `5.6.3` 编译 `src/index.ts`、`src/Root.tsx`、`src/SmokeScene.tsx`，`tsconfig` 启用 `strict: true`、`jsx: react-jsx`、`moduleResolution: Bundler`、`noEmit: true`。
- `tsc --noEmit` exit 0，无输出；与既有工程 `tsc --noEmit`（`evidence/logs/tsc_no_emit.log`，exit 0）共同确认 React/TypeScript 编译链正常。
- 结果：PASS。

### 3.4 Blender 后台最小测试

- Blender：`4.5.10 LTS`（hash `6dc0b208d1b5`，built 2026-05-19）
- 命令：`blender.exe --background --factory-startup --python <smoke>/out/blender_smoke.py`
- 输出关键行：
  - `BLENDER_SMOKE_START 4.5.10 LTS`
  - `Info: Saved as "blender_smoke.blend"`
  - `BLENDER_SMOKE_OK 4.5.10 LTS 4 ['Camera', 'Cube', 'Cube.001', 'Light']`
- 临时 `.blend` 439,827 B，SHA-256 `f6d7acb5fe67e51bfa266bc03ac465d2065399330748146b25d8e34ec480127a`（仅临时文件，已随 smoke 目录删除，未作为正式资产保留）。
- 日志中存在 Blender 自带基础笔刷素材相对路径 Warning（非致命，exit 0，不影响脚本执行）。
- 结果：PASS。

### 3.5 FFmpeg 最小独立编码/解码

- 编码输入：`lavfi color=c=blue:s=160x90:r=10`，时长 0.5 秒。
- 编码输出：H.264，`yuv420p`，`160×90`，`10/1 fps`，5 帧，时长 `0.500000` 秒，无音轨。
- 临时文件大小：1,735 B；SHA-256 `2dccf3422ac42648fee1a21507fc2b669c240e372fd2569dbcf58e95d838d9c1`（临时文件已删除）。
- 编码 exit 0，`ffprobe` 成功，全量解码 exit 0。
- 结果：PASS。

## 4. 最小 Remotion 渲染验证（D）

### 4.1 测试 Composition

- 名称：`Stage36Smoke`
- 技术栈：`remotion` + `@remotion/three` `<ThreeCanvas>` + `@react-three/fiber` 生命周期 + `three` 旋转立方体。
- 画面：深色背景，橙色 3D 立方体随帧旋转（`rotation.y = 0.25 + frame * 0.18`），叠加小字 `Stage36 dependency smoke · frame N/6`。
- 渲染参数：`--codec=h264 --crf=28 --pixel-format=yuv420p --gl=angle --browser-executable=C:/Program Files/Google/Chrome/Application/chrome.exe --concurrency=1 --muted --bundle-cache=false --overwrite --log=verbose --timeout=60000`。

### 4.2 渲染结果（实际 ffprobe 与解码结果）

| 指标 | 实测值 |
|---|---|
| 退出码 | `0` |
| 渲染耗时 | `44.615` 秒 |
| 分辨率 | `320 × 180` |
| 帧率 | `10/1` fps（`r_frame_rate=10/1`，`avg_frame_rate=10/1`） |
| 帧数 | `6` |
| 视频时长 | `0.600000` 秒（容器与视频流均 0.600000 秒） |
| 编码格式 | `h264`（High profile，level 1.2，tag `avc1`） |
| 像素格式 | `yuvj420p`（ffprobe 实测；color_range `pc`） |
| 码率 | 65,053 bps（文件整体约 84,640 bps） |
| 音轨 | 0（无音轨，`--muted`） |
| 文件大小 | 6,348 B |
| 文件 SHA-256 | `0eb868be8478e2ae352ff55803a26e36005d7df8e30becb8199c021fbfb592e6` |
| 文件保留路径 | `evidence/smoke/stage36_smoke.mp4` |
| 容器注释 | `Made with Remotion 4.0.550` |
| FFmpeg 全量解码 | exit 0（`ffmpeg -v error -xerror -i ... -f null -`） |
| 渲染日志 | `evidence/logs/remotion_smoke_render.log`（exit 0，44.615 秒） |
| ffprobe 原始结果 | `evidence/logs/ffprobe_smoke.log` |
| 解码日志 | `evidence/logs/ffmpeg_decode_smoke.log` |

### 4.3 抽样帧验证

| 帧 | 保留路径 | 大小 | SHA-256 | RGB 统计（320×180×3=172,800 字节） | 非空判定 |
|---:|---|---:|---|---|---|
| 0 | `evidence/smoke/frame_000.png` | 18,116 B | `fde1b227ae237a44ea611fd4ab5a6b098f62518736fecc8cc64a2c6c9e7f0a9b` | min 0 / max 255 / mean 36.377 / std 48.612 | true |
| 5 | `evidence/smoke/frame_005.png` | 18,976 B | `5e387d4c1071aac63be97183c252384288380018ca3bf93e6650bff82012c269` | min 0 / max 255 / mean 35.398 / std 46.207 | true |

- 两帧 SHA-256 不同，且均非纯色/空白，确认帧变化实际渲染。
- 保留的证据总计约 43.4KB（视频 6,348 B + 两帧 37,092 B）；其余临时文件已删除。

## 5. 自检过程说明

- Smoke 脚本首次执行时，唯一失败项为测试脚本自身的 `threejs_scene_box_size_1` 断言：原脚本先对立方体施加 0.25 弧度旋转再计算 AABB，包围盒不再等于 `[1,1,1]`，并非 Three.js 功能失败。已修正为旋转前测量局部包围盒，并重跑整套 Smoke Test；最终 `smoke_results.json` 为第二次完整通过的结果（`pass=true`，21/21 项）。
- Remotion 渲染使用系统 Chrome 与 `--bundle-cache=false`，未出现首次 `compositions` 的 Headless Shell 自动下载问题；验证后检查确认 `node_modules/.remotion` 与 `node_modules/.cache` 均不存在。

## 6. SMOKE_TEST 结论

所有要求的最小功能测试均已真实执行并留下日志、ffprobe、解码与哈希证据；没有使用 `NOT_RUN` 冒充通过，也没有制作 Stage36 正式作品。判定 **SMOKE_TEST: PASS**。