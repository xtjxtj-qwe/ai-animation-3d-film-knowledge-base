import fs from 'node:fs';
import { startSession } from './browser_harness.mjs';

const SCENE = 'experiments/ArchitectureFoundation03/src/scenes/demo_scene.html';
const s = await startSession({ debugPort: 9414 });
try {
  await s.navigate(s.sceneUrl(SCENE));
  await s.sleep(3000);
  const script = `(async () => {
    const out = [];
    for (const el of document.querySelectorAll('script[src]')) {
      const url = el.src;
      try {
        const r = await fetch(url);
        const t = await r.text();
        let parse = 'ok';
        try { new Function(t); } catch (e) { parse = 'PARSE: ' + e.message; }
        out.push({ url: url.replace(location.origin, ''), status: r.status, len: t.length, parse });
      } catch (e) { out.push({ url, err: String(e) }); }
    }
    return JSON.stringify(out, null, 1);
  })()`;
  console.log(await s.evaluate(script));
} finally {
  await s.close();
}