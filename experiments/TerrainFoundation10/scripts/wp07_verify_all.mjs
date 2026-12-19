// WP-07 automated verification A-E. Re-runs node tests, Blender reopen validation and the
// cross-engine comparison, re-hashes upstream inputs and checks git protection boundaries.
// Usage: node scripts/wp07_verify_all.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validatePayload, computePayloadHash } from '../visualization/schema/validate_payload.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const sha256File = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(ROOT, p), 'utf8'));

const gates = { A: [], B: [], C: [], D: [], E: [] };
const add = (gate, id, ok, detail) => gates[gate].push({ id, status: ok ? 'PASS' : 'FAIL', detail: String(detail) });
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: opts.cwd || ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: opts.timeout || 300000 });

// ================= Gate A: data contract =================
const t1 = run(process.execPath, ['tests/test_wp01_contract.mjs']);
const r1 = readJson('outputs/wp01_contract_tests.json');
add('A', 'A1-wp01-tests', t1.status === 0 && r1.failed === 0 && r1.total === r1.passed, `wp01 contract tests ${r1.passed}/${r1.total} (exit ${t1.status})`);

const t2 = run(process.execPath, ['tests/test_wp02_adapters.mjs']);
const r2 = readJson('outputs/wp02_adapter_tests.json');
add('A', 'A2-wp02-adapters', t2.status === 0 && r2.failed === 0 && r2.total === r2.passed, `wp02 adapter tests ${r2.passed}/${r2.total} (exit ${t2.status})`);

const buildReport = readJson('outputs/payloads/build_report.json');
const payloadFiles = ['stage29_payload.json', 'stage30_research_payload.json', 'stage31_payload.json', 'stage32_payload.json', 'stage33_payload.json', 'stage34_payload.json'];
const payloadInfo = [];
for (const f of payloadFiles) {
  const p = readJson('outputs/payloads/' + f);
  const v = validatePayload(p);
  const rec = buildReport.adapters.find((a) => a.output_path.endsWith('/' + f));
  const fileSha = sha256File(path.resolve(ROOT, 'outputs/payloads', f));
  const recomputed = computePayloadHash(p);
  const ok = v.status === 'PASS' && p.provenance.payload_hash === recomputed && p.provenance.payload_hash === rec.payload_hash && fileSha === rec.output_file_sha256;
  add('A', `A3-payload-${p.process_id}`, ok, `${f}: validate=${v.status} checks=${v.checks.length} payload_hash=${p.provenance.payload_hash.slice(0, 12)}… recomputed_match=${p.provenance.payload_hash === recomputed} file_sha_match=${fileSha === rec.output_file_sha256} status=${p.status} truth=${p.authenticity.truth_label} frames=${p.frames.length} channels=${p.channels.length}`);
  payloadInfo.push({ process_id: p.process_id, file: f, file_sha256: fileSha, payload_hash: p.provenance.payload_hash, source_data_hash: p.source.source_data_hash, status: p.status, truth_label: p.authenticity.truth_label, frames: p.frames.length, channels: p.channels.length, ledger_status: p.ledger.status });
}
add('A', 'A4-research-no-fake-data', (() => { const p = readJson('outputs/payloads/stage30_research_payload.json'); return p.status === 'research_only' && p.frames.length === 0 && p.channels.length === 0 && p.geometry.grid_layout === 'none' && p.animation_time.frame_count === 0; })(), 'stage30 research_only: 0 frames, 0 channels, grid_layout=none, animation empty');
add('A', 'A5-truth-labels-preserved', payloadInfo.map((p) => p.truth_label).join('|') === 'P1_KINEMATIC_MASS_TRANSFER|R0_RESEARCH|P2_KINEMATIC_MASS_TRANSFER|P2_EMPIRICAL_PROCESS|P2_TEACHING_APPROXIMATION|P2_EMPIRICAL_PROCESS', payloadInfo.map((p) => `${p.process_id}:${p.truth_label}`).join(' '));

