import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = require('../src/core/model.js');
const out = { generated_by: 'tests/export_model_dump.mjs', generated_at: new Date().toISOString(), stage: 23, schema: 'bridge-foundation-v1', units: 'mm', variants: {}, scenes: {} };
for (const v of ['standard', 'wide']) {
  out.variants[v] = { label: M.compute('S', v).meta.variant_label, scenes: {} };
  for (const s of M.SCENES) {
    const m = M.build(s, v);
    out.variants[v].scenes[s] = { hash: m.hash, hash_full: m.hash_full, components: m.components.length, relations: m.relations.length, openings: m.openings.length };
    if (v === 'standard') out.scenes[s] = { name: m.meta.scene_name, hash: m.hash, hash_full: m.hash_full, params: m.params, meta: m.meta, components: m.components, relations: m.relations, openings: m.openings, zones: m.zones };
  }
}
fs.mkdirSync(path.join(EXP, 'assets'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'assets', 'model_dump.json'), JSON.stringify(out, null, 1) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'export_model_dump.log'), `[${new Date().toISOString()}] scenes=${Object.keys(out.scenes).length} variants=2 bytes=${fs.statSync(path.join(EXP, 'assets', 'model_dump.json')).size}\n`);
console.log('EXPORTED assets/model_dump.json scenes=' + Object.keys(out.scenes).length);