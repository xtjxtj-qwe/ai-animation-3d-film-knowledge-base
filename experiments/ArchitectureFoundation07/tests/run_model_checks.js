import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = await import('../src/core/model19.js'); const mod = M.default || M;
const C = await import('../src/validation/checks.js'); const chk = C.default || C;
const scenes = {};
let totalChecks = 0, totalPassed = 0, totalFailed = 0, totalNA = 0, allOk = true;
const lines = [];
for (const s of mod.SCENES) {
  const m = mod.build(s, 'standard');
  const r = chk.run(m);
  const byType = {}, byCategory = {};
  for (const c of m.components) { byType[c.type] = (byType[c.type] || 0) + 1; byCategory[c.category] = (byCategory[c.category] || 0) + 1; }
  const relByKind = {};
  for (const rel of m.relations) relByKind[rel.kind] = (relByKind[rel.kind] || 0) + 1;
  scenes[s] = { name: mod.SCENE_NAMES[s], hash: m.hash, hash_full: m.hash_full, components: m.components.length, relations: m.relations.length, openings: m.openings.length, zones: m.zones.length, by_type: byType, by_category: byCategory, relations_by_kind: relByKind, checks: { ok: r.ok, applicable: r.applicable, passed: r.passed, failed: r.failed, not_applicable: r.not_applicable, results: r.results } };
  totalChecks += r.total; totalPassed += r.passed; totalFailed += r.failed; totalNA += r.not_applicable; allOk = allOk && r.ok;
  lines.push(`SCENE ${s} ${mod.SCENE_NAMES[s]} comps=${m.components.length} rels=${m.relations.length} openings=${m.openings.length} PASS=${r.passed}/${r.applicable} NA=${r.not_applicable} hash=${m.hash} ${r.ok ? 'OK' : 'FAIL'}`);
  if (!r.ok) for (const f of r.results.filter(x => x.status === 'FAIL')) lines.push(`  FAIL ${f.id} ${f.name}: ${f.error}`);
}
const out = { generated_by: 'tests/run_model_checks.js', generated_at: new Date().toISOString(), stage: 'ARCH-19', variant: 'standard', all_scenes_ok: allOk, scenes, totals: { scenes: mod.SCENES.length, checks: totalChecks, passed: totalPassed, failed: totalFailed, not_applicable: totalNA, applicable: totalPassed + totalFailed } };
fs.writeFileSync(path.join(EXP, 'validation', 'model_structure_checks.json'), JSON.stringify(out, null, 2) + '\n');
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
const stamp = new Date().toISOString();
fs.appendFileSync(path.join(EXP, 'logs', 'model_checks.log'), `[${stamp}] Model structure checks (standard)\n` + lines.join('\n') + `\nTOTAL scenes=${mod.SCENES.length} PASS=${totalPassed}/${totalPassed + totalFailed} FAIL=${totalFailed} NA=${totalNA} all_scenes_ok=${allOk}\n`);
console.log(lines.join('\n')); console.log(`MODEL CHECKS PASS ${totalPassed}/${totalPassed + totalFailed} FA=${totalFailed} NA=${totalNA} all_scenes_ok=${allOk}`);
process.exit(allOk ? 0 : 1);