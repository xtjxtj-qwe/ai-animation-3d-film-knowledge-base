// 统一仿真驱动 + 数据导出器：组合 M1-M5，输出符合 stage34-coastal-v1 契约的帧序列。
import { faceFluxes } from './transport/cerc.js';
import { waveAt } from './wave/wave.js';
import { initialShoreline, sourceAt, step, buildDtSequence, stableDt } from './shoreline/one_line.js';
import { emptyLedger, recordStep, finalizeLedger, ledgerView } from './ledger/ledger.js';
import { buildProfile } from './beach/profile.js';
import { sha256 } from './validation/metrics.js';

const GEN_VERSION = '0.1.0';

export function runSimulation(cfg, opts = {}) {
  const xs0 = initialShoreline(cfg);
  const ledger = emptyLedger(cfg, xs0);
  const dts = opts.dtSequence || buildDtSequence(cfg);
  let xs = xs0.slice();
  let t = cfg.t0;
  let cumVol = 0, cumMass = 0;
  const frames = [];

  for (let k = 0; k < dts.length; k++) {
    const dt = dts[k];
    const sr = step(cfg, xs, t, dt);
    if (opts.recordLedger !== false) recordStep(ledger, cfg, sr, dt);
    xs = sr.xs;
    // 累计输沙（以域内面通量的体积加权，取中位面近似代表性累计量）
    const mid = sr.fluxes[Math.floor(sr.fluxes.length / 2)].Q_bulk;
    cumVol += mid * dt;
    cumMass += cfg.rho_s * (1 - cfg.lambda) * mid * dt;
    t += dt;

    if (opts.snapshots !== false || k === dts.length - 1 || (opts.every && (k + 1) % opts.every === 0)) {
      frames.push(makeFrame(cfg, { xs, xs0, xsDelta: sr.dxs, sr, t, dt, k, cumVol, cumMass, ledger, dts }));
    }
  }

  finalizeLedger(ledger, cfg, xs);
  // 更新最后一帧的账本为终值（非复制中间账本）。
  if (frames.length) {
    frames[frames.length - 1] = makeFrame(cfg, {
      xs, xs0, xsDelta: frames[frames.length - 1].shoreline.dxs,
      sr: { fluxes: frames[frames.length - 1]._fluxes, boundaryFlux: { in_left: frames[frames.length - 1]._bf.in_left, out_right: frames[frames.length - 1]._bf.out_right }, qSource: frames[frames.length - 1]._qSource, dV: frames[frames.length - 1]._dV },
      t, dt: dts[dts.length - 1], k: dts.length - 1, cumVol, cumMass, ledger, dts, final: true
    });
  }

  return { schema: 'stage34-coastal-v1', config_id: cfg.config_id || 'stage34', frames, xs_initial: xs0, xs_final: xs, ledger: ledgerView(ledger), dts };
}

function makeFrame(cfg, ctx) {
  const { xs, xs0, xsDelta, sr, t, dt, k, cumVol, cumMass, ledger } = ctx;
  const ws = waveAt(cfg, t - dt); // 本步所用波浪状态（步首）
  const qbulk = sr.fluxes.map(f => f.Q_bulk);
  const qsolid = qbulk.map(q => (1 - cfg.lambda) * q);
  const mdot = qbulk.map(q => cfg.rho_s * (1 - cfg.lambda) * q);
  const erosion = xsDelta.map(d => Math.max(-d, 0));
  const deposition = xsDelta.map(d => Math.max(d, 0));
  const profile = buildProfile(cfg, xs, t);
  const frame = {
    schema: 'stage34-coastal-v1',
    units: { length: 'm', time: 's', volume: 'm^3', mass: 'kg', angle: 'deg+rad', transport_bulk: 'm^3/s', transport_solid: 'm^3/s', mass_rate: 'kg/s', density: 'kg/m^3' },
    time: { t0: cfg.t0, dt, t, frame: k },
    grid: { n: cfg.grid.n, y0: cfg.grid.y0, dy: cfg.grid.dy, boundary_left: cfg.grid.boundary_left, boundary_right: cfg.grid.boundary_right, q_left: cfg.grid.q_left, q_right: cfg.grid.q_right },
    shoreline: { xs: xs.slice(), xs_initial: xs0.slice(), erosion, deposition, dxs: xsDelta.slice() },
    wave_conditions: {
      Hs: ws.Hs, T: ws.T, theta_wave_deg: ws.theta_wave_deg, theta_wave_rad: ws.theta_wave_rad,
      theta_shore_deg: ws.theta_shore_deg, alpha_b_deg: ws.alpha_b_deg, alpha_b_rad: ws.alpha_b_rad,
      Hb: ws.Hb, cgb: ws.cgb, wave_height_convention: ws.wave_height_convention,
      source: ws.source, authenticity: ws.authenticity, interpolated_from: ws.interpolated_from
    },
    transport: {
      Q_bulk: qbulk, Q_solid: qsolid, m_dot: mdot, sign: qbulk.map(Math.sign),
      cumulative_volume_m3: cumVol, cumulative_mass_kg: cumMass, K: cfg.K,
      parameters: { rho_w: cfg.rho_w, rho_s: cfg.rho_s, lambda: cfg.lambda, g: cfg.g, gamma_b: cfg.gamma_b },
      applicability: 'sandy coast, long-term average wave climate; P2 empirical, not engineering-validated',
      provenance: 'USACE/CERC SPM 1984 (R-16); Pelnard-Considere 1956 (R-17); Larson et al. 1997 (R-18)'
    },
    beach_profile: profile,
    sediment_ledger: ledgerView(ledger),
    sources: cfg.sources,
    provenance: { generator: 'stage34-core', version: GEN_VERSION, generated_at: new Date(0).toISOString(), sha256: '' },
    authenticity: { truth_label: 'P2_EMPIRICAL_PROCESS', calibrated: false, wave_source: cfg.authenticity.wave_source, stage27_geometry_label: 'GEOMETRY_VALIDATED (static geometry reference only, not propagated)' },
    limitations: cfg.limitations
  };
  // 内部字段供末帧账本刷新（导出前剔除）。
  frame._fluxes = sr.fluxes; frame._bf = sr.boundaryFlux; frame._qSource = sr.qSource; frame._dV = sr.dV;
  const clean = stripInternal(frame);
  clean.provenance.sha256 = sha256(clean);
  // 内部数据从返回帧保留（供刷新用），但导出时使用 clean。
  frame.__clean = clean;
  return frame;
}

export function exportFrame(frame) { return frame.__clean || stripInternal(frame); }
function stripInternal(f) {
  const o = {};
  for (const [k, v] of Object.entries(f)) if (!k.startsWith('_') && k !== '__clean') o[k] = v;
  return o;
}

export function exportSeries(result) {
  return result.frames.map(f => exportFrame(f));
}
