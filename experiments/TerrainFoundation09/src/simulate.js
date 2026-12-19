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
      // FIX-A：每个输出帧在生成时即固化该时刻的账本快照，随后不再被覆盖。
      frames.push(makeFrame(cfg, { xs, xs0, xsDelta: sr.dxs, sr, t, dt, k, cumVol, cumMass, ledger, dts }));
    }
  }

  finalizeLedger(ledger, cfg, xs); // 仅同步运行账本的终值字段，不回写任何已生成帧。

  return { schema: 'stage34-coastal-v1', config_id: cfg.config_id || 'stage34', frames, xs_initial: xs0, xs_final: xs, ledger: ledgerView(ledger, xs), dts };
}

function makeFrame(cfg, ctx) {
  const { xs, xs0, xsDelta, sr, t, dt, k, cumVol, cumMass, ledger } = ctx;
  const ws = waveAt(cfg, t - dt); // 本步所用波浪状态（步首）
  const qbulk = sr.fluxes.map(f => f.Q_bulk);
  const qsolid = qbulk.map(q => (1 - cfg.lambda) * q);
  const mdot = qbulk.map(q => cfg.rho_s * (1 - cfg.lambda) * q);
  const erosion = xsDelta.map(d => Math.max(-d, 0));
  const deposition = xsDelta.map(d => Math.max(d, 0));
  // FIX-H：剖面为几何表达层，使用当前 xs 与初始 xs 的均值位移；不参与物理反馈。
  const profile = buildProfile(cfg, xs, t, { xs0 });
  const frame = {
    schema: 'stage34-coastal-v1',
    units: { length: 'm', time: 's', volume: 'm^3', mass: 'kg', angle: 'deg+rad', transport_bulk: 'm^3/s', transport_solid: 'm^3/s', mass_rate: 'kg/s', density: 'kg/m^3' },
    time: { t0: cfg.t0, dt, t, frame: k },
    grid: { n: cfg.grid.n, y0: cfg.grid.y0, dy: cfg.grid.dy, boundary_left: cfg.grid.boundary_left, boundary_right: cfg.grid.boundary_right, q_left: cfg.grid.q_left ?? null, q_right: cfg.grid.q_right ?? null, boundary_method: sr.diagnostics.boundary_method || null, source_q_m3s: sr.qSource },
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
    // FIX-A：按本帧 xs 实算，后续时间步无法修改该快照。
    sediment_ledger: ledgerView(ledger, xs),
    sources: cfg.sources,
    provenance: { generator: 'stage34-core', version: GEN_VERSION, generated_at: new Date(0).toISOString(), sha256: '' },
    authenticity: { truth_label: 'P2_EMPIRICAL_PROCESS', calibrated: false, wave_source: cfg.authenticity.wave_source, stage27_geometry_label: 'GEOMETRY_VALIDATED (static geometry reference only, not propagated)' },
    limitations: cfg.limitations
  };
  // FIX-A：帧生成后即终态；不再保留内部字段或执行末帧覆盖。
  frame.provenance.sha256 = sha256(frame);
  return frame;
}

export function exportFrame(frame) { return frame; }

export function exportSeries(result) {
  return result.frames.slice();
}
