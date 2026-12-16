import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = require('../src/core/model.js');
const C = require('../src/validation/checks.js');
const out = { generated_by: 'tests/run_model_checks.mjs', generated_at: new Date().toISOString(), stage: 23, variants: {}, totals: { scenes: 0, checks: 0, passed: 0, failed: 0, not_applicable: 0, applicable: 0 }, all_scenes_ok: true };
const lines = [];
for (const v of ['standard', 'wide']) {
  out.variants[v] = { scenes: {}, totals: { scenes: 0, checks: 0, passed: 0, failed: 0, not_applicable: 0, applicable: 0 } };
  for (const s of M.SCENES) {
    const m = M.build(s, v);
    const r = C.run(m);
    const byType = {};
    for (const c of m.components) byType[c.type] = (byType[c.type] || 0) + 1;
    const relByType = {};
    for (const rel of m.relations) relByType[rel.type] = (relByType[rel.type] || 0) + 1;
    out.variants[v].scenes[s] = {
      name: m.meta.scene_name, hash: m.hash, hash_full: m.hash_full, components: m.components.length, relations: m.relations.length,
      openings: m.openings.length, zones: m.zones.length, by_type: byType, relations_by_type: relByType,
      checks: { ok: r.ok, total: r.total, applicable: r.applicable, passed: r.passed, failed: r.failed, not_applicable: r.not_applicable, results: r.results }
    };
    for (const k of ['scenes', 'checks', 'passed', 'failed', 'not_applicable', 'applicable']) {
      const val = k === 'scenes' ? 1 : k === 'checks' ? r.total : r[k];
      out.variants[v].totals[k] += val;
    }
    if (!r.ok) out.all_scenes_ok = false;
    lines.push(`${v.toUpperCase()} SCENE ${s} ${m.meta.scene_name} comps=${m.components.length} rels=${m.relations.length} openings=${m.openings.length} PASS=${r.passed}/${r.applicable} FAIL=${r.failed} NA=${r.not_applicable} hash=${m.hash} ${r.ok ? 'OK' : 'FAIL'}`);
    for (const f of r.results.filter(x => x.status === 'FAIL')) lines.push(`  FAIL ${f.id} ${f.name}: ${f.error}`);
  }
}
for (const v of ['standard', 'wide']) for (const k of ['scenes', 'checks', 'passed', 'failed', 'not_applicable', 'applicable']) out.totals[k] += out.variants[v].totals[k];
fs.writeFileSync(path.join(EXP, 'validation', 'model_structure_checks.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'model_checks.log'), `[${new Date().toISOString()}] Model structure checks (standard+wide)\n` + lines.join('\n') + `\nTOTAL checks=${out.totals.checks} PASS=${out.totals.passed} FAIL=${out.totals.failed} NA=${out.totals.not_applicable} applicable=${out.totals.applicable} all_scenes_ok=${out.all_scenes_ok}\n`);
console.log(lines.join('\n'));
console.log(`MODEL CHECKS PASS=${out.totals.passed}/${out.totals.applicable} FAIL=${out.totals.failed} NA=${out.totals.not_applicable} all_scenes_ok=${out.all_scenes_ok}`);
process.exit(out.all_scenes_ok ? 0 : 1);