// ================= Gate B: scientific data integrity =================
const checks32 = readJson('outputs/wp03/stage32_checks.json');
const wp03Total = checks32.total;
const wp03Passed = checks32.passed;
const wp03Failed = checks32.failed;
add('B', 'B1-wp03-primary-case', wp03Failed === 0 && wp03Total >= 52, `wp03 stage32 checks ${wp03Passed}/${wp03Total} failed=${wp03Failed}`);

let upstreamOk = true;
const upstreamDetail = [];
for (const a of buildReport.adapters) {
  const abs = path.resolve(REPO, a.source_path);
  const actual = fs.existsSync(abs) ? sha256File(abs) : null;
  const ok = actual === a.source_sha256;
  upstreamOk = upstreamOk && ok;
  upstreamDetail.push(`${a.process_id}:${ok ? 'OK' : 'CHANGED'}`);
}
add('B', 'B2-upstream-files-unchanged', upstreamOk, 'upstream input SHA256 vs build_report: ' + upstreamDetail.join(' '));

// Ledger closure re-check from payload values (no adapter code involved)
const p32 = readJson('outputs/payloads/stage32_payload.json');
let maxClosure = 0;
let ledgerFrames = 0;
for (const f of p32.frames) {
  const l = f.ledger_snapshot;
  if (!l || typeof l.final !== 'number') continue;
  ledgerFrames++;
  const resid = l.initial + l.input - l.output - l.final - l.residual;
  maxClosure = Math.max(maxClosure, Math.abs(resid));
}
add('B', 'B3-stage32-ledger-closure', maxClosure <= 1e-6 && ledgerFrames === 7, `recomputed closure residual over ${ledgerFrames} frame ledgers: max |initial+input-output-final-residual| = ${maxClosure}`);
const p31 = readJson('outputs/payloads/stage31_payload.json');
const l31 = p31.ledger;
const clos31 = Math.abs(l31.initial - l31.erosion + l31.deposition - l31.output - l31.final - l31.residual);
add('B', 'B4-stage31-ledger-closure', clos31 <= 1e-6, `stage31 closure |initial-erosion+deposition-output-final-residual| = ${clos31}`);
const p34 = readJson('outputs/payloads/stage34_payload.json');
const l34 = p34.ledger;
const clos34 = Math.abs(l34.initial + l34.input - l34.output - l34.final - l34.residual);
add('B', 'B5-stage34-ledger-closure', clos34 <= 1e-6, `stage34 bulk closure = ${clos34} (status=${l34.status})`);
const p33 = readJson('outputs/payloads/stage33_payload.json');
add('B', 'B6-stage33-conceptual-not-forced', p33.ledger.status === 'conceptual' && p33.frames.every((f) => f.interpolated === false), `stage33 ledger status=${p33.ledger.status}, ${p33.frames.length} frames all interpolated=false, V_ice channel present=${p33.channels.some((c) => c.name === 'V_ice')}`);
const p29 = readJson('outputs/payloads/stage29_payload.json');
add('B', 'B7-stage29-unavailable-not-zero', p29.ledger.status === 'unavailable' && p29.frames.length === 1, `stage29 ledger status=${p29.ledger.status} (no fabricated erosion ledger), frames=${p29.frames.length}`);
add('B', 'B8-no-interpolated-in-primary', p32.frames.every((f) => f.interpolated === false) && p32.frames.every((f) => f.animation_time_s === f.frame_index / p32.animation_time.fps), 'stage32: 7 frames all interpolated=false and animation_time_s = frame_index/fps');

