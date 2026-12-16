import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const M = (await import('../src/core/model19.js')).default;
const C = (await import('../src/validation/checks.js')).default;
const tests = [];
const T = (id, name, ok, detail = '') => { tests.push({ id, name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}${detail ? ' — ' + detail : ''}`); };
for (const s of M.SCENES) {
  const a = M.build(s, 'standard'), b = M.build(s, 'standard'), w = M.build(s, 'wide');
  T(`HT-${s}-1`, `${s} 同参数连续两次构建哈希一致`, a.hash === b.hash && a.hash_full === b.hash_full, `${a.hash}/${a.hash_full}`);
  T(`HT-${s}-2`, `${s} standard 与 wide 参数变体哈希不同`, a.hash !== w.hash, `${a.hash} != ${w.hash}`);
  const ra = C.run(a), rw = C.run(w);
  T(`HT-${s}-3`, `${s} 两个变体均通过同一套检查`, ra.ok && rw.ok, `standard=${ra.passed}/${ra.applicable} wide=${rw.passed}/${rw.applicable}`);
}
const passed = tests.filter(t => t.ok).length;
const out = { generated_by: 'tests/run_hash_tests.js', generated_at: new Date().toISOString(), stage: 'ARCH-19', ok: passed === tests.length, total: tests.length, passed, failed: tests.length - passed, tests };
fs.writeFileSync(path.join(EXP, 'validation', 'hash_test_results.json'), JSON.stringify(out, null, 2) + '\n');
fs.appendFileSync(path.join(EXP, 'logs', 'hash_tests.log'), `[${new Date().toISOString()}] Hash/variant tests ${passed}/${tests.length} ok=${out.ok}\n`);
console.log(`HASH TESTS ${passed}/${tests.length} ok=${out.ok}`);
process.exit(out.ok ? 0 : 1);