// ARCH-17 browser screenshots + keyframes. Real WebGL scene captured through headless Chrome CDP.
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation05/src/scenes/index.html';
const SHOTS = [
  { file: 'renders/views/A_overview.png', scenario: 'A', frame: 104, view: 'overview', kind: 'view' },
  { file: 'renders/views/B_overview.png', scenario: 'B', frame: 180, view: 'overview', kind: 'view' },
  { file: 'renders/views/C_overview.png', scenario: 'C', frame: 248, view: 'overview', kind: 'view' },
  { file: 'renders/views/D_strata_pit.png', scenario: 'D', frame: 300, view: 'section', kind: 'view' },
  { file: 'renders/views/TYPES_compare.png', scenario: 'TYPES', frame: 332, view: 'types', kind: 'view' },
  { file: 'renders/views/C_pile_detail.png', scenario: 'C', frame: 246, view: 'pile_detail', kind: 'detail', opts: { showWater: false, showSoil: false } },
  { file: 'renders/views/A_rebar_detail.png', scenario: 'A', frame: 53, view: 'rebar_detail', kind: 'detail', opts: { showSoil: false } },
  { file: 'renders/views/A_plan.png', scenario: 'A', frame: 104, view: 'plan', kind: 'view' },
  { file: 'renders/keyframes/kf_000_setting_out.png', scenario: 'A', frame: 8, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_020_excavation.png', scenario: 'A', frame: 20, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_050_rebar.png', scenario: 'A', frame: 50, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_062_formwork.png', scenario: 'A', frame: 62, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_076_concrete.png', scenario: 'A', frame: 76, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_100_superstructure.png', scenario: 'A', frame: 100, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_128_B_excavation.png', scenario: 'B', frame: 128, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_156_B_raft_rebar.png', scenario: 'B', frame: 156, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_176_B_superstructure.png', scenario: 'B', frame: 176, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_194_C_piling.png', scenario: 'C', frame: 194, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_226_C_cap_rebar.png', scenario: 'C', frame: 226, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_248_C_complete.png', scenario: 'C', frame: 248, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_270_D_cut_sweep.png', scenario: 'D', frame: 270, view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_300_D_cut_sweep2.png', scenario: 'D', frame: 300, view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_330_T_explode.png', scenario: 'TYPES', frame: 330, view: 'types', kind: 'keyframe' }
];

const session = await startSession({ debugPort: 9405 });
const report = { generated_by: 'tests/capture_scene.mjs', generated_at: new Date().toISOString(), viewport: [1280, 720], scene: SCENE, shots: [], errors: [] };
try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await session.evaluate("window.ARCH17.setOption('showEdges', true)");
  let lastScenario = null;
  for (const sh of SHOTS) {
    const opts = Object.assign({ showSoil: true, showWater: false, showRebar: true, showFormwork: true, clipX: null }, sh.opts || {});
    if (sh.scenario === 'D') opts.showWater = true;
    await session.evaluate(`(() => { const A=window.ARCH17; ${sh.scenario !== lastScenario ? `A.setScenario(${JSON.stringify(sh.scenario)});` : ''} const o=${JSON.stringify(opts)}; for (const k of Object.keys(o)) A.setOption(k, o[k]); A.setView(${JSON.stringify(sh.view)}); A.seekFrame(${sh.frame}); })()`);
    lastScenario = sh.scenario;
    await sleep(220);
    const probe = await session.evaluate('window.ARCH17.probe()');
    const info = await session.evaluate('window.ARCH17.getInfo()');
    const cam = await session.evaluate('window.ARCH17.probeCamera()');
    const abs = path.join(EXP_DIR, sh.file);
    await session.shot(abs);
    const stat = fs.statSync(abs);
    const ok = probe.nonBackgroundRatio > 0.03 && probe.glError === 0 && stat.size > 20000;
    report.shots.push({ file: sh.file, kind: sh.kind, ok, size_bytes: stat.size, probe, info: { scenario: info.scenario, frame: info.frame, chapterId: info.chapterId, stageKey: info.stageKey, hash: info.hash, components: info.components, visible: info.visible, above_ground_visible: info.above_ground_visible }, camera: cam });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${sh.file} nonBg=${probe.nonBackgroundRatio.toFixed(3)} gl=${probe.glError} visible=${info.visible}/${info.components} size=${stat.size}`);
    if (sh.kind === 'view' && sh.scenario !== lastScenario) lastScenario = sh.scenario;
  }
} catch (err) {
  report.errors.push(String(err && err.stack || err));
  console.error('CAPTURE ERROR', err);
} finally {
  report.page_errors = session.pageErrors;
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'scene_screenshots.json'), JSON.stringify(report, null, 2) + '\n');
  await session.close();
}
if (report.errors.length || report.shots.some(s => !s.ok)) process.exit(1);