// ARCH-18-FIX-01 plates: every rendered frame is driven by stateAtProgress real component state.
// Camera is fixed inside each shot; camera movement is never used as construction evidence.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { startSession, sleep } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation06/src/scenes/index.html';
const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const META = path.join(EXP_DIR, 'src', 'remotion', 'lesson_meta.json');
const OUT = path.join(EXP_DIR, 'renders', 'plates');
const N = 360;
const stageLabels = ['基坑开挖','坑底处理与验槽','垫层施工','底板防水及保护层','底板结构','外墙与柱梁','顶板施工','外墙/顶板防水','肥槽分层回填','地面恢复与覆土'];

// Each shot keeps a fixed camera; only component states driven by stateAtProgress change.
// Soil/groundwater layers are hidden in interior construction shots so thin layers stay readable.
function framePlan(f) {
  if (f < 60) {
    return { scenario: 'FULL', stage: 'S00', progress: f / 59, view: 'overview', cut: { x: null, y: null },
      cam: { t: [0, -4.0, 0], r: 40, th: 0.62, ph: 1.18 }, hide: ['water'],
      subtitle: f < 45 ? '坑内土体自上而下退场，坑外土层保留，基坑空间逐步形成'
        : '开挖至坑底 -7200mm；坑底处理为教学概念，未做验槽/支护计算' };
  }
  if (f < 120) {
    const s = f - 60;
    return s < 30
      ? { scenario: 'WP_A', stage: 'S02', progress: s / 29, view: 'section', cut: { x: 0, y: null },
        cam: { t: [0, -6.05, 0], r: 22, th: 0.78, ph: 1.15 }, hide: ['soil', 'water'], subtitle: '垫层自坑底向上形成，位于防水层之下' }
      : { scenario: 'WP_A', stage: 'S03', progress: (s - 30) / 29, view: 'section', cut: { x: 0, y: null },
        cam: { t: [0, -6.0, 0], r: 22, th: 0.78, ph: 1.15 }, hide: ['soil', 'water'], subtitle: '底板防水卷材先铺设，细石混凝土保护层随后覆盖' };
  }
  if (f < 190) {
    const s = f - 120;
    return s < 35
      ? { scenario: 'FULL', stage: 'S04', progress: s / 34, view: 'section', cut: { x: 0, y: null },
        cam: { t: [0, -5.6, 0], r: 24, th: 0.78, ph: 1.15 }, hide: ['soil', 'water'], subtitle: '底板结构从下向上形成，坐于垫层与防水保护层之上' }
      : { scenario: 'FULL', stage: 'S05', progress: (s - 35) / 34, view: 'section', cut: { x: 0, y: null },
        cam: { t: [0, -3.0, 0], r: 30, th: 0.78, ph: 1.12 }, hide: ['soil', 'water'], subtitle: '外墙、内墙、柱梁按阶段真实长高，不是镜头切换' };
  }
  if (f < 250) {
    const s = f - 190;
    if (s < 30) {
      return { scenario: 'FULL', stage: 'S06', progress: s / 29, view: 'section', cut: { x: 0, y: null },
        cam: { t: [0, -1.0, 0], r: 30, th: 0.78, ph: 1.12 }, hide: ['soil', 'water'], subtitle: '顶板在外墙与柱梁形成后落位并闭合地下盒体' };
    }
    return s < 45
      ? { scenario: 'FULL', stage: 'S07', progress: (s - 30) / 29, view: 'section', cut: { x: 0, y: null },
        cam: { t: [-18, -2.8, 0], r: 12, th: -0.9, ph: 1.15 }, hide: ['soil', 'water'], subtitle: '侧墙防水自底板向上翻起，包覆外墙并上翻至顶板' }
      : { scenario: 'FULL', stage: 'S07', progress: (s - 30) / 29, view: 'section', cut: { x: null, y: null },
        cam: { t: [0, -0.6, 0], r: 26, th: 0.78, ph: 0.95 }, hide: ['soil', 'water'], subtitle: '顶板防水与保护层随后完成，封闭壳体防水体系' };
  }
  if (f < 330) {
    const s = f - 250;
    return s < 60
      ? { scenario: 'SECTION', stage: 'S08', progress: s / 59, view: 'section', cut: { x: 18.4, y: null },
        cam: { t: [17.5, -2.0, 0], r: 14, th: 1.0, ph: 1.2 }, hide: ['soil', 'water'], subtitle: '肥槽回填自下而上逐层推进，不侵入地下室内部空间' }
      : { scenario: 'SECTION', stage: 'S09', progress: (s - 60) / 19, view: 'section', cut: { x: 18.4, y: null },
        cam: { t: [16, -1.0, 0], r: 18, th: 0.9, ph: 1.15 }, hide: ['water'], subtitle: '顶板覆土先于地面恢复，所有覆土位于顶板防水保护层之上' };
  }
  const k = Math.floor((f - 330) / 10);
  // ARCH-18-FIX-02：节点特写字幕必须区分“已完成结构/安装构件”与“S07 后续防水处理”。
  const map = [
    { scenario: 'NODE_WALL_SLAB', view: 'slab_node',
      subtitle: '墙底节点：底板、外墙与止水钢板为已完成结构；S07 依次出现侧墙防水与阴阳角附加层' },
    { scenario: 'NODE_JOINT', view: 'joint_node',
      subtitle: '后浇带节点：墙体为已完成结构；S07 出现后浇带与止水带构件（仅表达构造关系，不模拟后期浇筑工艺）' },
    { scenario: 'NODE_PIPE', view: 'pipe_node',
      subtitle: '穿墙管道：墙体、套管、管道与止水翼环已安装完成；S07 表现大面防水、管根附加层与收头' }
  ];
  const m = map[Math.min(k, 2)];
  return { ...m, stage: 'S07', progress: ((f - 330) % 10) / 9, cut: { x: null, y: null },
    cam: null, hide: [] };
}

