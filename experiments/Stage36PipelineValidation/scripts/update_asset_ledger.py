# Updates Stage36 ASSET_SOURCE_LEDGER from the Stage36Preflight ledger without rebuilding it.
# - Preserves all 57 original records; the 42 preflight-VERIFIED records are not modified.
# - For the 15 PENDING/REJECTED records, adds a validation_update block with the Stage36 pipeline validation treatment.
# - Resolves only REM-LIC-001, REM-REF-001, REM-REF-002 to VERIFIED (with explicit conditions/caveats).
# - Keeps the 7 not-yet-created Stage36 assets and audio inventory/plan PENDING; keeps the 3 REJECTED records REJECTED.
# - Adds separate validation-only assets (not Stage36 course assets) with SHA256 computed from actual files.
# Usage: python scripts/update_asset_ledger.py
import hashlib
import json
import platform
import subprocess
from datetime import datetime, timezone
from pathlib import Path

DELIVERY = Path(__file__).resolve().parent.parent
WT = DELIVERY.parents[1]
OLD_PATH = WT / "experiments" / "Stage36Preflight" / "ASSET_SOURCE_LEDGER.json"
NOW = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
BASE_SHA = "7a5b5e3f16cec4856bfb3562ad813d4f60b2454f"


def sha256_file(path: Path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def file_record(rel_path: str):
    p = DELIVERY / rel_path
    if not p.exists():
        raise FileNotFoundError(f"Required evidence/asset file missing: {p}")
    return {"path": f"experiments/Stage36PipelineValidation/{rel_path}", "bytes": p.stat().st_size, "sha256": sha256_file(p)}


def archive_file_record(rel_path: str, rev: str):
    r = subprocess.run(["git", "-C", str(WT), "show", f"{rev}:{rel_path}"], capture_output=True)
    if r.returncode != 0:
        raise RuntimeError(f"git show failed for {rev}:{rel_path}: {r.stderr.decode('utf-8', 'replace')}")
    blob = subprocess.run(["git", "-C", str(WT), "rev-parse", f"{rev}:{rel_path}"], capture_output=True, text=True, check=True).stdout.strip()
    return {"path": rel_path, "bytes": len(r.stdout), "sha256": hashlib.sha256(r.stdout).hexdigest(), "git_blob_sha1": blob}


ledger = json.loads(OLD_PATH.read_text(encoding="utf-8"))
old_sha = sha256_file(OLD_PATH)
assert len(ledger["assets"]) == 57, "Preflight ledger must contain 57 records"
pre_status_counts = {}
for a in ledger["assets"]:
    pre_status_counts[a["status"]] = pre_status_counts.get(a["status"], 0) + 1
assert pre_status_counts == {"VERIFIED": 42, "PENDING": 12, "REJECTED": 3}, pre_status_counts

# --- Anchored facts from this task's real outputs (read from actual files, not copied numbers) ---
anchor_files = {
    "remotion_package_json": "src/remotion/package.json",
    "remotion_package_lock": "src/remotion/package-lock.json",
    "remotion_node_version": "src/remotion/.node-version",
    "remotion_npmrc": "src/remotion/.npmrc",
    "license_remotion": "evidence/licenses/remotion_4.0.550_LICENSE.md",
    "license_cli": "evidence/licenses/remotion_cli_4.0.550_LICENSE.md",
    "license_renderer": "evidence/licenses/remotion_renderer_4.0.550_LICENSE.md",
    "license_react": "evidence/licenses/react_18.3.1_LICENSE.txt",
    "license_react_dom": "evidence/licenses/react-dom_18.3.1_LICENSE.txt",
    "license_three": "evidence/licenses/three_0.160.0_LICENSE.txt",
    "license_typescript": "evidence/licenses/typescript_5.6.3_LICENSE.txt",
    "license_snapshot": "evidence/licenses/remotion_official_license_snapshot.md",
    "license_metadata": "evidence/licenses/all_installed_license_metadata.json",
    "runtime_versions": "evidence/runtime_versions.json",
    "package_compatibility": "evidence/package_compatibility.json",
}
anchor = {k: file_record(v) for k, v in anchor_files.items()}

# --- 15 preflight non-VERIFIED records: explicit per-item treatment ---
treatments = {
    "ASM-COMP-007": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "Stage36 formal bridge-visualization-v1 contract/scene asset was NOT created in this validation task. This task tested only a minimal generic Blender test scene (cubes, cylinder, asymmetric marker) under experiments/Stage36PipelineValidation; it is not a bridge asset and is not a substitute for ASM-COMP-007.",
        "future_admission_rule": "May enter Stage36 core only after independent Stage36 launch approval and creation as self-authored bridge assets with object inventory, unit/coordinate contract, source-derivation statement from read-only Stage25 archive, SHA256 manifest and passing Stage36 validation; never copy archived assets as new originals.",
    },
    "MAT-NEW-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "No Stage36 teaching PBR material set (concrete/steel/asphalt/water/terrain) was created. WP-02 used four minimal, clearly named test materials (MAT_Test_Beam_Orange, MAT_Test_Post_Blue, MAT_Test_Marker_Yellow, MAT_Test_Floor_Gray) only to validate export/import/rendering.",
        "future_admission_rule": "Create self-authored/procedural Stage36 materials with unique names, base color/roughness/metallic records, SHA256 manifest and Blender↔Three.js material comparison; any external texture/HDRI remains forbidden unless a new source URL + license + attribution + SHA256 record is approved.",
    },
    "LGT-NEW-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "No Stage36 lighting configuration (sun/sky/fill/material lighting) was created. WP-02's three simple test lights (Light_Key_Sun, Light_Fill_Point, Light_Rim_Point) validate basic reproducible rendering only; the exported GLB intentionally contains mesh objects only (export_lights=False, export_cameras=False).",
        "future_admission_rule": "Create self-authored Stage36 lighting configs, document units/intensity/color/temperature and any HDRI/IES license; validate Blender/Cycles and Three.js lighting behavior separately before admission.",
    },
    "CAM-NEW-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "No Stage36 bridge camera rigs or time curves were created. The test scene uses one fixed camera (Camera_Test_Fixed: location [5.8,-6.6,4.4], target [0.35,0,0.8], 50mm lens, 36mm sensor, 1920x1080, 30fps) solely to validate coordinate mapping/camera motion in the minimal pipeline; camera movement code in the validation slide is not a Stage36 camera design.",
        "future_admission_rule": "Create self-authored Stage36 camera rigs/time curves, record frame-indexed camera transforms in JSON and verify with Blender↔Three.js/Remotion frame evidence before admission.",
    },
    "BLEND-NEW-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "Stage36 bridge renderable Blender project was NOT created (experiments/BridgeProduction01/ and any Stage36 development branch remain uncreated). Only experiments/Stage36PipelineValidation/assets/test_scene.blend was created as a minimal generic test asset.",
        "future_admission_rule": "May be created only after Stage36 launch approval; must record read-only derivation relationship to Stage25 archive, reopen check, object/material counts, SHA256 and render validation; do not treat test_scene.blend as a Stage36 bridge deliverable.",
    },
    "REM-REF-001": {
        "new_status": "VERIFIED",
        "treatment": "RESOLVED_VERIFIED_READ_ONLY_REFERENCE_OPTIONAL",
        "use_class": "OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED",
        "validation_update": "Archived file hash verified from Stage35 commit 0047d59087b8266cf361a6a3bf7d58ee4e126fc0: package.json (1,033 bytes; SHA256 89a775f098c3fbe29f0e1f95ca3009803b3dede83a8821970bd51e300f95684a; git blob 573ad07a7ce09cd24ed614bd93efa74c5c358e01). Remotion/React dependency license and runtime provenance were subsequently verified in REM-LIC-001 (Remotion 4.0.550 / React 18.3.1 exact lock; Remotion License is proprietary/Free-eligible only for qualifying users; React MIT). This validation project did NOT copy or use this Stage35 template; the template code's package.json declares UNLICENSED (project-internal archive) and remains read-only reference only, not a production dependency.",
        "new_license": "Project-internal archived template code marked UNLICENSED in package.json; read-only reference within this project only, no redistribution/commercial license granted. Third-party dependency terms now verified under REM-LIC-001 (Remotion 4.0.550 proprietary Remotion License with Free License conditions; React 18.3.1 MIT). Not used by the fresh minimal validation project.",
        "new_target_use": "OPTIONAL Stage36 read-only structural/version reference only; not required for the validated pipeline and not a Stage36 production dependency; no copying as Stage36 original code.",
        "new_integrity": {
            "path": "experiments/TerrainFoundation10/visualization/remotion/package.json",
            "bytes": 1033,
            "sha256": "89a775f098c3fbe29f0e1f95ca3009803b3dede83a8821970bd51e300f95684a",
            "git_blob_sha1": "573ad07a7ce09cd24ed614bd93efa74c5c358e01",
            "files": [archive_file_record("experiments/TerrainFoundation10/visualization/remotion/package.json", "0047d59087b8266cf361a6a3bf7d58ee4e126fc0")],
        },
        "new_status_reason": "VERIFIED as optional read-only reference: archived file hash recomputed from Stage35 blob, and third-party dependency license/runtime terms are now documented in REM-LIC-001 and evidence/licenses/. Template code remains UNLICENSED/project-internal and is not redistributed or required by Stage36.",
        "future_admission_rule": "Optional reference only; if Stage36 ever wants to reuse template code, the project owner must decide the template license status and re-validate in a fresh test project; never treat it as an already-tested Stage36 deliverable or redistribute it outside the project.",
        "evidence": ["evidence/licenses/remotion_official_license_snapshot.md", "evidence/licenses/all_installed_license_metadata.json", "evidence/package_compatibility.json"],
    },
    "REM-REF-002": {
        "new_status": "VERIFIED",
        "treatment": "RESOLVED_VERIFIED_READ_ONLY_REFERENCE_OPTIONAL",
        "use_class": "OPTIONAL_REFERENCE_ONLY_NOT_REQUIRED",
        "validation_update": "Archived files hashed from Stage35 commit 0047d59087b8266cf361a6a3bf7d58ee4e126fc0: src/Lesson.tsx (59,564 bytes; SHA256 96e98ca54bf2b6df40d5a8c507a4f343a7887d8c0bea6eacd96b44b9e7ec9c9a; blob fa8e5d31f5c9243eee1439796e722e9e137e637d) and src/index.tsx (297 bytes; SHA256 27f3cf0e985bd9c48abc8269108b745535ede4400284eca78dc8b6aa74cac9e8; blob ad2449c3edbecc7342660d5d83ae9f49e316194f). Dependency license terms now verified under REM-LIC-001. The validation project wrote fresh Remotion/Three.js components (src/remotion/src/*.tsx) and did not copy these Stage35 components.",
        "new_license": "Project-internal archived template code marked UNLICENSED in package.json; read-only reference within this project only, no redistribution/commercial license granted. Third-party dependency terms now verified under REM-LIC-001; not used by the fresh minimal validation project.",
        "new_target_use": "OPTIONAL Stage36 read-only reference for Remotion composition/data patterns only; not required for the validated pipeline and not a Stage36 production dependency; no copying as Stage36 original code or as an already-tested Stage36 deliverable.",
        "new_integrity": {
            "path": "experiments/TerrainFoundation10/visualization/remotion/src/{Lesson.tsx,index.tsx}",
            "bytes": 59861,
            "sha256": None,
            "git_blob_sha1": None,
            "files": [
                archive_file_record("experiments/TerrainFoundation10/visualization/remotion/src/Lesson.tsx", "0047d59087b8266cf361a6a3bf7d58ee4e126fc0"),
                archive_file_record("experiments/TerrainFoundation10/visualization/remotion/src/index.tsx", "0047d59087b8266cf361a6a3bf7d58ee4e126fc0"),
            ],
        },
        "new_status_reason": "VERIFIED as optional read-only reference: both archived file hashes recomputed from Stage35 blobs, and third-party dependency license/runtime terms are documented in REM-LIC-001. Template code remains UNLICENSED/project-internal; Stage36 component reuse would still require project-owner decision and fresh validation.",
        "future_admission_rule": "Optional reference only; if Stage36 ever wants to reuse component code, the project owner must decide the archived template license status, avoid copying it as a new original, and validate it separately in Stage36; never treat it as an already-tested Stage36 deliverable.",
        "evidence": ["evidence/licenses/remotion_official_license_snapshot.md", "evidence/licenses/all_installed_license_metadata.json", "evidence/package_compatibility.json"],
    },
    "REM-LIC-001": {
        "new_status": "VERIFIED",
        "treatment": "RESOLVED_VERIFIED_WITH_LICENSE_CONDITION",
        "use_class": "CORE_RUNTIME_VALIDATED_FOR_VALIDATION_AND_CONDITIONAL_STAGE36_USE",
        "validation_update": "Runtime downloaded only into experiments/Stage36PipelineValidation/src/remotion/node_modules (gitignored) under Node 22.23.2 / npm 10.9.8 (project-local cache/temp under G:). Exact locked versions: remotion 4.0.550, @remotion/cli 4.0.550, @remotion/renderer 4.0.550, @remotion/three 4.0.550, react 18.3.1, react-dom 18.3.1, three 0.160.0, @react-three/fiber 8.18.0, typescript 5.6.3. Actual tests passed: npm install exit 0 (267 packages; lockfileVersion 3; 317 package entries; lock unchanged), npm ls --depth=0 exit 0, remotion versions all aligned, tsc --noEmit exit 0, 360-frame 1080p30 H.264 render, full FFmpeg decode. The Remotion CLI version command is 'node node_modules/@remotion/cli/remotion-cli.js versions' (not 'remotion --version').",
        "license_check": "Official term/package evidence captured in evidence/licenses/remotion_official_license_snapshot.md. Remotion core packages are proprietary Remotion License (package.json: SEE LICENSE IN LICENSE.md; not OSI open source). Free License applies to eligible individuals, for-profit orgs <=3 employees, non-profits, or non-commercial evaluators; ineligible users need a Company License (pricing: Automators $0.01/render min $100/mo; Creators $25/mo/seat; Enterprise from $500/mo). React/react-dom MIT; three MIT; @remotion/three MIT per package.json (but Remotion runtime still under Remotion License); @react-three/fiber MIT per package.json; TypeScript Apache-2.0. No paid account/key/paid add-on was needed or used for this internal technical validation.",
        "license_condition": "Engineering record, not legal advice. This validation is an internal evaluation/individual-owner task and is treated as Free-License-eligible; before Stage36 commercial/production use the using entity must confirm it is a Free License User (individual / <=3 people / qualifying non-profit / evaluation) or purchase the required Company/Enterprise License. Do not describe Remotion as MIT/open-source or free for all organizations.",
        "future_admission_rule": "Stage36 may reuse only the exact tested dependency set (or a newly audited lock); must keep Remotion 4.x/5.x license eligibility gate, preserve LICENSE files, avoid copying Remotion code into deliverables as a standalone product, and re-audit licenses before upgrading or using paid features.",
        "new_source_location": "experiments/Stage36PipelineValidation/src/remotion/package.json; experiments/Stage36PipelineValidation/src/remotion/package-lock.json; src/remotion/node_modules (installed at validation time, gitignored); evidence/licenses/",
        "new_target_use": "Stage36 Remotion 成片渲染/字幕包装的运行时依赖：已验证精确版本与许可证据；本次用于 generic test scene 12s 技术验证。Stage36 正式使用前须确认使用实体符合 Remotion Free License 条件，否则购买 Company/Enterprise License；不得把 Remotion 当作 MIT/无条件免费软件。",
        "new_source_revision": "branch audit/stage36-pipeline-validation-01 (base 7a5b5e3f16cec4856bfb3562ad813d4f60b2454f); exact package versions locked in package.json/package-lock.json",
        "new_license": "Remotion 4.0.550 (remotion/@remotion/cli/@remotion/renderer): proprietary Remotion License, SEE LICENSE IN LICENSE.md; Free License only for eligible individuals/<=3-person orgs/non-profits/evaluators, otherwise Company/Enterprise License required. React/react-dom 18.3.1: MIT. three 0.160.0: MIT. @remotion/three 4.0.550: MIT per package.json (Remotion runtime still governed by Remotion License). @react-three/fiber 8.18.0: MIT per package.json. TypeScript 5.6.3: Apache-2.0. Engineering evidence only, not legal advice.",
        "new_dependency": "Node.js v22.23.2 (locked via src/remotion/.node-version, package.json engines, .npmrc engine-strict=true) + npm 10.9.8; global Node 26.11.1 untouched; npm registry resolved via npmmirror; node_modules gitignored; package-lock.json committed instead.",
        "new_integrity": {
            "path": "experiments/Stage36PipelineValidation/src/remotion/{package.json,package-lock.json,.node-version,.npmrc} + evidence/licenses/",
            "bytes": None,
            "sha256": None,
            "git_blob_sha1": None,
            "files": [
                anchor["remotion_package_json"], anchor["remotion_package_lock"], anchor["remotion_node_version"], anchor["remotion_npmrc"],
                anchor["license_remotion"], anchor["license_cli"], anchor["license_renderer"], anchor["license_react"], anchor["license_react_dom"],
                anchor["license_three"], anchor["license_typescript"], anchor["license_snapshot"], anchor["license_metadata"],
                anchor["runtime_versions"], anchor["package_compatibility"],
            ],
        },
        "new_status_reason": "VERIFIED with condition: exact versions locked and installed under Node 22.23.2; npm install/npm ls/remotion versions/tsc/Remotion render/FFmpeg decode passed; official Remotion license texts/docs and companion MIT/Apache-2.0 licenses copied into evidence/licenses. Condition: Remotion Free License applies only to eligible users; if the using entity is ineligible, a Company/Enterprise License is required before such use. No legal opinion is implied.",
        "evidence": ["evidence/runtime_versions.json", "evidence/package_compatibility.json", "evidence/licenses/remotion_official_license_snapshot.md", "evidence/licenses/remotion_4.0.550_LICENSE.md", "evidence/licenses/react_18.3.1_LICENSE.txt", "evidence/licenses/three_0.160.0_LICENSE.txt", "evidence/licenses/typescript_5.6.3_LICENSE.txt", "evidence/logs/npm_install.log", "evidence/logs/npm_install_reverify.log", "evidence/logs/remotion_render.log", "evidence/video_integrity.json"],
    },
    "REM-NEW-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "No Stage36 self-authored 45-60s course film was created. outputs/pipeline_validation.mp4 is a 12.0s, 1920x1080, 30fps H.264, no-audio technical validation sample of a generic Blender test scene; it is explicitly NOT a Stage36 course deliverable and must not be presented as one.",
        "future_admission_rule": "Create only after Stage36 launch approval; require licensed dependencies/assets, exact SHA256, ffprobe/FFmpeg full decode, frame-level checks for blank/missing frames, subtitle/chapter/audio source clearance and human visual review; never reuse pipeline_validation.mp4 as course output.",
    },
    "AUD-000": {
        "treatment": "KEPT_PENDING_NON_ASSET_INVENTORY_RECORD",
        "use_class": "NON_ASSET_INVENTORY_RECORD_ONLY",
        "validation_update": "Remains a no-asset inventory-check record (0 archived audio files in Stage24/25/35), not an audio asset. WP-04/other validation outputs contain no audio stream; no archived audio was copied or represented as VERIFIED. Cannot mark a non-existent asset VERIFIED; it is excluded from core production assets.",
        "future_admission_rule": "Treat as historical inventory evidence only; any real audio asset must be registered separately with source/license/attribution/SHA256 and explicit approval.",
    },
    "AUD-EXT-001": {
        "treatment": "REAFFIRMED_REJECTED_NOT_DOWNLOADED",
        "use_class": "REJECTED_NOT_USED",
        "validation_update": "Reaffirmed REJECTED. No external song, score, sound effect or voice-over was downloaded or used. The validation MP4 has no audio stream. Original rejection reason and record preserved unchanged.",
        "future_admission_rule": "Forbidden in Stage36 formal delivery unless a new record obtains explicit commercially usable license/authorization, source URL, attribution requirements and SHA256; AI-generated audio is not automatically risk-free.",
    },
    "AUD-NEW-001": {
        "treatment": "KEPT_PENDING_OPTIONAL_NO_AUDIO_POLICY",
        "use_class": "OPTIONAL_STAGE36_NOT_REQUIRED_FOR_VALIDATION_AND_NOT_CREATED",
        "validation_update": "WP-04/WP-05 audio policy: this technical validation sample intentionally uses NO audio (no BGM, no sound effects, no voice-over/narration). ffprobe confirms a single video stream and zero audio streams. Stage36 original/programmatic audio was not created or tested; OPTIONAL use class does not waive future licensing/attribution obligations.",
        "future_admission_rule": "If Stage36 later requires BGM/SFX/voice-over: first decide whether audio is in scope; create original/programmatic assets or obtain explicit licenses, record source/tool terms/author/attribution/SHA256 and verify in MP4; no casual downloading of music. If audio is not required, a no-audio deliverable may be declared explicitly at Stage36 planning.",
    },
    "MAT-EXT-001": {
        "treatment": "REAFFIRMED_REJECTED_NOT_DOWNLOADED",
        "use_class": "REJECTED_NOT_USED",
        "validation_update": "Reaffirmed REJECTED. No external texture/HDRI was downloaded or used. All validation scene materials are minimal Blender Principled BSDF colors authored in scripts/generate_test_scene.py. Original rejection reason and record preserved unchanged.",
        "future_admission_rule": "Forbidden in Stage36 formal delivery unless replaced by a new record with source URL, explicit license permitting intended use, attribution, SHA256 and independent review; no network images/textures treated as automatically reusable.",
    },
    "REF-EXT-001": {
        "treatment": "REAFFIRMED_REJECTED_NOT_DOWNLOADED",
        "use_class": "REJECTED_NOT_USED",
        "validation_update": "Reaffirmed REJECTED. No network reference image was downloaded or used. Browser QA screenshots are renders of the self-authored Blender test scene/Three.js page, not external reference images. Original rejection reason and record preserved unchanged.",
        "future_admission_rule": "Forbidden as commercial-ready material unless a new record verifies source, license, attribution and SHA256; reference-only use must still respect copyright and cannot be silently shipped in course deliverables.",
    },
    "VAL-S36-001": {
        "treatment": "KEPT_PENDING_NOT_CREATED",
        "use_class": "CORE_STAGE36_PLANNED_NOT_CREATED",
        "validation_update": "Stage36 bridge-visualization-v1 validation suite/test outputs were NOT created. This task's scripts/evidence under experiments/Stage36PipelineValidation validate only tool-chain readiness (generic test scene) and are not Stage36 contract/bridge course tests.",
        "future_admission_rule": "Create with Stage36 after formal approval; must cover contract/negative/Blender/Cycles/Three.js/Remotion/cross-engine consistency and human visual acceptance with concrete pass/fail thresholds and actual evidence.",
    },
}

