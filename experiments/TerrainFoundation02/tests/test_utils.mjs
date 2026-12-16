// Stage 27 测试记录工具：统一输出 {id, area, target, method, expected, actual, pass, cannot_prove}
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const EXP_DIR = path.resolve(__dirname, '..');
export const REPO_DIR = path.resolve(EXP_DIR, '..', '..');
export function createRecorder(title) {
  const checks = [];
  const log = (...a) => console.log('[ ' + title + ' ]', ...a);
  function check(id, area, target, method, expected, actual, pass, cannot_prove) {
    const c = { id, area, target, method, expected, actual, pass: !!pass, cannot_prove: cannot_prove || '不能替代真实测绘/工程/水文验证' };
    checks.push(c);
    if (!c.pass) log('FAIL', id, target, JSON.stringify(actual).slice(0, 400));
    return c.pass;
  }
  function ok(id, area, target, method, expected, fn, cannot_prove) {
    let actual, pass = false;
    try {
      actual = fn();
      pass = actual === true || (actual && actual.ok === true);
      if (pass && actual && typeof actual === 'object') actual = { ok: true, detail: actual.detail != null ? actual.detail : actual };
    } catch (e) { actual = { error: String(e && e.message || e) }; }
    return check(id, area, target, method, expected, actual, pass, cannot_prove);
  }
  function write(name, extra) {
    const summary = { schema: 'terrain-stage27-test-v1', test_suite: title, generated_at: new Date().toISOString(), total: checks.length, passed: checks.filter(c => c.pass).length, failed: checks.filter(c => !c.pass).length, ok: checks.every(c => c.pass), ...(extra || {}), checks };
    fs.mkdirSync(path.join(EXP_DIR, 'validation'), { recursive: true });
    fs.writeFileSync(path.join(EXP_DIR, 'validation', name), JSON.stringify(summary, null, 2) + '\n');
    const logLines = checks.map(c => `${c.pass ? 'PASS' : 'FAIL'} ${c.id} | ${c.target} | ${JSON.stringify(c.actual).slice(0, 500)}`).join('\n');
    fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
    fs.writeFileSync(path.join(EXP_DIR, 'logs', name.replace(/\.json$/, '.log')), `${title} total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}\n` + logLines + '\n');
    log(`written ${name}: total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}`);
    return summary;
  }
  return { checks, check, ok, write, log };
}