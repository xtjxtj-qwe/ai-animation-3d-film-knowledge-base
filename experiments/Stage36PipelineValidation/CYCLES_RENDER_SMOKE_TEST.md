# Cycles Render Smoke Test Report (WP-05)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Scope: verify Cycles can enter the production environment using **background Blender + CPU still + CPU short sequence** smoke tests, and record actual device status. This is not a Cycles curriculum or a Bridge rendering deliverable. Cycles output is **not** required to enter the Remotion test chain in this task.

## 1. Result

| Check | Result |
|---|---|
| Blender background invocation | Blender 4.5.10 LTS (`build hash 6dc0b208d1b5`, Python 3.11.11) ran each smoke step as a separate background process with `--background --factory-startup --python scripts/cycles_smoke.py -- --mode ...`; all exit 0 |
| Cycles CPU still | **PASS** — 960×540, 32 samples, exit 0, render 8.5211 s (process total 8.5839 s), non-blank, 588,614 bytes |
| Cycles CPU short sequence | **PASS** — 640×360, 16 samples, 6 frames (1..6), all exit 0, 6/6 valid non-blank PNGs with distinct SHA-256, total 10.787 s |
| Cycles GPU (CUDA) | **TESTED (tiny smoke only)** — 320×180, 4 samples, max_bounces 3, CUDA device enabled on GTX 1060 6GB, exit 0, render 0.6024 s. Not a production-scale GPU test. |
| OptiX GPU | **NOT_TESTED** — device enumerated, no OptiX render attempted |
| Output integrity | Still/sequence PNGs exist, dimensions validated, pixel luma non-blank checks pass, 6 sequence SHA-256 all distinct |
| Source `.blend` untouched | SHA-256 before/after every step = `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834` (525,868 bytes); `blend_unchanged=true` in all partial JSONs |
| Combined smoke result | `evidence/cycles_smoke.json` → **`pass=true`**, all required checks true; `gpu_success_is_required_for_pass=false` (CPU is the current G4 baseline; GPU optional) |
| Exit code | `python scripts/run_cycles_smoke.py` exit 0 (`evidence/logs/run_cycles_smoke.log`) |

## 2. Device and environment record

Evidence: `evidence/cycles_probe.json`, `evidence/cycles_smoke.json` → `device_status`; probe log `evidence/logs/cycles_probe.log`.

- Cycles addon enabled: `bpy.context.preferences.addons['cycles']` present (`cycles_addon_enabled=true`).
- `get_device_types()` returned compute types: `NONE`, `CUDA`, `OPTIX`, `HIP`, `ONEAPI` (METAL is not an enum value on this Windows build; probe error recorded as expected platform boundary).
- Enumerated devices:
  - `NVIDIA GeForce GTX 1060 6GB` — type `CUDA`, `use=true`
  - `Intel Core i7-7700 CPU @ 3.60GHz` — type `CPU`, `use=false`
  - `NVIDIA GeForce GTX 1060 6GB` — type `OPTIX`, `use=true`
- Actual GPU driver version recorded earlier from system query: `32.0.15.6094`.
- Device status for this task:
  - **CPU: TESTED** (full WP-05 CPU still + 6-frame sequence)
  - **GPU: TESTED** — only for the tiny CUDA still (exit 0); not a full GPU performance/correctness qualification.
  - **OptiX: NOT_TESTED**; HIP/oneAPI: enumerated as supported compute types but **NOT_TESTED** on this NVIDIA machine.
- Machine: Windows, 8-core Intel i7-7700; this task did not rely on GPU being available for pass/fail.

## 3. CPU still render

Evidence: `evidence/cycles_cpu_still.json`, image `evidence/cycles/cycles_still.png`, log `evidence/logs/cycles_cpu_still.log`.

| Field | Value |
|---|---|
| Mode / engine / device | `cpu_still` / `CYCLES` / `CPU` |
| Command | `blender --background --factory-startup --python scripts/cycles_smoke.py -- --mode cpu_still` |
| Input | `assets/test_scene.blend` (SHA `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834`) |
| Resolution / samples / frame | **960×540**, **32 samples**, frame 1 |
| Sampling options | adaptive sampling off, denoising off, seed 0, animated seed off, max_bounces 6 |
| Exit code | 0 |
| Render time | **8.5211 s** (process total 8.5839 s) |
| Output | `evidence/cycles/cycles_still.png` — 588,614 bytes, SHA-256 `4d196f607ca96af22b66dcb530bbd66605db23f4d4d0237d60d1ae13e51427a6` |
| Pixel integrity | valid 960×540 PNG; YAVG 93.2384, YMIN 41.0, YMAX 186.0; non-blank true |
| Pass criteria | process exit 0; output exists; exact 960×540; PNG decodes; luma non-blank |
| Result | **PASS**, no failure reason |