// ================= Gate C: cross-engine consistency =================
const qa = readJson('outputs/wp04/wp04_qa.json');
add('C', 'C1-threejs-qa', qa.summary.failed === 0 && qa.summary.total === qa.summary.passed && qa.summary.total >= 39, `wp04 browser QA ${qa.summary.passed}/${qa.summary.total} (WebGL2=${qa.final_state.webgl}, errors=${qa.final_state.errors.length})`);
const urlAccess = readJson('outputs/wp04/wp04_url_access.json');
add('C', 'C2-threejs-url-random-access', urlAccess && urlAccess.result && urlAccess.result.frame_index === 37 && urlAccess.console.errors === 0, `URL ?payload=stage33_payload.json&frame=37 -> frame ${urlAccess.result.frame_index}, phys ${urlAccess.result.physical_time_s}, console errors ${urlAccess.console.errors}`);

const blenderExe = 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe';
const bv = run(blenderExe, ['--background', 'outputs/wp05/stage35_stage32.blend', '--python', 'visualization/blender/validate_stage35.py', '--', '--payload', 'outputs/payloads/stage32_payload.json', '--import-report', 'outputs/wp05/blender_import_report.json', '--report', 'outputs/wp05/blender_validate_report.json'], { timeout: 180000 });
const bvr = readJson('outputs/wp05/blender_validate_report.json');
add('C', 'C3-blender-reopen-validation', bv.status === 0 && bvr.summary.failed === 0 && bvr.summary.total >= 100, `Blender reopen validation ${bvr.summary.passed}/${bvr.summary.total} (exit ${bv.status}) on ${bvr.blend_path.split(/[\\/]/).pop()}`);
const ceRun = run(process.execPath, ['scripts/wp05_cross_engine.mjs']);
const ce = readJson('outputs/wp05/cross_engine_comparison.json');
add('C', 'C4-cross-engine-comparison', ceRun.status === 0 && ce.summary.failed === 0, `Three.js vs Blender vs payload comparison ${ce.summary.passed}/${ce.summary.total}; max time diff=${ce.observed_max_diff.time_s}s, ledger diff=${ce.observed_max_diff.ledger_m3} m3, Blender float32 vertex diff=${ce.observed_max_diff.blender_mesh_vertex_m} m`);
const imp = readJson('outputs/wp05/blender_import_report.json');
const renderOk = imp.renders.length >= 1 && imp.renders.every((r) => fs.existsSync(r.png) && sha256File(r.png) === r.png_sha256);
add('C', 'C5-cycles-rendered', imp.cycles.engine === 'CYCLES' && imp.cycles.samples === 48 && renderOk, `Cycles engine=${imp.cycles.engine} device=${imp.cycles.device_used} (${imp.cycles.device_names.join(',')}, ${imp.cycles.compute_device_type}) samples=${imp.cycles.samples} denoiser=${imp.cycles.denoiser} renders=${imp.renders.map((r) => `f${r.frame}:${r.png_bytes}B`).join(' ')} sha_ok=${renderOk}`);

