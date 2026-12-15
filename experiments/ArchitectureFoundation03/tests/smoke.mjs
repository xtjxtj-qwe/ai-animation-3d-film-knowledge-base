// ArchitectureFoundation03 / 浏览器冒烟：场景能加载、模型能在浏览器里重算、校验结果与 Node 一致。
import fs from 'node:fs';
import { startSession } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation03/src/scenes/demo_scene.html';
const log = (...a) => { const s = a.join(' '); fs.appendFileSync('logs/smoke.log', s + '\n'); console.log(s); };
fs.writeFileSync('logs/smoke.log', '');
log('starting session');
const s = await startSession({ debugPort: 9412 });
log('session up, port', s.port);
try {
  await s.navigate(s.sceneUrl(SCENE));
  log('navigated');
  await s.waitReady(120000);
  log('ready');
  const info = await s.evaluate('JSON.stringify(window.ARCH03.getInfo())').then(JSON.parse);
  log('hash', info.hash, 'comps', info.components, 'rels', info.relations, 'checks', JSON.stringify(info.checks));
  log('PAGE_ERRORS', JSON.stringify(s.pageErrors.slice(0, 8)));
} catch (e) {
  log('ERROR', e && e.message);
  log('PAGE_ERRORS', JSON.stringify(s.pageErrors.slice(0, 8)));
} finally {
  await s.close();
  log('closed');
}