# Blender Minimal Test Asset Report (WP-02)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Scope: a minimal, deterministic, measurable **test scene** for pipeline validation. It is **not** a bridge, not a Stage36 course asset, and must not be promoted as one.

## 1. Result

| Item | Result |
|---|---|
| Generator | `scripts/generate_test_scene.py` (Blender Python, deterministic dimensions/names/transforms/materials) |
| Blender | 4.5.10 LTS (build hash `6dc0b208d1b5`, built 2026-05-19 01:33:42) |
| Execution | background mode `--background --factory-startup --python scripts/generate_test_scene.py` |
| Exit code | **0** (`evidence/logs/blender_generate.log` ends with `Blender quit`; success marker `BLENDER_TEST_SCENE_OK`) |
| `.blend` | `assets/test_scene.blend` — **525,868 bytes**, SHA-256 `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834` |
| `.glb` | `assets/test_scene.glb` — **15,220 bytes**, SHA-256 `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc` |
| Structured JSON | `evidence/blender_export.json` |
| Export | GLB, 4 nodes / 4 meshes / 4 materials, `extensions_used=[]`, `extensions_required=[]`, 11,280-byte binary buffer; export `FINISHED`, 1.4836 s |
| Round-trip check | Clear scene → re-import GLB → compare: **pass=true**, 4/4 objects present, origin/AABB/rotation/material errors all **0.0** (tolerance 1e-4 m / 1e-4 rad) |
| Total script time | 2.113 s; deterministic re-runs produced the same `.glb` SHA |

### Execution record

| Field | Value |
|---|---|
| Input | `scripts/generate_test_scene.py` (self-authored; no external model/texture/HDRI) |
| Output | `assets/test_scene.blend`, `assets/test_scene.glb`, `evidence/blender_export.json`, log |
| Command | `"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --background --factory-startup --python scripts/generate_test_scene.py` |
| Environment | Windows, Blender 4.5.10 LTS, Python inside Blender, `cwd = experiments/Stage36PipelineValidation` |
| Exit code | 0 |
| Pass criteria | 4 named mesh objects with exact dimensions/transforms/materials; GLB export completes; round-trip re-import matches transforms, world AABB, rotations, material assignments within tolerance |
| Actual result | PASS; no failed items; no failure reason |

## 2. World, units and origin rules

- Scene: `Stage36_Pipeline_Validation_Scene`.
- Unit system: **METRIC**, `scale_length = 1.0`, length unit meters; **1 Blender unit = 1 meter = 1 glTF/Three.js unit** (no unit scaling).
- Blender world: **+Z up**, origin `[0, 0, 0]`; resolution 1920×1080, FPS 30; view transform AgX / `AgX - Medium High Contrast` (test scene render setting).
- Origin rule: each mesh keeps its **object origin at its local mesh origin**; glTF nodes carry translation + rotation, scale `[1,1,1]`.
- Ground reference: `Test_Floor_Reference` top surface is at world **Z = 0** (box extends from Z = -0.1 to 0.0, center Z = 0). The beam rests on it (Z = 0..0.6), the cylinder base sits at Z = 0.

### Coordinate axis conversion (Blender Z-up → glTF/Three.js Y-up)

Export uses `export_yup=True`; the documented conversion is:

\[
(x_b, y_b, z_b) \;\longrightarrow\; (x_t, y_t, z_t) = (x_b, z_b, -y_b)
\]

Matrix form (row-major, `C = Rx(-90°)`):

\[
C = \begin{bmatrix}1&0&0\\0&0&1\\0&-1&0\end{bmatrix},\qquad p_t = C p_b,\qquad R_t = C R_b C^{T},\qquad q_t = q_C q_b q_C^{-1}
\]

Inverse: `(x_t, y_t, z_t) -> (x_t, -z_t, y_t)`. This expected axis swap/rotation is an exporter convention, **not** asset corruption; the Blender re-import confirms the inverse mapping restores Z-up coordinates. The same rule is used by the Three.js QA page, `sceneParams.ts`, and `compare_blender_threejs.py`.

## 3. Objects (stable names, dimensions, transforms, origins, topology)

All values below are from `evidence/blender_export.json`. Local dimensions are in object-local axes; world AABB uses Blender world coordinates.