function keyIds(p) {
  if (p.stage === 'S00' || p.stage === 'S01') return ['SOIL_fill_PIT','SOIL_bearing_clay_PIT','SOIL_EXCAVATION','SOIL_fill_OUT_W'];
  if (p.stage === 'S02') return ['CUSHION_BASE'];
  if (p.stage === 'S03') return ['WP_A_MEM_SLAB','WP_A_PROT_SLAB'];
  if (p.stage === 'S04') return ['SLAB_BASE'];
  if (p.stage === 'S05') return ['WALL_EXT_1','COL_BASE_1','BEAM_BASE_X1'];
  if (p.stage === 'S06') return ['SLAB_ROOF'];
  if (p.stage === 'S07') {
    if (p.scenario === 'NODE_WALL_SLAB') return ['SLAB_BASE','WALL_EXT_1','NODE_WS_PLATE','WP_A_MEM_WALL_1','NODE_WS_EXTRA'];
    if (p.scenario === 'NODE_JOINT') return ['WALL_EXT_1','WALL_EXT_2','NODE_JOINT_STRIP','NODE_JOINT_BAND'];
    if (p.scenario === 'NODE_PIPE') return ['WALL_EXT_1','NODE_PIPE_SLEEVE','NODE_PIPE_BODY','NODE_PIPE_RING','NODE_PIPE_WP_WALL','NODE_PIPE_WP_ROOT_W'];
    return ['WP_A_MEM_WALL_1','WP_A_MEM_ROOF','WP_A_PROT_ROOF'];
  }
  if (p.stage === 'S08') return ['BACKFILL_1_W','BACKFILL_3_W','BACKFILL_5_W'];
  return ['TOP_SOIL','GROUND_RESTORE'];
}

fs.mkdirSync(OUT, { recursive: true });
const baseMeta = JSON.parse(fs.readFileSync(META, 'utf8'));
const chapters = baseMeta.chapters;
const chapterOf = f => chapters.find(c => f >= c.start && f < c.end) || chapters[chapters.length - 1];

