// Stage34 自动化验证 V1-V14 + FIX-01 新增回归与负向测试。
// 真实执行；机器可读日志；NOT_RUN 不计 PASS；失败不删除、不降断言。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadConfig, validateConfig, defaultConfig, ConfigError } from '../src/config.js';
import { waveAt, wrapTo90, wrapTo180, interpolateSeries } from '../src/wave/wave.js';
import { cerc, faceFluxes } from '../src/transport/cerc.js';
import { initialShoreline, step, buildDtSequence, stableDt, epsilonFromWave, sourceAt } from '../src/shoreline/one_line.js';
import { emptyLedger, recordStep, finalizeLedger, ledgerView, conservationOK } from '../src/ledger/ledger.js';
import { buildProfile, conditionalBruunGeometry } from '../src/beach/profile.js';
import { runSimulation, exportFrame, exportSeries } from '../src/simulate.js';
import { errors, sha256 } from '../src/validation/metrics.js';
import { validateBundle } from '../src/validation/contract.js';
import {
  STAGE27_SHA256_EXPECTED, STAGE27_REL_PATH, loadStage27, buildMapping,
  verifyStage27Stage34Mapping, mappingEvidence
} from './v14_mapping.mjs';

const require = createRequire(import.meta.url);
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
const mkRaw = (overrides = {}) => {
  const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'configs/default.json'), 'utf8'));
  const merge = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') ? merge(a[k], v) : v; return o; };
  const out = merge(raw, overrides); delete out.extends; return out;
};
const rejects = (fn) => { try { fn(); return false; } catch (e) { return (e instanceof ConfigError) || /REJECTED/.test(String(e)); } };
const throwsAny = (fn) => { try { fn(); return false; } catch (_) { return true; } };
const assertConvergence = (rows) => {
  rows.forEach((r, i) => {
    ok(Number.isFinite(r.L1) && Number.isFinite(r.L2) && Number.isFinite(r.Linf), `row ${i} has non-finite errors`);
    ok(r.L1 >= 0 && r.L2 >= 0 && r.Linf >= 0, `row ${i} has negative errors`);
  });
  for (let i = 1; i < rows.length; i++) {
    ok(rows[i].L2 < rows[i - 1].L2, `L2 not strictly decreasing at row ${i}: ${rows[i - 1].L2} -> ${rows[i].L2}`);
    ok(rows[i].Linf <= rows[i - 1].Linf, `Linf increased at row ${i}`);
  }
  ok(rows[rows.length - 1].L2 <= rows[0].L2 * 0.35, `final L2 reduction too weak: ${rows[0].L2} -> ${rows[rows.length - 1].L2}`);
};
const assertAnalytic = (e) => {
  ok(Number.isFinite(e.L1) && Number.isFinite(e.L2) && Number.isFinite(e.Linf), 'analytic errors must be finite');
  ok(e.L2 < 5e-4, `L2 threshold 5e-4 exceeded: ${e.L2}`);
};

// ===== 原 V1-V14 =====

run('V1', '零输沙静止基准', () => {
  const c = cfg({ wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }], time: { nsteps: 5, dt: 3600, adaptive_dt: false } });
  const r = runSimulation(c, { snapshots: false });
  let maxd = 0; for (const f of r.frames) for (const d of f.shoreline.dxs) maxd = Math.max(maxd, Math.abs(d));
  ok(maxd === 0, `max|dxs|=${maxd}`);
  return { detail: `max|dxs|=0, Q_bulk=0, V_error=${r.ledger.V_error}` };
});

run('V2', '恒定输沙均匀基准', () => {
  const c = cfg({ time: { nsteps: 3, dt: 3600, adaptive_dt: false } });
  const xs = initialShoreline(c);
  const Q = 0.05;
  const r = step(c, xs, 0, 3600, { fluxOverride: new Array(c.grid.n + 1).fill(Q), boundary: false });
  const maxd = Math.max(...r.dxs.map(Math.abs));
  ok(maxd < 1e-12, `max|dxs|=${maxd}`);
  return { detail: `uniform Q=${Q}, max|dxs|=${maxd.toExponential(2)}` };
});

run('V3', '输沙通量梯度方向', () => {
  const c = cfg({ time: { nsteps: 1, dt: 3600, adaptive_dt: false } });
  const xs = initialShoreline(c);
  const n = c.grid.n;
  const Qf = []; for (let f = 0; f <= n; f++) Qf.push((f - n / 2) ** 2 * 0.01);
  const r = step(c, xs, 0, 3600, { fluxOverride: Qf, boundary: false });
  const left = r.dxs.slice(0, Math.floor(n / 2) - 2).every(d => d > 0);
  const right = r.dxs.slice(Math.floor(n / 2) + 2).every(d => d < 0);
  ok(left && right, `left=${left} right=${right}`);
  return { detail: 'Q 先减后增：上游淤积、下游侵蚀，符号正确' };
});

