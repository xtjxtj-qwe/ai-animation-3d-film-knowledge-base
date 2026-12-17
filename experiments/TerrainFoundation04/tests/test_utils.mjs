/*
 * Stage 29 测试公共工具：recorder、深比较、冻结/哈希保护检查。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

export const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(EXP_DIR, '..', '..');

export function deepClone(x) { return JSON.parse(JSON.stringify(x)); }
export function approx(a, b, tol = 1e-9) { return Math.abs(a - b) <= tol; }
export function sha256File(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); }

export class Recorder {
  constructor(suite) {
    this.suite = suite;
    this.checks = [];
    this.startedAt = new Date().toISOString();
  }
  check(id, area, title, method, expected, actual, pass, cannotProve = '') {
    this.checks.push({ id, area, title, method, expected, actual, pass: !!pass, cannot_prove: cannotProve });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${id} ${title}`);
    return !!pass;
  }
  write(filename, extra = {}) {
    const passed = this.checks.filter(c => c.pass).length;
    const failed = this.checks.length - passed;
    const report = {
      schema: 'terrain-stage29-test-report-v1',
      suite: this.suite,
      started_at: this.startedAt,
      finished_at: new Date().toISOString(),
      total: this.checks.length,
      passed,
      failed,
      ok: failed === 0,
      checks: this.checks,
      ...extra
    };
    const outPath = path.join(EXP_DIR, 'validation', filename);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
    console.log(`${this.suite}: ${passed}/${this.checks.length} PASS (failed=${failed}) -> validation/${filename}`);
    return report;
  }
}