// Render 360 real Three.js frames (1280x720 JPEG) for the Remotion teaching film.
// Cameras are auxiliary; object state changes are applied by window.ARCH17.seekFrame -> shared simulation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { startSession, EXP_DIR, sleep } from './browser_harness.mjs';

const require = createRequire(import.meta.url);
const P = require('../config/foundation.js');
const SCENE = 'experiments/ArchitectureFoundation05/src/scenes/index.html';
const OUT_DIR = path.join(EXP_DIR, 'renders', 'plates');
fs.mkdirSync(OUT_DIR, { recursive: true });
const t0 = Date.now();
const session = await startSession({ debugPort: 9407 });
const report = { generated_by: 'tests/render_plates.mjs', generated_at: new Date().toISOString(), width: 1280, height: 720, fps: P.timeline.fps, frames: P.timeline.frames, format: 'jpeg', quality: 82, chapters: {}, errors: [], hash_binding: null };
try {
  await session.navigate(session.sceneUrl(SCENE));
  await session.waitReady(120000);
  await session.evaluate('window.ARCH17.setCinema(true)');
  let lastKey = null;
  const hashByScenario = {};
  for (let f = 0; f < P.timeline.frames; f++) {
    const t = P.timelineAt(f);
    const key = t.chapterId + '|' + t.scenario;
    if (key !== lastKey) {
      const view = t.chapterId === 'CH-D' ? 'section' : (t.chapterId === 'CH-T' ? 'types' : 'overview');
      const opts = { showSoil: true, showRebar: true, showFormwork: true, showWater: t.chapterId === 'CH-D', showEdges: true, clipX: null };
      // for C overview, hide full-site water plane to keep piles/soil readable; D shows groundwater
      await session.evaluate(`(() => { const A=window.ARCH17, o=${JSON.stringify(opts)}; A.setScenario(${JSON.stringify(t.scenario)}); for (const k of Object.keys(o)) A.setOption(k, o[k]); A.setView(${JSON.stringify(view)}); A.setCinema(true); })()`);
      const info = await session.evaluate('window.ARCH17.getInfo()');
      hashByScenario[t.scenario] = { hash: info.hash, hashFull: info.hashFull, label: info.label };
      report.chapters[t.chapterId] = { scenario: t.scenario, view, hash: info.hash, hashFull: info.hashFull, label: info.label, start: t.chapterId === P.timeline.chapters.find(c => c.id === t.chapterId).id ? P.timeline.chapters.find(c => c.id === t.chapterId).start : null };
      lastKey = key;
    }
    await session.evaluate(`window.ARCH17.seekFrame(${f});`);
    const file = path.join(OUT_DIR, `frame_${String(f).padStart(4, '0')}.jpg`);
    await session.shotJpeg(file, 82);
    if (f % 10 === 0 || f === P.timeline.frames - 1) {
      const info = await session.evaluate('window.ARCH17.getInfo()');
      process.stdout.write(`frame ${f}/359 ${t.chapterId} ${t.stageKey || ''} visible=${info.visible}/${info.components}\n`);
    }
  }
  report.hash_binding = hashByScenario;
  const first = fs.readFileSync(path.join(OUT_DIR, 'frame_0000.jpg')), last = fs.readFileSync(path.join(OUT_DIR, 'frame_0359.jpg'));
  report.sha256_first = crypto.createHash('sha256').update(first).digest('hex');
  report.sha256_last = crypto.createHash('sha256').update(last).digest('hex');
  const files = fs.readdirSync(OUT_DIR).filter(f => /^frame_\d{4}\.jpg$/.test(f));
  report.plates_written = files.length;
  report.total_bytes = files.reduce((a, f) => a + fs.statSync(path.join(OUT_DIR, f)).size, 0);
  report.elapsed_ms = Date.now() - t0;
  if (files.length !== P.timeline.frames) report.errors.push(`plate count ${files.length} != ${P.timeline.frames}`);
} catch (err) {
  report.errors.push(String(err && err.stack || err));
  console.error('PLATE ERROR', err);
} finally {
  report.page_errors = session.pageErrors;
  fs.writeFileSync(path.join(EXP_DIR, 'validation', 'plate_render_report.json'), JSON.stringify(report, null, 2) + '\n');
  fs.appendFileSync(path.join(EXP_DIR, 'logs', 'plate_render.log'), `[${new Date().toISOString()}] plates=${report.plates_written || 0} elapsed_ms=${Date.now() - t0} errors=${report.errors.length}\n`);
  await session.close();
}
if (report.errors.length) process.exit(1);