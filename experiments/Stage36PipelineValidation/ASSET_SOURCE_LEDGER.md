# Stage36 Asset Source Ledger — Pipeline Validation Update

- Generated: `2026-12-20T11:15:15Z`
- Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`
- Supersedes (in a new file, without modifying the original): `experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json` (SHA-256 `2006c2c70882fa8ffb240ec9c1cd24f347d752b8dbe575717926cdf8c476e49b`)
- Scope: asset readiness update only; does **not** start Stage36 or create formal bridge/course assets.

## 1. Counts for the original 57 preflight records

- Preflight: 42 VERIFIED / 12 PENDING / 3 REJECTED
- Updated: 45 VERIFIED / 9 PENDING / 3 REJECTED
- All 42 preflight-VERIFIED records were preserved untouched (original SHA and status).
- Validation-only assets are tracked separately in Section 4 and are NOT counted as Stage36 course assets.

## 2. Treatment of the 15 preflight PENDING/REJECTED records

| Asset ID | Preflight | Updated | Treatment | Use class |
|---|---|---|---|---|
| ASM-COMP-007 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| MAT-NEW-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| MAT-EXT-001 | REJECTED | REJECTED | REAFFIRMED_REJECTED_NOT_DOWNLOADED | REJECTED_NOT_USED |
| LGT-NEW-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| CAM-NEW-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| BLEND-NEW-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| REM-REF-001 | PENDING | VERIFIED | RESOLVED_VERIFIED_READ_ONLY_REFERENCE_OPTIONAL | OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED |
| REM-REF-002 | PENDING | VERIFIED | RESOLVED_VERIFIED_READ_ONLY_REFERENCE_OPTIONAL | OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED |
| REM-LIC-001 | PENDING | VERIFIED | RESOLVED_VERIFIED_WITH_LICENSE_CONDITION | CORE_RUNTIME_VALIDATED_FOR_VALIDATION_AND_CONDITIONAL_STAGE36_USE |
| REM-NEW-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |
| AUD-000 | PENDING | PENDING | KEPT_PENDING_NON_ASSET_INVENTORY_RECORD | NON_ASSET_INVENTORY_RECORD_ONLY |
| AUD-EXT-001 | REJECTED | REJECTED | REAFFIRMED_REJECTED_NOT_DOWNLOADED | REJECTED_NOT_USED |
| AUD-NEW-001 | PENDING | PENDING | KEPT_PENDING_OPTIONAL_NO_AUDIO_POLICY | OPTIONAL_STAGE36_NOT_REQUIRED_FOR_VALIDATION_AND_NOT_CREATED |
| REF-EXT-001 | REJECTED | REJECTED | REAFFIRMED_REJECTED_NOT_DOWNLOADED | REJECTED_NOT_USED |
| VAL-S36-001 | PENDING | PENDING | KEPT_PENDING_NOT_CREATED | CORE_STAGE36_PLANNED_NOT_CREATED |

### 2.1 Resolved to VERIFIED (3 records, with conditions/caveats)

#### REM-REF-001 — Stage35 Remotion 模板 package.json（remotion ^4.0.550 / react ^18.3.1）

- Status: **VERIFIED** (use class: `OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED`)
- Update: Archived file hash verified from Stage35 commit 0047d59087b8266cf361a6a3bf7d58ee4e126fc0: package.json (1,033 bytes; SHA256 89a775f098c3fbe29f0e1f95ca3009803b3dede83a8821970bd51e300f95684a; git blob 573ad07a7ce09cd24ed614bd93efa74c5c358e01). Remotion/React dependency license and runtime provenance were subsequently verified in REM-LIC-001 (Remotion 4.0.550 / React 18.3.1 exact lock; Remotion License is proprietary/Free-eligible only for qualifying users; React MIT). This validation project did NOT copy or use this Stage35 template; the template code's package.json declares UNLICENSED (project-internal archive) and remains read-only reference only, not a production dependency.
- Current license field: Project-internal archived template code marked UNLICENSED in package.json; read-only reference within this project only, no redistribution/commercial license granted. Third-party dependency terms now verified under REM-LIC-001 (Remotion 4.0.550 proprietary Remotion License with Free License conditions; React 18.3.1 MIT). Not used by the fresh minimal validation project.
- Current target use: OPTIONAL Stage36 read-only structural/version reference only; not required for the validated pipeline and not a Stage36 production dependency; no copying as Stage36 original code.
- Status reason: VERIFIED as optional read-only reference: archived file hash recomputed from Stage35 blob, and third-party dependency license/runtime terms are now documented in REM-LIC-001 and evidence/licenses/. Template code remains UNLICENSED/project-internal and is not redistributed or required by Stage36.
- Integrity files (current):
  - `experiments/TerrainFoundation10/visualization/remotion/package.json` — 1033 bytes — SHA-256 `89a775f098c3fbe29f0e1f95ca3009803b3dede83a8821970bd51e300f95684a`

#### REM-REF-002 — Stage35 Remotion 课程组件 Lesson.tsx 与入口 index.tsx

- Status: **VERIFIED** (use class: `OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED`)
- Update: Archived files hashed from Stage35 commit 0047d59087b8266cf361a6a3bf7d58ee4e126fc0: src/Lesson.tsx (59,564 bytes; SHA256 96e98ca54bf2b6df40d5a8c507a4f343a7887d8c0bea6eacd96b44b9e7ec9c9a; blob fa8e5d31f5c9243eee1439796e722e9e137e637d) and src/index.tsx (297 bytes; SHA256 27f3cf0e985bd9c48abc8269108b745535ede4400284eca78dc8b6aa74cac9e8; blob ad2449c3edbecc7342660d5d83ae9f49e316194f). Dependency license terms now verified under REM-LIC-001. The validation project wrote fresh Remotion/Three.js components (src/remotion/src/*.tsx) and did not copy these Stage35 components.
- Current license field: Project-internal archived template code marked UNLICENSED in package.json; read-only reference within this project only, no redistribution/commercial license granted. Third-party dependency terms now verified under REM-LIC-001; not used by the fresh minimal validation project.
- Current target use: OPTIONAL Stage36 read-only reference for Remotion composition/data patterns only; not required for the validated pipeline and not a Stage36 production dependency; no copying as Stage36 original code or as an already-tested Stage36 deliverable.
- Status reason: VERIFIED as optional read-only reference: both archived file hashes recomputed from Stage35 blobs, and third-party dependency license/runtime terms are documented in REM-LIC-001. Template code remains UNLICENSED/project-internal; Stage36 component reuse would still require project-owner decision and fresh validation.
- Integrity files (current):
  - `experiments/TerrainFoundation10/visualization/remotion/src/Lesson.tsx` — 59564 bytes — SHA-256 `96e98ca54bf2b6df40d5a8c507a4f343a7887d8c0bea6eacd96b44b9e7ec9c9a`
  - `experiments/TerrainFoundation10/visualization/remotion/src/index.tsx` — 297 bytes — SHA-256 `27f3cf0e985bd9c48abc8269108b745535ede4400284eca78dc8b6aa74cac9e8`

#### REM-LIC-001 — Remotion 4.0.550 + React 18.3.1 运行时依赖授权与版本锁定

- Status: **VERIFIED** (use class: `CORE_RUNTIME_VALIDATED_FOR_VALIDATION_AND_CONDITIONAL_STAGE36_USE`)
- Update: Runtime downloaded only into experiments/Stage36PipelineValidation/src/remotion/node_modules (gitignored) under Node 22.23.2 / npm 10.9.8 (project-local cache/temp under G:). Exact locked versions: remotion 4.0.550, @remotion/cli 4.0.550, @remotion/renderer 4.0.550, @remotion/three 4.0.550, react 18.3.1, react-dom 18.3.1, three 0.160.0, @react-three/fiber 8.18.0, typescript 5.6.3. Actual tests passed: npm install exit 0 (267 packages; lockfileVersion 3; 317 package entries; lock unchanged), npm ls --depth=0 exit 0, remotion versions all aligned, tsc --noEmit exit 0, 360-frame 1080p30 H.264 render, full FFmpeg decode. The Remotion CLI version command is 'node node_modules/@remotion/cli/remotion-cli.js versions' (not 'remotion --version').
- License check: Official term/package evidence captured in evidence/licenses/remotion_official_license_snapshot.md. Remotion core packages are proprietary Remotion License (package.json: SEE LICENSE IN LICENSE.md; not OSI open source). Free License applies to eligible individuals, for-profit orgs <=3 employees, non-profits, or non-commercial evaluators; ineligible users need a Company License (pricing: Automators $0.01/render min $100/mo; Creators $25/mo/seat; Enterprise from $500/mo). React/react-dom MIT; three MIT; @remotion/three MIT per package.json (but Remotion runtime still under Remotion License); @react-three/fiber MIT per package.json; TypeScript Apache-2.0. No paid account/key/paid add-on was needed or used for this internal technical validation.
- Condition: Engineering record, not legal advice. This validation is an internal evaluation/individual-owner task and is treated as Free-License-eligible; before Stage36 commercial/production use the using entity must confirm it is a Free License User (individual / <=3 people / qualifying non-profit / evaluation) or purchase the required Company/Enterprise License. Do not describe Remotion as MIT/open-source or free for all organizations.
- Current license field: Remotion 4.0.550 (remotion/@remotion/cli/@remotion/renderer): proprietary Remotion License, SEE LICENSE IN LICENSE.md; Free License only for eligible individuals/<=3-person orgs/non-profits/evaluators, otherwise Company/Enterprise License required. React/react-dom 18.3.1: MIT. three 0.160.0: MIT. @remotion/three 4.0.550: MIT per package.json (Remotion runtime still governed by Remotion License). @react-three/fiber 8.18.0: MIT per package.json. TypeScript 5.6.3: Apache-2.0. Engineering evidence only, not legal advice.
- Current target use: Stage36 Remotion 成片渲染/字幕包装的运行时依赖：已验证精确版本与许可证据；本次用于 generic test scene 12s 技术验证。Stage36 正式使用前须确认使用实体符合 Remotion Free License 条件，否则购买 Company/Enterprise License；不得把 Remotion 当作 MIT/无条件免费软件。
- Status reason: VERIFIED with condition: exact versions locked and installed under Node 22.23.2; npm install/npm ls/remotion versions/tsc/Remotion render/FFmpeg decode passed; official Remotion license texts/docs and companion MIT/Apache-2.0 licenses copied into evidence/licenses. Condition: Remotion Free License applies only to eligible users; if the using entity is ineligible, a Company/Enterprise License is required before such use. No legal opinion is implied.
- Integrity files (current):
  - `experiments/Stage36PipelineValidation/src/remotion/package.json` — 1023 bytes — SHA-256 `1c57b8e5ee5c0901af40ccf1ee771c885b017ae24107fa54712f47ace3f5aefb`
  - `experiments/Stage36PipelineValidation/src/remotion/package-lock.json` — 152462 bytes — SHA-256 `8878fc25089c2df91d457f3b5f591b51cf65fcb46fbd34a8c3b9a03ec94d60d0`
  - `experiments/Stage36PipelineValidation/src/remotion/.node-version` — 7 bytes — SHA-256 `46766ab4e28570063ac3ff252dde0afb46d5b658abd0136ba37bc3a200d5b8ee`
  - `experiments/Stage36PipelineValidation/src/remotion/.npmrc` — 63 bytes — SHA-256 `f9d29d7d6b274b55d294d367feca29f65fbf3afada62027b8f25ba48404426e0`
  - `experiments/Stage36PipelineValidation/evidence/licenses/remotion_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
  - `experiments/Stage36PipelineValidation/evidence/licenses/remotion_cli_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
  - `experiments/Stage36PipelineValidation/evidence/licenses/remotion_renderer_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
  - `experiments/Stage36PipelineValidation/evidence/licenses/react_18.3.1_LICENSE.txt` — 1086 bytes — SHA-256 `52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85`
  - `experiments/Stage36PipelineValidation/evidence/licenses/react-dom_18.3.1_LICENSE.txt` — 1086 bytes — SHA-256 `52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85`
  - `experiments/Stage36PipelineValidation/evidence/licenses/three_0.160.0_LICENSE.txt` — 1081 bytes — SHA-256 `852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d`
  - `experiments/Stage36PipelineValidation/evidence/licenses/typescript_5.6.3_LICENSE.txt` — 9197 bytes — SHA-256 `a7d00bfd54525bc694b6e32f64c7ebcf5e6b7ae3657be5cc12767bce74654a47`
  - `experiments/Stage36PipelineValidation/evidence/licenses/remotion_official_license_snapshot.md` — 8991 bytes — SHA-256 `3ff412f1f89f9c465196069e4ace9e80d344d798722a008126bb5f81ccd3dd19`
  - `experiments/Stage36PipelineValidation/evidence/licenses/all_installed_license_metadata.json` — 4166 bytes — SHA-256 `eb2df010ae0820fcd1e3f29d4f1c14e4a5763e4f3105a647ffd5b78de0dc857a`
  - `experiments/Stage36PipelineValidation/evidence/runtime_versions.json` — 17218 bytes — SHA-256 `ee77666c83a278038b1de529fe98e6e713179191d108c0e161e9c8e11b20be45`
  - `experiments/Stage36PipelineValidation/evidence/package_compatibility.json` — 9470 bytes — SHA-256 `1f105171702e5d2a7b12cee30d12f6b2f03adb82149d4c53ade50b5f04659c57`