const framesData = [];
const evidence = [];
const report = {
  generated_by: 'tests/render_plates.mjs', revision: 'ARCH-18-FIX-02',
  generated_at: new Date().toISOString(), stage: 'ARCH-18', frames: N,
  width: 1280, height: 720, chapters: {}, errors: [],
  animation_driver: 'ARCH18.setProgress() -> simulation18.stateAtProgress()',
  camera_motion_used: false,
  camera_note: '镜头在单个镜头内固定；画面变化来自构件可见性、缩放、位置与透明度，不来自相机轨道。',
  subtitle_revision: 'ARCH-18-FIX-02',
  node_subtitle_semantics: {
    NODE_WALL_SLAB: '底板/外墙/止水钢板为已完成结构；S07 出现侧墙防水与阴阳角附加层',
    NODE_JOINT: '墙体为已完成结构；S07 出现后浇带与止水带构件；不模拟后期浇筑工艺',
    NODE_PIPE: '墙体/套管/管道/止水翼环已安装完成；S07 出现大面防水、管根附加层与收头'
  }
};
const session = await startSession({ debugPort: 9407 });
let lastKey = '';
try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await session.evaluate('window.ARCH18.setCinema(true);');
  for (let f = 0; f < N; f++) {
    const p = framePlan(f);
    const ch = chapterOf(f);
    const key = [p.scenario, p.view, JSON.stringify(p.cut), JSON.stringify(p.hide), JSON.stringify(p.cam)].join('|');
    if (key !== lastKey) {
      await session.evaluate(`window.ARCH18.setScenario(${JSON.stringify(p.scenario)});`);
      await session.evaluate(`window.ARCH18.setView(${JSON.stringify(p.view)});`);
      await session.evaluate(`window.ARCH18.setCut(${JSON.stringify(p.cut)});`);
      for (const [k, on] of [['soil', !p.hide.includes('soil')], ['water', !p.hide.includes('water')],
        ['waterproof', true], ['structure', true], ['node', true], ['backfill', true], ['superstructure', true]]) {
        await session.evaluate(`window.ARCH18.setLayer(${JSON.stringify(k)}, ${on});`);
      }
      if (p.cam) {
        const { t, r, th, ph } = p.cam;
        await session.evaluate(`(()=>{const A=window.ARCH18,c=A.camera;` +
          `c.position.set(${t[0]}+${r}*Math.cos(${ph})*Math.sin(${th}),${t[1]}+${r}*Math.sin(${ph}),${t[2]}+${r}*Math.cos(${ph})*Math.cos(${th}));` +
          `c.lookAt(${t[0]},${t[1]},${t[2]});c.updateMatrixWorld();A.probe();return true;})()`);
      }
      lastKey = key;
    }
    await session.evaluate(`window.ARCH18.setStage(${JSON.stringify(p.stage)}, ${p.progress});`);
    const ids = keyIds(p);
    const probe = await session.evaluate(`window.ARCH18.probeComponents(${JSON.stringify(ids)})`);
    const camera = await session.evaluate('window.ARCH18.probeCamera()');
    await sleep(6);
    const file = path.join(OUT, `frame_${String(f).padStart(4,'0')}.jpg`);
    await session.shotJpeg(file, 82);
    if (!report.chapters[ch.id]) {
      const info = await session.evaluate('window.ARCH18.getInfo()');
      report.chapters[ch.id] = { scenario: p.scenario, stage: p.stage, hash: info.hash, hashFull: info.hashFull, start: f };
    }
    framesData.push({
      chapterId: ch.id, chapterLabel: ch.label, stageId: p.stage,
      stageLabel: stageLabels[Number(p.stage.slice(1))] || p.stage,
      progress: Number(p.progress.toFixed(4)), camera: p.view,
      cutX: p.cut.x == null ? null : p.cut.x,
      cutY: p.cut.y == null ? null : p.cut.y,
      rel: f - ch.start, len: ch.end - ch.start, subtitle: p.subtitle
    });
    evidence.push({ frame: f, scenario: p.scenario, stageId: p.stage, view: p.view,
      progress: Number(p.progress.toFixed(4)), camera, components: probe });
    if (f % 60 === 0) console.log(`plate ${f}/${N} ${p.scenario}/${p.stage} progress=${p.progress.toFixed(2)}`);
  }
} catch (e) {
  report.errors.push(String(e && e.stack || e));
} finally {
  report.page_errors = session.pageErrors;
  report.plates_written = framesData.length;
  const changed = evidence.filter((e,i) => i > 0 &&
    JSON.stringify(e.components) !== JSON.stringify(evidence[i-1].components)).length;
  report.component_state_changes = changed;
  report.component_change_ratio = Number((changed / Math.max(1, evidence.length - 1)).toFixed(4));
  const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
  report.sha256_first = framesData.length ? sha(path.join(OUT, 'frame_0000.jpg')) : null;
  report.sha256_last = framesData.length ? sha(path.join(OUT, `frame_${String(N-1).padStart(4,'0')}.jpg`)) : null;
  fs.writeFileSync(path.join(OUT, 'plate_report.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'component_progress_evidence.json'),
    JSON.stringify({ generated_by: 'tests/render_plates.mjs', revision: 'ARCH-18-FIX-02',
      generated_at: new Date().toISOString(), frames: evidence.length,
      camera_motion_used: false, component_state_changes: changed, frames_data: evidence }, null, 2) + '\n');
  baseMeta.framesData = framesData;
  fs.writeFileSync(META, JSON.stringify(baseMeta, null, 2) + '\n');
  await session.close();
}
console.log(`PLATES ${framesData.length}/${N} errors=${report.errors.length} component_changes=${report.component_state_changes}`);
if (framesData.length !== N || report.errors.length || report.component_state_changes < N - 2) process.exit(1);