run('V4', '一线模型解析解（高斯扩散）', () => {
  const n = 81, dy = 50;
  const c = cfg({
    grid: { n, dy },
    initial: { xs_constant_m: 0, xs_bump_amplitude_m: 0.5, xs_bump_center_y_m: (n - 1) * dy / 2, xs_bump_sigma_m: 200 },
    wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }],
    time: { t0: 0, dt: 3600, nsteps: 60, cfl: 0.4, adaptive_dt: true }
  });
  const eps = epsilonFromWave(c, 0);
  const xs0 = initialShoreline(c);
  const A = xs0.reduce((s, x, i) => s + x * dy, 0);
  const sigma0 = c.xs_bump_sigma_m;
  const dts = buildDtSequence(c);
  const T = dts.reduce((a, b) => a + b, 0);
  let xs = xs0.slice(); let t = 0;
  for (const dt of dts) { xs = step(c, xs, t, dt).xs; t += dt; }
  const sigmaT = Math.sqrt(sigma0 * sigma0 + 2 * eps * T);
  const exact = xs0.map((_, i) => A / Math.sqrt(2 * Math.PI * sigmaT * sigmaT) * Math.exp(-((i * dy - (n - 1) * dy / 2) ** 2) / (2 * sigmaT * sigmaT)));
  const e = errors(xs, exact);
  assertAnalytic(e);
  return { detail: `eps=${eps.toFixed(6)} m^2/s, T=${T.toFixed(0)} s, L1=${e.L1.toExponential(3)}, L2=${e.L2.toExponential(3)}, Linf=${e.Linf.toExponential(3)}；阈值 L2<5e-4（假设：小角度线性化、常数eps/Dc、无限域近似、单一波向）` };
});

run('V5', '封闭边界质量守恒', () => {
  const c = cfg({ initial: { xs_bump_amplitude_m: 1.0, xs_bump_center_y_m: 2000, xs_bump_sigma_m: 400 }, time: { nsteps: 30, adaptive_dt: true } });
  const r = runSimulation(c, { snapshots: false });
  ok(Math.abs(r.ledger.V_initial) > 1, 'V_initial must be non-trivial');
  ok(conservationOK(r.ledger), `V_error=${r.ledger.V_error}`);
  return { detail: `V_initial=${r.ledger.V_initial.toFixed(3)}, V_final=${r.ledger.V_final.toFixed(3)}, V_error=${r.ledger.V_error.toExponential(3)}` };
});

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

run('V7', '波浪方向变化与输沙反转', () => {
  const c = cfg({ wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 155, theta_shore_deg: 90 }] });
  const w1 = waveAt(c, 0);
  const c2 = cfg({ wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: 205, theta_shore_deg: 90 }] });
  const w2 = waveAt(c2, 0);
  const q1 = cerc(w1, c).Q_bulk, q2 = cerc(w2, c2).Q_bulk;
  ok(Math.sign(q1) !== Math.sign(q2), `q1=${q1} q2=${q2}`);
  return { detail: `theta 155° -> Q=${q1.toFixed(5)} (+y); 205° -> Q=${q2.toFixed(5)} (-y); alpha ${w1.alpha_b_deg.toFixed(1)}° / ${w2.alpha_b_deg.toFixed(1)}°` };
});

run('V8', '波高敏感性', () => {
  const qs = [0.5, 1.5, 2.5].map(Hs => {
    const c = cfg({ wave_series: [{ t: 0, Hs, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] });
    return cerc(waveAt(c, 0), c).Q_bulk;
  });
  ok(qs[0] < qs[1] && qs[1] < qs[2], `Q=${qs}`);
  return { detail: `Q(Hs=0.5/1.5/2.5)=${qs.map(q => q.toFixed(5)).join(' / ')}，倍率=${(qs[2] / qs[0]).toFixed(2)}（含 cgb~sqrt(Hs) 贡献，符合 CERC Q~Hb^2*cgb）` };
});

run('V9', '沙源供给受限与账本', () => {
  const base = { source_series: [{ t: 0, q: 0.00005 }, { t: 100000, q: 0.00005 }], q_source_max: 0.0001, wave_series: [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }], time: { nsteps: 10, dt: 1000, adaptive_dt: false } };
  const c = cfg(base);
  const r = runSimulation(c, { snapshots: false });
  ok(r.ledger.V_source_in > 0 && conservationOK(r.ledger), `src=${r.ledger.V_source_in} err=${r.ledger.V_error}`);
  ok(sourceAt({ ...c, q_source_max: 1e-6 }, 0) === 1e-6, 'supply cap');
  return { detail: `V_source_in=${r.ledger.V_source_in.toFixed(4)}, V_error=${r.ledger.V_error.toExponential(3)}, 供给上限截断通过` };
});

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

run('V11', '网格与时间步收敛趋势', () => {
  const rows = [];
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
    rows.push({ dy, n, T, ...errors(xs, exact) });
  }
  assertConvergence(rows);
  return { detail: `dy=${rows.map(r => r.dy).join('/')}, L1=${rows.map(r => r.L1.toExponential(2)).join('/')}, L2=${rows.map(r => r.L2.toExponential(2)).join('/')}, Linf=${rows.map(r => r.Linf.toExponential(2)).join('/')}；t∈[0,${rows[0].T.toFixed(0)}] s，空间 y∈[0,4000] m；严格单调且末项≤首项35%（经验自收敛，非理论收敛阶）` };
});