## 4. CPU short sequence render

Evidence: `evidence/cycles_cpu_sequence.json`, outputs `evidence/cycles/sequence/frame_0001.png`..`frame_0006.png`, log `evidence/logs/cycles_cpu_sequence.log`.

| Field | Value |
|---|---|
| Mode / engine / device | `cpu_sequence` / `CYCLES` / `CPU` |
| Command | `blender --background --factory-startup --python scripts/cycles_smoke.py -- --mode cpu_sequence` |
| Resolution / samples / frame range | **640×360**, **16 samples**, frames **1..6** |
| Sampling options | adaptive sampling off, denoising off, seed 0, animated seed off, max_bounces 6 |
| Animation used for smoke variation | `Test_Asymmetric_Marker` rotated +7° per frame around Z **in memory only** (not saved to `.blend`); frame 1 delta 0°, frame 2 +7°, frame 3 +14°, frame 4 +21°, frame 5 +28°, frame 6 +35° |
| Exit code | 0 |
| Total sequence time | **10.787 s** (individual frames ≈ 1.98 / 1.77 / 1.76 / 1.69 / 1.76 / 1.78 s) |
| Output count | 6/6 PNGs exist, 640×360, non-blank, all decoded |
| Distinctness | 6/6 SHA-256 distinct (different frames, not copied repeats) |
| Pass criteria | process exit 0; 6 frames rendered; each exists/valid PNG/640×360/non-blank; SHA-256 all distinct; source `.blend` unchanged |
| Result | **PASS**, no failure reason |

| Frame | Bytes | SHA-256 |
|---:|---:|---|
| 1 | 296,360 | `95e77cb45f69c1017a7e03fcc4de5aeeb07450cd374c6cfd5dcb8613c87fbcda` |
| 2 | 296,209 | `aaab4b155d34f9063030ea1ceb4a165a635a6e6bb0d809598f950e20b0de6e25` |
| 3 | 296,133 | `e31c3b122e5f4f2fa6cc43e5047f348a70b3036012629d0e8097105bee3662d2` |
| 4 | 296,311 | `4983a9c1b1f652fac4c852941fd31f659ee7ea742ae50384fe2017217db45a57` |
| 5 | 296,442 | `c40f1a832d039fbb0dba452d26a8682a7cf6a7ea560b55d9489840e0b3990c0f` |
| 6 | 296,356 | `cb8c64ed926c3a9fe5897eed5644dd90156c07968b177f7e118c86efa12a848a` |

## 5. Optional tiny CUDA GPU still (honest scope)

Evidence: `evidence/cycles_gpu_still.json`, image `evidence/cycles/cycles_gpu_still.png`, log `evidence/logs/cycles_gpu_still.log`; wrapper summary in `evidence/cycles_smoke.json` → `device_status.gpu_attempt`.

| Field | Value |
|---|---|
| Requested compute device type | `CUDA`; enabled device `NVIDIA GeForce GTX 1060 6GB (CUDA)`; CPU `use=false`, OptiX `use=false` after config |
| Command | `blender ... --mode gpu_still --gpu-type CUDA` (wrapper also records process command) |
| Resolution / samples / bounces | **320×180**, **4 samples**, max_bounces **3**, frame 1 |
| Exit code | **0** |
| Render time / process time | **0.6024 s** render, 0.6876 s Blender partial-process timer, **1.969 s** wrapper process wall time |
| Output | `evidence/cycles/cycles_gpu_still.png` — 90,766 bytes, SHA-256 `04e89369e9aa152686f83b4cff6369a2363320111e5cc6a43910158bb4a3b3f8` |
| Pixel integrity | valid 320×180 PNG; YAVG 93.0203, YMIN 21.0, YMAX 188.0; non-blank true |
| Status | **TESTED (tiny CUDA smoke only)** — actual execution succeeded; this does **not** prove production GPU performance, OptiX correctness, or large-scene stability |

## 6. Execution record summary

