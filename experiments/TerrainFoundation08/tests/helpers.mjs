// 轻量测试框架（零依赖）：记录每项验证的真实执行结果，禁止预填 PASS。
export class TestSuite {
  constructor(meta) {
    this.meta = meta;
    this.records = [];
  }
  // 未运行项：真实记录为 NOT_RUN，附原因；绝不计入 PASS。
  skip(id, name, reason = '') {
    const rec = {
      id, name, status: 'NOT_RUN',
      executed_at: new Date().toISOString(),
      checks: [], error: null, metrics: {}, skip_reason: reason
    };
    this.records.push(rec);
    return rec;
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

// 把 (xs, values) 线性插值到查询点 xq（V8 跨网格剖面比较用）。
export function interp1D(xs, values, xq) {
  if (xs.length !== values.length || xs.length < 2) throw new Error('插值输入非法');
  const out = new Array(xq.length);
  for (let q = 0; q < xq.length; q++) {
    const x = xq[q];
    let hi = 1;
    while (hi < xs.length - 1 && xs[hi] < x) hi++;
    const x0 = xs[hi - 1], x1 = xs[hi];
    const w = (x - x0) / (x1 - x0 || 1);
    out[q] = values[hi - 1] * (1 - w) + values[hi] * w;
  }
  return out;
}

// 冰缘位置：最右一个 H > threshold 的网格中心坐标（无冰区返回最小 x）。
export function iceMargin(x, H, threshold = 0.1) {
  let edge = x[0];
  for (let i = 0; i < H.length; i++) if (H[i] > threshold) edge = x[i];
  return edge;
}
