# Stage36 Pipeline Validation — Delivery README

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Branch: `audit/stage36-pipeline-validation-01` (parent `audit/stage36-preflight-asset-lock-01` @ `7a5b5e3f16cec4856bfb3562ad813d4f60b2454f`)  
Date: 2026-12-20 (Asia/Shanghai)

> **Boundary:** this delivery proves the minimal `Blender → Three.js → Remotion → MP4` production tool chain with a generic test scene and closes G3/G4 evidence. It does **not** start Stage36, create a Stage36 formal branch, bridge model, formal course, teaching animation or film. The test video is a technical sample, not Stage36 course output.

## Key result

| Item | Result |
|---|---|
| Overall | PASS; **G3 = MET, G4 = MET; G1–G7 all MET for submitting the Stage36 launch application**; independent review still required |
| Runtime lock | Node **v22.23.2** + npm **10.9.8** (locked; global Node v26.11.1 untouched); Remotion **4.0.550**, React **18.3.1**, Three.js **0.160.0**, @react-three/fiber **8.18.0**, TypeScript **5.6.3** |
| Remotion license | Proprietary Remotion License (not OSI open source); Free License only for eligible users (individual / ≤3 employees / qualifying non-profit / non-commercial evaluation), otherwise Company/Enterprise License required; companion packages React/Three MIT, TS Apache-2.0; `@remotion/three` MIT per package.json but Remotion core still governed by Remotion License. Evidence in `evidence/licenses/`. |
| Blender test asset | 4 named mesh objects, 4 materials, fixed camera, 3 lights; `assets/test_scene.blend` SHA `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834`; `assets/test_scene.glb` SHA `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc` |
| Blender↔Three.js | Real GLB loaded via `GLTFLoader` in Chrome 159; 12/12 page checks true; numeric comparison pass; max position error 0 m, AABB 8.9735e-08 m, rotation 2.9802e-08 rad (far below thresholds) |
| Remotion video | `outputs/pipeline_validation.mp4` — 12.000 s, 1920×1080, 30 fps, 360 frames, H.264, **no audio**, 4,021,174 B, SHA `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67`; render exit 0 in 69.253 s; full FFmpeg decode exit 0; 0 blank frames; 359/359 adjacent pairs differ |
| Repeat render | Visually equivalent (**SSIM min 0.998611, mean 0.999192**, 35/360 decoded frame MD5 identical) but **not byte-identical**; bit-exact claim not made; temporary repeat MP4 cleaned after SHA/SSIM recording |
| Cycles | CPU still + 6-frame sequence **TESTED** (pass); tiny CUDA GPU still **TESTED (tiny smoke only)**; OptiX/large GPU NOT_TESTED; GPU not a G4 blocker |
| Asset ledger | 57 original records preserved: 42 preflight VERIFIED untouched; 3 resolved (`REM-LIC-001` conditional, `REM-REF-001/002` optional read-only reference); **45 VERIFIED / 9 PENDING / 3 REJECTED**; 5 separate validation-only assets added; validation sample **no audio**; 3 external-asset records remain REJECTED and unused |
| Storage | G: only; `.tasktmp` inventoried then permanently deleted (1,865 files / 333,160,534 B, deleted at 2026-12-20T11:23:48Z); final deliverables/logs/evidence retained; no forbidden Git commands |

## Files / map

| Path | Purpose |
|---|---|
| `STAGE36_PIPELINE_VALIDATION_REPORT.md` / `.json` | Main report, G1–G7, G3/G4 reassessment, disclosures, eligibility |
| `NODE_RUNTIME_AUDIT.md` / `REMOTION_LICENSE_AND_VERSION_AUDIT.md` | WP-01 Node/npm lock and Remotion/companion license audit |
| `BLENDER_ASSET_TEST_REPORT.md` | WP-02 minimal test asset, transforms, materials, export, round-trip |
| `BLENDER_THREEJS_TRANSFER_REPORT.md` | WP-03 real GLTFLoader browser QA + numeric Blender↔Three.js comparison |
| `REMOTION_THREEJS_PIPELINE_REPORT.md` | WP-04 real Remotion+Three.js MP4, logs, decode, frame evidence, repeatability |
| `CYCLES_RENDER_SMOKE_TEST.md` | WP-05 Cycles CPU still/sequence + optional tiny CUDA smoke |
| `ASSET_READINESS_REPORT.md` | WP-06 G3 readiness, 15 PENDING/REJECTED treatments, audio policy |
| `ASSET_SOURCE_LEDGER.json` / `.md` | Updated ledger (new file; original Stage36Preflight ledger untouched) |
| `PIPELINE_REPRODUCTION_GUIDE.md` | WP-07 single-entry/manual reproduction commands and reproducibility expectations |
| `STORAGE_AND_TEMP_CLEANUP_REPORT.md` | WP-07 storage compliance and temp deletion record |
| `EVIDENCE_MANIFEST.json` | Final manifest of every delivered file (path, bytes, SHA-256) excluding `node_modules`/manifest itself; verify with `python scripts/build_evidence_manifest.py --verify` |
| `assets/` | `test_scene.blend`, `test_scene.glb` |
| `outputs/` | `pipeline_validation.mp4` (technical validation sample only) |
| `src/threejs/` | Browser QA page/app (`index.html`, `qa_app.js`) |
| `src/remotion/` | Fresh minimal Remotion+Three.js Composition project, lockfile, config (node_modules ignored) |
| `scripts/` | Reproducible generation, QA, comparison, render, validation, Cycles, ledger, runtime probe, manifest, single-entry runner |
| `evidence/` | Machine-readable evidence JSON, screenshots, frames, stills, Cycles images, licenses, raw logs |
| `evidence/licenses/` | Official Remotion license/docs snapshot + installed license texts + package license metadata |

## Quick reproduction / verification

```powershell
# From experiments/Stage36PipelineValidation (Node v22.23.2 active)
python scripts/build_evidence_manifest.py --verify

# Dry-run the single-entry runner
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1 -DryRun

# Full clean re-run (npm ci + all tests + manifest; see guide for switches)
pwsh -NoProfile -ExecutionPolicy Bypass -File .\scripts\run_pipeline_validation.ps1
```

See `PIPELINE_REPRODUCTION_GUIDE.md` for exact commands, environment, expected outputs, storage rules and known run-to-run variation. See `STAGE36_PIPELINE_VALIDATION_REPORT.md` Section 6 for conditions/untested items (Remotion entity eligibility, `yuvj420p` note, tiny GPU scope, no-audio policy, not bit-exact render, Stage36 formal assets still PENDING).

**Work stops here pending independent ChatGPT review and explicit Stage36 launch approval. Do not start Stage36 automatically.**