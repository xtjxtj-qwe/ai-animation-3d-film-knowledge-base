import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = require('../src/core/model.js');
const U = require('../../ArchitectureFoundation01/src/core/units.js');
const tests = [];
const add = (name, ok, detail) => tests.push({ name, status: ok ? 'PASS' : 'FAIL', detail: detail || '' });
for (const s of M.SCENES) {
  const a = M.build(s, 'standard'), b = M.build(s, 'standard');
  add(`${s} repeated build hash identical`, a.hash === b.hash && a.hash_full === b.hash_full, `${a.hash}/${a.hash_full}`);
  add(`${s} standard vs wide hash differs`, M.build(s, 'standard').hash !== M.build(s, 'wide').hash, `${M.build(s, 'standard').hash} vs ${M.build(s, 'wide').hash}`);
  add(`${s} hash format 8 hex`, /^[0-9a-f]{8}$/.test(a.hash) && /^[0-9a-f]{8}$/.test(a.hash_full), `${a.hash}/${a.hash_full}`);
}
const aBase = M.build('A', 'standard', { arch_axis: 'circle', rise_ratio: 0.2 });
const aPar = M.build('A', 'standard', { arch_axis: 'parabola', rise_ratio: 0.2 });
const aCat = M.build('A', 'standard', { arch_axis: 'catenary', rise_ratio: 0.2 });
add('A axis overrides produce distinct hashes', new Set([aBase.hash, aPar.hash, aCat.hash]).size === 3, `${aBase.hash}/${aPar.hash}/${aCat.hash}`);
const aR1 = M.build('A', 'standard', { rise_ratio: 0.12 }), aR2 = M.build('A', 'standard', { rise_ratio: 0.28 });
add('A rise overrides produce distinct hashes', aR1.hash !== aR2.hash && aR1.hash !== aBase.hash, `${aR1.hash}/${aR2.hash}`);
add('stableStringify key order independent', U.stableStringify({ b: 1, a: 2 }) === U.stableStringify({ a: 2, b: 1 }), U.stableStringify({ b: 1, a: 2 }));
add('hashOf same content identical', U.hashOf({ x: 1, y: [2, 3] }) === U.hashOf({ y: [2, 3], x: 1 }), U.hashOf({ x: 1, y: [2, 3] }));
add('hashOf changed numeric value differs', U.hashOf({ x: 1 }) !== U.hashOf({ x: 2 }), `${U.hashOf({ x: 1 })}/${U.hashOf({ x: 2 })}`);
const wide = M.build('S', 'wide');
add('wide variant differs only in width-derived geometry and hash', wide.params.deck_width_mm === 16000 && wide.components.length === M.build('S', 'standard').components.length, `${wide.components.length} comps`);
// BRDG-STAGE23-REVIEW-FIX-01：零坡度（含显式 0% override）保持修正前五场景 standard/wide 哈希不变
const frozenStd = { S: ['e89a586d', '6f6b9dba'], C: ['48530166', 'bf6b8d45'], H: ['306aaa89', 'acaf329e'], A: ['b69145e7', '1fee0a42'], P: ['cefc40a3', '3b3a057a'] };
const frozenWide = { S: ['a4705e52', '1adc7f29'], C: ['2e804027', 'f3182ac0'], H: ['4abcccbf', '2b9edf2e'], A: ['2a91f500', 'd27e2a01'], P: ['405b7092', '954f1a13'] };
for (const s of M.SCENES) {
  const a = M.build(s, 'standard'), b = M.build(s, 'wide'), z = M.build(s, 'standard', { approach_grade_pct: 0 });
  add(`${s} standard hash matches pre-fix baseline`, a.hash === frozenStd[s][0] && a.hash_full === frozenStd[s][1], `${a.hash}/${a.hash_full}`);
  add(`${s} wide hash matches pre-fix baseline`, b.hash === frozenWide[s][0] && b.hash_full === frozenWide[s][1], `${b.hash}/${b.hash_full}`);
  add(`${s} explicit 0% slope hash equals standard`, z.hash === a.hash && z.hash_full === a.hash_full, `${z.hash}/${z.hash_full}`);
}
for (const g of [2, -2]) {
  const x = M.build('S', 'standard', { approach_grade_pct: g }), y = M.build('S', 'standard', { approach_grade_pct: g });
  add(`S ${g}% slope hash deterministic and differs from flat`, x.hash === y.hash && x.hash_full === y.hash_full && x.hash !== M.build('S', 'standard').hash, `${x.hash}/${x.hash_full}`);
}
const lrA = M.build('S', 'standard', { approach_grade_left_pct: 2, approach_grade_right_pct: -2 });
const lrB = M.build('S', 'standard', { approach_grade_left_pct: 2, approach_grade_right_pct: -2 });
add('S left/right independent slope hash deterministic', lrA.hash === lrB.hash && lrA.hash_full === lrB.hash_full && lrA.hash !== M.build('S', 'standard').hash, `${lrA.hash}/${lrA.hash_full}`);
const passed = tests.filter(t => t.status === 'PASS').length, failed = tests.filter(t => t.status === 'FAIL').length;
const out = { generated_by: 'tests/hash_tests.mjs', generated_at: new Date().toISOString(), stage: 23, totals: { tests: tests.length, passed, failed, not_applicable: 0 }, tests, ok: failed === 0 };
fs.writeFileSync(path.join(EXP, 'validation', 'hash_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'hash_tests.log'), `[${new Date().toISOString()}] HASH TESTS PASS=${passed}/${tests.length} FAIL=${failed} NA=0\n` + tests.map(t => `${t.status} ${t.name} :: ${t.detail}`).join('\n') + '\n');
console.log(`HASH TESTS PASS=${passed}/${tests.length} FAIL=${failed}`);
if (failed) process.exitCode = 1;