### 2.2 Remaining PENDING (9 records)

- **ASM-COMP-007** (`CORE_STAGE36_PLANNED_NOT_CREATED`): Stage36 formal bridge-visualization-v1 contract/scene asset was NOT created in this validation task. This task tested only a minimal generic Blender test scene (cubes, cylinder, asymmetric marker) under experiments/Stage36PipelineValidation; it is not a bridge asset and is not a substitute for ASM-COMP-007.  
  Future admission rule: May enter Stage36 core only after independent Stage36 launch approval and creation as self-authored bridge assets with object inventory, unit/coordinate contract, source-derivation statement from read-only Stage25 archive, SHA256 manifest and passing Stage36 validation; never copy archived assets as new originals.
- **MAT-NEW-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): No Stage36 teaching PBR material set (concrete/steel/asphalt/water/terrain) was created. WP-02 used four minimal, clearly named test materials (MAT_Test_Beam_Orange, MAT_Test_Post_Blue, MAT_Test_Marker_Yellow, MAT_Test_Floor_Gray) only to validate export/import/rendering.  
  Future admission rule: Create self-authored/procedural Stage36 materials with unique names, base color/roughness/metallic records, SHA256 manifest and Blender↔Three.js material comparison; any external texture/HDRI remains forbidden unless a new source URL + license + attribution + SHA256 record is approved.
