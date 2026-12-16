// 汇总 ARCH-18 证据链到 validation/render_manifest.json：关键文件 SHA256、图纸、截图、模型与验证汇总。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const VAL = path.join(EXP_DIR, 'validation');
const read = n => JSON.parse(fs.readFileSync(path.join(VAL, n), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const required = [
  'config/basement.js', 'src/core/model18.js', 'src/core/simulation18.js',
  'src/validation/checks.js', 'src/scenes/scene.js', 'src/scenes/index.html',
  'src/ui/panel.js', 'package.json', 'assets/model_dump.json',
  'renders/ARCH18_basement_lesson.mp4'
];
const optional = ['assets/basement_library.blend', 'assets/basement_library.glb'];

const missingRequired = required.filter(f => !fs.existsSync(path.join(EXP_DIR, f)));
const keyFiles = [];
for (const f of [...required, ...optional]) {
  const abs = path.join(EXP_DIR, f);
  if (!fs.existsSync(abs)) continue;
  keyFiles.push({ path: f, optional: optional.includes(f),
    size_bytes: fs.statSync(abs).size, sha256: sha(abs) });
}
const drawingsDir = path.join(EXP_DIR, 'drawings');
const drawings = fs.existsSync(drawingsDir)
  ? fs.readdirSync(drawingsDir).filter(f => f.endsWith('.svg')).sort()
    .map(f => ({ path: 'drawings/' + f, sha256: sha(path.join(drawingsDir, f)) }))
  : [];

const hash = read('hash_test_results.json');
const model = read('model_structure_checks.json');
const node = read('node_test_results.json');
const neg = read('negative_test_results.json');
const browser = read('browser_qa_report.json');
const shots = read('scene_screenshots.json');
const video = read('video_render_report.json');
const doc = fs.existsSync(path.join(VAL, 'document_consistency_report.json'))
  ? read('document_consistency_report.json') : null;
const progress = fs.existsSync(path.join(VAL, 'progress_state_tests.json'))
  ? read('progress_state_tests.json') : null;
const componentEvidence = fs.existsSync(path.join(VAL, 'component_progress_evidence.json'))
  ? read('component_progress_evidence.json') : null;
const plateReportPath = path.join(EXP_DIR, 'renders', 'plates', 'plate_report.json');
const plateReport = fs.existsSync(plateReportPath)
  ? JSON.parse(fs.readFileSync(plateReportPath, 'utf8')) : null;

const screenshots = shots.shots.map(s => ({
  path: s.file, kind: s.kind, ok: s.ok,
  size_bytes: fs.existsSync(path.join(EXP_DIR, s.file)) ? fs.statSync(path.join(EXP_DIR, s.file)).size : 0,
  sha256: fs.existsSync(path.join(EXP_DIR, s.file)) ? sha(path.join(EXP_DIR, s.file)) : null
}));

const gapText = fs.existsSync(path.join(EXP_DIR, 'knowledge', 'GAP_PROPOSAL.md'))
  ? fs.readFileSync(path.join(EXP_DIR, 'knowledge', 'GAP_PROPOSAL.md'), 'utf8') : '';
const gaps = [...new Set((gapText.match(/GAP-\d+/g) || []))].sort();

const manifest = {
  schema: 'arch18-render-manifest-v1',
  generated_by: 'tests/write_render_manifest.mjs',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18 地下结构、防水与回填',
  status: '开发完成 / 待独立审核',
  authenticity: 'STRUCTURE_VALIDATED',
  branch: 'learning/architecture-foundation-06',
  scenarios: hash.scenarios,
  validation: {
    model_structure_checks: {
      checks_per_scenario: model.total_checks, by_group: model.by_group,
      all_scenarios_ok: model.all_scenarios_ok, scenario_matrix: model.scenario_matrix
    },
    node_tests: node.summary,
    negative_tests: neg.summary,
    hash_tests: hash.summary,
    browser_qa: browser.summary,
    browser_hash_match: Object.fromEntries(Object.entries(browser.hash_compare || {})
      .map(([k, v]) => [k, v.match])),
    scene_screenshots: { total: shots.shots.length, ok: shots.shots.filter(s => s.ok).length },
    video: {
      ok: video.ok, file: video.file, size_bytes: video.size_bytes, sha256: video.sha256,
      duration_s: video.duration_s, video: video.video,
      distinct_decoded_frames: video.distinct_decoded_frames,
      freezedetect_hits: video.freezedetect_hits, checks: video.checks
    },
    document_consistency: doc ? { ok: doc.ok, total: doc.total, passed: doc.passed } : null,
    progress_tests: progress ? progress.summary : null,
    component_progress_evidence: componentEvidence ? {
      frames: componentEvidence.frames,
      camera_motion_used: componentEvidence.camera_motion_used,
      component_state_changes: componentEvidence.component_state_changes
    } : null,
    node_subtitle_evidence: plateReport ? {
      subtitle_revision: plateReport.subtitle_revision || null,
      node_subtitle_semantics: plateReport.node_subtitle_semantics || null
    } : null
  },
  key_files: keyFiles,
  missing_required: missingRequired,
  drawings,
  screenshots,
  gaps
};
fs.writeFileSync(path.join(VAL, 'render_manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

const allOk = !!(missingRequired.length === 0 && model.all_scenarios_ok &&
  node.summary.ok && neg.summary.ok && hash.summary.ok && browser.summary.ok &&
  video.ok && shots.shots.length === 20 && shots.shots.every(s => s.ok) &&
  (!doc || doc.ok === true) &&
  (!progress || progress.summary.ok === true) &&
  (!componentEvidence || (componentEvidence.frames === 360 &&
    componentEvidence.camera_motion_used === false && componentEvidence.component_state_changes >= 358)) &&
  (!plateReport || (plateReport.subtitle_revision === 'ARCH-18-FIX-02' &&
    plateReport.node_subtitle_semantics && plateReport.node_subtitle_semantics.NODE_JOINT)));
console.log('WROTE validation/render_manifest.json',
  `files=${keyFiles.length} drawings=${drawings.length} screenshots=${screenshots.length} gaps=${gaps.length} allOk=${allOk}`);
if (!allOk) { console.error('MANIFEST VALIDATION FAILED', missingRequired.join(',')); process.exit(1); }
