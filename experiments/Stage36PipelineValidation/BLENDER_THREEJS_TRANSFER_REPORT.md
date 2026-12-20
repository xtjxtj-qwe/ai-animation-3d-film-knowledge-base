# Blender → Three.js Transfer Report (WP-03)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Scope: import the **real** WP-02 GLB via Three.js `GLTFLoader` in a real browser and compare geometry, transforms and materials numerically. No hand-rebuilt substitute model is used.

## 1. Result

| Gate | Result |
|---|---|
| Real GLB file loaded | `assets/test_scene.glb` served over local HTTP, SHA-256 `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc` (same file served to Three.js page; no reconstruction) |
| Three.js / loader | Three.js r160 (`three@0.160.0`) + `three/addons/loaders/GLTFLoader.js` via importmap to the locked installed package |
| Browser | Google Chrome **159.0.8154.108**, headless with raw CDP (no Playwright dependency), viewport 1920×1080, deviceScaleFactor 1 |
| WebGL | **WebGL 2.0 (OpenGL ES 3.0 Chromium)**, GLSL ES 3.00; vendor WebKit / renderer WebKit WebGL (headless Chrome software/ANGLE path); drawing buffer 1920×1080, max texture 8192 |
| GLB load | HTTP 200; `GLTFLoader` returned 4 meshes; no console errors, no page exceptions, no failed requests |
| Browser checks | **12/12 true** (`evidence/browser_qa.json` → `checks`, `pass=true`) |
| Cross-software comparison | **PASS** (`evidence/cross_software_comparison.json` → `pass=true`, `failures=[]`) |
| Exit codes | browser QA command exit 0; comparison command exit 0 (`evidence/logs/browser_qa_stdout.log`, `evidence/logs/compare_blender_threejs.log`) |

## 2. Execution record

| Field | Value |
|---|---|
| Inputs | `assets/test_scene.glb`; `evidence/blender_export.json`; `src/threejs/index.html` + `src/threejs/qa_app.js`; locked `three@0.160.0` under `src/remotion/node_modules` |
| Outputs | `evidence/threejs_transfer.json`, `evidence/browser_qa.json`, `evidence/screenshots/*.png`, `evidence/cross_software_comparison.json`, page/console logs |
| Commands | `node scripts/threejs_browser_qa.mjs` (exit 0); `python scripts/compare_blender_threejs.py` (exit 0) |
| Environment | Windows; Node 22.23.2; Chrome 159.0.8154.108; `STAGE36_TEMP_DIR`/`STAGE36_CHROME_PROFILE` under G: worktree scratch; Three.js r160; Python 3.13.16 |
| Pass criteria | Real GLB loaded and rendered; object count/names/AABB/world positions/rotations/dimensions/materials/vertex counts match documented conversion within thresholds; camera motion and model rotation visibly change pixels; baseline restored; no page/console/network errors |
| Actual result | PASS, all checks true, maximum errors far below thresholds, no failed item |
| Failure reason | None for WP-03 |

## 3. Browser QA actions and pixel-level evidence

`scripts/threejs_browser_qa.mjs` launches Chrome headless via CDP, serves the delivery directory on `127.0.0.1`, waits for `window.__STAGE36_QA__.ready`, performs real page actions in order, captures a full-resolution 1920×1080 screenshot after each action, and compares PNG pixel checksums and changed-pixel ratios.

| Step | Action | Screenshot | Bytes | SHA-256 | Changed pixel ratio vs baseline |
|---|---|---|---|---|---|
| `baseline` | Fixed camera + unrotated model, baseline state | `evidence/screenshots/01_baseline.png` | 552,582 | `96d3b1f68cfe68cfed11423122b6a45c191e0574b1947265abfa06626a2df817` | n/a |
| `camera_orbit_a` | Orbit camera around target | `02_camera_orbit_a.png` | 641,353 | `81e47612ff414dae6b0b412174f8e5386b34c605c21aa3c3e10d1990ff6b3fe1` | **0.293609** |
| `camera_orbit_b` | Opposite orbit camera position | `03_camera_orbit_b.png` | 644,255 | `89df79a1f4f387e0ca441d26d02f78b5ba49c98005d7f78aaf6f8bda3b856e18` | **0.343017** |
| `model_rotated` | Rotate model around Y | `04_model_rotated.png` | 472,213 | `e8bdc85c31582be43a8bf5cd8fc1ae682534c7a84db370794aca7186aa7bd622` | **0.242215** |
| `restore_baseline` | Return camera/model to baseline | `05_restore_baseline.png` | 552,582 | `96d3b1f68cfe68cfed11423122b6a45c191e0574b1947265abfa06626a2df817` | **0** (checksum identical) |

All checks (`evidence/browser_qa.json`):
`page_reached_ready`, `glb_http_200`, `glb_loaded_by_gltf_loader`, `webgl_rendered_non_uniform`, `fixed_camera_matches_blender`, `camera_motion_changed_pixels`, `model_rotation_changed_pixels`, `restore_baseline_returns_to_baseline_checksum`, `screenshots_saved_with_full_resolution`, `no_console_errors`, `no_page_exceptions`, `no_failed_requests` — **all true**.

Notes:
- Console log had no errors, no page exceptions, no failed network requests. A benign Chrome WebGL performance warning (“GPU stall due to ReadPixels”) appears in log warnings only; it is not an error and did not affect rendering.
- Page QA camera check: expected Three.js camera position `[5.800000191, 4.400000095, 6.599999905]`, target `[0.349999994, 0.800000012, 0]`; actual position matches exactly (error 0 m), look-direction error 0 rad, vertical FOV 22.89519252737121° (error 0°), aspect 16:9 (error 0). See `evidence/cross_software_comparison.json` → `camera_relationship_check`.
- `src/threejs/index.html` + `qa_app.js` load the real GLB with `GLTFLoader.loadAsync('/assets/test_scene.glb')` (the delivery `assets/test_scene.glb`, not a copied/rebuilt mesh), expose metric extraction to the Node QA driver, and do not alter the imported transforms except for the explicitly requested QA rotations/camera moves.