assets = ledger["assets"]
known_non_verified = {a["asset_id"] for a in assets if a["status"] != "VERIFIED"}
assert known_non_verified == set(treatments.keys()), (known_non_verified - set(treatments.keys()), set(treatments.keys()) - known_non_verified)

updated_assets = []
for a in assets:
    if a["status"] == "VERIFIED":
        # 42 preflight-VERIFIED records: preserve whole record untouched (including original SHA and status).
        updated_assets.append(a)
        continue
    t = treatments[a["asset_id"]]
    orig = {k: a[k] for k in ("status", "status_reason", "license", "target_use", "source_location", "source_revision", "integrity")}
    new_status = t.get("new_status", a["status"])
    upd = {
        "validation_update_generated_at_utc": NOW,
        "task": "TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01",
        "preflight_status": a["status"],
        "updated_status": new_status,
        "treatment": t["treatment"],
        "use_class": t["use_class"],
        "validation_update": t["validation_update"],
        "future_admission_rule": t["future_admission_rule"],
    }
    if "license_check" in t:
        upd["license_check"] = t["license_check"]
    if "license_condition" in t:
        upd["license_condition"] = t["license_condition"]
    if "evidence" in t:
        upd["evidence"] = t["evidence"]
    upd["preflight_record_snapshot"] = orig

    # Apply current status/current fields at top level while retaining preflight snapshot above.
    a["status"] = new_status
    if new_status == "VERIFIED":
        a["status_reason"] = t["new_status_reason"]
        a["license"] = t["new_license"]
        a["target_use"] = t["new_target_use"]
        a["integrity"] = t["new_integrity"]
        if "new_source_location" in t:
            a["source_location"] = t["new_source_location"]
        if "new_source_revision" in t:
            a["source_revision"] = t["new_source_revision"]
        if "new_dependency" in t:
            a["dependency"] = t["new_dependency"]
    # For kept PENDING/REJECTED, top-level record stays unchanged; the validation_update block records treatment.
    a["validation_update"] = upd
    updated_assets.append(a)

