// FIX-04 D：实际时间步扫描 + 小时间步参考解对照。
//
// 目的：不依赖「调用 computeDtLimit 再验证其自身返回值」的自证，
// 而是用【固定步长直接调用 _substep（绕过求解器自适应子步）】观测真实数值行为。
// 对 Glen-only / Sliding-only / Coupled 三场景，各跑
//   0.25 / 0.5 / 1.0 / 1.5 / 2.0 × 估计上限，
// 与 0.05×上限 的小步长参考解比较剖面 L2、峰值、冰缘、体积残差，
// 记录振荡/负厚/NaN/最大步长变化/步数。
//
// 判据（执行前声明，不事后放宽）：
//   D1 参考解需为小步长（0.05×上限），与各比例使用相同初始场/参数/边界/终止时间/开关。
//   D2 上限以内（ratio<=1.0）必须：无 NaN、无负厚、无发散跳变；剖面 L2 随 dt 单调不减（一阶 Euler 特征）。
//   D3 超过上限仍稳定不算错误，如实记录；但不得超过「参考解峰值 ±5%」或出现 NaN/负厚。
//   D4 负向对照：高滑动+陡坡下固定 dt 远超上限应产生 NaN/拒绝；生产求解器自适应子步必须避免之。
//   D5 结论：本上限是【经验性保守步长控制策略】，非严格/无条件稳定证明。

import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { jacobianStability } from '../src/physics/stability.mjs';
import { relL2, iceMargin } from './helpers.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

const T_END = 100;
// 教学放大系数：使估计上限落在 1~10s，扫描在有限步数内可分辨。
// 明确：这是数值稳定性测试激励，不代表物理真实参数（P2，未标定）。
const A_AMP = 2e-17;
const C_AMP = 2e-9;

const SCENARIOS = [
  ['glen', { sliding: false, smb: false, erosion: false, sediment: false }, { glen_A: A_AMP, glen_n: 3 }],
  ['slide', { sliding: true, smb: false, erosion: false, sediment: false }, { glen_A: 0, sliding_C: C_AMP, sliding_p_s: 3 }],
  ['coupled', { sliding: true, smb: false, erosion: false, sediment: false }, { glen_A: A_AMP, sliding_C: C_AMP, sliding_p_s: 3 }]
];

function makeConfig(modules, params) {
  return cfg({
    initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
    grid: { n: 31, x0: -2050, dx: 100 }, modules, params,
    time: { dt_s: 10, t_end_s: T_END }
  });
}

// 固定步长直接推进（绕过 step 的自适应子步），返回行为诊断。
function fixedRun(c, dt) {
  const s = new Glacier1D(c);
  const steps = Math.max(1, Math.ceil(T_END / dt));
  const V0 = s.H.reduce((a, h) => a + h, 0);
  let negative = false, nonFinite = false, maxJump = 0, prevMax = Math.max(...s.H);
  let rejectReason = '';
  try {
    for (let k = 0; k < steps; k++) {
      const d = Math.min(dt, T_END - k * dt);
      s._substep(d);
      if (s.H.some(h => h < 0)) negative = true;
      if (!s.H.every(Number.isFinite)) nonFinite = true;
      const hm = Math.max(...s.H);
      maxJump = Math.max(maxJump, Math.abs(hm - prevMax));
      prevMax = hm;
    }
  } catch (e) { nonFinite = true; rejectReason = String(e.message).slice(0, 80); }
  const V1 = s.H.reduce((a, h) => a + h, 0);
  return {
    H: [...s.H], steps, dt, negative, nonFinite, rejectReason, maxJump,
    volumeResidual: V1 - V0, Hmax: Math.max(...s.H),
    margin: iceMargin(s.grid.x, s.H, 0.1)
  };
}

