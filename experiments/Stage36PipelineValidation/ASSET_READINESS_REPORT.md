# Asset Readiness Report (WP-06)

Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`  
Date: 2026-12-20 (Asia/Shanghai)  
Updated ledger files: `ASSET_SOURCE_LEDGER.json`, `ASSET_SOURCE_LEDGER.md` (new files in this delivery directory; the original `experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json` was **not modified**).  
Preflight source SHA-256: `2006c2c70882fa8ffb240ec9c1cd24f347d752b8dbe575717926cdf8c476e49b` (57 records: 42 VERIFIED / 12 PENDING / 3 REJECTED).

## 1. Result and ledger accounting

| Category | Preflight | Updated | Notes |
|---|---:|---:|---|
| Original ledger records | 57 | **57** | Same 57 records preserved; none deleted or rebuilt |
| VERIFIED | 42 | **45** | 42 preflight-VERIFIED untouched; 3 resolved from PENDING (`REM-LIC-001`, `REM-REF-001`, `REM-REF-002`) |
| PENDING | 12 | **9** | 7 not-yet-created Stage36 formal assets + `AUD-000` non-asset inventory + `AUD-NEW-001` optional audio |
| REJECTED | 3 | **3** | Original rejection records/reasons preserved; all remain unused and not downloaded |
| Validation-only assets added separately | 0 | **5 asset records / 10 files** | Self-authored generic test scene/renders/evidence; **not** Stage36 course assets and not counted in the 57 |

Update implementation: `scripts/update_asset_ledger.py` (run exit 0, log `evidence/logs/update_asset_ledger.log`). For every preflight non-VERIFIED record it adds a `validation_update` block with preflight status snapshot, updated status, treatment, use class, future admission rule and evidence; for the three resolved records it keeps the complete preflight snapshot under `validation_update.preflight_record_snapshot` before updating current fields. The 42 preflight-VERIFIED records are copied unchanged (original SHA and status intact). Counts by category remain the preflight categories among the 57; added validation-only assets are listed under a separate top-level key `validation_assets_added`.

## 2. Treatment of all 15 preflight PENDING/REJECTED records

### 2.1 Resolved to VERIFIED (3)

| Asset ID | Updated status | Use class | Basis | Condition / caveat |
|---|---|---|---|---|
| `REM-LIC-001` | **VERIFIED** | Core runtime validated for validation and conditional Stage36 use | Exact locked versions installed/tested under Node 22.23.2: Remotion 4.0.550, React/ReactDOM 18.3.1, Three.js 0.160.0, @react-three/fiber 8.18.0, TS 5.6.3; npm install/ci/ls, `remotion versions`, `tsc`, 360-frame render and full decode passed; official license texts/docs archived | **Remotion core is proprietary Remotion License (not OSI open source).** Free License applies only to eligible individuals / ≤3-employee for-profit orgs / qualifying non-profits / non-commercial evaluators; otherwise a Company/Enterprise License is required (pricing evidence in `evidence/licenses/remotion_official_license_snapshot.md`). React/Three MIT, @remotion/three & @react-three/fiber MIT per package.json, TS Apache-2.0. No paid feature/account used. Not legal advice; the using entity must confirm eligibility before Stage36 production/commercial use. |
| `REM-REF-001` | **VERIFIED** | Optional reference only (not required by validated pipeline) | Archived `experiments/TerrainFoundation10/visualization/remotion/package.json` hashed from Stage35 commit `0047d590...`: 1,033 bytes, SHA-256 `89a775f098c3fbe29f0e1f95ca3009803b3dede83a8821970bd51e300f95684a`, blob `573ad07a7ce09cd24ed614bd93efa74c5c358e01`; third-party deps covered by REM-LIC-001 | Template code package.json says `UNLICENSED` (project-internal archival template); read-only reference only, not copied into the fresh validation project, not redistributed, no production dependency. Any Stage36 reuse needs a new owner/license decision and validation. |
| `REM-REF-002` | **VERIFIED** | Optional reference only (not required by validated pipeline) | Archived `src/Lesson.tsx` (59,564 bytes, SHA-256 `96e98ca54bf2b6df40d5a8c507a4f343a7887d8c0bea6eacd96b44b9e7ec9c9a`, blob `fa8e5d31f5c9243eee1439796e722e9e137e637d`) and `src/index.tsx` (297 bytes, SHA-256 `27f3cf0e985bd9c48abc8269108b745535ede4400284eca78dc8b6aa74cac9e8`, blob `ad2449c3edbecc7342660d5d83ae9f49e316194f`) hashed from Stage35 commit; deps covered by REM-LIC-001 | Same as REM-REF-001: project-internal `UNLICENSED` template, read-only reference only, not used by fresh validation project; Stage36 reuse requires owner decision + fresh validation. |

### 2.2 Kept PENDING (9)

| Asset ID | Use class | Why still PENDING | Future admission rule |
|---|---|---|---|
| `ASM-COMP-007` | Core Stage36 planned, not created | Stage36 bridge-visualization contract/scenes not created; generic test scene is not a bridge asset | Only after formal Stage36 approval; self-authored bridge assets with object inventory, unit/coordinate contract, read-only Stage25 derivation statement, SHA256, validation pass; no copying archive as new originals |
| `MAT-NEW-001` | Core Stage36 planned, not created | Stage36 teaching PBR material set not created; WP-02 has only 4 minimal test materials | Self-authored/procedural unique-named materials with PBR values, SHA256, Blender↔Three comparison; external texture/HDRI forbidden without new license/attribution/SHA approval |
| `LGT-NEW-001` | Core Stage36 planned, not created | Stage36 bridge lighting config not created; WP-02's 3 test lights are not Stage36 lighting | Self-authored configs with units/intensity/color/temperature and any IES/HDRI license; validate Cycles/Three lighting separately |
| `CAM-NEW-001` | Core Stage36 planned, not created | Stage36 camera rigs/time curves not created; fixed test camera + validation orbit code are not Stage36 camera design | Self-authored rigs/time curves with frame-indexed transforms and Blender↔Three↔Remotion evidence |
| `BLEND-NEW-001` | Core Stage36 planned, not created | Stage36 bridge `.blend` / `BridgeProduction01` not created (and no Stage36 branch created) | Only after approval; record read-only relation to Stage25 archive, reopen check, counts, SHA256, render validation; never use `test_scene.blend` as Stage36 deliverable |
| `REM-NEW-001` | Core Stage36 planned, not created | No Stage36 45–60 s self-authored course film; `outputs/pipeline_validation.mp4` is a 12 s test sample, not course output | Only after approval; licensed deps/assets, SHA256, ffprobe/FFmpeg full decode, frame checks, audio/subtitle clearance, human visual review |
| `AUD-000` | Non-asset inventory record only | It records “0 archived audio files in Stage24/25/35”; it is not an asset and cannot become VERIFIED as an asset | Historical inventory evidence only; any real audio needs its own record |
| `AUD-NEW-001` | **OPTIONAL** Stage36, not created | No-audio policy for this validation (no BGM/SFX/voice-over created or tested); optional class does not waive future license obligations | If Stage36 needs audio: define scope; create project-original/programmatic audio or obtain explicit licenses with source/tool terms/author/attribution/SHA256; no casual music downloads. If not required, explicitly declare no-audio deliverable |
| `VAL-S36-001` | Core Stage36 planned, not created | Stage36 bridge-visualization-v1 validation suite/outputs not created; this task's tool-chain evidence is not Stage36 bridge test results | Create after approval; cover contract/negative/Blender/Cycles/Three/Remotion/cross-engine consistency and human visual acceptance with thresholds/evidence |

### 2.3 Reaffirmed REJECTED (3; original rejection records and reasons preserved)

| Asset ID | Status | Treatment in this validation | Future admission rule |
|---|---|---|---|
| `MAT-EXT-001` (external texture/HDRI) | **REJECTED** | Not downloaded, not used; WP-02 materials are script-authored minimal Principled BSDF colors only | Forbidden unless replaced by a new record with source URL, explicit license for intended use, attribution, SHA256 and independent review |
| `AUD-EXT-001` (external audio) | **REJECTED** | Not downloaded, not used; MP4 has no audio stream | Forbidden unless new record has commercially usable license, source, attribution requirements, SHA256 and independent review; AI-generated audio not automatically risk-free |
| `REF-EXT-001` (network reference image) | **REJECTED** | Not downloaded, not used; QA screenshots are renders of self-authored test scene | Forbidden as commercial-ready material unless new source/license/attribution/SHA record is verified; reference-only use still respects copyright |

## 3. Audio policy (explicit)

- **This validation sample uses NO audio:** no BGM, no sound effects, no voice-over/narration; `outputs/pipeline_validation.mp4` has 1 video stream and **0 audio streams** (`evidence/video_integrity.json`); render CLI used `--muted`.
- **No external audio or music was downloaded.** Three external-audio/texture/reference records remain REJECTED.
- **Stage36 formal audio is NOT CREATED / NOT APPROVED.** No-audio is an acceptable explicit option if Stage36 planning does not require audio. If Stage36 later wants BGM/SFX/voice-over, licensing/attribution/source/SHA must be resolved and admitted first; `AUD-NEW-001` remaining OPTIONAL does not hide that obligation. Original/programmatic audio would still need tool/terms documentation.

## 4. Validation-only assets added (separate from Stage36 ledger records)

All are self-authored, project-internal validation artifacts, SHA-256 computed from actual files; none is a bridge model or Stage36 course deliverable. Full machine entries: `ASSET_SOURCE_LEDGER.json` → `validation_assets_added`; complete file list/hashes: `EVIDENCE_MANIFEST.json`.

| Asset ID | Files | Bytes | SHA-256 |
|---|---|---:|---|
| `VAL-ASSET-001` | `assets/test_scene.blend` | 525,868 | `1dfd91014cc0675c2e9515667009f84b9e2008cf54dc91bcfd2c69039db6f834` |
| `VAL-ASSET-002` | `assets/test_scene.glb` (and identical copy `src/remotion/public/test_scene.glb`) | 15,220 | `f5e43bcdd33207ccbafea5200fb2339399451703b6ef7eceef1e580f75c29ddc` |
| `VAL-ASSET-003` | `outputs/pipeline_validation.mp4` (12 s 1080p30 H.264, no audio) | 4,021,174 | `decb444b5dfc9cc4d25d09e84aba42e203f8ecfc8eb3fe35830cc9244125fa67` |
| `VAL-ASSET-004` | `evidence/cycles/cycles_still.png` (CPU still) | 588,614 | `4d196f607ca96af22b66dcb530bbd66605db23f4d4d0237d60d1ae13e51427a6` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0001.png` | 296,360 | `95e77cb45f69c1017a7e03fcc4de5aeeb07450cd374c6cfd5dcb8613c87fbcda` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0002.png` | 296,209 | `aaab4b155d34f9063030ea1ceb4a165a635a6e6bb0d809598f950e20b0de6e25` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0003.png` | 296,133 | `e31c3b122e5f4f2fa6cc43e5047f348a70b3036012629d0e8097105bee3662d2` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0004.png` | 296,311 | `4983a9c1b1f652fac4c852941fd31f659ee7ea742ae50384fe2017217db45a57` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0005.png` | 296,442 | `c40f1a832d039fbb0dba452d26a8682a7cf6a7ea560b55d9489840e0b3990c0f` |
| `VAL-ASSET-005` | `evidence/cycles/sequence/frame_0006.png` | 296,356 | `cb8c64ed926c3a9fe5897eed5644dd90156c07968b177f7e118c86efa12a848a` |

