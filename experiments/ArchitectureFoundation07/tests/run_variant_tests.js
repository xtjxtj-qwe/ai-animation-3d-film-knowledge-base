import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = (await import('../src/core/model19.js')).default;
const C = (await import('../src/validation/checks.js')).default;
const variants = {};
let allOk = true;
for (const v of ['standard', 'wide']) {
  const scenes = {}; let pass = 0, app = 0;
  for (const s of M.SCENES) {
    const m = M.build(s, v), r = C.run(m);
    scenes[s] = { hash: m.hash, components: m.components.length, relations: m.relations.length, openings: m.openings.length, passed: r.passed, applicable: r.applicable, failed: r.failed, not_applicable: r.not_applicable, ok: r.ok };
    pass += r.passed; app += r.applicable; allOk = allOk && r.ok;
  }
  variants[v] = { passed: pass, applicable: app, failed: app - pass, scenes };
}
const out = { generated_by: 'tests/run_variant_tests.js', generated_at: new Date().toISOString(), stage: 'ARCH-19', ok: allOk, variant_count: 2, variants };
fs.writeFileSync(path.join(EXP, 'validation', 'variant_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'variant_tests.log'), `[${new Date().toISOString()}] Variant tests standard=${variants.standard.passed}/${variants.standard.applicable} wide=${variants.wide.passed}/${variants.wide.applicable} ok=${allOk}\n`);
console.log(`VARIANT TESTS standard=${variants.standard.passed}/${variants.standard.applicable} wide=${variants.wide.passed}/${variants.wide.applicable} ok=${allOk}`);
process.exit(allOk ? 0 : 1);