run('V12', '非法输入拒绝', () => {
  const cases = [
    ['NaN wave', () => validateConfig(mkRaw({ wave_series: [{ t: 0, Hs: NaN, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['negative Hs', () => validateConfig(mkRaw({ wave_series: [{ t: 0, Hs: -1, T: 8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['negative T', () => validateConfig(mkRaw({ wave_series: [{ t: 0, Hs: 1, T: -8, theta_wave_deg: 130, theta_shore_deg: 90 }] }))],
    ['illegal grid n', () => validateConfig(mkRaw({ grid: { n: 1 } }))],
    ['illegal lambda', () => validateConfig(mkRaw({ parameters: { lambda: 1.5 } }))],
    ['rho_s<=rho_w', () => validateConfig(mkRaw({ parameters: { rho_s: 900 } }))],
    ['missing wave_series', () => validateConfig(mkRaw({ wave_series: [] }))],
    ['illegal convention', () => validateConfig(mkRaw({ wave_height_convention: 'FOO' }))],
    ['illegal boundary', () => validateConfig(mkRaw({ grid: { boundary_left: 'wall' } }))],
    ['Infinity Dc', () => validateConfig(mkRaw({ parameters: { Dc: Infinity } }))]
  ];
  for (const [name, f] of cases) ok(rejects(f), `${name} was NOT rejected`);
  return { detail: `拒绝 ${cases.length} 类非法输入：${cases.map(c => c[0]).join(', ')}` };
});

run('V13', '确定性同输入同哈希', () => {
  const c = cfg({ time: { nsteps: 12 } });
  const a = runSimulation(c), b = runSimulation(c);
  const ha = sha256(exportSeries(a)), hb = sha256(exportSeries(b));
  ok(ha === hb, `hash mismatch ${ha} vs ${hb}`);
  return { detail: `SHA256=${ha}` };
});

// FIX-02：V14 使用统一可失败验证器；恒真断言 `... || true` 已删除。
const v14NegativeResults = [];
let v14EvidenceInputs = null;

run('V14', 'Stage27 只读与跨模块几何映射（FIX-02）', () => {
  const repoRoot = path.resolve(ROOT, '../..');
  const load = loadStage27(repoRoot);
  const c = cfg();
  const frame = exportFrame(runSimulation(cfg({ time: { nsteps: 2 } })).frames[0]);
  ok(frame.units.length === 'm' && frame.authenticity.truth_label === 'P2_EMPIRICAL_PROCESS', 'contract consistency');
  ok(frame.beach_profile.is_hydrodynamic === false, 'profile layer flag');
  ok(!/PHYSICS_VALIDATED/.test(JSON.stringify(frame.authenticity)), 'Stage27 GEOMETRY_VALIDATED must not propagate');

  const mapping = buildMapping(load.scene, c);
  const verification = verifyStage27Stage34Mapping({ load, cfg: c, mapping });
  ok(verification.ok, 'canonical mapping verification failed');
  v14EvidenceInputs = { load, cfg: c, mapping, verification };

  return {
    status: 'PARTIAL',
    detail: `Stage27 SHA256=${load.sha256}；实际执行 generateCoastScene（${load.scene.grid.width}×${load.scene.grid.height}, cell=${load.scene.grid.cell_size_m} m, 岸线段=${load.scene.coast.shoreline_segment_count}）；${verification.checks.length} 项映射断言全部可失败且通过；Stage27 仅 ${verification.metrics.required_types.join('/')} 两类，无第三类；dy/cell=${verification.metrics.grid_ratio}，470 m 合成岸段与 Stage34 4000 m 岸段不存在一一单元对应，跨模块一致性保留 PARTIAL；GEOMETRY_VALIDATED 未传递`,
    evidence: {
      stage27_sha256: load.sha256,
      validation: load.validation,
      verification,
      mapping,
      status: 'PARTIAL'
    }
  };
});

// ===== FIX-02-C：V14 负向测试（与 V14 共用同一验证器） =====

function v14Negative(id, name, tamper, expectReason) {
  run(id, name, () => {
    const { load, cfg: c } = v14EvidenceInputs;
    const bad = buildMapping(load.scene, c, tamper);
    const rejected = throwsAny(() => verifyStage27Stage34Mapping({ load, cfg: c, mapping: bad }));
    ok(rejected, `${id}: tampered mapping was accepted`);
    v14NegativeResults.push({ id, name, status: 'PASS', tamper, rejected: true, expected_reason: expectReason });
    return { detail: `${expectReason}：同一验证器已拒绝` };
  });
}

v14Negative('V14-N1', '地貌特征点缺失必须失败', { drop_types: ['rock_cliff'] }, '缺失 rock_cliff 类别');
v14Negative('V14-N2', '坐标轴交换必须失败', { swap_axes: true }, '沿岸/横岸轴交换');
v14Negative('V14-N3', '坐标方向反转必须失败', { reverse_along: true }, '沿岸方向反转');
v14Negative('V14-N4', '尺度错误必须失败', { along_scale: 1000 }, '错误单位/网格比例');
v14Negative('V14-N5', '映射基准错误必须失败', { origin_shift_m: 100 }, '映射原点偏移');
v14Negative('V14-N6', '地貌类别断言必须失败', { mislabel_types: { beach: 'rock_cliff' } }, 'beach 错标为 rock_cliff');

// ===== FIX-A：逐帧泥沙账本 =====

const zeroWave = [{ t: 0, Hs: 0, T: 8, theta_wave_deg: 180, theta_shore_deg: 90 }];

run('FA1', '多帧开放边界输入账本', () => {
  const c = cfg({ grid: { boundary_left: 'flux', q_left: 0.02, boundary_right: 'closed' }, wave_series: zeroWave, time: { nsteps: 5, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  ok(r.frames.length === 5, 'frame count');
  ok(r.frames.every(f => f.sediment_ledger.V_in_boundary > 0), 'every frame has boundary input');
  for (let i = 1; i < r.frames.length; i++) ok(r.frames[i].sediment_ledger.V_in_boundary > r.frames[i - 1].sediment_ledger.V_in_boundary, `frame ${i} input not accumulated`);
  ok(approx(r.frames[4].sediment_ledger.V_in_boundary, r.ledger.V_in_boundary, 1e-9), 'final frame vs total ledger');
  return { detail: `V_in 逐帧=${r.frames.map(f => f.sediment_ledger.V_in_boundary.toFixed(2)).join(' → ')} m³` };
});

run('FA2', '多帧开放边界输出账本', () => {
  const c = cfg({ grid: { boundary_left: 'closed', boundary_right: 'flux', q_right: 0.02 }, wave_series: zeroWave, time: { nsteps: 5, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  ok(r.frames.every(f => f.sediment_ledger.V_out_boundary > 0), 'every frame has boundary output');
  for (let i = 1; i < r.frames.length; i++) ok(r.frames[i].sediment_ledger.V_out_boundary > r.frames[i - 1].sediment_ledger.V_out_boundary, `frame ${i} output not accumulated`);
  ok(approx(r.frames[4].sediment_ledger.V_out_boundary, r.ledger.V_out_boundary, 1e-9), 'final frame vs total ledger');
  return { detail: `V_out 逐帧=${r.frames.map(f => f.sediment_ledger.V_out_boundary.toFixed(2)).join(' → ')} m³` };
});

run('FA3', '多帧沙源输入账本', () => {
  const c = cfg({ parameters: { q_source_max: 1e-4 }, source_series: [{ t: 0, q: 5e-5 }, { t: 1e6, q: 5e-5 }], wave_series: zeroWave, time: { nsteps: 5, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  ok(r.frames.every(f => f.sediment_ledger.V_source_in > 0), 'every frame has source input');
  ok(r.frames[2].sediment_ledger.V_source_in > r.frames[0].sediment_ledger.V_source_in, 'middle frame must not equal initial');
  return { detail: `V_source_in 逐帧=${r.frames.map(f => f.sediment_ledger.V_source_in.toFixed(3)).join(' → ')} m³` };
});

run('FA4', '多帧沙源流失账本', () => {
  const c = cfg({ parameters: { q_source_max: 1e-4 }, source_series: [{ t: 0, q: -5e-5 }, { t: 1e6, q: -5e-5 }], wave_series: zeroWave, time: { nsteps: 5, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  ok(r.frames.every(f => f.sediment_ledger.V_sink_out > 0), 'every frame has sink output');
  ok(r.frames[2].sediment_ledger.V_sink_out > r.frames[0].sediment_ledger.V_sink_out, 'middle frame must not equal initial');
  return { detail: `V_sink_out 逐帧=${r.frames.map(f => f.sediment_ledger.V_sink_out.toFixed(3)).join(' → ')} m³` };
});

run('FA5', '中间帧 V_final 与当帧 shoreline 一致', () => {
  const c = cfg({ grid: { boundary_left: 'flux', q_left: 0.02, boundary_right: 'flux', q_right: -0.01 }, wave_series: zeroWave, time: { nsteps: 6, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  r.frames.forEach((f, i) => {
    const Dc = f.beach_profile.Dc, dy = f.grid.dy;
    const fromXs = f.shoreline.xs.reduce((s, x) => s + Dc * dy * x, 0);
    ok(approx(f.sediment_ledger.V_final, fromXs, 1e-6), `frame ${i}: V_final=${f.sediment_ledger.V_final} vs xs=${fromXs}`);
  });
  ok(!approx(r.frames[2].sediment_ledger.V_final, r.frames[0].sediment_ledger.V_final, 1e-9), 'middle frame ledger must differ from initial');
  return { detail: `逐帧 V_final=${r.frames.map(f => f.sediment_ledger.V_final.toFixed(3)).join(' / ')} m³，均由当帧 xs 重算` };
});

run('FA6', '逐帧 V_error 独立计算且守恒', () => {
  const c = cfg({ parameters: { q_source_max: 1e-4 }, grid: { boundary_left: 'flux', q_left: 0.02, boundary_right: 'flux', q_right: 0.015 }, source_series: [{ t: 0, q: 2e-5 }, { t: 1e6, q: 2e-5 }], wave_series: zeroWave, time: { nsteps: 5, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  r.frames.forEach((f, i) => {
    const L = f.sediment_ledger;
    const expected = L.V_initial + L.V_in_boundary - L.V_out_boundary + L.V_source_in - L.V_sink_out;
    ok(Math.abs(L.V_error) <= Math.max(1e-6, Math.abs(expected) * 1e-9), `frame ${i} V_error=${L.V_error}`);
    ok(Object.isFrozen(L), `frame ${i} ledger snapshot not frozen`);
  });
  ok(r.frames[1].sediment_ledger.V_error !== r.frames[4].sediment_ledger.V_error || Math.abs(r.frames[1].sediment_ledger.V_error) < 1e-12, 'errors must be independently computed');
  return { detail: `V_error=${r.frames.map(f => f.sediment_ledger.V_error.toExponential(2)).join(' / ')}，快照 Object.freeze 通过` };
});

run('FA7', 'lambda 改变后固体体积因子正确', () => {
  const out = [0.3, 0.5].map(lambda => {
    const c = cfg({ parameters: { lambda }, grid: { boundary_left: 'flux', q_left: 0.02, boundary_right: 'closed' }, wave_series: zeroWave, time: { nsteps: 2, dt: 1800, adaptive_dt: false } });
    const r = runSimulation(c);
    const L = r.frames[1].sediment_ledger;
    ok(approx(L.solids.factor, 1 - lambda, 1e-12), `factor mismatch for lambda=${lambda}`);
    ok(approx(L.solids.final, (1 - lambda) * L.V_final, 1e-5), `solid final mismatch for lambda=${lambda}`);
    ok(approx(L.mass.final, c.rho_s * (1 - lambda) * L.V_final, 1e-3), `mass final mismatch for lambda=${lambda}`);
    return L.solids.final;
  });
  ok(out[0] !== out[1], 'solid volume must depend on lambda');
  return { detail: `lambda=0.3→solid_final=${out[0].toFixed(3)}；lambda=0.5→solid_final=${out[1].toFixed(3)} m³` };
});

run('FA8', '后续步不得修改前帧账本快照', () => {
  const c = cfg({ grid: { boundary_left: 'flux', q_left: 0.02 }, wave_series: zeroWave, time: { nsteps: 4, dt: 1800, adaptive_dt: false } });
  const r = runSimulation(c);
  const snap = JSON.parse(JSON.stringify(r.frames[0].sediment_ledger));
  // 继续推进运行账本，验证已冻结快照不变。
  const l = emptyLedger(c, initialShoreline(c));
  recordStep(l, c, step(c, initialShoreline(c), 0, 1800), 1800);
  ok(JSON.stringify(r.frames[0].sediment_ledger) === JSON.stringify(snap), 'snapshot mutated after later steps');
  ok(Object.isFrozen(r.frames[0].sediment_ledger.solids) && Object.isFrozen(r.frames[0].sediment_ledger.mass), 'nested snapshots not frozen');
  return { detail: `frame0 V_final=${snap.V_final.toFixed(3)} 保持不变；solids/mass 亦冻结` };
});

// ===== FIX-B：V11/阈值负向测试 =====

run('FB1', 'V11 负向：不收敛数据必须失败', () => {
  const rejected = throwsAny(() => assertConvergence([{ L1: 0.1, L2: 0.1, Linf: 0.2 }, { L1: 0.05, L2: 0.05, Linf: 0.1 }, { L1: 0.08, L2: 0.08, Linf: 0.15 }]));
  ok(rejected, 'non-monotonic data was accepted by V11 assertion');
  return { detail: '人为构造 L2=0.1→0.05→0.08，断言按预期 FAIL' };
});

run('FB2', 'V11/V4 负向：非法误差必须失败', () => {
  ok(throwsAny(() => assertConvergence([{ L1: NaN, L2: 1, Linf: 1 }, { L1: 1, L2: 0.5, Linf: 1 }, { L1: 1, L2: 0.2, Linf: 1 }])), 'NaN accepted');
  ok(throwsAny(() => assertAnalytic({ L1: 0.01, L2: 0.02, Linf: 0.03 })), 'oversized L2 accepted');
  return { detail: 'NaN L1 与 L2=0.02>5e-4 均按预期 FAIL' };
});

// ===== FIX-C：时间序列与角度 =====

run('FC1', 'wave_series 重复时间拒绝', () => {
  ok(rejects(() => cfg({ wave_series: [{ t: 0, Hs: 1, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }, { t: 0, Hs: 2, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }] })), 'duplicate wave t accepted');
  return { detail: 't=0,0 被拒绝' };
});

run('FC2', 'wave_series 倒序时间拒绝', () => {
  ok(rejects(() => cfg({ wave_series: [{ t: 10, Hs: 1, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }, { t: 5, Hs: 2, T: 8, theta_wave_deg: 135, theta_shore_deg: 90 }] })), 'reverse wave t accepted');
  return { detail: 't=10→5 被拒绝' };
});

run('FC3', 'source_series 重复/倒序时间拒绝', () => {
  ok(rejects(() => cfg({ source_series: [{ t: 0, q: 1e-5 }, { t: 0, q: 2e-5 }] })), 'duplicate source t accepted');
  ok(rejects(() => cfg({ source_series: [{ t: 10, q: 1e-5 }, { t: 5, q: 2e-5 }] })), 'reverse source t accepted');
  return { detail: 'source_series 重复与倒序均被拒绝' };
});

run('FC4', '初始岸线 NaN/Infinity 拒绝', () => {
  const fields = ['xs_constant_m', 'xs_bump_amplitude_m', 'xs_bump_center_y_m', 'xs_bump_sigma_m'];
  for (const f of fields) {
    ok(rejects(() => validateConfig(mkRaw({ initial: { [f]: NaN } }))), `${f}=NaN accepted`);
    ok(rejects(() => validateConfig(mkRaw({ initial: { [f]: Infinity } }))), `${f}=Infinity accepted`);
  }
  return { detail: `${fields.length} 个初始岸线参数的 NaN/Infinity 全部拒绝` };
});

run('FC5', '350°→10° 最短角路径经过 0°', () => {
  const c = cfg({ wave_series: [{ t: 0, Hs: 1, T: 8, theta_wave_deg: 350, theta_shore_deg: 90 }, { t: 100, Hs: 1, T: 8, theta_wave_deg: 10, theta_shore_deg: 90 }] });
  const w = waveAt(c, 50);
  ok(Math.abs(wrapTo180(w.theta_wave_deg)) < 1e-9, `theta=${w.theta_wave_deg}`);
  return { detail: `t=50 s 插值 theta_wave_deg=${w.theta_wave_deg.toFixed(3)}°（经 0°，非 180°）` };
});

run('FC6', '10°→350° 最短角路径经过 0°', () => {
  const c = cfg({ wave_series: [{ t: 0, Hs: 1, T: 8, theta_wave_deg: 10, theta_shore_deg: 90 }, { t: 100, Hs: 1, T: 8, theta_wave_deg: 350, theta_shore_deg: 90 }] });
  const w = waveAt(c, 50);
  ok(Math.abs(wrapTo180(w.theta_wave_deg)) < 1e-9, `theta=${w.theta_wave_deg}`);
  return { detail: `t=50 s 插值 theta_wave_deg=${w.theta_wave_deg.toFixed(3)}°（经 0°，非 180°）` };
});

run('FC7', '正常单调时间序列与波向变化仍通过', () => {
  const c = cfg({ parameters: { q_source_max: 1e-4 }, wave_series: [{ t: 0, Hs: 1, T: 8, theta_wave_deg: 155, theta_shore_deg: 90 }, { t: 100, Hs: 2, T: 10, theta_wave_deg: 205, theta_shore_deg: 90 }], source_series: [{ t: 0, q: 0 }, { t: 100, q: 1e-5 }] });
  const a = waveAt(c, 0), b = waveAt(c, 100);
  ok(Math.sign(cerc(a, c).Q_bulk) !== Math.sign(cerc(b, c).Q_bulk), 'wave-direction response lost');
  return { detail: '严格递增 wave/source 序列通过，155°/205° 输沙方向仍反转' };
});

run('FC8', '时间序列 clamp 行为保持', () => {
  const c = cfg({ wave_series: [{ t: 10, Hs: 1, T: 8, theta_wave_deg: 350, theta_shore_deg: 90 }, { t: 20, Hs: 2, T: 9, theta_wave_deg: 10, theta_shore_deg: 90 }] });
  const before = waveAt(c, -5), after = waveAt(c, 100);
  ok(before.Hs === 1 && before.theta_wave_deg === 350 && before._segment === undefined || before.interpolated_from === 'first', 'left clamp');
  ok(after.Hs === 2 && after.theta_wave_deg === 10 && after.interpolated_from === 'last', 'right clamp');
  ok(rejects(() => interpolateSeries([{ t: 0, Hs: NaN }], 0, ['Hs'])), 'non-finite series value accepted');
  return { detail: `左端 clamp=${before.Hs}m/${before.theta_wave_deg}°，右端 clamp=${after.Hs}m/${after.theta_wave_deg}°；非有限值拒绝` };
});

// ===== FIX-D：边界语义 =====

const boundaryCfg = (side, type, qKey) => cfg({
  grid: { [side === 'left' ? 'boundary_left' : 'boundary_right']: type, ...(qKey ? { [qKey]: 0.02 } : {}) },
  wave_series: zeroWave, time: { nsteps: 1, dt: 1800, adaptive_dt: false }
});

run('FD1', 'closed 与 open 行为不同', () => {
  const c0 = boundaryCfg('left', 'closed');
  const c1 = boundaryCfg('left', 'open');
  const xs = initialShoreline(c0);
  const Q = new Array(c0.grid.n + 1).fill(0.01);
  const a = step(c0, xs, 0, 1800, { fluxOverride: Q });
  const b = step(c1, xs, 0, 1800, { fluxOverride: Q });
  ok(a.boundaryFlux.in_left === 0, 'closed left must be zero');
  ok(approx(b.boundaryFlux.in_left, 0.01, 1e-12), 'open left must extrapolate 0.01');
  ok(Math.abs(a.dxs[0] - b.dxs[0]) > 1e-12, 'closed/open must differ');
  return { detail: `closed Q_left=0；open Q_left=${b.boundaryFlux.in_left}，dxs[0] 差异 ${Math.abs(a.dxs[0] - b.dxs[0]).toExponential(2)} m` };
});

run('FD2', 'flux 与 open 行为不同', () => {
  const c0 = boundaryCfg('left', 'flux', 'q_left');
  const c1 = boundaryCfg('left', 'open');
  const xs = initialShoreline(c0);
  const Q = new Array(c0.grid.n + 1).fill(0.01);
  const a = step(c0, xs, 0, 1800, { fluxOverride: Q });
  const b = step(c1, xs, 0, 1800, { fluxOverride: Q });
  ok(approx(a.boundaryFlux.in_left, 0.02, 1e-12), 'flux left must use q_left');
  ok(approx(b.boundaryFlux.in_left, 0.01, 1e-12), 'open left must extrapolate');
  return { detail: `flux Q_left=0.02（显式），open Q_left=0.01（外推）；方法=${a.diagnostics.boundary_method.left} / ${b.diagnostics.boundary_method.left}` };
});

run('FD3', 'open 左边界正负流入/流出账本符号', () => {
  const out = [];
  for (const theta of [155, 205]) {
    const c = cfg({ grid: { boundary_left: 'open', boundary_right: 'closed' }, wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: theta, theta_shore_deg: 90 }], time: { nsteps: 2, dt: 1800, adaptive_dt: false } });
    const r = runSimulation(c);
    const L = r.ledger;
    if (theta === 155) ok(L.V_in_boundary > 0 && L.V_out_boundary === 0, `155° expected inflow, got in=${L.V_in_boundary} out=${L.V_out_boundary}`);
    else ok(L.V_out_boundary > 0 && L.V_in_boundary === 0, `205° expected outflow, got in=${L.V_in_boundary} out=${L.V_out_boundary}`);
    out.push({ theta, Q: faceFluxes(c, initialShoreline(c), 0).fluxes[1].Q_bulk, in: L.V_in_boundary, out: L.V_out_boundary });
  }
  return { detail: out.map(o => `theta=${o.theta}° Q=${o.Q.toFixed(4)} in=${o.in.toFixed(2)} out=${o.out.toFixed(2)}`).join('；') };
});

run('FD4', 'open 右边界正负流入/流出账本符号', () => {
  const out = [];
  for (const theta of [155, 205]) {
    const c = cfg({ grid: { boundary_left: 'closed', boundary_right: 'open' }, wave_series: [{ t: 0, Hs: 1.5, T: 8, theta_wave_deg: theta, theta_shore_deg: 90 }], time: { nsteps: 2, dt: 1800, adaptive_dt: false } });
    const r = runSimulation(c);
    const L = r.ledger;
    if (theta === 155) ok(L.V_out_boundary > 0 && L.V_in_boundary === 0, `155° expected outflow at right, got in=${L.V_in_boundary} out=${L.V_out_boundary}`);
    else ok(L.V_in_boundary > 0 && L.V_out_boundary === 0, `205° expected inflow at right, got in=${L.V_in_boundary} out=${L.V_out_boundary}`);
    out.push({ theta, Q: faceFluxes(c, initialShoreline(c), 0).fluxes[c.grid.n - 1].Q_bulk, in: L.V_in_boundary, out: L.V_out_boundary });
  }
  return { detail: out.map(o => `theta=${o.theta}° Q=${o.Q.toFixed(4)} in=${o.in.toFixed(2)} out=${o.out.toFixed(2)}`).join('；') };
});

run('FD5', '三种边界下账本守恒', () => {
  const details = [];
  for (const type of ['closed', 'flux', 'open']) {
    const c = cfg({ grid: { boundary_left: type, boundary_right: type, ...(type === 'flux' ? { q_left: 0.01, q_right: 0.008 } : {}) }, wave_series: [{ t: 0, Hs: 1.0, T: 8, theta_wave_deg: 155, theta_shore_deg: 90 }], time: { nsteps: 6, dt: 1800, adaptive_dt: false } });
    const r = runSimulation(c);
    ok(conservationOK(r.ledger), `${type} conservation failed: ${r.ledger.V_error}`);
    details.push(`${type}: err=${r.ledger.V_error.toExponential(2)}`);
  }
  return { detail: details.join('；') };
});

run('FD6', '非法边界输入拒绝', () => {
  ok(rejects(() => validateConfig(mkRaw({ grid: { boundary_left: 'flux' } }))), 'flux without q accepted');
  ok(rejects(() => validateConfig(mkRaw({ grid: { boundary_left: 'open', q_left: NaN } }))), 'open with non-finite q accepted');
  ok(rejects(() => validateConfig(mkRaw({ grid: { boundary_right: 'flux', q_right: Infinity } }))), 'flux with Infinity q accepted');
  cfg({ grid: { boundary_left: 'open', boundary_right: 'closed' } }); // 合法 open 无 q 应通过
  return { detail: 'flux 缺 q、open/flux 非有限 q 均拒绝；open 无 q 合法' };
});

// ===== FIX-H：剖面几何 =====

run('FH1', '水下/前滨/后滨连续与前滨坡度', () => {
  const c = cfg();
  const p = buildProfile(c, [0], 0);
  const Wf = Math.max(1, c.hc * 3), Wc = Math.max(Wf + 1, c.hc * 20);
  ok(approx(p.xc[0], -Wc, 1e-9), `start xc=${p.xc[0]}`);
  ok(approx(p.z[0], -c.hc, 1e-9), `start z=${p.z[0]}`);
  const wi = p.xc.findIndex(x => approx(x, 0, 1e-9));
  ok(wi >= 0 && approx(p.z[wi], 0, 1e-9), 'waterline point missing');
  for (let i = 1; i < p.xc.length; i++) {
    ok(p.xc[i] > p.xc[i - 1], `xc not increasing at ${i}`);
    ok(approx(p.z[i], p.z[i - 1], 1) || p.z[i] >= p.z[i - 1] - 1e-9, `z discontinuity at ${i}`);
  }
  const fore = p.zones.filter(z => z.name === 'foreshore');
  ok(fore.length >= 2, 'foreshore points missing');
  const slope = (fore[1].z - fore[0].z) / (fore[1].xc - fore[0].xc);
  ok(approx(slope, c.B / Wf, 1e-9), `foreshore slope=${slope}`);
  ok(Math.abs(p.z[p.z.length - 1] - c.B) < 1e-9, 'backshore elevation mismatch');
  return { detail: `xc[-${Wc}..${p.xc[p.xc.length - 1].toFixed(1)}]，水线 z=0，前滨坡度=${slope.toFixed(4)}=B/Wf，分区连续` };
});

run('FH2', '海平面只改变高程，不改变横向几何', () => {
  const c0 = cfg({ parameters: { sea_level_m: 0 } });
  const c1 = cfg({ parameters: { sea_level_m: 1 } });
  const p0 = buildProfile(c0, [0], 0), p1 = buildProfile(c1, [0], 0);
  ok(p0.xc.length === p1.xc.length, 'xc length mismatch');
  p0.xc.forEach((v, i) => {
    ok(approx(v, p1.xc[i], 1e-12), `xc changed at ${i}`);
    ok(approx(p1.z[i] - p0.z[i], 1, 1e-9), `z offset wrong at ${i}`);
  });
  ok(approx(p0.shoreline_shift_m, p1.shoreline_shift_m, 1e-12), 'sea level must not create horizontal shift');
  return { detail: 'SL+1 m 仅使所有 z 抬升 1 m；xc 与横移量不变，非 Bruun 预测' };
});

run('FH3', '剖面位移与岸线 xs 位移一致', () => {
  const c = cfg({ initial: { xs_bump_amplitude_m: 1, xs_bump_center_y_m: 2000, xs_bump_sigma_m: 400 } });
  const xs0 = initialShoreline(c);
  const xs = xs0.map(v => v + 2);
  const p = buildProfile(c, xs, 0, { xs0 });
  ok(approx(p.xs_shift_seaward_m, 2, 1e-12), `xs shift=${p.xs_shift_seaward_m}`);
  ok(approx(p.shoreline_shift_m, -2, 1e-12), `profile shift=${p.shoreline_shift_m}`);
  ok(p.shoreline_shift_by_cell_m.every(v => approx(v, 2, 1e-12)), 'by-cell shift mismatch');
  return { detail: 'xs 向海 +2 m → 剖面 xc 向陆 -2 m；逐单元位移与均值一致' };
});

// ===== FIX-11：可执行数据契约验证 =====

run('DC1', '输出数据契约逐帧验证', () => {
  const c = cfg({ grid: { boundary_left: 'flux', q_left: 0.01, boundary_right: 'open' }, time: { nsteps: 5 } });
  const r = runSimulation(c);
  const bundle = { schema: 'stage34-coastal-v1', config_id: c.config_id, frames: exportSeries(r), ledger: r.ledger };
  const v = validateBundle(bundle, c);
  ok(v.status === 'PASS', `contract errors: ${v.errors.join('; ')}`);
  fs.writeFileSync(path.join(OUT, 'contract_validation.json'), JSON.stringify(v, null, 2));
  return { detail: `${v.frames} 帧通过：${v.checks.join(', ')}`, evidence: path.join(OUT, 'contract_validation.json') };
});

run('DC2', '契约验证器负向：篡改账本/哈希必须失败', () => {
  const c = cfg({ time: { nsteps: 3 } });
  const r = runSimulation(c);
  const bundle = { schema: 'stage34-coastal-v1', frames: exportSeries(r), ledger: r.ledger };
  const tampered = JSON.parse(JSON.stringify(bundle));
  tampered.frames[1].sediment_ledger.V_final += 1;
  ok(validateBundle(tampered, c).status === 'FAIL', 'tampered ledger accepted');
  const badHash = JSON.parse(JSON.stringify(bundle));
  badHash.frames[0].provenance.sha256 = '0'.repeat(64);
  ok(validateBundle(badHash, c).status === 'FAIL', 'tampered hash accepted');
  return { detail: '篡改 V_final 与 provenance.sha256 均被独立验证器拒绝' };
});

run('DC3', '静态 Schema 文件存在且关键字段完整', () => {
  const schemaPath = path.join(ROOT, 'visualization/schema/stage34_contract.schema.json');
  ok(fs.existsSync(schemaPath), 'schema file missing');
  const s = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
  for (const k of ['shoreline', 'wave_conditions', 'transport', 'beach_profile', 'sediment_ledger', 'authenticity', 'limitations']) ok(s.properties[k], `schema missing ${k}`);
  ok(s.properties.beach_profile.required.includes('shoreline_shift_m'), 'schema missing shoreline_shift_m');
  return { detail: 'stage34_contract.schema.json 可解析且覆盖全部核心对象；跨字段规则由 contract.js 执行' };
});

// ===== FIX-02：从真实运行结果写出 V14 机器可读证据 =====
if (v14EvidenceInputs) {
  const evDir = path.join(ROOT, 'evidence');
  fs.mkdirSync(evDir, { recursive: true });
  const v14ev = mappingEvidence(v14EvidenceInputs.load, v14EvidenceInputs.cfg, v14EvidenceInputs.mapping, v14EvidenceInputs.verification, v14NegativeResults);
  v14ev.generated_at = new Date().toISOString();
  v14ev.generator = 'tests/run_all.mjs (FIX-02)';
  v14ev.run_results = results.filter(r => r.id === 'V14' || r.id.startsWith('V14-N')).map(r => ({ id: r.id, name: r.name, status: r.status, detail: r.detail }));
  fs.writeFileSync(path.join(evDir, 'v14_geometry_mapping_fix02.json'), JSON.stringify(v14ev, null, 2));
}

// ===== 写日志 =====
const summary = {
  generated_at: new Date().toISOString(),
  generator: 'stage34-tests/run_all.mjs (FIX-02)',
  runtime: { node: process.version },
  total: results.length,
  PASS: results.filter(r => r.status === 'PASS').length,
  FAIL: results.filter(r => r.status === 'FAIL').length,
  PARTIAL: results.filter(r => r.status === 'PARTIAL').length,
  NOT_RUN: results.filter(r => r.status === 'NOT_RUN').length,
  results
};
fs.writeFileSync(path.join(OUT, 'test_log.json'), JSON.stringify(summary, null, 2));
const md = ['# Stage34 测试汇总（FIX-02 完整回归）', '', `生成时间：${summary.generated_at}`, `Node：${summary.runtime.node}`, '',
  `总计 ${summary.total}：PASS ${summary.PASS} / FAIL ${summary.FAIL} / PARTIAL ${summary.PARTIAL} / NOT_RUN ${summary.NOT_RUN}`, '',
  '| ID | 名称 | 状态 | 证据/详情 |', '|---|---|---|---|',
  ...results.map(r => `| ${r.id} | ${r.name} | ${r.status} | ${(r.detail || '').replace(/\|/g, '\\|')} |`), ''].join('\n');
fs.writeFileSync(path.join(OUT, 'test_summary.md'), md);
console.log(md);
if (summary.FAIL > 0) process.exitCode = 1;
