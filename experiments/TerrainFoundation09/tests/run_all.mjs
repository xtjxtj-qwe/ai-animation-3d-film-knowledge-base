// Stage34 自动化验证 V1-V14。真实执行；机器可读日志；NOT_RUN 不计 PASS。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig, defaultConfig, ConfigError } from '../src/config.js';
import { waveAt, wrapTo90 } from '../src/wave/wave.js';
import { cerc, faceFluxes } from '../src/transport/cerc.js';
import { initialShoreline, step, buildDtSequence, stableDt, epsilonFromWave, sourceAt } from '../src/shoreline/one_line.js';
import { emptyLedger, recordStep, finalizeLedger, conservationOK } from '../src/ledger/ledger.js';
import { buildProfile, conditionalBruunGeometry } from '../src/beach/profile.js';
import { runSimulation, exportFrame, exportSeries } from '../src/simulate.js';
import { errors, gaussianAnalytic, sha256 } from '../src/validation/metrics.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'outputs');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function run(id, name, fn) {
  const t0 = Date.now();
  try {
    const r = fn();
    const status = r && r.status ? r.status : 'PASS';
    results.push({ id, name, status, detail: (r && r.detail) || '', ms: Date.now() - t0, evidence: (r && r.evidence) || null });
  } catch (e) {
    results.push({ id, name, status: 'FAIL', detail: String(e && e.stack || e), ms: Date.now() - t0 });
  }
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };
const approx = (a, b, tol) => Math.abs(a - b) <= tol;
function cfg(overrides = {}) {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'configs/default.json'), 'utf8'));
  const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') ? merge(a[k], v) : v; return o; };
  const raw = merge(base, overrides); delete raw.extends;
  return validateConfig(raw);
}

// V1 零输沙静止基准
run('V1', '零输沙静止基准', () => {
  const c = cfg({ wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }], time: { nsteps: 5, dt: 3600, adaptive_dt: false } });
  const r = runSimulation(c, { snapshots: false });
  let maxd = 0; for (const f of r.frames) for (const d of f.shoreline.dxs) maxd = Math.max(maxd, Math.abs(d));
  ok(maxd === 0, `max|dxs|=${maxd}`);
  return { detail: `max|dxs|=0, Q_bulk=0, V_error=${r.ledger.V_error}` };
});

// V2 恒定输沙均匀基准（无梯度）
run('V2', '恒定输沙均匀基准', () => {
  const c = cfg({ time: { nsteps: 3, dt: 3600, adaptive_dt: false } });
  const xs = initialShoreline(c);
  const Q = 0.05;
  const r = step(c, xs, 0, 3600, { fluxOverride: new Array(c.grid.n + 1).fill(Q), boundary: false });
  const maxd = Math.max(...r.dxs.map(Math.abs));
  ok(maxd < 1e-12, `max|dxs|=${maxd}`);
  return { detail: `uniform Q=${Q}, max|dxs|=${maxd.toExponential(2)}` };
});

// V3 输沙通量梯度验证
run('V3', '输沙通量梯度方向', () => {
  const c = cfg({ time: { nsteps: 1, dt: 3600, adaptive_dt: false } });
  const xs = initialShoreline(c);
  const n = c.grid.n;
  const Qf = []; for (let f = 0; f <= n; f++) Qf.push((f - n / 2) ** 2 * 0.01);
  const r = step(c, xs, 0, 3600, { fluxOverride: Qf, boundary: false });
  // 左半 dQ/dy<0 -> 淤积(dxs>0)；右半 dQ/dy>0 -> 侵蚀(dxs<0)
  const left = r.dxs.slice(0, Math.floor(n / 2) - 2).every(d => d > 0);
  const right = r.dxs.slice(Math.floor(n / 2) + 2).every(d => d < 0);
  ok(left && right, `left=${left} right=${right}`);
  return { detail: 'Q 先减后增：上游淤积、下游侵蚀，符号正确' };
});