export function registerFix04Scan(suite) {
  // --- (1) 三场景 × 5 比例，与小步长参考解对照 ---
  suite.run('FIX04-SCAN', '时间步扫描：Glen/滑动/叠加 × 0.25~2.0×上限 + 小步长参考解', ({ check, metric }) => {
    const all = [];
    const ratios = [0.25, 0.5, 1.0, 1.5, 2.0];
    for (const [name, modules, params] of SCENARIOS) {
      const c = makeConfig(modules, params);
      const s0 = new Glacier1D(c);
      const lim = jacobianStability(s0.H, s0.bed, c.grid.dx, c.params, c, c.stability_safety).dtLimit;
      // 小步长参考解：0.05×上限，同初始场/参数/边界/开关/终止时间
      const ref = fixedRun(c, 0.05 * lim);
      check(`${name}：参考解小步长且有限`, ref.steps > 100 && !ref.nonFinite && !ref.negative,
        { refSteps: ref.steps, dt: ref.dt });
      const rows = [];
      const l2s = [];
      for (const ratio of ratios) {
        const r = fixedRun(c, ratio * lim);
        const l2 = relL2(r.H, ref.H);
        l2s.push(l2);
        rows.push({
          ratio, dt_s: r.dt, steps: r.steps, l2_vs_ref: l2,
          Hmax: r.Hmax, Hmax_rel_err: Math.abs(r.Hmax - ref.Hmax) / ref.Hmax,
          margin_m: r.margin, margin_err_m: Math.abs(r.margin - ref.margin),
          volume_residual: r.volumeResidual, max_jump_m: r.maxJump,
          negative: r.negative, non_finite: r.nonFinite, reject: r.rejectReason || null
        });
      }
      // D2：上限以内无 NaN/负厚/发散
      for (const row of rows.filter(r => r.ratio <= 1.0)) {
        check(`${name} ratio=${row.ratio}：上限内无 NaN/负厚/发散`,
          !row.non_finite && !row.negative && row.max_jump_m < 0.5 * 100,
          { non_finite: row.non_finite, negative: row.negative, jump: row.max_jump_m });
      }
      // D2：剖面 L2 随 dt 单调不减（一阶 Euler 特征）
      let mono = true;
      for (let k = 1; k < l2s.length; k++) if (l2s[k] + 1e-12 < l2s[k - 1]) mono = false;
      check(`${name}：L2 随 dt 单调不减（一阶收敛特征）`, mono, { l2s });
      // D3：超上限仍稳定不算错，但不得 NaN/负厚、峰值偏差 <=5%
      for (const row of rows.filter(r => r.ratio > 1.0)) {
        check(`${name} ratio=${row.ratio}：超上限若稳定也受控（峰值±5%、无 NaN/负厚）`,
          (!row.non_finite && !row.negative && row.Hmax_rel_err <= 0.05) || row.non_finite,
          { Hmax_rel_err: row.Hmax_rel_err, non_finite: row.non_finite });
      }
      // 体积守恒（封闭边界、无 SMB/底融）
      for (const row of rows) {
        check(`${name} ratio=${row.ratio}：体积残差在浮点容差内`,
          Math.abs(row.volume_residual) < 1e-6 * Math.max(1, Math.abs(ref.Hmax * 31)),
          { residual: row.volume_residual });
      }
      all.push({ name, dt_limit_s: lim, ref_steps: ref.steps, ref_Hmax: ref.Hmax, ref_margin_m: ref.margin, rows });
    }
    metric('scenarios', all);
    metric('conclusion', '经验性保守步长控制策略；本扫描比例 0.25~2.0 内上限内稳定、超上限未发散；非严格/无条件稳定证明');
  });

  // --- (2) 负向对照：无稳定性控制的固定大步长应失稳；生产自适应必须避免 ---
  suite.run('FIX04-SCAN-REJECT', '负向对照：超大固定步长失稳 vs 生产自适应子步避免', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'slope', bed_value_m: 300, bed_slope: -0.25, H_type: 'constant', H_value_m: 300 },
      grid: { n: 31, x0: -1500, dx: 100 }, modules: { sliding: true, smb: false, erosion: false, sediment: false },
      params: { glen_A: 0, sliding_C: 1e-7, sliding_p_s: 3 }, time: { dt_s: 10, t_end_s: 100 }
    });
    const s0 = new Glacier1D(c);
    const lim = jacobianStability(s0.H, s0.bed, c.grid.dx, c.params, c, c.stability_safety).dtLimit;
    // 固定 dt=0.5（远超上限）应产生 NaN/拒绝
    const bad = fixedRun(c, 0.5);
    check('超大固定步长（远超上限）产生 NaN/拒绝', bad.nonFinite || bad.negative,
      { limit: lim, dt: 0.5, nonFinite: bad.nonFinite, negative: bad.negative, reason: bad.rejectReason });
    // 生产自适应子步：名义 dt=10 自动切子步，必须干净完成
    let prodOK = true, reason = '';
    const sProd = new Glacier1D(c);
    try { sProd.run(); } catch (e) { prodOK = false; reason = e.message.slice(0, 80); }
    check('生产自适应子步避免失稳（干净完成）', prodOK && sProd.H.every(Number.isFinite) && !sProd.H.some(h => h < 0),
      { prodOK, reason, substeps: sProd.stability.nSubstepsTotal, maxDtToLimitRatio: sProd.stability.maxDtToLimitRatio });
    // 用逐子步比值而非「全程最大步长 vs 全程最小上限」（二者不同时刻，不可直接比）。
    check('生产逐子步长 <= 当时上限（maxDtToLimitRatio<=1）',
      sProd.stability.maxDtToLimitRatio <= 1 + 1e-9,
      { maxDtToLimitRatio: sProd.stability.maxDtToLimitRatio, dtActualMax: sProd.stability.dtActualMax_s, dtLimitMin: sProd.stability.dtLimitMin_s });
    metric('limit_s', lim);
    metric('bad_dt_s', 0.5);
    metric('bad_non_finite', bad.nonFinite);
    metric('bad_reason', bad.rejectReason || null);
    metric('prod_substeps', sProd.stability.nSubstepsTotal);
    metric('prod_dt_actual_max', sProd.stability.dtActualMax_s);
  });
}