- **LGT-NEW-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): No Stage36 lighting configuration (sun/sky/fill/material lighting) was created. WP-02's three simple test lights (Light_Key_Sun, Light_Fill_Point, Light_Rim_Point) validate basic reproducible rendering only; the exported GLB intentionally contains mesh objects only (export_lights=False, export_cameras=False).  
  Future admission rule: Create self-authored Stage36 lighting configs, document units/intensity/color/temperature and any HDRI/IES license; validate Blender/Cycles and Three.js lighting behavior separately before admission.
- **CAM-NEW-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): No Stage36 bridge camera rigs or time curves were created. The test scene uses one fixed camera (Camera_Test_Fixed: location [5.8,-6.6,4.4], target [0.35,0,0.8], 50mm lens, 36mm sensor, 1920x1080, 30fps) solely to validate coordinate mapping/camera motion in the minimal pipeline; camera movement code in the validation slide is not a Stage36 camera design.  
  Future admission rule: Create self-authored Stage36 camera rigs/time curves, record frame-indexed camera transforms in JSON and verify with Blender↔Three.js/Remotion frame evidence before admission.
- **BLEND-NEW-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): Stage36 bridge renderable Blender project was NOT created (experiments/BridgeProduction01/ and any Stage36 development branch remain uncreated). Only experiments/Stage36PipelineValidation/assets/test_scene.blend was created as a minimal generic test asset.  
  Future admission rule: May be created only after Stage36 launch approval; must record read-only derivation relationship to Stage25 archive, reopen check, object/material counts, SHA256 and render validation; do not treat test_scene.blend as a Stage36 bridge deliverable.
