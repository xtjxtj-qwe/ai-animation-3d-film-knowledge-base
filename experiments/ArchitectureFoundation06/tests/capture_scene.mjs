// ARCH-18 截图：8 张视图 + 12 张关键帧（1280×720，真实 WebGL，经 CDP 截取）。
import fs from 'node:fs';
import path from 'node:path';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation06/src/scenes/index.html';
const SHOTS = [
  // 8 张视图
  { file: 'renders/views/FULL_overview.png', scenario: 'FULL', stage: 'S09', view: 'overview', kind: 'view' },
  { file: 'renders/views/SECTION_cut.png', scenario: 'SECTION', stage: 'S09', view: 'section', kind: 'view' },
  { file: 'renders/views/WP_A_waterproof.png', scenario: 'WP_A', stage: 'S07', view: 'overview', kind: 'view' },
  { file: 'renders/views/WP_B_waterproof.png', scenario: 'WP_B', stage: 'S07', view: 'overview', kind: 'view' },
  { file: 'renders/views/NODE_WALL_SLAB.png', scenario: 'NODE_WALL_SLAB', stage: 'S07', view: 'slab_node', kind: 'view' },
  { file: 'renders/views/NODE_JOINT.png', scenario: 'NODE_JOINT', stage: 'S07', view: 'joint_node', kind: 'view' },
  { file: 'renders/views/NODE_PIPE.png', scenario: 'NODE_PIPE', stage: 'S07', view: 'pipe_node', kind: 'view' },
  { file: 'renders/views/BACKFILL_AFTER.png', scenario: 'BACKFILL_AFTER', stage: 'S09', view: 'backfill', kind: 'view' },
  // 12 张关键帧（覆盖 S00~S09 及两套防水/回填过程）
  { file: 'renders/keyframes/kf_S00_excavation.png', scenario: 'FULL', stage: 'S00', progress: 0.5, view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S01_inspection.png', scenario: 'FULL', stage: 'S01', view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S02_cushion.png', scenario: 'FULL', stage: 'S02', view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S03_wp_slab.png', scenario: 'FULL', stage: 'S03', progress: 0.75, view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S04_slab.png', scenario: 'FULL', stage: 'S04', view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S05_walls.png', scenario: 'FULL', stage: 'S05', view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S06_roof.png', scenario: 'FULL', stage: 'S06', view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S07_wp_wall.png', scenario: 'FULL', stage: 'S07', view: 'section', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S08_backfill.png', scenario: 'FULL', stage: 'S08', progress: 0.5, view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_S09_restore.png', scenario: 'FULL', stage: 'S09', view: 'overview', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_BF_during.png', scenario: 'BACKFILL_DURING', stage: 'S08', view: 'backfill', kind: 'keyframe' },
  { file: 'renders/keyframes/kf_WP_B_system.png', scenario: 'WP_B', stage: 'S07', view: 'overview', kind: 'keyframe' }
];

const session = await startSession({ debugPort: 9406 });
const report = {
  generated_by: 'tests/capture_scene.mjs', generated_at: new Date().toISOString(),
  stage: 'ARCH-18', viewport: [1280, 720], scene: SCENE, shots: [], errors: []
};
try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await session.evaluate("window.ARCH18.setOption('showEdges', true);");

  let lastScenario = null;
  for (const sh of SHOTS) {
    if (sh.scenario !== lastScenario) {
      await session.evaluate(`window.ARCH18.setScenario(${JSON.stringify(sh.scenario)});`);
      lastScenario = sh.scenario;
    }
    await session.evaluate(`window.ARCH18.setView(${JSON.stringify(sh.view)}); window.ARCH18.setStage(${JSON.stringify(sh.stage)}, ${sh.progress == null ? 0.02 : sh.progress}); window.ARCH18.setCut('none');`);
    await sleep(220);
    const probe = await session.evaluate('window.ARCH18.probe()');
    const info = await session.evaluate('window.ARCH18.getInfo()');
    const cam = await session.evaluate('window.ARCH18.probeCamera()');
    const abs = path.join(EXP_DIR, sh.file);
    await session.shot(abs);
    const stat = fs.statSync(abs);
    const ok = probe.nonBackgroundRatio > 0.05 && probe.glError === 0 && info.visible > 0 && stat.size > 20000;
    report.shots.push({
      file: sh.file, kind: sh.kind, scenario: sh.scenario, stage: sh.stage,
      progress: sh.progress == null ? 0.02 : sh.progress, view: sh.view,
      ok, size_bytes: stat.size, probe,
      info: { scenario: info.scenario, stage: info.stage, hash: info.hash, hashFull: info.hashFull,
        components: info.components, relations: info.relations, visible: info.visible, meshCount: info.meshCount },
      camera: cam
    });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${sh.file} nonBg=${Number(probe.nonBackgroundRatio).toFixed(3)} gl=${probe.glError} visible=${info.visible}/${info.components} size=${stat.size}`);
  }
} catch (err) {
  report.errors.push(String(err && err.stack || err));
  console.error('CAPTURE ERROR', err);
} finally {
  report.page_errors = session.pageErrors;
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'scene_screenshots.json'), JSON.stringify(report, null, 2) + '\n');
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'capture_scene.log'),
    `[${new Date().toISOString()}] shots=${report.shots.length} ok=${report.shots.filter(s => s.ok).length}/${SHOTS.length} errors=${report.errors.length}\n`);
  await session.close();
}
if (report.errors.length || report.shots.length !== SHOTS.length || report.shots.some(s => !s.ok)) process.exit(1);
