# Three.js → Remotion Video Pipeline Report (WP-04)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Scope: validate that a real Three.js scene (loading the Blender-exported GLB) is driven by Remotion frame time and rendered to a decodable MP4. **The output is a technical validation sample only; it is not a Stage36 course asset, bridge animation, or final film.**

## 1. Result

| Requirement | Actual result |
|---|---|
| Duration | **12.000 s** (within required 10–15 s) |
| Resolution / FPS / codec / container | **1920×1080**, **30/1 fps**, **H.264 High**, MP4 (`mov,mp4,m4a,...`), 360 frames |
| Output file | `outputs/pipeline_validation.mp4` — **4,021,174 bytes**, SHA-256 `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67` |
| Audio | **No audio stream** (1 video stream, 0 audio streams; CLI `--muted`; no BGM/SFX/voice-over) |
| Real pipeline | `@remotion/three` `<ThreeCanvas>` + `@react-three/fiber` `useLoader(GLTFLoader, staticFile('test_scene.glb'))` + `useCurrentFrame()`; real GLB loaded at runtime; camera pose and model rotation change every frame. **Not** a pre-rendered video, not static images stitched together. |
| Render | exit **0**, wall-clock **69.253 s**, failures `[]`, errors `[]`; 360 R3F frame handles cleared; 0 delayRender timeouts; 0 WebGL context lost; 0 render errors |
| Full decode | `ffmpeg -v error -nostdin -xerror -i outputs/pipeline_validation.mp4 -f null -` exit **0**, stderr empty, 0.664 s |
| Frame validation | **PASS** (`evidence/frame_validation.json`); 360 unique decoded frame MD5s, 0 blank frames, 359/359 adjacent-frame pairs differ, 5/5 sampled frames non-blank, 5/5 sampled consecutive pairs differ, first vs last clearly different |
| Repeatability | Second full render + SSIM check **PASS**; visually equivalent (SSIM min **0.998611**, mean **0.999192**), but **NOT byte-identical** across runs and not claimed as bit-exact |

Machine-readable evidence: `evidence/render_log.json`, `evidence/video_integrity.json`, `evidence/frame_validation.json`, `evidence/render_repeatability.json`.

## 2. Real Three.js scene inside Remotion

Project: `src/remotion/` (fresh minimal project; it does not modify or copy archived Stage35 template code). Versions: Remotion 4.0.550, `@remotion/three` 4.0.550, `@react-three/fiber` 8.18.0, React 18.3.1, Three.js 0.160.0, TypeScript 5.6.3, Node 22.23.2.

- `src/index.ts` registers the root; `src/Root.tsx` registers Composition **`PipelineValidation`** with `width=1920`, `height=1080`, `fps=30`, `durationInFrames=360` (via `VIDEO` in `src/sceneParams.ts`).
- `src/PipelineValidation.tsx`:
  - `<ThreeCanvas width={width} height={height} camera={...} gl={{antialias:true, preserveDrawingBuffer:true, powerPreference:'high-performance'}} onCreated={handleCreated}>`
  - `<Scene>` uses `staticFile('test_scene.glb')` and `useLoader(GLTFLoader, glbUrl)`; the served public GLB is byte-identical to `assets/test_scene.glb` (same SHA-256; wrapper verifies hash sync).
  - `CameraRig` reads `useCurrentFrame()` and computes the camera in `useLayoutEffect` (so pose is applied in the same frame draw). With normalized time `u = frame / (durationInFrames - 1)`:
    - base camera/target from Blender record mapped by `C = Rx(-90°)`: base position `[5.8, 4.4, 6.6]`, target `[0.35, 0.8, 0]`;
    - **continuous camera orbit** around target: `orbitAngle = 0.55 * sin(2πu)` rad; continuous **vertical lift** `0.90*u`; **push-in** `radiusScale = 1 - 0.10*u`; FOV fixed 22.8951925° / aspect 16:9;
    - per frame the camera position/lookAt is recomputed from the frame index — not a static camera, not a single reused still.
  - **Model state change:** `<primitive object={model} rotation={[0, 0.75*u, 0]} />` rotates the imported GLB continuously from 0 to 0.75 rad over the clip.
  - Three.js lights and background are deterministic (`hemisphereLight`, `directionalLight`, two `pointLight`s, linear background color) so frames reproduce a consistent scene; the Blender-exported object geometry/materials come from the real GLB.
  - An overlay *inside the test video* labels it `Stage36 Pipeline Validation · Technical Sample` and `NOT A STAGE36 COURSE ASSET` with frame counter/time; this is a technical validation watermark/label, not course typography.

## 3. Render command, environment, and logs

Command (invoked by `scripts/render_pipeline.mjs`; wrapper enforces Node 22.23.2 and GLB hash sync):