| Step | Input | Output | Command | Environment | Exit | Judgment criteria | Actual | Failure reason |
|---|---|---|---|---:|---|---|---|---|
| Probe | `.blend` + Blender prefs | `cycles_probe.json` | `blender --background --factory-startup --python scripts/cycles_smoke.py -- --mode probe` | Blender 4.5.10 LTS; Windows; G: worktree | 0 | Cycles available; compute types/devices recorded | addon enabled; NONE/CUDA/OPTIX/HIP/ONEAPI; GTX 1060 + i7-7700 enumerated | none |
| CPU still | `assets/test_scene.blend` | `evidence/cycles/cycles_still.png` | `... --mode cpu_still` | CPU, Cycles, 960×540, 32 samples | 0 | exit 0; exists; 960×540; non-blank | pass; 8.5211 s; SHA `4d196...` | none |
| CPU sequence | same `.blend` (in-memory marker rotation) | 6 PNGs `frame_0001..0006` | `... --mode cpu_sequence` | CPU, Cycles, 640×360, 16 samples, frames 1..6 | 0 | exit 0; 6 valid distinct non-blank PNGs; blend unchanged | pass; 10.787 s; 6 distinct SHAs | none |
| Tiny GPU still | same `.blend` | `evidence/cycles/cycles_gpu_still.png` | `... --mode gpu_still --gpu-type CUDA` | GTX 1060 CUDA, 320×180, 4 samples, bounces 3 | 0 | optional; only mark TESTED if real render succeeds | pass; 1.969 s process; SHA `04e893...` | none |
| Combined wrapper | above outputs | `evidence/cycles_smoke.json` | `python scripts/run_cycles_smoke.py` | Python 3.13.16 | 0 | required CPU checks all true; GPU optional | `pass=true`; all 12 checks true | none |

## 7. How Cycles is expected to plug into formal production later

This task deliberately does not insert Cycles output into Remotion (the task allows this and only asks how production would connect it). For future Stage36+ formal production:

1. **Role split:** Cycles = physical/offline look-dev, hero stills, bounce lighting iterations, or pre-rendered background/sequence plates; Three.js/Remotion = interactive/real-time camera-driven master scene and video assembly. Do not silently mix a Cycles plate and a Three.js render without a documented camera/intrinsics alignment.
2. **Render contract before a Cycles shot is used:** lock resolution, FPS/frame range, color management (view transform/AgX vs Three.js tone mapping/linear colors), camera position/target/FOV/aspect and seed; render an image sequence with deterministic frame numbering; run the same existence/non-blank/size/SHA checks used here. For production scale, first run a representative CPU timing + memory test; only after an actual successful OptiX/CUDA production-scale test may GPU be claimed for that workload (the tiny CUDA smoke here is not that qualification).
3. **Remotion assembly options:** if a Cycles-rendered background plate or pre-rendered element is used, encode the approved sequence into a video or serve the PNG sequence, then load it in Remotion via `<Img>` / `<Sequence>` or `<OffthreadVideo>` with explicit frame offset and fps matching the composition; if Cycles is only a look-dev reference, it stays outside the Remotion render path and is compared manually/numerically. This requires a new, separately validated integration test; it is **NOT_TESTED** here.
4. **Asset governance:** any Cycles output entering a formal deliverable gets its own source/license/SHA record; no external HDRI/texture gets introduced without the external-asset rule. Cycles GPU remains optional, not a G4 blocker (per task rules); CPU is the validated baseline.

## 8. Deliverables and limitations

- Results/logs: `evidence/cycles_probe.json`, `cycles_cpu_still.json`, `cycles_cpu_sequence.json`, `cycles_gpu_still.json`, `cycles_smoke.json`; `evidence/cycles/cycles_still.png`, `cycles_gpu_still.png`, `evidence/cycles/sequence/frame_0001..0006.png`; logs `evidence/logs/cycles_probe.log`, `cycles_cpu_still.log`, `cycles_cpu_sequence.log`, `cycles_gpu_still.log`, `run_cycles_smoke.log`.
- Scripts: `scripts/cycles_smoke.py`, `scripts/run_cycles_smoke.py`.
- Limitations: smoke quality only (low samples; denoise/adaptive off); GPU coverage limited to a tiny CUDA still; OptiX/HIP/oneAPI production validation NOT_TESTED; no Cycles→Remotion test was run; no production bridge framing, materials or large-scene performance claim is made. No required WP-05 check failed.