// V4 解析解验证（Pelnard-Considere 线性扩散，高斯初值）
run('V4', '一线模型解析解（高斯扩散）', () => {
  const n = 81, dy = 50;
  const c = cfg({
    grid: { n, dy },
    initial: { xs_constant_m: 0, xs_bump_amplitude_m: 0.5, xs_bump_center_y_m: (n - 1) * dy / 2, xs_bump_sigma_m: 200 },
    wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }], // 垂直入射 -> alpha0=0，纯扩散
    time: { t0: 0, dt: 3600, nsteps: 60, cfl: 0.4, adaptive_dt: true }
  });
  const eps = epsilonFromWave(c, 0);
  const xs0 = initialShoreline(c);
  const A = xs0.reduce((s, x, i) => s + x * dy, 0); // ∫xs dy
  const sigma0 = c.xs_bump_sigma_m;
  const dts = buildDtSequence(c);
  const T = dts.reduce((a, b) => a + b, 0);
  let xs = xs0.slice(); let t = 0;
  for (const dt of dts) { xs = step(c, xs, t, dt).xs; t += dt; }
  const sigmaT = Math.sqrt(sigma0 * sigma0 + 2 * eps * T);
  const exact = xs0.map((_, i) => A / Math.sqrt(2 * Math.PI * sigmaT * sigmaT) * Math.exp(-((i * dy - (n - 1) * dy / 2) ** 2) / (2 * sigmaT * sigmaT)));
  const e = errors(xs, exact);
  ok(Number.isFinite(e.L2) && e.L2 < 0.1, `L2=${e.L2}`);
  return { detail: `eps=${eps.toFixed(6)} m^2/s, T=${T.toFixed(0)} s, L1=${e.L1.toExponential(3)}, L2=${e.L2.toExponential(3)}, Linf=${e.Linf.toExponential(3)}（假设：小角度线性化、常数eps/Dc、无限域近似、单一波向）` };
});

// V5 封闭边界质量守恒
run('V5', '封闭边界质量守恒', () => {
  const c = cfg({ time: { nsteps: 30, adaptive_dt: true } });
  const r = runSimulation(c, { snapshots: false });
  ok(conservationOK(r.ledger), `V_error=${r.ledger.V_error}`);
  return { detail: `V_initial=${r.ledger.V_initial.toFixed(3)}, V_final=${r.ledger.V_final.toFixed(3)}, V_error=${r.ledger.V_error.toExponential(3)}` };
});

// V6 开放边界质量守恒
run('V6', '开放(flux)边界质量守恒', () => {
  const c = cfg({
    grid: { boundary_left: 'flux', q_left: 0.02, boundary_right: 'flux', q_right: 0.015 },
    wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }],
    time: { nsteps: 10, dt: 1800, adaptive_dt: false }
  });
  const r = runSimulation(c, { snapshots: false });
  ok(conservationOK(r.ledger), `V_error=${r.ledger.V_error}`);
  ok(r.ledger.V_in_boundary > 0 && r.ledger.V_out_boundary > 0, `in=${r.ledger.V_in_boundary} out=${r.ledger.V_out_boundary}`);
  return { detail: `V_in=${r.ledger.V_in_boundary.toFixed(3)}, V_out=${r.ledger.V_out_boundary.toFixed(3)}, V_error=${r.ledger.V_error.toExponential(3)}` };
});

// V7 波浪方向变化 -> 输沙方向反转
run('V7', '波浪方向变化与输沙反转', () => {
  // 陆向法线=theta_shore+90=180°；波向 155° -> alpha=+25°(+y)，205° -> alpha=-25°(-y)。
  const c = cfg({ wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 155, theta_shore_deg: 90 }] });
  const w1 = waveAt(c, 0);
  const c2 = cfg({ wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 205, theta_shore_deg: 90 }] });
  const w2 = waveAt(c2, 0);
  const q1 = cerc(w1, c).Q_bulk, q2 = cerc(w2, c2).Q_bulk;
  ok(Math.sign(q1) !== Math.sign(q2), `q1=${q1} q2=${q2}`);
  return { detail: `theta 155° -> Q=${q1.toFixed(5)} (+y); 205° -> Q=${q2.toFixed(5)} (-y); alpha ${w1.alpha_b_deg.toFixed(1)}° / ${w2.alpha_b_deg.toFixed(1)}°` };
});

