// Aggregate the ARCH-17 evidence chain into validation/render_manifest.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const VAL = path.join(EXP_DIR, 'validation');
const read = name => JSON.parse(fs.readFileSync(path.join(VAL, name), 'utf8'));
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const model = read('model_structure_checks.json'), node = read('node_test_results.json'), neg = read('negative_test_results.json');
const hash = read('hash_test_results.json'), browser = read('browser_qa_report.json'), blender = read('blender_geometry_report.json');
const video = read('video_render_report.json'), shots = read('scene_screenshots.json'), plates = read('plate_render_report.json');
const keyFiles = ['renders/ARCH17_foundation_lesson.mp4', 'assets/foundation_library.blend', 'assets/foundation_library.glb', 'config/foundation.js', 'src/core/model.js', 'src/core/simulation.js', 'src/validation/checks.js', 'src/scenes/scene.js', 'src/ui/FoundationPanel.tsx', 'src/remotion/index.tsx'];
const files = keyFiles.map(f => ({ path: f, size_bytes: fs.statSync(path.join(EXP_DIR, f)).size, sha256: sha256(path.join(EXP_DIR, f)) }));
const drawings = fs.readdirSync(path.join(EXP_DIR, 'drawings')).filter(f => f.endsWith('.svg')).sort().map(f => ({ path: 'drawings/' + f, sha256: sha256(path.join(EXP_DIR, 'drawings', f)) }));
const screenshotFiles = shots.shots.map(s => ({ path: s.file, kind: s.kind, ok: s.ok, sha256: sha256(path.join(EXP_DIR, s.file)), size_bytes: fs.statSync(path.join(EXP_DIR, s.file)).size }));
const blenderOk = blender.checks.filter(c => c.ok).length;
const manifest = {
  schema: 'arch17-render-manifest-v1', generated_by: 'tests/write_render_manifest.mjs', generated_at: new Date().toISOString(),
  stage: 'ARCH-17 地基与基础工程', status: '开发完成 / 待正式审核', authenticity: 'STRUCTURE_VALIDATED (GEOMETRY_VALIDATED)',
  branch: 'learning/architecture-foundation-05',
  scenarios: hash.scenarios,
  validation: {
    model_structure_checks: { checks_per_scenario: model.total_checks, all_scenarios_ok: model.all_scenarios_ok, scenario_matrix: model.scenario_matrix },
    node_tests: node.summary, negative_tests: neg.summary, hash_tests: hash.summary,
    browser_qa: browser.summary,
    blender_geometry: { ok: blender.ok, checks: blender.checks.length, passed: blenderOk, blender_version: blender.blender_version, scenarios: Object.fromEntries(Object.entries(blender.scenarios).map(([k, v]) => [k, { objects: v.objects, collection: v.collection, hash: v.hash }])), blend: blender.blend, glb: blender.glb },
    scene_screenshots: { total: shots.shots.length, ok: shots.shots.filter(s => s.ok).length },
    plate_frames: { written: plates.plates_written, total: plates.frames, total_bytes: plates.total_bytes, elapsed_ms: plates.elapsed_ms, format: plates.format, width: plates.width, height: plates.height, hash_binding: plates.hash_binding },
    video: { ok: video.ok, file: video.file, size_bytes: video.size_bytes, sha256: video.sha256, duration_s: video.duration_s, video: video.video, bit_rate: video.bit_rate, renderer: video.renderer, distinct_decoded_frames: video.distinct_decoded_frames, freezedetect_hits: video.freezedetect_hits, checks: video.checks }
  },
  key_files: files, drawings, screenshots: screenshotFiles,
  gaps: ['GAP-123', 'GAP-124', 'GAP-125', 'GAP-126', 'GAP-127', 'GAP-128', 'GAP-129']
};
fs.writeFileSync(path.join(VAL, 'render_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
const allOk = model.all_scenarios_ok && node.summary.ok && neg.summary.ok && hash.summary.ok && browser.summary.ok && blender.ok && video.ok && shots.shots.every(s => s.ok);
console.log('WROTE validation/render_manifest.json', 'files=' + files.length, 'drawings=' + drawings.length, 'screenshots=' + screenshotFiles.length, 'allOk=' + allOk);
if (!allOk) { console.error('MANIFEST VALIDATION FAILED'); process.exit(1); }