```text
node node_modules/@remotion/cli/remotion-cli.js render src/index.ts PipelineValidation
  <delivery>/outputs/pipeline_validation.mp4
  --codec=h264 --crf=18 --pixel-format=yuv420p --gl=angle
  --browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe"
  --concurrency=2 --timeout=60000 --log=verbose --muted --overwrite
```

Wrapper command: `node scripts/render_pipeline.mjs` (cwd recorded as `src/remotion`, exit 0). Render log: `evidence/logs/remotion_render.log` (211,154 bytes); wrapper JSON: `evidence/render_log.json`; wrapper stdout capture: `evidence/logs/render_pipeline_stdout.log`.

| Render log field | Measured |
|---|---|
| Node | `v22.23.2` (lock check pass) |
| Composition | `PipelineValidation`, `src/index.ts` |
| Codec / CRF / pixel-format requested | h264 / 18 / yuv420p |
| OpenGL renderer | `angle` (logged), browser executable logged, concurrency 2 logged |
| Output | 4,021,174 bytes; SHA-256 `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67` |
| Exit code / pass | 0 / true |
| Wall-clock duration | **69.253 s** |
| R3F frame-handle cleared lines | **360** (one per frame; expected 360) |
| `<ThreeCanvas/>` creation handle cleared lines | 2 |
| `delayRender` timeout failures | 0 |
| `render error` lines / `exception` lines | 0 / 0 |
| `WebGL context lost` lines | 0 |
| Failed frames | `[]` |
| Rendered progress lines in log | 419 |
| Resource sampler | PowerShell process-tree working-set/private-memory sampler every ~2 s, 35/35 valid samples |
| Peak process-tree working set | **2,032.5 MB** |
| Peak process-tree private bytes | 2,198.2 MB |
| Peak process count | **17** (node/esbuild/chrome/cmd processes) |
| Minimum machine free memory | 13,540.8 MB |
| Sample resource usage | Peak saw max process names `node.exe:1,esbuild.exe:1` recorded by sampler label; full per-sample series in `render_log.json` |

Additional still pre-checks before the full render: `remotion still` for frames 0/180/359 produced `evidence/stills/still_000.png`, `still_180.png`, `still_359.png` and confirmed camera/model state changes; those are pre-checks, while the final video evidence below comes from the actual 360-frame render.

## 4. Video integrity and complete decode

Evidence: `evidence/video_integrity.json` (`pass=true`), ffprobe JSON `evidence/logs/ffprobe.json`, decode log `evidence/logs/ffmpeg_decode.log`.

| Check | Measured | Pass |
|---|---|---|
| Format/container | `mov,mp4,m4a,3gp,3g2,mj2`, duration `12.000000`, size `4,021,174`, bit_rate `2,680,782` | true |
| Streams | 1 video stream, **0 audio streams** | true |
| Video codec/profile | `h264`, High, 1920×1080 | true |
| Pixel format | **`yuvj420p`** (full-range H.264 YUV 4:2:0, color_range pc, bt470bg) — note: CLI requested `--pixel-format=yuv420p`; Remotion feeds full-range MJPEG frames to libx264, so ffprobe reports `yuvj420p`. Valid H.264; full decode passes; documented, not hidden. | true |
| Frame rate | `r_frame_rate=30/1`, `avg_frame_rate=30/1` | true |
| Frame count | `nb_frames=360`, decoded `nb_read_frames=360` | true |
| Full decode (`-xerror`) | exit 0, stderr empty, 0.664 s | true |
| Render-log consistency | render log present/pass, exit 0, output SHA/bytes match actual video, R3F handles=360, delayRender failures=0, context lost=0 | true |

## 5. Frame-level evidence

Command: `python scripts/validate_video.py` (exit 0, log `evidence/logs/validate_video_stdout.log`); raw stat logs `ffmpeg_signalstats.txt`, `ffmpeg_adjacent_diff.txt`, `ffmpeg_framemd5.txt`. Full machine data: `evidence/frame_validation.json` (`pass=true`).

### 5.1 All-frame scans (360 frames, not just screenshots)

- `signalstats` parsed for every frame: 360 contiguous frame indices 0..359; YAVG min **126.076**, max **139.222**, mean **132.255**; minimum `(YMAX−YMIN)` = **250**; `blank_frame_indices=[]` (threshold: mean luma < 8 and/or tiny dynamic range; none). No empty/blank frames.
- Adjacent-frame difference via `tblend` all 359 consecutive pairs: YAVG min **0.117538**, mean **0.405313**, median **0.430378**, max **0.724571**; pairs below near-identical threshold = **0**. No repeated static frames / no missing-frame repeats.
- `framemd5`: **360 unique decoded frame MD5s**, no adjacent identical frames, first frame MD5 ≠ last frame MD5.