## 4. Automated numeric comparison: Blender vs glTF/Three.js

Script: `scripts/compare_blender_threejs.py` → `evidence/cross_software_comparison.json` (command output also in `evidence/logs/compare_blender_threejs.log`). Input SHA-256s are recorded in the JSON (`blender_export.json`, `threejs_transfer.json`, `test_scene.glb`).

### 4.1 Coordinate conversion applied before comparing

Blender Z-up → glTF/Three.js Y-up:

\[
(x_b, y_b, z_b) \mapsto (x_t, y_t, z_t) = (x_b, z_b, -y_b),\quad C = R_x(-90^\circ),\quad R_t = C R_b C^T
\]

World AABB mapping: `[min_x, min_z, -max_y] .. [max_x, max_z, -min_y]`. Expected glTF transforms are taken from GLB's own node data; Three.js runtime metrics come from loaded mesh matrices/world positions/materials, not from the Python expectations.

### 4.2 Comparison methods and explicit tolerances

| Measure | Method | Absolute tolerance |
|---|---|---|
| Object count | Blender mesh objects vs GLB mesh nodes vs Three.js meshes | exact 4 = 4 = 4 |
| Object names | Sorted name sets | exact set equality |
| Position | Three.js `getWorldPosition` vs C-mapped Blender origin / expected glTF | `1e-5 m` |
| World AABB min/max | Three.js `Box3.setFromObject` vs expected bounds | `1e-5 m` |
| World dimensions | AABB size per axis | `1e-5 m` |
| World rotation | Rotation angle difference of world quaternions (rad) | `1e-4 rad` |
| World scale | Per-axis scale difference | `1e-5` |
| Material color | Linear RGB channel absolute difference | `1e-5` |
| Material roughness / metallic | Scalar difference | `1e-5` |
| Material names + assignment | Exact string sets/mapping | exact |
| Vertex counts | Three.js `position` count vs GLB POSITION accessor; Blender source + re-import counts shown alongside | exact for GLB/Three/re-import |

All thresholds are absolute; GLB stores float32 while Blender JSON has float64-rounded values, so tiny float32 rounding is expected (and far below thresholds).

### 4.3 Global maximum errors

| Metric | Max absolute error | Threshold | Result |
|---|---:|---:|---|
| Object count | 4 = 4 = 4 | exact | PASS |
| Name sets (Blender/GLB/Three.js) | identical 4 names | exact | PASS |
| Position | **0.0 m** | 1e-5 m | PASS |
| World AABB min / max | **8.9735e-08 m** each | 1e-5 m | PASS |
| World dimensions | **6.6058e-08 m** | 1e-5 m | PASS |
| World rotation | **2.9802e-08 rad** | 1e-4 rad | PASS |
| World scale | **7e-09** | 1e-5 | PASS |
| Material color (linear RGB) | **2.55e-10** | 1e-5 | PASS |
| Material roughness | **1.58e-10** | 1e-5 | PASS |
| Material metallic | **0.0** | 1e-5 | PASS |
| Material names | exact 4 names, exact assignments | exact | PASS |
| Camera relationship | position error 0 m; look-angle 0 rad; FOV error 0°; aspect error 0 | exact / tolerances | PASS |
| Failures | `[]` | — | PASS |

### 4.4 Vertex count accounting (transparent difference)

| Object | Blender source vertices | glTF POSITION accessor vertices | Three.js `position` vertices | Blender re-import vertices | Triangles | Explanation |
|---|---:|---:|---:|---:|---:|---|
| `Test_Base_RectangularBeam` | 8 | 24 | 24 | 24 | 12 | glTF triangulation + hard-normal vertex split |
| `Test_Cylinder_Post` | 98 | 290 | 290 | 290 | 192 | cylinder cap/side sharp-normal splits/triangulation |
| `Test_Asymmetric_Marker` | 24 | 72 | 72 | 72 | 36 | 3-box marker triangulation + sharp normals |
| `Test_Floor_Reference` | 8 | 24 | 24 | 24 | 12 | glTF triangulation + hard-normal vertex split |

Three-way accounting: Three.js counts exactly equal the GLB POSITION counts and the Blender GLB re-import counts (`reimport_matches_gltf_expected=true`). The increase from Blender source counts is expected glTF export triangulation/hard-normal splitting, not missing or extra surfaces; triangle counts are preserved (12/192/36/12). This difference is disclosed, not hidden.

## 5. Files and disclosures

- Evidence: `evidence/threejs_transfer.json`, `evidence/browser_qa.json`, `evidence/cross_software_comparison.json`, `evidence/screenshots/01..05*.png`, `evidence/logs/browser_qa_stdout.log`, `evidence/logs/threejs_browser_qa_console.log`.
- Source: `src/threejs/index.html`, `src/threejs/qa_app.js`, `scripts/threejs_browser_qa.mjs`, `scripts/compare_blender_threejs.py`.
- Limitations: browser QA ran in headless Chrome with a software/ANGLE WebGL renderer (`WebKit WebGL`), not a local GPU-specific WebGL benchmark; Playwright not used (raw CDP). It proves real GLTFLoader import, render, camera/model transform behavior and numeric consistency for this minimal scene, not every glTF feature (no animations/skins/textures/extensions in this test asset). The screenshots are renders of the self-authored test scene, not external reference images.