# Counts for the original 57 ledger entries only; validation-only assets are tracked separately.
by_status = {}
for a in updated_assets:
    by_status[a["status"]] = by_status.get(a["status"], 0) + 1
by_category = {}
for a in updated_assets:
    by_category[a["category"]] = by_category.get(a["category"], 0) + 1
assert len(updated_assets) == 57
assert by_status == {"VERIFIED": 45, "PENDING": 9, "REJECTED": 3}, by_status

# --- Separate validation-only assets with actual SHA256 (not Stage36 course assets) ---
val_assets = []
def add_val(aid, name, rel_paths, category, note, license_text):
    files = [file_record(p) for p in rel_paths]
    val_assets.append({
        "asset_id": aid,
        "asset_name": name,
        "category": category,
        "validation_only": True,
        "stage36_course_asset": False,
        "source_type": "self_authored_pipeline_validation" if aid != "VAL-ASSET-003" else "self_authored_pipeline_validation_rendered_with_remotion",
        "source_location": [f"experiments/Stage36PipelineValidation/{p}" for p in rel_paths],
        "license": license_text,
        "note": note,
        "integrity": {"files": files, "bytes_total": sum(f["bytes"] for f in files)},
        "status": "VERIFIED",
        "status_reason": "Self-authored validation-only artifact; SHA256 computed from the actual file(s) in this task; not a Stage36 teaching/course deliverable.",
    })