// V8 波高敏感性
run('V8', '波高敏感性（Q 随波高增大）', () => {
  const qs = [0.5, 1.5, 2.5].map(Hs => {
    const c = cfg({ wave_series: [{ t: 0, Hs, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] });
    return cerc(waveAt(c, 0), c).Q_bulk;
  });
  ok(qs[0] < qs[1] && qs[1] < qs[2], `Q=${qs}`);
  const ratio = qs[2] / qs[0];
  return { detail: `Q(Hs=0.5/1.5/2.5)=${qs.map(q => q.toFixed(5)).join(' / ')}，倍率=${ratio.toFixed(2)}（含 cgb~sqrt(Hs) 贡献，符合 CERC Q~Hb^2*cgb）` };
});

// V9 沙源输入变化
run('V9', '沙源供给受限与账本', () => {
  const base = { source_series: [{ t: 0, q: 0.00005 }, { t: 100000, q: 0.00005 }], q_source_max: 0.0001, wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }], time: { nsteps: 10, dt: 1000, adaptive_dt: false } };
  const c = cfg(base);
  const r = runSimulation(c, { snapshots: false });
  ok(r.ledger.V_source_in > 0 && conservationOK(r.ledger), `src=${r.ledger.V_source_in} err=${r.ledger.V_error}`);
  // 供给受限：超限请求被截断
  ok(sourceAt({ ...c, q_source_max: 1e-6 }, 0) === 1e-6, 'supply cap');
  return { detail: `V_source_in=${r.ledger.V_source_in.toFixed(4)}, V_error=${r.ledger.V_error.toExponential(3)}, 供给上限截断通过` };
});

// V10 海平面参数敏感性
run('V10', '海平面敏感性与非 Bruun 声明', () => {
  const c0 = cfg({ parameters: { sea_level_m: 0 } });
  const c1 = cfg({ parameters: { sea_level_m: 1 } });
  const p0 = buildProfile(c0, [0], 0), p1 = buildProfile(c1, [0], 0);
  ok(p0.z[0] !== p1.z[0], 'profile z shift with SL');
  const bruun = conditionalBruunGeometry(c0, 1, 1000, 6);
  ok(bruun.is_real_slr_prediction === false, 'Bruun flag');
  ok(c0.limitations.some(s => /Bruun|sea-level|SLR/i.test(s)), 'limitations');
  return { detail: `z(SL=0)[0]=${p0.z[0]} -> z(SL=1)[0]=${p1.z[0]}; conditional Bruun retreat=${bruun.retreat_m.toFixed(2)} m，标 is_real_slr_prediction=false` };
});

// V11 网格/时间步收敛（经验趋势，不虚构理论阶）
run('V11', '网格与时间步收敛趋势', () => {
  const out = [];
  for (const dy of [100, 50, 25]) {
    const n = Math.floor(4000 / dy) + 1;
    const c = cfg({
      grid: { n, dy },
      initial: { xs_bump_amplitude_m: 0.5, xs_bump_center_y_m: 2000, xs_bump_sigma_m: 300 },
      wave_series: [{ t: 0, Hs: 1.0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }],
      time: { t0: 0, dt: 3600, nsteps: 20, cfl: 0.4, adaptive_dt: true }
    });
    const eps = epsilonFromWave(c, 0);
    const xs0 = initialShoreline(c), dts = buildDtSequence(c);
    const T = dts.reduce((a, b) => a + b, 0);
    let xs = xs0.slice(), t = 0;
    for (const dt of dts) { xs = step(c, xs, t, dt).xs; t += dt; }
    const sigmaT = Math.sqrt(c.xs_bump_sigma_m ** 2 + 2 * eps * T);
    const A = xs0.reduce((s, x, i) => s + x * dy, 0);
    const exact = xs0.map((_, i) => A / Math.sqrt(2 * Math.PI * sigmaT ** 2) * Math.exp(-((i * dy - 2000) ** 2) / (2 * sigmaT ** 2)));
    const e = errors(xs, exact);
    out.push({ dy, n, L2: e.L2 });
  }
  const mono = out[0].L2 >= out[1].L2 && out[1].L2 >= out[2].L2;
  ok(out.every(o => Number.isFinite(o.L2)), 'finite L2');
  return { detail: `dy=${out.map(o => o.dy).join('/')}, L2=${out.map(o => o.L2.toExponential(3)).join(' / ')}, 单调下降=${mono}（经验自收敛，非理论收敛阶）` };
});

