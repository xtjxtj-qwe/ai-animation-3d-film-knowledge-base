// ARCH-18 逐帧底片：用真实 Three.js 场景按帧改变场景/阶段/剖切/相机，写入 360 张 JPEG。
// 不是“静止画面 + 字幕”；每帧都有对象状态、剖切或相机位置的真实变化。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { startSession, sleep, EXP_DIR } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation06/src/scenes/index.html';
const OUT = 'renders/plates';
const META = 'src/remotion/lesson_meta.json';
const N = 360, FPS = 30;
const baseMeta = JSON.parse(fs.readFileSync(path.join(EXP_DIR, META), 'utf8'));

const chapters = baseMeta.chapters;
const stageLabels = ['基坑开挖','坑底处理','垫层施工','底板防水','底板结构','地下室外墙','顶板施工','外墙防水','分层回填','地面恢复'];
function chapterOf(f) { return chapters.find(c => f >= c.start && f < c.end) || chapters[chapters.length-1]; }
function framePlan(f) {
  const ch = chapterOf(f);
  const rel = f - ch.start, len = ch.end - ch.start;
  let scenario = 'FULL', stage = 'S00', view = 'overview', cut = null, camera = 'overview';
  let subtitle = '';
  if (ch.id === 'CH-A') {
    scenario = 'FULL'; stage = rel < 36 ? 'S00' : 'S01'; view = rel < 24 ? 'overview' : 'section';
    subtitle = rel < 36 ? '基坑开挖至 -7.2m；土层与 -2.0m 水位同步显露' : '坑底处理：基底标高与肥槽边界教学表达';
  } else if (ch.id === 'CH-B') {
    scenario = 'WP_A'; stage = rel < 24 ? 'S02' : rel < 48 ? 'S03' : 'S04'; view = 'section';
    cut = { x: 0.35 + 0.3 * (rel / len) }; camera = 'section';
    subtitle = stage === 'S02' ? '垫层 100mm 就位' : stage === 'S03' ? '底板防水层与保护层按层出现' : '底板结构在防水层之上施工';
  } else if (ch.id === 'CH-C') {
    scenario = 'FULL'; stage = rel < 32 ? 'S05' : 'S06'; view = rel < 20 ? 'section' : 'overview';
    cut = { x: 0.55 }; camera = rel < 20 ? 'section' : 'overview';
    subtitle = stage === 'S05' ? '外墙 350mm / 内墙 200mm 与柱梁逐件出现' : '顶板 500mm 闭合地下盒体，并与上部结构连接';
  } else if (ch.id === 'CH-D') {
    const k = Math.floor(rel / 8) % 3;
    scenario = ['NODE_WALL_SLAB','NODE_JOINT','NODE_PIPE'][k];
    view = ['slab_node','joint_node','pipe_node'][k]; camera = view; stage = 'S07';
    subtitle = ['墙底交接：附加层与止水钢板','施工缝/后浇带：止水带与后浇带空间关系','穿墙管道：套管与翼环同轴节点'][k];
  } else if (ch.id === 'CH-E') {
    scenario = 'SECTION'; stage = rel < 36 ? 'S07' : 'S08'; view = rel < 48 ? 'section' : 'backfill';
    cut = { x: 0.85 - 0.55 * (rel / len), y: rel > 24 ? 0.2 + 0.5 * ((rel-24)/(len-24)) : null };
    camera = 'section'; subtitle = stage === 'S07' ? '剖切揭示防水层与保护层的真实空间层次' : '肥槽 5 层回填逐层出现，不侵入地下室内部';
  } else {
    scenario = 'BACKFILL_AFTER'; stage = 'S09'; view = 'backfill'; camera = 'backfill';
    subtitle = '地面恢复与顶板覆土；全程教学假设，非工程设计与规范符合性依据';
  }
  return { ch, rel, len, scenario, stage, view, cut, camera, subtitle };
}

fs.mkdirSync(path.join(EXP_DIR, OUT), { recursive: true });
const framesData = [];
const report = { generated_by: 'tests/render_plates.mjs', generated_at: new Date().toISOString(),
  stage: 'ARCH-18', frames: N, width: 1280, height: 720, chapters: {}, errors: [] };