| Object name (type) | Local dimensions / shape (m) | World origin / location (m) | Euler XYZ rotation | Material | Blender source verts / tris | World AABB dimensions (m) |
|---|---|---|---|---|---|---|
| `Test_Base_RectangularBeam` (MESH) | Box **2.8 × 1.0 × 0.6** | `[0, 0, 0.3]` | `(0°, 0°, 0°)` | `MAT_Test_Beam_Orange` | 8 / 12 | `2.8, 1.0, 0.6`; min `[-1.4,-0.5,0.0]`, max `[1.4,0.5,0.6]` |
| `Test_Cylinder_Post` (MESH) | Cylinder radius **0.35**, height **1.8** (48 segments), local diameter 0.7 | `[1.85, 0.1, 0.9]` | `(0°, 0°, 0°)` | `MAT_Test_Post_Blue` | 98 / 192 | `0.7, 0.7, 1.8`; min `[1.5,-0.25,0.0]`, max `[2.2,0.45,1.8]` |
| `Test_Asymmetric_Marker` (MESH) | Compound asymmetric marker from 3 boxes: local AABB **1.1 × 0.46 × 0.12**; asymmetric features: +X tip/tail, +Y fin, +X head +Y tooth (breaks rotations/mirror ambiguity) | `[-0.9, 0.05, 0.95]` | **`(10°, 0°, 35°)`** (XYZ) | `MAT_Test_Marker_Yellow` | 24 / 36 | **`1.172856, 0.890016, 0.198055`** (tight vertex-transformed AABB); min `[-1.571157,-0.338538,0.877020]`, max `[-0.398301,0.551477,1.075075]` |
| `Test_Floor_Reference` (MESH) | Box **7.0 × 7.0 × 0.1** | `[0.4, 0, 0]` (center origin; spans X = -2.7..4.3) | `(0°, 0°, 0°)` | `MAT_Test_Floor_Gray` | 8 / 12 | `7.0, 7.0, 0.1`; min `[-2.7,-3.5,-0.1]`, max `[4.3,3.5,0.0]` |

Total Blender mesh objects: **4**. Scale is `[1,1,1]` for all. World rotation quaternions (Blender wxyz) are recorded for each object in `blender_export.json`; only the marker is non-identity: `[0.95008779, 0.08312192, 0.02620824, 0.29956153]`. The marker's world rotation errors against the expected C-mapped representation are part of WP-03.

**AABB note:** for the rotated marker, the source generator computes the tight world AABB by transforming actual mesh vertices, not by rotating local `bound_box` corners (which would overestimate by ~0.129 m). The exact AABB above matches the glTF/Three.js world bounds.

## 4. Materials (explicit identifiers)

All four are minimal Principled BSDF materials, metallic 0, roughness as listed; no textures, no external assets. Values are linear RGBA from Blender (the glTF exporter may convert color space as recorded in `evidence/blender_export.json` / GLB materials).

| Material name | Base Color (linear RGBA) | Roughness | Metallic | Assigned object |
|---|---|---|---|---|
| `MAT_Test_Beam_Orange` | `[0.85, 0.22, 0.05, 1.0]` | 0.45 | 0.0 | `Test_Base_RectangularBeam` |
| `MAT_Test_Post_Blue` | `[0.05, 0.35, 0.85, 1.0]` | 0.35 | 0.0 | `Test_Cylinder_Post` |
| `MAT_Test_Marker_Yellow` | `[0.95, 0.75, 0.05, 1.0]` | 0.60 | 0.0 | `Test_Asymmetric_Marker` |
| `MAT_Test_Floor_Gray` | `[0.18, 0.20, 0.22, 1.0]` | 0.85 | 0.0 | `Test_Floor_Reference` |

This deliberately minimal set tests material export/import naming and PBR values only; it is **not** Stage36's planned teaching PBR material library (`MAT-NEW-001` remains PENDING).

## 5. Fixed camera and reproducible lights (kept in `.blend`, numeric contract in JSON)

`Camera_Test_Fixed` (PERSP):
- World location `[5.8, -6.6, 4.4]`; target `[0.35, 0.0, 0.8]`; rotation mode XYZ; Euler XYZ `(67.188748°, ~0°, 39.548458°)`; look direction local −Z in world `[-0.586930, 0.710777, -0.387697]`.
- Lens 50 mm, sensor width 36 mm, sensor fit HORIZONTAL, clip start 0.1, clip end 100.
- Resolution 1920×1080, FPS 30; horizontal FOV 39.5977527°, vertical FOV 22.8951925° (aspect 16:9).

