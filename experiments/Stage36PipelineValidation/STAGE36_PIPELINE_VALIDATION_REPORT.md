# Stage36 Production Toolchain Validation and Asset Readiness Report

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Branch: `audit/stage36-pipeline-validation-01`  
Parent/hold-point: `audit/stage36-preflight-asset-lock-01` @ `7a5b5e3f16cec4856bfb3562ad813d4f60b2454f`  
Delivery directory: `experiments/Stage36PipelineValidation/`  
Machine-readable companion: `STAGE36_PIPELINE_VALIDATION_REPORT.json`; file hashes: `EVIDENCE_MANIFEST.json`

## 1. Executive conclusion

- **Technical validation result: PASS.**
- **G3 (asset source & licensing): MET.** **G4 (technical environment & production toolchain): MET.**
- **G1–G7 complete status: all seven MET** for the purpose of submitting the Stage36 formal launch application, with the conditions/disclosures in Section 6.
- **Stage36 has the qualification to submit a formal launch application**, but this task **did not start Stage36**, did not create a Stage36 formal development branch, did not create bridge models/materials/lights/cameras/formal `.blend` files, formal course, teaching animation or film. It stops now for independent ChatGPT review.
- The validated chain is real end-to-end: **Python/Blender background generated test assets → real GLB export → Three.js `GLTFLoader` in Chrome → numeric Blender↔Three.js comparison → `@remotion/three` `<ThreeCanvas>` with per-frame camera/model animation → Remotion CLI H.264 MP4 → FFmpeg full decode and all-frame validation → repeat-render SSIM check.** Cycles CPU still + 6-frame sequence smoke also passed.

## 2. Git baseline and branch discipline

Verified with `git ls-remote --heads origin` at task start and again before commit:

| Ref | Expected SHA | Actual SHA | Match |
|---|---|---|---|
| `audit/stage36-preflight-asset-lock-01` | `7a5b5e3f16cec4856bfb3562ad813d4f60b2454f` | `7a5b5e3f16cec4856bfb3562ad813d4f60b2454f` | YES |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` | YES |
| Stage24 `archive/stage24-bridge-foundation-01` | `7d619ea0531f01777b3410d651f2c0c25429edde` | same | YES |
| Stage25 `archive/stage25-bridge-foundation-01` | `0deb0e13a17fe498653f23408901c6418c5f27a3` | same | YES |
| Stage35 `archive/stage35-ero-07` | `0047d59087b8266cf361a6a3bf7d58ee4e126fc0` | same | YES |

- Independent task branch **`audit/stage36-pipeline-validation-01`** created as a worktree at `G:\...\.worktrees\stage36-pipeline-validation-01`, parent exactly `7a5b5e3...`.
- No tracked changes outside the new delivery directory; `main`, Stage24, Stage25, Stage35, GAP and historical archives were not modified. No merge to `main`; no Stage36 formal branch; no history rewrite/destructive Git commands.
- Final commit SHA / remote HEAD are verified after commit/push and reported in the task completion message (a commit cannot self-contain its own SHA).

## 3. Environment and license lock (WP-01)

| Item | Result |
|---|---|
| Selected runtime | **Node.js v22.23.2 + npm 10.9.8**; locked via `src/remotion/.node-version`, `package.json` `engines`, `.npmrc` `engine-strict=true` |
| Other runtime found | Node v26.11.1 / npm 11.20.0 (Program Files) **AVAILABLE, not selected, untouched**; only `remotion versions` + `tsc` probes ran there; production install/render only on Node 22.23.2 |
| Exact dependencies | Remotion `4.0.550` (`remotion`, `@remotion/cli`, `@remotion/renderer`, `@remotion/three`), React/ReactDOM `18.3.1`, Three.js `0.160.0`, `@react-three/fiber` `8.18.0`, TypeScript `5.6.3`; lockfileVersion 3, 317 entries, SHA-256 `8878fc25089c2df91d457f3b5f591b51cf65fcb46fbd34a8c3b9a03ec94d60d0` |
| Install checks | `npm install` exit 0; `npm ci` exit 0 (“added 267 packages in 3m”, lock unchanged); `npm ls --depth=0` exit 0; `remotion versions` aligned; `tsc --noEmit` exit 0 |
| Remotion license | Core is **proprietary Remotion License** (not OSI open source; `SEE LICENSE IN LICENSE.md`). Free License only for eligible individual / ≤3-employee for-profit / qualified non-profit / non-commercial evaluator; otherwise Company/Enterprise License required (official pricing captured: Automators $0.01/render min $100/mo; Creators $25/mo/seat; Enterprise from $500/mo). No paid feature or account used in this validation. `@remotion/three` and `@react-three/fiber` declare MIT but do not relicense Remotion core; React/Three MIT; TypeScript Apache-2.0 |
| License evidence | `evidence/licenses/remotion_official_license_snapshot.md` (official URLs, capture date, quotes, conditions), installed Remotion core `LICENSE.md` copies, React/ReactDOM/three/TypeScript license texts, package metadata JSON |
| Reports | `NODE_RUNTIME_AUDIT.md`, `REMOTION_LICENSE_AND_VERSION_AUDIT.md`; evidence `evidence/runtime_versions.json`, `evidence/package_compatibility.json` |

## 4. WP results

### WP-02 — Minimal Blender test asset (`BLENDER_ASSET_TEST_REPORT.md`)

- Blender 4.5.10 LTS background generator `scripts/generate_test_scene.py`, exit 0; generic test scene only: rectangular beam 2.8×1.0×0.6 m, cylinder radius 0.35 m/h 1.8 m (48 segments), asymmetric 3-box marker with Euler XYZ (10°,0°,35°) tight world AABB 1.172856×0.890016×0.198055 m, floor 7×7×0.1 m; 4 explicit materials, fixed camera, 3 lights.
- Units METRIC, +Z up, 1 BU = 1 m; documented Z-up→Y-up map `(x,y,z)_b → (x,z,-y_b)`, `C=Rx(-90°)`.
- Outputs: `assets/test_scene.blend` (525,868 B, SHA `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834`), `assets/test_scene.glb` (15,220 B, SHA `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc`); GLB 4 nodes/4 meshes/4 materials, no extension; clear + re-import round-trip pass with origin/AABB/rotation/material error all 0.0; vertex count change from glTF triangulation/normal split transparently accounted.

### WP-03 — Blender→Three.js transfer (`BLENDER_THREEJS_TRANSFER_REPORT.md`)

- Real GLB loaded via `GLTFLoader` from Three.js r160 in headless Chrome 159 over local HTTP; 12/12 browser checks true; WebGL 2.0; 5 screenshots; camera orbit pixel change 0.293609/0.343017, model rotation 0.242215, baseline restore checksum identical; no console errors/page exceptions/failed requests.
- `evidence/cross_software_comparison.json` **pass=true**, failures `[]`: object counts 4=4=4; names identical; max position error 0.0 m; world AABB min/max 8.9735e-08 m; dimensions 6.6058e-08 m; rotation 2.9802e-08 rad; scale 7e-09; material color linear 2.55e-10; roughness 1.58e-10; metallic 0.0 (thresholds: 1e-5 m / 1e-5 / 1e-4 rad); vertex counts equal GLB POSITION accessor and Blender GLB re-import exactly; camera relationship pass (position error 0 m, look angle 0 rad, FOV error 0°).

### WP-04 — Three.js→Remotion MP4 (`REMOTION_THREEJS_PIPELINE_REPORT.md`)

- Fresh minimal project `src/remotion/`: `<ThreeCanvas>` + `useLoader(GLTFLoader, staticFile('test_scene.glb'))` + `useCurrentFrame()`; composition `PipelineValidation` 1920×1080, 30 fps, 360 frames (12 s). Camera runs continuous orbit ±0.55·sin(2πu) rad + lift 0.9u + 10% push-in from Blender-derived base; model rotates continuously 0→0.75 rad; errors call `cancelRender`, `webglcontextlost` aborts render, cleanup disposes geometry/materials/textures and clears loader cache.
- Actual output: `outputs/pipeline_validation.mp4` — **4,021,174 bytes**, **12.000 s**, **1920×1080**, **30 fps**, **360 frames**, **H.264 High**, MP4, **0 audio streams**, SHA `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67`.
- Render exit 0, **69.253 s**, peak process tree working set **2,032.5 MB**, peak processes 17; logs: GL angle/browser/concurrency logged; **360 R3F frame handles cleared**; 0 delayRender timeouts; 0 render error; 0 WebGL context lost; failed frames `[]`.
- Full decode `ffmpeg -xerror` exit 0; all-frame scan: 360 contiguous frames, YAVG 126.076–139.222, no blank frames; 359/359 adjacent pairs differ (min tblend YAVG 0.117538); 360/360 unique framemd5; sampled frames 0/90/180/270/359 non-blank; 5/5 sampled consecutive pairs differ; first-vs-last mean abs RGB diff 24.483932 / changed-pixel ratio 0.317740. (ffprobe reports `yuvj420p` full-range despite requested `yuv420p`; valid H.264/full decode, disclosed.)
- Repeat second full render exit 0: 360 frames, both full decode; repeat bytes 4,023,062, SHA different (`1b269ef62bbd168a6e0adad10c0bcf3223628360bf4e868744e28f6c9d702446`), per-frame SSIM min **0.998611**, mean **0.999192**, max 1.0, 35/360 decoded MD5 identical; **visually equivalent, not bit-exact** — not claimed as bit-exact. Repeat MP4 deleted after SHA/SSIM recorded; logs retained.

### WP-05 — Cycles smoke (`CYCLES_RENDER_SMOKE_TEST.md`)

- CPU status **TESTED**: still 960×540/32 samples/frame 1 exit 0 in 8.5211 s → 588,614 B PNG SHA `4d196f607ca96af22b66dcb530bbd66605db23f4d4d0237d60d1ae13e51427a6`, non-blank; 6-frame sequence 640×360/16 samples, marker +7°/frame in memory only, exit 0 in 10.787 s, 6/6 valid non-blank PNGs with distinct SHA-256; source `.blend` hash unchanged.
- GPU status **TESTED (tiny CUDA still only)**: GTX 1060 6GB CUDA, 320×180/4 samples/max_bounces 3, exit 0, wrapper 1.969 s, PNG SHA `04e89369e9aa152686f83b4cff6369a2363320111e5cc6a43910158bb4a3b3f8`, non-blank. OptiX/HIP/oneAPI and production-scale GPU **NOT_TESTED**. GPU is not a G4 mandatory blocker; CPU is the validated baseline. Cycles output was not inserted into Remotion in this task (design-level integration guidance included in report).

### WP-06 — Asset readiness (`ASSET_READINESS_REPORT.md`, `ASSET_SOURCE_LEDGER.json/.md`)

- Original 57 records preserved: **42 preflight-VERIFIED untouched**; 3 resolved to VERIFIED (`REM-LIC-001` with explicit Remotion Free/Company License eligibility condition; `REM-REF-001/002` optional read-only references with template-UNLICENSED caveat); **9 PENDING** remain (7 not-yet-created Stage36 formal assets with future admission rules + `AUD-000` non-asset inventory + `AUD-NEW-001` optional audio); **3 REJECTED** remain REJECTED with original reasons and were not downloaded/used. Updated counts: **45 VERIFIED / 9 PENDING / 3 REJECTED**.
- 5 separate validation-only asset records added (`VAL-ASSET-001..005`) with actual SHA-256; not counted as Stage36 course assets.
- Audio policy: validation sample uses **no BGM, no SFX, no voice-over** (0 audio streams; `--muted`); no music downloaded; Stage36 formal audio not created/approved, future admission requires explicit license/attribution/source/SHA.

### WP-07 — Reproduction and storage (`PIPELINE_REPRODUCTION_GUIDE.md`, `STORAGE_AND_TEMP_CLEANUP_REPORT.md`)

- Single entry `scripts/run_pipeline_validation.ps1` (plus `-DryRun` verified, `-SkipInstall` etc); step-by-step commands documented; clean `npm ci` tested exit 0; manifest builder `scripts/build_evidence_manifest.py` with `--verify`.
- Scratch `.tasktmp` inventoried before deletion: 1,865 files / 333,160,534 B; key temp video SHA recorded (`1b269ef62bbd168a6e0adad10c0bcf3223628360bf4e868744e28f6c9d702446`); repeat log copied to `evidence/logs/repeat_render_log.json`; then permanently deleted (no recycle bin; `scratch_exists_after=False`, deleted at 2026-12-20T11:23:48Z). Final video/scripts/logs/evidence retained; no worktree/temp outside G:; no forbidden Git commands.

## 5. G1–G7 status and G3/G4 reassessment

| Gate | Status | Basis |
|---|---|---|
| G1 | **MET** | Preflight boundaries/scope locked and respected; protected archives/main untouched (verified remote refs). |
| G2 | **MET** | No bridge model/formal course/formal animation/film; generic measurable test scene only; original scope boundary preserved. |
| **G3 (reassessed)** | **MET** | See checklist below. |
| **G4 (reassessed)** | **MET** | See checklist below. |
| G5 | **MET** | Preflight technical design boundary remains; formal Stage36 bridge validation suite not run and correctly remains PENDING; test-scene evidence is not presented as Stage36 course validation. |
| G6 | **MET** | `main`/Stage24/Stage25/Stage35/GAP unmodified; task branch exact parent; no merge/main mutation; final remote HEAD checked after push. |
| G7 | **MET** | G: only; scratch redirected & cleaned after SHA; formal evidence retained; no destructive Git/history operations. |

### G3 checklist (all conditions MET)

- Core assets have clear sources — self-authored Blender/Three.js/Remotion validation scripts and generic scene; exact npm lockfile runtime; no external model/texture/audio/reference image.
- Core asset authorization status traceable — ledger covers 57 original + 5 validation-only records; statuses restricted to VERIFIED/PENDING/REJECTED; `validation_update` audit trail.
- External dependency licenses verified — `evidence/licenses/` official snapshot + installed license texts + package metadata.
- Key test assets SHA-256 — `VAL-ASSET-001..005`; both asset hashes, video hash, Cycles outputs, evidence manifest.
- PENDING/REJECTED excluded from formal course core — 9 PENDING not used (not-created Stage36 / non-asset / optional audio); 3 REJECTED unused/not downloaded; no-audio policy explicit.
- Future admission rules for uncreated Stage36 assets — recorded for all PENDING formal items.

### G4 checklist (all conditions MET)

- Node locked — v22.23.2/npm 10.9.8 via `.node-version` + `engines` + `.npmrc`; global Node untouched.
- Remotion version/license verified — 4.0.550 exact lock; official texts/docs; conditional Free/Company License recorded.
- Blender→Three.js transfer — real GLB via GLTFLoader; 12/12 browser checks; numeric comparison pass; max errors orders below thresholds.
- Real Three.js camera motion — browser orbit pixel changes; Remotion per-frame `CameraRig`; sampled consecutive pairs and first/last differ.
- Remotion actual video output — CLI exit 0; real 12 s 1080p30 H.264 MP4.
- Full video decode — ffmpeg `-xerror` exit 0; 360 frames, no blanks/missing repeats.
- Reproducible — npm ci exit 0; single-entry script + guide; repeat render SSIM pass; manifest verify.
- Failures/untested disclosed — see Section 6.

## 6. Remaining disclosures, conditions, and untested items (none blocks application; conditions remain for launch/use)

1. **Remotion license condition:** core is proprietary Remotion License, free only for eligible users; if the Stage36 using entity is not a Free License User (individual / ≤3 employees / qualifying non-profit / non-commercial evaluation), a Company/Enterprise License must be bought before production/commercial use. Engineering evidence, not legal advice.
2. **Node 26 / engine-strict:** Node 26.11.1 left untouched; only `remotion versions`/`tsc` probes passed there; `npm ci`/render and engine-strict rejection under Node 26 were NOT_TESTED. Production lock is Node 22.23.2.
3. **Video reproducibility:** repeat renders visually equivalent (SSIM min 0.998611) but not byte-identical; bit-exact video reproducibility not claimed.
4. **Pixel format:** ffprobe reports `yuvj420p` (full-range H.264) although `--pixel-format=yuv420p` was requested; valid and fully decodable; strict limited-range conversion was not validated.
5. **Cycles GPU scope:** only tiny CUDA still tested (320×180, 4 samples); OptiX, HIP/oneAPI, production-scale GPU NOT_TESTED; CPU remains validated baseline.
6. **Cycles→Remotion integration:** not executed in this task (design-level plan only); would need a future separate validation.
7. **Playwright:** not installed/used; real Chrome QA used raw CDP.
8. **Stage36 assets:** 7 formal bridge assets remain PENDING/not created; must only be created after formal launch approval with per-item admission rules. `REM-REF-001/002` are optional read-only references (archived template code UNLICENSED), not core dependencies.
9. **Audio:** validation sample has no audio; Stage36 formal audio not created/approved; any future audio requires explicit license/attribution/source/SHA admission.
10. **Scope:** `outputs/pipeline_validation.mp4` is a generic 12 s technical sample, not Stage36 course output; visual complexity/quality is intentionally minimal and no formal film/bridge curriculum was produced.

## 7. Final eligibility and stop

- **G3 = MET; G4 = MET; G1–G7 = all MET for application purposes.**
- **Stage36 is qualified to submit its formal launch application.**
- **Not started:** no Stage36 formal development, no Stage36 formal branch, no formal bridge asset/course/animation/film.
- Work stops here pending independent ChatGPT review and explicit launch approval. Final task branch push/remote/HEAD details are reported in the completion message; `EVIDENCE_MANIFEST.json` records exact hashes for all delivered files.