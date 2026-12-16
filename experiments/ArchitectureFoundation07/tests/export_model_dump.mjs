import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = await import('../src/core/model19.js');
const mod = M.default || M;
const out = { generated_by: 'tests/export_model_dump.mjs', generated_at: new Date().toISOString(), stage: 'ARCH-19', schema: 'arch19-floor-v1', units: 'mm', variants: {}, scenes: {} };
for (const v of ['standard', 'wide']) {
  out.variants[v] = { label: mod.compute ? '' : '', scenes: {} };
  for (const s of mod.SCENES) {
    const m = mod.build(s, v);
    out.variants[v].scenes[s] = { hash: m.hash, hash_full: m.hash_full, components: m.components.length, relations: m.relations.length, openings: m.openings.length };
    if (v === 'standard') out.scenes[s] = { name: mod.SCENE_NAMES[s], hash: m.hash, hash_full: m.hash_full, params: m.params, components: m.components, relations: m.relations, openings: m.openings, zones: m.zones };
  }
}
fs.mkdirSync(path.join(EXP, 'assets'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'assets', 'model_dump.json'), JSON.stringify(out, null, 1) + '\n');
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP, 'logs', 'export_model_dump.log'), `[${new Date().toISOString()}] scenes=${Object.keys(out.scenes).length} variants=2 bytes=${fs.statSync(path.join(EXP, 'assets', 'model_dump.json')).size}\n`);
console.log('EXPORTED assets/model_dump.json scenes=' + Object.keys(out.scenes).length);