Lights:

| Name | Type | World location | Rotation XYZ (deg) | Energy | Color RGB | Size/angle |
|---|---|---|---|---|---|---|
| `Light_Key_Sun` | SUN | `[3.0, -4.0, 5.0]` | `(48.012787, 0, 36.869901)` | 3.2 | `[1.0, 0.96, 0.90]` | angle 4° |
| `Light_Fill_Point` | POINT | `[-2.6, -3.0, 3.4]` | `(0,0,0)` | 450 | `[0.80, 0.90, 1.0]` | shadow_soft_size 0.5 |
| `Light_Rim_Point` | POINT | `[2.4, 2.8, 3.2]` | `(0,0,0)` | 250 | `[1.0, 0.85, 0.70]` | shadow_soft_size 0.4 |

## 6. GLB export and round-trip verification

Export properties (`bpy.ops.export_scene.gltf`, result `FINISHED`):
- `export_format='GLB'`, `use_selection=True`, `export_yup=True`, `export_apply=False`, `export_cameras=False`, `export_lights=False`, `export_materials='EXPORT'`, `export_texcoords=False`, `export_normals=True`, `export_tangents=False`, `export_animations=False`, `export_skins=False`, `export_morph=False`, `export_extras=True`.
- Only the 4 mesh objects are exported; camera and lights stay in `.blend` and are provided numerically in JSON. No textures/animation/skins are present.
- GLB JSON summary: 4 nodes, 4 meshes, 4 materials; scene nodes `[0,1,2,3]`; no extensions; binary buffer 11,280 bytes.

Post-export verification (actual round-trip): after export, clear to empty factory settings and re-import `assets/test_scene.glb`; compare each object to the original Blender data:

| Object | Present | Origin error (m) | World AABB dim error (m) | World AABB min/max error (m) | Rotation error (rad) | Materials match | Source verts → re-import verts | Pass |
|---|---|---|---|---|---|---|---|---|
| `Test_Base_RectangularBeam` | true | 0.0 | 0.0 | 0.0 / 0.0 | 0.0 | true | 8 → 24 | true |
| `Test_Cylinder_Post` | true | 0.0 | 0.0 | 0.0 / 0.0 | 0.0 | true | 98 → 290 | true |
| `Test_Asymmetric_Marker` | true | 0.0 | 0.0 | 0.0 / 0.0 | 0.0 | true | 24 → 72 | true |
| `Test_Floor_Reference` | true | 0.0 | 0.0 | 0.0 / 0.0 | 0.0 | true | 8 → 24 | true |

**Why vertex counts change (transparent record):** Blender's glTF exporter triangulates faces and splits vertices at sharp-normal boundaries. Source Blender meshes have 8 / 98 / 24 / 8 vertices; the GLB POSITION accessor / Three.js loaded meshes / Blender re-import all have 24 / 290 / 72 / 24 vertices respectively. Triangle counts remain 12 / 192 / 36 / 12. The exact three-way accounting and POSITION accessor comparison are in `evidence/cross_software_comparison.json` and `BLENDER_THREEJS_TRANSFER_REPORT.md`. This is expected export behavior, not geometry loss; round-trip transforms/AABB match exactly.

## 7. Files, logs and limits

- Assets: `assets/test_scene.blend`, `assets/test_scene.glb`; byte-identical GLB copy for Remotion `staticFile`: `src/remotion/public/test_scene.glb` (verified same SHA-256).
- Evidence: `evidence/blender_export.json`, `evidence/logs/blender_generate.log`.
- Reproduce: `blender --background --factory-startup --python scripts/generate_test_scene.py`.
- Limits/disclosures: generic boxes/cylinder/marker only; no bridge model, no textures, no HDRI, no animation baked in the `.blend`/GLB; camera/lights are intentionally not exported into the GLB; the `.blend` is 525,868 bytes (Blender file format overhead, not a geometry problem). No failure occurred in WP-02; WP-03 consumes the real GLB and reports any transfer issues.