add_val("VAL-ASSET-001", "Stage36 pipeline validation minimal Blender test scene", ["assets/test_scene.blend"], "测试样例及验证数据",
        "Minimal generic test scene (rectangular beam, cylinder, asymmetric marker, floor; 4 materials; fixed camera; 3 lights) generated by scripts/generate_test_scene.py. Not a bridge/course asset. SHA matches evidence/blender_export.json.",
        "Project-internal validation-only asset; self-authored from scripts/generate_test_scene.py; not for redistribution as a Stage36 course asset.")
add_val("VAL-ASSET-002", "Stage36 pipeline validation GLB export", ["assets/test_scene.glb"], "测试样例及验证数据",
        "Real GLB exported by Blender 4.5.10 LTS; imported by Three.js GLTFLoader in browser QA and Remotion; byte-identical copy exists at src/remotion/public/test_scene.glb (same SHA256). Not a bridge/course asset.",
        "Project-internal validation-only asset; self-authored Blender export of test_scene.blend; no external models/textures included.")
add_val("VAL-ASSET-003", "Stage36 pipeline validation 12s Remotion/Three.js technical sample", ["outputs/pipeline_validation.mp4"], "Remotion视频素材",
        "12.0s, 1920x1080, 30fps, H.264, 360 frames, no audio, 4,021,174 bytes. Rendered via real Remotion 4.0.550 + @remotion/three ThreeCanvas + Three.js GLTFLoader loading the Blender-exported GLB. Technical validation sample ONLY; not Stage36 course output.",
        "Project-internal validation-only technical sample. Runtime governed by Remotion License 4.0.550 (Free License eligibility required or Company License); not for standalone resale/relicensing or presentation as a Stage36 course deliverable.")