### 5.2 Sampled frames 0 / 90 / 180 / 270 / 359

| Frame | PNG path | Bytes | PNG SHA-256 | Non-dark pixel ratio | Blank? |
|---:|---|---:|---|---:|---|
| 0 (first) | `evidence/frames/frame_000.png` | 249,273 | `0e92ea34bb8b069c5454527a6d719e01b5db32498367310079ff27d1e842d174` | 0.999845 | false |
| 90 | `evidence/frames/frame_090.png` | 264,397 | `737d8f86ea4459f17e4521d66e078aa989204b4083627f3e8fe54940fbb403e1` | 0.999849 | false |
| 180 (middle) | `evidence/frames/frame_180.png` | 266,383 | `28a334fd97005ab5cf46fdb94015d6131e548c8857ccb73f1b37a76c70927955` | 0.999843 | false |
| 270 | `evidence/frames/frame_270.png` | 294,898 | `d5d7ed352db4f1486f55399baae91b8b28c83a99ed32d289333af030bb51b4ee` | 0.999835 | false |
| 359 (last) | `evidence/frames/frame_359.png` | 245,546 | `32a97b678d63b512ca746c2b561960bc838791413635a7b43e69ac6592fffd5a` | 0.999843 | false |

All sampled frames exist, are 1920×1080, non-blank, and have different PNG hashes. Evidence includes first, middle, last and two additional frames.

### 5.3 Consecutive sampled pairs + first-vs-last

| Pair | mean_abs_diff_rgb | changed pixel ratio (>8/255) | Thresholds (mean >0.05, ratio >0.001) | Pass |
|---|---:|---:|---|---|
| 0 → 1 | 0.608783 | 0.017606 | pass | true |
| 89 → 90 | 0.270143 | 0.009171 | pass | true |
| 179 → 180 | 0.714547 | 0.019742 | pass | true |
| 269 → 270 | 0.274839 | 0.010275 | pass | true |
| 358 → 359 | 0.717038 | 0.018024 | pass | true |
| **frame 0 vs frame 359** | **24.483932** | **0.317740** | mean >0.5, ratio >0.01 | **true** |

This confirms actual temporal state change: camera orbit/lift/push-in + model rotation progress continuously across the clip; consecutive frames are not repeated stills, and the last frame is clearly different from the first.

## 6. Failure handling and resource cleanup implemented

In `src/remotion/src/PipelineValidation.tsx`:
- **GLB load / render failure:** errors thrown by `useLoader(GLTFLoader, ...)` or descendant scene rendering are caught by `SceneErrorBoundary`; `componentDidCatch` calls Remotion `cancelRender(error)` so the render fails loudly instead of silently outputting blank frames; fallback UI identifies the failure.
- **WebGL context loss:** `onCreated` attaches a `webglcontextlost` listener that calls `event.preventDefault()`, logs an error and calls `cancelRender(...)`, aborting the render instead of continuing with missing frames; listener is removed on cleanup.
- **Frame timing / missing R3F frame:** `CameraRig` applies camera state in `useLayoutEffect` against the current Remotion frame. In actual logs, R3F cleared exactly **360** frame handles and Remotion reported **0** delayRender timeouts; wrapper enforces `--timeout=60000`; a timed-out frame would fail the CLI exit code. Failed frames array is empty.
- **Resource release / repeated rendering:** scene cleanup traverses cloned meshes and disposes geometry/material/textures, and calls `useLoader.clear(GLTFLoader, glbUrl)` so a repeated mount/render re-parses the GLB rather than reusing disposed buffers. This was exercised by a full second render in a new process and by Remotion's still/render invocations; logs show all handles cleared and no context loss.
- **Empty/blank frame detection:** `validate_video.py` scans all 360 frames for luma/dynamic range, adjacent differences, framemd5 uniqueness, and extracts sampled PNGs; no blank or missing frame was found.
- **Wrapper safeguards:** `scripts/render_pipeline.mjs` checks Node is exactly `v22.23.2`, checks `assets/test_scene.glb` and `src/remotion/public/test_scene.glb` hashes are equal, records CLI stdout/stderr, exit code, wall-clock time, output SHA/bytes, and process-tree resource samples.

No render failure occurred; no fallback workaround was needed.

## 7. Repeat-render check (honest reproducibility statement)

A second complete render was executed through the same wrapper to a temporary output (`<worktree>/.tasktmp/pipeline_validation_repeat.mp4`), then compared by `python scripts/check_repeatability.py --repeat-video ... --repeat-log ...` (exit 0; `evidence/render_repeatability.json`; repeat render log retained as `evidence/logs/remotion_render_repeat.log` and `evidence/logs/repeat_render_log.json`; repeat log stdout `evidence/logs/check_repeatability.log`).