- **REM-NEW-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): No Stage36 self-authored 45-60s course film was created. outputs/pipeline_validation.mp4 is a 12.0s, 1920x1080, 30fps H.264, no-audio technical validation sample of a generic Blender test scene; it is explicitly NOT a Stage36 course deliverable and must not be presented as one.  
  Future admission rule: Create only after Stage36 launch approval; require licensed dependencies/assets, exact SHA256, ffprobe/FFmpeg full decode, frame-level checks for blank/missing frames, subtitle/chapter/audio source clearance and human visual review; never reuse pipeline_validation.mp4 as course output.
- **AUD-000** (`NON_ASSET_INVENTORY_RECORD_ONLY`): Remains a no-asset inventory-check record (0 archived audio files in Stage24/25/35), not an audio asset. WP-04/other validation outputs contain no audio stream; no archived audio was copied or represented as VERIFIED. Cannot mark a non-existent asset VERIFIED; it is excluded from core production assets.  
  Future admission rule: Treat as historical inventory evidence only; any real audio asset must be registered separately with source/license/attribution/SHA256 and explicit approval.
- **AUD-NEW-001** (`OPTIONAL_STAGE36_NOT_REQUIRED_FOR_VALIDATION_AND_NOT_CREATED`): WP-04/WP-05 audio policy: this technical validation sample intentionally uses NO audio (no BGM, no sound effects, no voice-over/narration). ffprobe confirms a single video stream and zero audio streams. Stage36 original/programmatic audio was not created or tested; OPTIONAL use class does not waive future licensing/attribution obligations.  
  Future admission rule: If Stage36 later requires BGM/SFX/voice-over: first decide whether audio is in scope; create original/programmatic assets or obtain explicit licenses, record source/tool terms/author/attribution/SHA256 and verify in MP4; no casual downloading of music. If audio is not required, a no-audio deliverable may be declared explicitly at Stage36 planning.
