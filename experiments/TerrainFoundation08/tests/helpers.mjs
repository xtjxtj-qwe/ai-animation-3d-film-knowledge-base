// 轻量测试框架（零依赖）：记录每项验证的真实执行结果，禁止预填 PASS。
export class TestSuite {
  constructor(meta) {
    this.meta = meta;
    this.records = [];
  }
  run(id, name, fn) {
    const rec = {
      id, name, status: 'NOT_RUN',
      executed_at: new Date().toISOString(),
      checks: [], error: null, metrics: {}
    };
    try {
      const ctx = {
        check(desc, ok, detail) {
          rec.checks.push({ desc, pass: !!ok, detail: detail === undefined ? null : detail });
        },
        metric(k, v) { rec.metrics[k] = v; }
      };
      fn(ctx);
      rec.status = rec.checks.length > 0 && rec.checks.every(c => c.pass) ? 'PASS' : 'FAIL';
    } catch (e) {
      rec.status = 'FAIL';
      rec.error = (e && e.stack) ? e.stack : String(e);
    }
    this.records.push(rec);
    return rec;
  }
  summary() {
    const byStatus = {};
    for (const r of this.records) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    return {
      meta: this.meta,
      total: this.records.length,
      byStatus,
      records: this.records
    };
  }
}

export function approx(a, b, tolRel = 1e-9, tolAbs = 1e-12) {
  return Math.abs(a - b) <= tolAbs + tolRel * Math.max(Math.abs(a), Math.abs(b));
}

export function maxAbsDiff(a, b) {
  if (a.length !== b.length) throw new Error('长度不一致');
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

export function relL2(a, b) {
  if (a.length !== b.length) throw new Error('长度不一致');
  let num = 0, den = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - b[i]) ** 2; den += b[i] ** 2; }
  return Math.sqrt(num) / Math.sqrt(den || 1);
}