add_val("VAL-ASSET-004", "Stage36 pipeline validation Cycles CPU still", ["evidence/cycles/cycles_still.png"], "测试样例及验证数据",
        "960x540, 32 samples, Cycles CPU still render of test_scene.blend via Blender background mode. Smoke test only; not a Stage36 bridge still.",
        "Project-internal validation-only render; self-authored test scene; no external texture/HDRI.")
seq_paths = [f"evidence/cycles/sequence/frame_{i:04d}.png" for i in range(1, 7)]
add_val("VAL-ASSET-005", "Stage36 pipeline validation Cycles CPU 6-frame sequence", seq_paths, "测试样例及验证数据",
        "6 frames (1..6), 640x360, 16 samples, Cycles CPU short sequence of test_scene.blend; marker rotated 7 deg/frame in memory only. Smoke test only; not Stage36 course animation.",
        "Project-internal validation-only render sequence; self-authored test scene; no external texture/HDRI.")

# --- Final updated ledger ---
new_ledger = {
    "schema": "stage36-asset-source-ledger-v2",
    "generated_at_utc": NOW,
    "supersedes": {
        "path": "experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json",
        "preflight_generated_at_utc": ledger.get("generated_at_utc"),
        "sha256": old_sha,
        "note": "Updated in place conceptually by adding validation_update blocks; all 57 original records preserved. 42 preflight-VERIFIED records are untouched.",
    },
    "scope": "Stage36 pipeline validation and asset readiness update (TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01). Does not start Stage36, does not create formal bridge/course assets. Read-only provenance ledger plus separate validation-only assets.",
    "repository": ledger["repository"],
    "validation_branch_base": {"branch": "audit/stage36-pipeline-validation-01", "base": "audit/stage36-preflight-asset-lock-01", "base_rev": BASE_SHA},
    "archive_refs": ledger["archive_refs"],
    "status_definitions": ledger["status_definitions"],
    "counts": {"total": 57, "by_category": by_category, "by_status": by_status, "note": "Counts cover the original 57 preflight ledger records only. Validation-only assets are listed separately below and are NOT counted as Stage36 course assets."},
    "preflight_counts": ledger["counts"],
    "status_transitions": {
        "preflight": {"VERIFIED": 42, "PENDING": 12, "REJECTED": 3},
        "updated": by_status,
        "resolved_verified": ["REM-LIC-001", "REM-REF-001", "REM-REF-002"],
        "kept_pending": ["ASM-COMP-007", "MAT-NEW-001", "LGT-NEW-001", "CAM-NEW-001", "BLEND-NEW-001", "REM-NEW-001", "AUD-000", "AUD-NEW-001", "VAL-S36-001"],
        "kept_rejected": ["MAT-EXT-001", "AUD-EXT-001", "REF-EXT-001"],
        "preflight_verified_modified": [],
    },
    "archived_stage_audio_inventory": ledger["archived_stage_audio_inventory"],
    "global_notes": ledger["global_notes"] + [
        "UPDATE 2026-12-20 (Stage36PipelineValidation): Remotion 4.0.550 + React 18.3.1 + Three.js 0.160.0 + @react-three/fiber 8.18.0 runtime installed only in the verification project under Node 22.23.2, license evidence captured in evidence/licenses/, and minimal Blender→Three.js→Remotion→MP4 + Cycles CPU smoke tests passed. This does not start Stage36.",
        "UPDATE 2026-12-20: Only REM-LIC-001, REM-REF-001 and REM-REF-002 were moved from PENDING to VERIFIED (REM-REF items are optional read-only reference only; REM-LIC-001 has an explicit Remotion Free License/Company License eligibility condition). All 7 not-yet-created Stage36 formal assets remain PENDING; AUD-000 remains a non-asset inventory record; AUD-NEW-001 remains PENDING/OPTIONAL under no-audio validation policy; 3 REJECTED records remain REJECTED.",
    ],
    "audio_policy": {
        "validation_sample_audio": "NONE — no BGM, no sound effects, no voice-over/narration; MP4 has a single video stream and zero audio streams (evidence/video_integrity.json).",
        "external_audio_downloaded": False,
        "stage36_formal_audio": "NOT CREATED / NOT APPROVED. If Stage36 later requires audio, first define whether BGM/SFX/voice-over are in scope, then either create project-original/programmatic audio or obtain explicit licenses with source URL, author/tool terms, attribution requirements and SHA256. Do not download music casually. No-audio remains an acceptable explicit Stage36 option if not required by the deliverable.",
        "optional_use_class_warning": "AUD-NEW-001 being OPTIONAL must not hide the licensing/attribution obligation if audio is later added.",
    },
    "g3_readiness_summary": {
        "core_validation_assets_source": "self-authored (Blender script, fresh Three.js/Remotion code) with SHA256 in EVIDENCE_MANIFEST.json and validation_assets_added",
        "external_dependency_license_evidence": "evidence/licenses/ (Remotion proprietary license + official docs snapshot; React/React-dom/three MIT; @remotion/three and @react-three/fiber MIT per package.json; TypeScript Apache-2.0)",
        "pending_rejected_excluded_from_core": "All 9 PENDING records are not-yet-created Stage36 assets or non-asset/OPTIONAL audio records; all 3 REJECTED records are unused/not downloaded; none are used in the validated core pipeline.",
        "status": "MET",
    },
    "validation_assets_added": val_assets,
    "assets": updated_assets,
}