License of validation-only assets: project-internal validation artifacts; not for redistribution as Stage36 course assets. `VAL-ASSET-003` was rendered with Remotion 4.0.550 under the validation/Free-License-eligible path and is not a standalone Remotion resale/relicensing product.

## 5. G3 (asset source) reassessment — **MET**

| G3 condition | Status | Evidence |
|---|---|---|
| Core assets have clear sources | **MET** | Validation test scene/GLB/video/stills/sequence are self-authored from scripts in this delivery; runtime packages have exact npm/lockfile provenance; no external model/texture/HDRI/music/reference image used |
| Core asset authorization status is traceable | **MET** | All 57 original records + 5 validation-only records have status in {VERIFIED, PENDING, REJECTED}; audit trail in `ASSET_SOURCE_LEDGER.json`; conditions recorded for Remotion and optional archived templates |
| External dependency licenses verified | **MET** | `evidence/licenses/` contains Remotion 4.0.550 core `LICENSE.md` copies, official docs snapshot with URLs/quotes/capture date, React/ReactDOM/Three MIT texts, TypeScript Apache-2.0 text, package.json license metadata for `@remotion/three`, `@react-three/fiber`, `@types/*`; `REM-LIC-001` updated |
| Key test assets have SHA-256 | **MET** | `VAL-ASSET-001`..`005`, evidence JSONs/logs/frames/screenshots all hashed in `EVIDENCE_MANIFEST.json`; key SHAs above and in reports |
| PENDING/REJECTED items do not enter formal course core assets | **MET** | All 9 PENDING items are not-yet-created Stage36 assets or non-asset/OPTIONAL audio records and were not used in the validated pipeline; all 3 REJECTED items were unused/not downloaded; `audio_policy` explicit |
| Not-yet-created Stage36 formal assets stay PENDING with future admission rules | **MET** | 7 formal Stage36 planned items remain PENDING; each has explicit future admission rule; `AUD-NEW-001` optional/PENDING with future rule |

**Remaining G3 conditions/risks (not hidden):**
- Remotion Free License eligibility is conditional on the using entity (individual / ≤3-person org / qualifying non-profit / non-commercial evaluation); if Stage36 is executed by/for an ineligible entity, a Company/Enterprise License must be acquired before such use. The license is verified; eligibility is a governance gate.
- `REM-REF-001/002` are VERIFIED only as optional read-only references; their archived template code is marked UNLICENSED, and they are not part of the core validated pipeline. Stage36 reuse would require a fresh owner decision and validation.
- 7 formal Stage36 bridge assets remain PENDING and must be created/verified only after formal Stage36 approval; they are not covered by this validation's test scene.
- Stage36 formal audio is not approved; if later needed, license/attribution/SHA admission must be completed first.

## 6. Conclusion

G3 is **MET** for the Stage36 launch application based on verified core dependency licenses, self-authored validation assets with SHA-256, explicit audio policy, preserved REJECTED records, and PENDING formal assets with future admission rules. This report does not start Stage36 or make legal advice; independent ChatGPT review and explicit Stage36 launch approval remain required.