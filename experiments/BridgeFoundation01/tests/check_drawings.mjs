import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const P = require('../config/bridge_params.js');
const dump = JSON.parse(fs.readFileSync(path.join(EXP, 'assets', 'model_dump.json'), 'utf8'));
const tests = [];
const add = (name, ok, detail) => tests.push({ name, status: ok ? 'PASS' : 'FAIL', detail: detail || '' });
for (const s of ['S', 'C', 'H', 'A', 'P']) {
  const sc = dump.scenes[s], p = sc.params;
  for (const mode of ['plan', 'elevation', 'section']) {
    const file = `${s}_${mode}.svg`;
    const full = path.join(EXP, 'drawings', file);
    if (!fs.existsSync(full)) { add(`${file} exists`, false, 'missing'); continue; }
    const txt = fs.readFileSync(full, 'utf8');
    const okScene = txt.includes(`data-scene="${s}"`) && txt.includes(`data-mode="${mode}"`) && txt.includes(`data-hash="${sc.hash}"`);
    const okParams = txt.includes(`跨径布局 [${p.spans_mm.join(', ')}] mm`) && txt.includes(`桥长 ${p.layout.total_bridge_length_mm} mm`) && txt.includes(`桥宽 ${p.layout.deck_width_mm} mm`) && txt.includes(`梁底 ${p.layout.deck_soffit_level_mm} mm`) && txt.includes(`河床 ${p.layout.riverbed_level_mm} mm`);
    const polygons = (txt.match(/<polygon /g) || []).length;
    add(`${file} scene/mode/hash correspond to model`, okScene, `hash=${sc.hash}`);
    add(`${file} parameter footer matches model dump`, okParams, `span=${p.spans_mm.join('/')} total=${p.layout.total_bridge_length_mm} width=${p.layout.deck_width_mm}`);
    add(`${file} has geometry polygons`, polygons > 0, `polygons=${polygons}`);
    add(`${file} teaching disclaimer present`, txt.includes('教学假设参数') && txt.includes('不做承载力验算'), 'disclaimer');
  }
}
for (const type of Object.keys(P.bridgeTypes)) {
  const file = `type_${type}.svg`, full = path.join(EXP, 'drawings', file), info = P.bridgeTypes[type];
  if (!fs.existsSync(full)) { add(`${file} exists`, false, 'missing'); continue; }
  const txt = fs.readFileSync(full, 'utf8').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
  add(`${file} bridge type label/features present`, txt.includes(`data-bridge-type="${type}"`) && txt.includes(info.label) && info.main_features.every(f => txt.includes(f)), info.label);
  add(`${file} includes load path and boundary caveat`, txt.includes(info.deck_load_path) && txt.includes('不构成工程选型'), 'boundary');
  add(`${file} has vector geometry`, /<(line|rect|path) /.test(txt), 'vector');
}
const passed = tests.filter(t => t.status === 'PASS').length, failed = tests.filter(t => t.status === 'FAIL').length;
const out = { generated_by: 'tests/check_drawings.mjs', generated_at: new Date().toISOString(), stage: 23, totals: { tests: tests.length, passed, failed, not_applicable: 0 }, tests, ok: failed === 0 };
fs.writeFileSync(path.join(EXP, 'validation', 'svg_parameter_report.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'svg_parameter_check.log'), `[${new Date().toISOString()}] SVG PARAMETER CHECK PASS=${passed}/${tests.length} FAIL=${failed} NA=0\n` + tests.map(t => `${t.status} ${t.name} :: ${t.detail}`).join('\n') + '\n');
console.log(`SVG PARAMETER CHECK PASS=${passed}/${tests.length} FAIL=${failed}`);
if (failed) { for (const t of tests.filter(t => t.status === 'FAIL')) console.log('FAIL', t.name, t.detail); process.exitCode = 1; }