const session = await startSession({ debugPort: 9407 });
try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await session.evaluate('window.ARCH18.setCinema(true);');
  let lastKey = '';
  for (let f = 0; f < N; f++) {
    const p = framePlan(f);
    const key = [p.scenario, p.stage, p.view, p.cut && p.cut.x, p.cut && p.cut.y].join('|');
    if (key !== lastKey) {
      await session.evaluate(`window.ARCH18.setScenario(${JSON.stringify(p.scenario)});`);
      await session.evaluate(`window.ARCH18.setView(${JSON.stringify(p.view)});`);
      await session.evaluate(`window.ARCH18.setStage(${JSON.stringify(p.stage)});`);
      await session.evaluate(`window.ARCH18.setCut(${JSON.stringify(p.cut ? p.cut : { x: null, y: null })});`);
      lastKey = key;
    }
    // 每帧连续相机轨道：即使场景/阶段未切换，画面也真实变化（避免冻结帧）。
    const nodeScene = p.scenario.startsWith('NODE_');
    if (nodeScene && f % 4 === 0) await session.evaluate(`window.ARCH18.setLayer('waterproof', ${f % 8 === 0});`);
    if (!nodeScene && f % 4 === 0) await session.evaluate("window.ARCH18.setLayer('waterproof', true);");
    const theta = nodeScene ? 0.62 + f * 0.018 : 0.62 + f * 0.0042;
    const phi = nodeScene ? 0.62 + 0.14 * Math.sin(f / 9) : 0.90 + 0.10 * Math.sin(f / 37);
    const radius = nodeScene ? 9 + 1.6 * Math.sin(f / 7) : 42 + 3.5 * Math.sin(f / 29);
    await session.evaluate(`(()=>{const A=window.ARCH18,c=A.camera,t=A.probeCamera().target;` +
      `const th=${theta},ph=${phi},r=${radius};` +
      `c.position.set(t[0]+r*Math.cos(ph)*Math.sin(th),t[1]+r*Math.sin(ph),t[2]+r*Math.cos(ph)*Math.cos(th));` +
      `c.lookAt(t[0],t[1],t[2]);c.updateMatrixWorld();A.probe();return true;})()`);
    await sleep(6);
    const file = path.join(EXP_DIR, OUT, `frame_${String(f).padStart(4,'0')}.jpg`);
    await session.shotJpeg(file, 82);
    if (!report.chapters[p.ch.id]) {
      const info = await session.evaluate('window.ARCH18.getInfo()');
      report.chapters[p.ch.id] = { scenario: p.scenario, stage: p.stage, hash: info.hash, hashFull: info.hashFull, start: f };
    }
    framesData.push({
      chapterId: p.ch.id, chapterLabel: p.ch.label, stageId: p.stage,
      stageLabel: stageLabels[Number(p.stage.slice(1))] || p.stage,
      camera: p.camera, cutX: p.cut && p.cut.x != null ? p.cut.x * 24 : null,
      cutY: p.cut && p.cut.y != null ? p.cut.y * -22 : null,
      rel: p.rel, len: p.len, subtitle: p.subtitle
    });
    if (f % 60 === 0) console.log(`plate ${f}/${N} ${p.scenario}/${p.stage}`);
  }
} catch (e) {
  report.errors.push(String(e && e.stack || e));
} finally {
  report.page_errors = session.pageErrors;
  report.plates_written = framesData.length;
  const hash = (p) => {
    return crypto.createHash('sha256').update(fs.readFileSync(path.join(EXP_DIR, p))).digest('hex');
  };
  report.sha256_first = framesData.length ? hash(path.join(OUT, 'frame_0000.jpg')) : null;
  report.sha256_last = framesData.length ? hash(path.join(OUT, `frame_${String(N-1).padStart(4,'0')}.jpg`)) : null;
  fs.writeFileSync(path.join(EXP_DIR, OUT, 'plate_report.json'), JSON.stringify(report, null, 2) + '\n');
  baseMeta.framesData = framesData;
  fs.writeFileSync(path.join(EXP_DIR, META), JSON.stringify(baseMeta, null, 2) + '\n');
  await session.close();
}
console.log(`PLATES ${framesData.length}/${N} errors=${report.errors.length}`);
if (framesData.length !== N || report.errors.length) process.exit(1);