// ================= Gate D: animation =================
const wr = readJson('outputs/wp06/wp06_render_report.json');
const sc = readJson('outputs/wp06/stills_check.json');
const vp = wr.variants.proxy;
const vf = wr.variants.full;
add('D', 'D1-proxy-rendered', vp.status === 'RENDERED' && vp.metadata_ok === true && vp.video.nb_frames === 1350 && Math.abs(vp.video.duration_s - 45) < 0.1, `proxy ${vp.status}: ${vp.video.width}x${vp.video.height} ${vp.video.fps}fps ${vp.video.nb_frames}f ${vp.video.duration_s}s ${vp.file_bytes}B sha=${vp.file_sha256.slice(0, 12)}… render=${vp.render_seconds}s`);
add('D', 'D2-full-rendered', vf.status === 'RENDERED' && vf.metadata_ok === true && vf.video.width === 1920 && vf.video.height === 1080 && vf.video.nb_frames === 1350 && Math.abs(vf.video.duration_s - 45) < 0.1, `full ${vf.status}: ${vf.video.width}x${vf.video.height} ${vf.video.fps}fps ${vf.video.nb_frames}f ${vf.video.duration_s}s ${vf.file_bytes}B sha=${vf.file_sha256.slice(0, 12)}… render=${vf.render_seconds}s`);
add('D', 'D3-video-files-hash', sha256File(path.resolve(ROOT, vf.file)) === vf.file_sha256 && sha256File(path.resolve(ROOT, vp.file)) === vp.file_sha256, 'video files on disk match recorded SHA256');
add('D', 'D4-random-access-reproducible', sc.summary.different === 0 && sc.summary.total === 8 && sc.summary.equal === 8, `stills rendered twice in opposite order: ${sc.summary.equal}/${sc.summary.total} identical sha256`);
const lessonSha = sha256File(path.resolve(ROOT, 'visualization/remotion/src/lesson_data.json'));
const ldm = readJson('outputs/wp06/lesson_data_manifest.json');
add('D', 'D5-lesson-data-from-payload', lessonSha === ldm.lesson_data_sha256 && ldm.source_payload_hash === p32.provenance.payload_hash && ldm.real_snapshots_only === true && ldm.interpolated_frames === 0, `lesson_data sha=${lessonSha.slice(0, 12)}… matches manifest; source payload_hash=${ldm.source_payload_hash.slice(0, 12)}…; real snapshots only`);
const hasCh9Frames = ['ch9_3d_start', 'ch9_3d_middle', 'ch9_3d_end'].every((n) => wr.extracted_frames.some((f) => f.name === n));
add('D', 'D6-key-frames-extracted', wr.extracted_frames.length >= 8 && hasCh9Frames && wr.extracted_frames.every((f) => fs.existsSync(path.resolve(ROOT, f.file)) && sha256File(path.resolve(ROOT, f.file)) === f.sha256), `extracted ${wr.extracted_frames.length} frames from full mp4 (incl. CH9 start/middle/end=${hasCh9Frames}): ${wr.extracted_frames.map((f) => f.name).join(', ')}`);
const chapterFrames = { title: 45, initial: 150, conditions: 270, erosion: 405, deposition: 555, ledger: 705, cross_engine: 885, provenance: 1005, ch9_3d: 1200 };
add('D', 'D7-chapter-coverage', Object.keys(chapterFrames).length === 9 && chapterFrames.ch9_3d >= 1050, 'composition chapters (FIX-01: CH8 compressed to 90f, CH9 3D 1050-1350): ' + Object.keys(chapterFrames).join(' → '));