| Field | Primary | Repeat |
|---|---:|---:|
| Bytes | 4,021,174 | 4,023,062 |
| SHA-256 | `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67` | `1b269ef62bbd168a6e0adad10c0bcf3223628360bf4e868744e28f6c9d702446` |
| Exit code / pass | 0 / true | 0 / true |
| Render duration | 69.253 s | 69.662 s |
| R3F handles cleared | 360 | 360 |
| delayRender failures / context lost | 0 / 0 | 0 / 0 |
| Full decode | exit 0 | exit 0 |
| Peak process tree working set | 2,032.5 MB | 1,983.5 MB |
| Peak process count | 17 | 17 |

Repeat comparison:
- Both videos have 360 frames and decode cleanly.
- Decoded frame MD5s: **35 / 360 identical**, **325 / 360 different**; first-frame MD5 identical (`03bcd34482f714b58f39b4f29dd89cb5`).
- Per-frame FFmpeg SSIM over all 360 frames: min **0.998611**, mean **0.999192**, max **1.0**; frames below 0.99 = **0**; frames below 0.999 = 165.
- Checks all true (`primary_full_decode_pass`, `repeat_full_decode_pass`, `primary_360_frames`, `repeat_360_frames`, `repeat_render_log_pass`, `repeat_r3f_handles_cleared_360`, `ssim_frames_360`, `ssim_min_ge_0_99`, `ssim_mean_ge_0_995`, `decoded_frames_visually_equivalent`).

**Interpretation:** the process is repeatable and visually equivalent across runs (frame pixels/MP4 bytes vary slightly due to GPU/WebGL rasterization and parallel H.264 encoding). **Bit-exact video reproducibility is NOT claimed.** The temporary repeat MP4 was removed after its SHA/SSIM were recorded (inventory in `evidence/logs/temp_cleanup_inventory.json`); the primary `outputs/pipeline_validation.mp4` and repeat logs are retained.

## 8. Commands, inputs, outputs, exit codes

| Step | Command (cwd: `experiments/Stage36PipelineValidation` unless noted) | Exit | Main output |
|---|---|---:|---|
| Typecheck | `node node_modules/typescript/bin/tsc --noEmit` (cwd `src/remotion`) | 0 | no errors (`evidence/logs/remotion_typecheck.log`) |
| Composition registration | `node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts` (cwd `src/remotion`) | 0 | `PipelineValidation 30 1920x1080 360 (12.00 sec)` (`evidence/logs/remotion_compositions.log`) |
| Still pre-checks | `remotion still` for frames 0/180/359 | 0 | `evidence/stills/*.png` (`evidence/logs/remotion_still_*.log`) |
| Full render | `node scripts/render_pipeline.mjs` | 0 | `outputs/pipeline_validation.mp4`, `evidence/render_log.json`, `evidence/logs/remotion_render.log` |
| Integrity + frame validation | `python scripts/validate_video.py` | 0 | `evidence/video_integrity.json`, `evidence/frame_validation.json`, frames/logs |
| Repeat render | `node scripts/render_pipeline.mjs --output <tmp>/pipeline_validation_repeat.mp4 --log <tmp>/repeat_render_log.json --log-name remotion_render_repeat.log` | 0 | temporary MP4 (later cleaned), repeat logs retained |
| Repeat comparison | `python scripts/check_repeatability.py --repeat-video <tmp>/... --repeat-log <tmp>/repeat_render_log.json` | 0 | `evidence/render_repeatability.json` |

Input: self-authored minimal test GLB (`assets/test_scene.glb`, SHA `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc`) and fresh Remotion/Three.js source under `src/remotion/`. Outputs: all listed above. No failed item; any known limitations are disclosed in Section 9.

## 9. Disclosures / boundaries

1. This is a **generic test-scene technical validation sample** (12 s, no audio), not a Stage36 bridge animation or course film; it must not be counted as formal Stage36 output.
2. `ffprobe` reports pixel format `yuvj420p` (full-range H.264) even though `--pixel-format=yuv420p` was passed; this is valid H.264 and fully decodes. If a downstream pipeline strictly requires limited-range `yuv420p`, an additional color-range conversion/check should be validated at Stage36 production; not claimed here.
3. Repeat renders are visually equivalent but not byte-identical; bit-exact reproducibility is not claimed.
4. GPU/WebGL choice: Remotion render used Chrome ANGLE; no exhaustive cross-GPU/CI/cloud renderer matrix was tested.
5. The test validates the minimal GLB scene, not every Remotion feature (e.g., audio mixing, Lambda/cloud rendering, complex shaders, paid add-ons, or Remotion 5.x behavior).
6. Audio policy for Stage36 formal films is not decided here; see `ASSET_READINESS_REPORT.md` and updated ledger (`audio_policy`).