out_json = DELIVERY / "ASSET_SOURCE_LEDGER.json"
out_json.write_text(json.dumps(new_ledger, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

# --- Markdown companion, generated from the actual JSON values ---
def md_table(headers, rows):
    out = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for r in rows:
        out.append("| " + " | ".join(str(x).replace("|", "\\|").replace("\n", " ") for x in r) + " |")
    return "\n".join(out)

lines = []
lines.append("# Stage36 Asset Source Ledger — Pipeline Validation Update")
lines.append("")
lines.append(f"- Generated: `{NOW}`")
lines.append("- Task: `TASK-STAGE36-PIPELINE-VALIDATION-AND-ASSET-READINESS-01`")
lines.append(f"- Supersedes (in a new file, without modifying the original): `experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json` (SHA-256 `{old_sha}`)")
lines.append("- Scope: asset readiness update only; does **not** start Stage36 or create formal bridge/course assets.")
lines.append("")
lines.append("## 1. Counts for the original 57 preflight records")
lines.append("")
lines.append("- Preflight: 42 VERIFIED / 12 PENDING / 3 REJECTED")
lines.append(f"- Updated: {by_status.get('VERIFIED',0)} VERIFIED / {by_status.get('PENDING',0)} PENDING / {by_status.get('REJECTED',0)} REJECTED")
lines.append("- All 42 preflight-VERIFIED records were preserved untouched (original SHA and status).")
lines.append("- Validation-only assets are tracked separately in Section 4 and are NOT counted as Stage36 course assets.")
lines.append("")
lines.append("## 2. Treatment of the 15 preflight PENDING/REJECTED records")
lines.append("")
rows = []
for a in updated_assets:
    if a["status"] == "VERIFIED" and "validation_update" not in a:
        continue
    u = a.get("validation_update", {})
    rows.append((a["asset_id"], u.get("preflight_status", "-"), a["status"], u.get("treatment", "-"), u.get("use_class", "-")))
lines.append(md_table(["Asset ID", "Preflight", "Updated", "Treatment", "Use class"], rows))
lines.append("")
lines.append("### 2.1 Resolved to VERIFIED (3 records, with conditions/caveats)")
lines.append("")
for a in updated_assets:
    if a["asset_id"] in ("REM-LIC-001", "REM-REF-001", "REM-REF-002"):
        u = a["validation_update"]
        lines.append(f"#### {a['asset_id']} — {a['asset_name']}")
        lines.append("")
        lines.append(f"- Status: **{a['status']}** (use class: `{u['use_class']}`)")
        lines.append(f"- Update: {u['validation_update']}")
        if "license_check" in u:
            lines.append(f"- License check: {u['license_check']}")
        if "license_condition" in u:
            lines.append(f"- Condition: {u['license_condition']}")
        lines.append(f"- Current license field: {a['license']}")
        lines.append(f"- Current target use: {a['target_use']}")
        lines.append(f"- Status reason: {a['status_reason']}")
        lines.append("- Integrity files (current):")
        for f in a["integrity"].get("files", []):
            lines.append(f"  - `{f['path']}` — {f.get('bytes','?')} bytes — SHA-256 `{f.get('sha256','-')}`")
        lines.append("")
lines.append("### 2.2 Remaining PENDING (9 records)")
lines.append("")
for a in updated_assets:
    if a["status"] == "PENDING":
        u = a["validation_update"]
        lines.append(f"- **{a['asset_id']}** (`{u['use_class']}`): {u['validation_update']}  ")
        lines.append(f"  Future admission rule: {u['future_admission_rule']}")
lines.append("")
lines.append("### 2.3 Remaining REJECTED (3 records, original rejection records preserved)")
lines.append("")
for a in updated_assets:
    if a["status"] == "REJECTED":
        u = a["validation_update"]
        lines.append(f"- **{a['asset_id']}**: {u['validation_update']}  ")
        lines.append(f"  Original status reason: {u['preflight_record_snapshot']['status_reason']}")
        lines.append(f"  Future admission rule: {u['future_admission_rule']}")
lines.append("")
lines.append("## 3. Audio policy (this validation)")
lines.append("")
ap = new_ledger["audio_policy"]
lines.append(f"- Validation sample audio: {ap['validation_sample_audio']}")
lines.append(f"- External audio downloaded: `{ap['external_audio_downloaded']}`")
lines.append(f"- Stage36 formal audio: {ap['stage36_formal_audio']}")
lines.append(f"- Optional-use warning: {ap['optional_use_class_warning']}")
lines.append("")
lines.append("## 4. Validation-only assets added (separate from the 57 Stage36 ledger records)")
lines.append("")
vrows = []
for va in val_assets:
    for f in va["integrity"]["files"]:
        vrows.append((va["asset_id"], f["path"].replace("experiments/Stage36PipelineValidation/", ""), f["bytes"], f["sha256"], va["status"]))
lines.append(md_table(["Asset ID", "File", "Bytes", "SHA-256", "Status"], vrows))
lines.append("")
lines.append("Validation-only assets are self-authored project-internal technical evidence for the generic test scene and pipeline smoke tests. They are not bridge models, not Stage36 course assets, and must not be presented as Stage36 course results.")
lines.append("")
lines.append("## 5. License evidence files")
lines.append("")
for k in ("license_remotion", "license_cli", "license_renderer", "license_react", "license_react_dom", "license_three", "license_typescript", "license_snapshot", "license_metadata"):
    f = anchor[k]
    lines.append(f"- `{f['path'].replace('experiments/Stage36PipelineValidation/', '')}` — {f['bytes']} bytes — SHA-256 `{f['sha256']}`")
lines.append("")
lines.append("License facts are engineering provenance, not legal advice. Remotion core (`remotion`, `@remotion/cli`, `@remotion/renderer`) is proprietary under the Remotion License despite being source-available; only eligible Free License users may use it free of charge, otherwise a Company/Enterprise License is required. `@remotion/three` and `@react-three/fiber` declaring MIT does not relicense the Remotion runtime.")
lines.append("")
(DELIVERY / "ASSET_SOURCE_LEDGER.md").write_text("\n".join(lines) + "\n", encoding="utf-8")

print(json.dumps({
    "updated_ledger_json": str(out_json),
    "updated_counts": by_status,
    "resolved_verified": ["REM-LIC-001", "REM-REF-001", "REM-REF-002"],
    "kept_pending": [a["asset_id"] for a in updated_assets if a["status"] == "PENDING"],
    "kept_rejected": [a["asset_id"] for a in updated_assets if a["status"] == "REJECTED"],
    "validation_assets_added": [(v["asset_id"], v["integrity"]["bytes_total"]) for v in val_assets],
    "preflight_ledger_sha256": old_sha,
}, ensure_ascii=False, indent=2))