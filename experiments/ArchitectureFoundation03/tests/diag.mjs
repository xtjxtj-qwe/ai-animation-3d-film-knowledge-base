import fs from 'node:fs';
import { startSession } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation03/src/scenes/demo_scene.html';
const s = await startSession({ debugPort: 9413 });
const out = [];
const log = (...a) => { const t = a.join(' '); out.push(t); };
try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.sleep(6000);
  log('ready=', await s.evaluate('window.__ready === true').catch(e => 'ERR ' + e.message));
  log('initErr=', await s.evaluate('String(window.__initError || "")').catch(e => 'ERR ' + e.message));
  log('globals=', await s.evaluate('JSON.stringify({u:typeof ARCHKB.units,g:typeof ARCHKB.grid,geo:typeof ARCHKB.geometry,dp:typeof ARCHKB.demoParams,dp03:typeof ARCHKB.demoParams03,m02:typeof ARCHKB.model02,lib:typeof ARCHKB.materials03,m03:typeof ARCHKB.model03,c03:typeof ARCHKB.checks03,a03:typeof ARCH03})').catch(e => 'ERR ' + e.message));
  log('errors=', JSON.stringify(s.pageErrors, null, 1));
} finally {
  await s.close();
  fs.writeFileSync('logs/diag.log', out.join('\n') + '\n');
  console.log(out.join('\n'));
}