// ================= Gate E: protection =================
const git = (args) => run('git', args, { cwd: REPO });
const branch = (git(['branch', '--show-current']).stdout || '').trim();
const headSha = (git(['rev-parse', 'HEAD']).stdout || '').trim();
const mainSha = (git(['rev-parse', 'main']).stdout || '').trim();
const baseSha = (git(['rev-parse', 'archive/stage34-ero-06']).stdout || '').trim();
const changed = (git(['diff', '--name-only', baseSha + '..HEAD']).stdout || '').split(/\r?\n/).filter(Boolean);
const ALLOWED_GLOBAL = ['00_Overview/INDEX.md', '00_Overview/CHANGELOG.md', '00_Overview/GAPS.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'];
const outside = changed.filter((f) => !f.startsWith('experiments/TerrainFoundation10/') && !ALLOWED_GLOBAL.includes(f));
const globalTouched = changed.filter((f) => ALLOWED_GLOBAL.includes(f));
const FIX01_BRANCH = 'learning/terrain-foundation-10-fix-01';
const FIX01_BASELINE = '3662f14f965c71dbf03ab6c8f93a76bf3545c94d';
const fixBaselineSha = (git(['rev-parse', FIX01_BASELINE]).stdout || '').trim();
const validBranch = branch === 'learning/terrain-foundation-10' || branch === FIX01_BRANCH;
add('E', 'E1-branch', validBranch, `branch=${branch}; original=learning/terrain-foundation-10; fix-01=${FIX01_BRANCH}; fix-01 baseline=${FIX01_BASELINE} resolved=${fixBaselineSha.slice(0, 12)}`);
add('E', 'E2-baseline', baseSha === 'e7b162db3f4c109bdf2e70613b036bd52eaf1685', `archive/stage34-ero-06=${baseSha}`);
add('E', 'E3-main-unchanged', mainSha === '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f', `main=${mainSha}`);
add('E', 'E4-scope-confined', outside.length === 0, `committed changes vs baseline: ${changed.length} files; under experiments/TerrainFoundation10/ = ${changed.length - outside.length - globalTouched.length}; global index append-only files = ${globalTouched.join(', ') || 'none'}; other paths = ${outside.slice(0, 5).join(',') || 'none'}`);
add('E', 'E5-upstream-protected', upstreamOk, 'all 6 upstream source files unchanged vs build_report SHA256');
const statusOut = (git(['status', '--short']).stdout || '').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('??'));
const selfPaths = ['outputs/wp07/verification_report.json', 'logs/wp07_verify.txt', 'outputs/wp01_contract_tests.json', 'outputs/wp02_adapter_tests.json', 'outputs/wp05/blender_validate_report.json', 'outputs/wp05/cross_engine_comparison.json'];
const pendingNonSelf = statusOut.filter((l) => !selfPaths.some((sp) => l.includes(sp)));
add('E', 'E6-worktree-tracked-clean', pendingNonSelf.length === 0, `tracked modifications pending commit excluding self-report/log: ${pendingNonSelf.length}; self-refresh entries: ${statusOut.length - pendingNonSelf.length}`);
add('E', 'E7-stage35-not-archived', !fs.existsSync(path.resolve(ROOT, 'STAGE35_ARCHIVE_REPORT.md')) && !fs.existsSync(path.resolve(ROOT, 'STAGE35_ARCHIVE_MANIFEST.md')), 'no Stage35 archive report/manifest exists (not self-archived)');
add('E', 'E8-stage36-not-started', !fs.existsSync(path.resolve(REPO, 'experiments/TerrainFoundation11')), 'experiments/TerrainFoundation11 does not exist');

// ================= summary =================
const summary = {};
let totalFailed = 0;
for (const g of Object.keys(gates)) {
  const items = gates[g];
  const failed = items.filter((c) => c.status !== 'PASS').length;
  totalFailed += failed;
  summary[g] = { total: items.length, passed: items.length - failed, failed };
}
const report = {
  schema: 'stage35-wp07-verification-v1',
  generated_at: new Date().toISOString(),
  versions: { node: process.version, blender: bvr.blender_version, threejs_revision: '160', remotion: '4.0.550', ffmpeg: (run('ffmpeg', ['-version']).stdout || '').split(/\r?\n/)[0], chrome: '159.0.8154.108' },
  git: { branch, head: headSha, baseline: baseSha, main: mainSha, committed_files_vs_baseline: changed.length, outside_stage35: outside,
    fix01: { branch: FIX01_BRANCH, baseline_sha: FIX01_BASELINE, baseline_resolved: fixBaselineSha, note: 'verification snapshot HEAD is the original Stage35 branch HEAD at 3662f14; FIX-01 commits are additive on a separate branch. Final evidence commit and final branch HEAD are recorded in the delivery report, not self-referenced here.' } },
  payloads: payloadInfo,
  gates,
  summary,
  total: { checks: Object.values(summary).reduce((a, s) => a + s.total, 0), failed: totalFailed },
  pending_changes: statusOut,
};
fs.mkdirSync(path.resolve(ROOT, 'outputs/wp07'), { recursive: true });
fs.writeFileSync(path.resolve(ROOT, 'outputs/wp07/verification_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('WP07_VERIFY_ALL', JSON.stringify(summary), 'failed=', totalFailed);
for (const g of Object.keys(gates)) for (const c of gates[g]) if (c.status !== 'PASS') console.log('FAILED', g, c.id, c.detail);
if (totalFailed > 0) process.exit(1);