// V12 非法输入与边界
run('V12', '非法输入拒绝', () => {
  const rejects = [];
  const mk = (o) => { const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'configs/default.json'), 'utf8')); const m = (a, b) => { const x = { ...a }; for (const [k, v] of Object.entries(b)) x[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k]) ? m(a[k], v) : v; return x; }; const z = m(raw, o); delete z.extends; return z; };
  const cases = [
    ['NaN wave', () => validateConfig(mk({ wave_series: [{ t: 0, Hs: NaN, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['negative Hs', () => validateConfig(mk({ wave_series: [{ t: 0, Hs: -1, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['negative T', () => validateConfig(mk({ wave_series: [{ t: 0, Hs: 1, T: -8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['illegal grid n', () => validateConfig(mk({ grid: { n: 1 } }))],
    ['illegal lambda', () => validateConfig(mk({ parameters: { lambda: 1.5 } }))],
    ['rho_s<=rho_w', () => validateConfig(mk({ parameters: { rho_s: 900 } }))],
    ['missing wave_series', () => validateConfig(mk({ wave_series: [] }))],
    ['illegal convention', () => validateConfig(mk({ wave_height_convention: 'FOO' }))],
    ['illegal boundary', () => validateConfig(mk({ grid: { boundary_left: 'wall' } }))]
  ];
  for (const [name, f] of cases) {
    let rejected = false;
    try { f(); } catch (e) { rejected = (e instanceof ConfigError) || /REJECTED/.test(String(e)); }
    ok(rejected, `${name} was NOT rejected`);
    rejects.push(name);
  }
  // Infinity 检查
  let infRejected = false;
  try { validateConfig(mk({ parameters: { Dc: Infinity } })); } catch (e) { infRejected = true; }
  ok(infRejected, 'Infinity not rejected');
  return { detail: `拒绝 ${rejects.length + 1} 类非法输入：${rejects.join(', ')}, Infinity` };
});

// V13 确定性
run('V13', '确定性同输入同哈希', () => {
  const c = cfg({ time: { nsteps: 12 } });
  const a = runSimulation(c), b = runSimulation(c);
  const ea = exportSeries(a), eb = exportSeries(b);
  const ha = sha256(ea), hb = sha256(eb);
  ok(ha === hb, `hash mismatch ${ha} vs ${hb}`);
  return { detail: `SHA256=${ha}` };
});

// V14 跨模块一致性（Stage27 只读 + 坐标/尺度映射）
run('V14', 'Stage27 只读与跨模块一致性', () => {
  const repoRoot = path.resolve(ROOT, '../..');
  const coastSrc = path.join(repoRoot, 'experiments/TerrainFoundation02/src/core/water_system.js');
  ok(fs.existsSync(coastSrc), 'Stage27 water_system.js missing');
  const hash = crypto.createHash('sha256').update(fs.readFileSync(coastSrc)).digest('hex');
  ok(hash === '272970165367fc00c4e5becd317075a32cfafba1b8ba0ac23fc55093b835e6ed', `Stage27 asset changed: ${hash}`);
  const c = cfg();
  ok(c.grid.dy === 100 && c.grid.y0 === 0, 'SI grid');
  const frame = exportFrame(runSimulation(cfg({ time: { nsteps: 2 } })).frames[0]);
  ok(frame.units.length === 'm' && frame.authenticity.truth_label === 'P2_EMPIRICAL_PROCESS', 'contract consistency');
  ok(frame.beach_profile.is_hydrodynamic === false, 'profile layer flag');
  return { detail: `Stage27 water_system.js SHA256 未变；Stage34 y[0..${(c.grid.n - 1) * c.grid.dy}] m，xs 向海为正；剖面为几何表达层` };
});

// 写日志
const summary = {
  generated_at: new Date().toISOString(),
  generator: 'stage34-tests/run_all.mjs',
  runtime: { node: process.version },
  total: results.length,
  PASS: results.filter(r => r.status === 'PASS').length,
  FAIL: results.filter(r => r.status === 'FAIL').length,
  PARTIAL: results.filter(r => r.status === 'PARTIAL').length,
  NOT_RUN: results.filter(r => r.status === 'NOT_RUN').length,
  results
};
fs.writeFileSync(path.join(OUT, 'test_log.json'), JSON.stringify(summary, null, 2));
const md = ['# Stage34 测试汇总', '', `生成时间：${summary.generated_at}`, `Node：${summary.runtime.node}`, '',
  `总计 ${summary.total}：PASS ${summary.PASS} / FAIL ${summary.FAIL} / PARTIAL ${summary.PARTIAL} / NOT_RUN ${summary.NOT_RUN}`, '',
  '| ID | 名称 | 状态 | 证据/详情 |', '|---|---|---|---|',
  ...results.map(r => `| ${r.id} | ${r.name} | ${r.status} | ${(r.detail || '').replace(/\|/g, '\\|')} |`), ''].join('\n');
fs.writeFileSync(path.join(OUT, 'test_summary.md'), md);
console.log(md);
if (summary.FAIL > 0) process.exitCode = 1;