- **VAL-S36-001** (`CORE_STAGE36_PLANNED_NOT_CREATED`): Stage36 bridge-visualization-v1 validation suite/test outputs were NOT created. This task's scripts/evidence under experiments/Stage36PipelineValidation validate only tool-chain readiness (generic test scene) and are not Stage36 contract/bridge course tests.  
  Future admission rule: Create with Stage36 after formal approval; must cover contract/negative/Blender/Cycles/Three.js/Remotion/cross-engine consistency and human visual acceptance with concrete pass/fail thresholds and actual evidence.

### 2.3 Remaining REJECTED (3 records, original rejection records preserved)

- **MAT-EXT-001**: Reaffirmed REJECTED. No external texture/HDRI was downloaded or used. All validation scene materials are minimal Blender Principled BSDF colors authored in scripts/generate_test_scene.py. Original rejection reason and record preserved unchanged.  
  Original status reason: 本任务未下载任何外部模型/贴图/HDRI；禁止把网络搜图当可商用素材。
  Future admission rule: Forbidden in Stage36 formal delivery unless replaced by a new record with source URL, explicit license permitting intended use, attribution, SHA256 and independent review; no network images/textures treated as automatically reusable.
- **AUD-EXT-001**: Reaffirmed REJECTED. No external song, score, sound effect or voice-over was downloaded or used. The validation MP4 has no audio stream. Original rejection reason and record preserved unchanged.  
  Original status reason: 本任务不下载任何音乐/配音素材；AI 生成音频也不自动等于零版权风险。
  Future admission rule: Forbidden in Stage36 formal delivery unless a new record obtains explicit commercially usable license/authorization, source URL, attribution requirements and SHA256; AI-generated audio is not automatically risk-free.
- **REF-EXT-001**: Reaffirmed REJECTED. No network reference image was downloaded or used. Browser QA screenshots are renders of the self-authored Blender test scene/Three.js page, not external reference images. Original rejection reason and record preserved unchanged.  
  Original status reason: 本任务未检索/下载外部图片；网络图片不得默认可商用。
  Future admission rule: Forbidden as commercial-ready material unless a new record verifies source, license, attribution and SHA256; reference-only use must still respect copyright and cannot be silently shipped in course deliverables.

## 3. Audio policy (this validation)

- Validation sample audio: NONE — no BGM, no sound effects, no voice-over/narration; MP4 has a single video stream and zero audio streams (evidence/video_integrity.json).
- External audio downloaded: `False`
- Stage36 formal audio: NOT CREATED / NOT APPROVED. If Stage36 later requires audio, first define whether BGM/SFX/voice-over are in scope, then either create project-original/programmatic audio or obtain explicit licenses with source URL, author/tool terms, attribution requirements and SHA256. Do not download music casually. No-audio remains an acceptable explicit Stage36 option if not required by the deliverable.
- Optional-use warning: AUD-NEW-001 being OPTIONAL must not hide the licensing/attribution obligation if audio is later added.

## 4. Validation-only assets added (separate from the 57 Stage36 ledger records)

| Asset ID | File | Bytes | SHA-256 | Status |
|---|---|---|---|---|
| VAL-ASSET-001 | assets/test_scene.blend | 525868 | 1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834 | VERIFIED |
| VAL-ASSET-002 | assets/test_scene.glb | 15220 | f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc | VERIFIED |
| VAL-ASSET-003 | outputs/pipeline_validation.mp4 | 4021174 | decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67 | VERIFIED |
| VAL-ASSET-004 | evidence/cycles/cycles_still.png | 588614 | 4d196f607ca96af22b66dcb530bbd66605db23f4d4d0237d60d1ae13e51427a6 | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0001.png | 296360 | 95e77cb45f69c1017a7e03fcc4de5aeeb07450cd374c6cfd5dcb8613c87fbcda | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0002.png | 296209 | aaab4b155d34f9063030ea1ceb4a165a635a6e6bb0d809598f950e20b0de6e25 | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0003.png | 296133 | e31c3b122e5f4f2fa6cc43e5047f348a70b3036012629d0e8097105bee3662d2 | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0004.png | 296311 | 4983a9c1b1f652fac4c852941fd31f659ee7ea742ae50384fe2017217db45a57 | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0005.png | 296442 | c40f1a832d039fbb0dba452d26a8682a7cf6a7ea560b55d9489840e0b3990c0f | VERIFIED |
| VAL-ASSET-005 | evidence/cycles/sequence/frame_0006.png | 296356 | cb8c64ed926c3a9fe5897eed5644dd90156c07968b177f7e118c86efa12a848a | VERIFIED |

Validation-only assets are self-authored project-internal technical evidence for the generic test scene and pipeline smoke tests. They are not bridge models, not Stage36 course assets, and must not be presented as Stage36 course results.

## 5. License evidence files

- `evidence/licenses/remotion_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
- `evidence/licenses/remotion_cli_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
- `evidence/licenses/remotion_renderer_4.0.550_LICENSE.md` — 2849 bytes — SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`
- `evidence/licenses/react_18.3.1_LICENSE.txt` — 1086 bytes — SHA-256 `52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85`
- `evidence/licenses/react-dom_18.3.1_LICENSE.txt` — 1086 bytes — SHA-256 `52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85`
- `evidence/licenses/three_0.160.0_LICENSE.txt` — 1081 bytes — SHA-256 `852e0e8699169bf9f6fdc6bda3e682d078dcbc738b5d33e74df594721bff271d`
- `evidence/licenses/typescript_5.6.3_LICENSE.txt` — 9197 bytes — SHA-256 `a7d00bfd54525bc694b6e32f64c7ebcf5e6b7ae3657be5cc12767bce74654a47`
- `evidence/licenses/remotion_official_license_snapshot.md` — 8991 bytes — SHA-256 `3ff412f1f89f9c465196069e4ace9e80d344d798722a008126bb5f81ccd3dd19`
- `evidence/licenses/all_installed_license_metadata.json` — 4166 bytes — SHA-256 `eb2df010ae0820fcd1e3f29d4f1c14e4a5763e4f3105a647ffd5b78de0dc857a`

License facts are engineering provenance, not legal advice. Remotion core (`remotion`, `@remotion/cli`, `@remotion/renderer`) is proprietary under the Remotion License despite being source-available; only eligible Free License users may use it free of charge, otherwise a Company/Enterprise License is required. `@remotion/three` and `@react-three/fiber` declaring MIT does not relicense the Remotion runtime.

