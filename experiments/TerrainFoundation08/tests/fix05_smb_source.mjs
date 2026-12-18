// FIX-05 D：SMB 显式源项适用范围核验。
// SMB=beta*(bed+H-ELA)，以旧 H 计算，属于显式对角源项。
// 核验：状态依赖/beta 导数、源项步长上限、低中高 beta、账本、非负有限、时间步敏感性。

import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { computeSMB, smbSourceDerivative, smbSourceDtLimit } from '../src/physics/smb.mjs';
import { jacobianStability } from '../src/physics/stability.mjs';
import { relL2 } from './helpers.mjs';

const BETAS = [1e-6, 1e-4, 1e-2];
const H0 = 10;
const T_END = 100;

function cfg(beta, dt) {
  const { config } = normalizeConfig({
    grid: { n: 5, x0: 0, dx: 100 },
    time: { dt_s: dt, t_end_s: T_END },
    modules: { smb: true, sliding: false, erosion: false, sediment: false },
    params: { glen_A: 0, sliding_C: 0 },
    smb: { type: 'ela_linear', beta_s_inv: beta, ela_elevation_m: 0 },
    initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: H0 }
  });
  requireValid(config);
  return config;
}

function analytic(H0v, beta, t) {
  return H0v * Math.exp(beta * t);
}

function runCase(beta, dt) {
  const c = cfg(beta, dt);
  const solver = new Glacier1D(c);
  const limit = solver.stability.dtLimitInitial;
  solver.run({ snapshotEvery: 1 });
  const H = solver.result().fields.ice_thickness_m;
  const target = analytic(H0, beta, T_END);
  const err = relL2(H, H.map(() => target));
  const histories = solver.history.map(f => f.ice_thickness_m);
  let monotonic = true;
  let finiteNonNeg = true;
  for (let k = 0; k < histories.length; k++) {
    for (let i = 0; i < histories[k].length; i++) {
      const v = histories[k][i];
      if (!Number.isFinite(v) || v < 0) finiteNonNeg = false;
      if (k > 0 && v + 1e-12 < histories[k - 1][i]) monotonic = false;
    }
  }
  const R = solver.stability;
  return {
    beta, dt, limit, H, target, err, monotonic, finiteNonNeg,
    residual: solver.iceLedger.ice_residual_m3,
    volumeInitial: solver.iceLedger.ice_volume_initial_m3,
    snapshots: solver.history.length,
    Rmax: R.Rmax, fluxRmax: R.fluxRmax, sourceRowSum: R.sourceRowSum,
    sourceDtLimit: R.sourceDtLimit_s, maxDtToLimitRatio: R.maxDtToLimitRatio,
    basis: R.basis
  };
}

export function registerFix05SmbSource(suite) {
  suite.run('FIX05-SMB-DEPENDENCY', 'SMB 依赖旧冰面高度，beta 为显式对角导数', ({ check, metric }) => {
    const beta = 1e-3;
    const c = cfg(beta, 20);
    const surface = [0, 0, 0].map((b, i) => b + [10, 20, 30][i]);
    const smb = computeSMB(surface, c.smb);
    const expected = surface.map(s => beta * s);
    const same = smb.every((v, i) => Math.abs(v - expected[i]) <= 1e-15);
    check('SMB = beta*(bed+H-ELA)', same, { smb, expected });

    const dH = 1e-4;
    const shifted = computeSMB(surface.map(s => s + dH), c.smb);
    const derivative = (shifted[0] - smb[0]) / dH;
    check('数值导数 d(SMB)/dH = beta', Math.abs(derivative - beta) / beta < 1e-6,
      { derivative, beta });

    check('源项对角导数函数返回 beta', smbSourceDerivative(c) === beta,
      { actual: smbSourceDerivative(c), beta });
    check('源项保守时间分辨率上限 source_dt_cap = 1/beta', Math.abs(smbSourceDtLimit(c) - 1 / beta) < 1e-12,
      { actual: smbSourceDtLimit(c), expected: 1 / beta });

    // 通量关闭时，旧口径上限为 Infinity；新口径必须有限并受源项约束。
    const H = [10, 10, 10, 10, 10];
    const bed = [0, 0, 0, 0, 0];
    const fluxOnly = jacobianStability(H, bed, c.grid.dx, c.params, c, c.stability_safety, 0).dtLimit;
    const withSource = jacobianStability(H, bed, c.grid.dx, c.params, c, c.stability_safety, beta);
    check('旧通量口径忽略 SMB 源项（上限 Infinity）', !Number.isFinite(fluxOnly), { fluxOnly });
    check('新口径计入源项：上限有限且 <= source_dt_cap',
      Number.isFinite(withSource.dtLimit) && withSource.dtLimit <= 1 / beta + 1e-12,
      { limit: withSource.dtLimit, sourceLimit: 1 / beta, Rmax: withSource.Rmax });
    check('总行和 = 通量行和 + |beta|',
      Math.abs(withSource.Rmax - (withSource.fluxRmax + beta)) < 1e-12,
      { Rmax: withSource.Rmax, fluxRmax: withSource.fluxRmax, beta });

    metric('beta', beta);
    metric('derivative', derivative);
    metric('dt_limit_with_source_s', withSource.dtLimit);
  });

  suite.run('FIX05-SMB-SWEEP', '低/中/高 SMB 梯度：非负有限、账本闭合、时间步敏感', ({ check, metric }) => {
    const rows = [];
    for (const beta of BETAS) {
      const coarse = runCase(beta, 20);
      const fine = runCase(beta, 5);

      check(`beta=${beta}：步长上限有限且满足源项限制`,
        Number.isFinite(coarse.limit) && coarse.limit <= 1 / beta + 1e-9,
        { limit: coarse.limit, sourceLimit: 1 / beta });
      check(`beta=${beta}：上限等于经验行和上限（safety 0.2）`,
        Math.abs(coarse.limit - Math.min(0.4 / beta, 1 / beta)) / (0.4 / beta) < 1e-9,
        { limit: coarse.limit, empirical: 0.4 / beta });
      check(`beta=${beta}：H 全程有限且非负`, coarse.finiteNonNeg && fine.finiteNonNeg,
        { coarseFiniteNonNeg: coarse.finiteNonNeg, fineFiniteNonNeg: fine.finiteNonNeg });
      check(`beta=${beta}：beta>0 时 H 单调增长（正反馈，非振荡）`, coarse.monotonic && fine.monotonic,
        { coarseMonotonic: coarse.monotonic, fineMonotonic: fine.monotonic });
      check(`beta=${beta}：冰量账本残差在浮点容差内`,
        Math.abs(coarse.residual) <= 1e-9 * Math.max(1, coarse.volumeInitial),
        { residual: coarse.residual, V0: coarse.volumeInitial });
      check(`beta=${beta}：逐子步长 <= 当时上限`, coarse.maxDtToLimitRatio <= 1 + 1e-12,
        { ratio: coarse.maxDtToLimitRatio });
      check(`beta=${beta}：细步长误差更小（时间步敏感）`, fine.err < coarse.err,
        { coarseErr: coarse.err, fineErr: fine.err });
      // 一阶显式源项误差上界近似 beta*dt/2；留 2 倍余量避免过严。
      check(`beta=${beta}：粗步长误差符合显式源项量级`,
        coarse.err <= beta * 20 * 2 + 1e-9,
        { err: coarse.err, bound: beta * 20 * 2 });

      rows.push({
        beta,
        dt_limit_s: coarse.limit,
        Rmax: coarse.Rmax,
        fluxRmax: coarse.fluxRmax,
        sourceRowSum: coarse.sourceRowSum,
        coarse_dt_s: 20,
        coarse_error: coarse.err,
        fine_dt_s: 5,
        fine_error: fine.err,
        H_final_m: coarse.H[0],
        analytic_H_final_m: coarse.target,
        residual_m3: coarse.residual,
        finite_non_negative: coarse.finiteNonNeg,
        monotonic: coarse.monotonic,
        snapshots: coarse.snapshots,
        basis: coarse.basis
      });
    }
    metric('cases', rows);
  });

  suite.run('FIX05-SMB-CONFIG', 'SMB 配置字段校验：beta 有限非负、类型/ELA 合法', ({ check, metric }) => {
    const invalidBeta = cfg(1e-3, 20);
    invalidBeta.smb.beta_s_inv = Number.NaN;
    let betaRejected = false;
    try { requireValid(invalidBeta); } catch { betaRejected = true; }
    check('非有限 beta 拒绝', betaRejected);

    const invalidType = cfg(1e-3, 20);
    invalidType.smb.type = 'unknown';
    let typeRejected = false;
    try { requireValid(invalidType); } catch { typeRejected = true; }
    check('未知 SMB 类型拒绝', typeRejected);

    const invalidEla = cfg(1e-3, 20);
    invalidEla.smb.ela_elevation_m = Number.POSITIVE_INFINITY;
    let elaRejected = false;
    try { requireValid(invalidEla); } catch { elaRejected = true; }
    check('非有限 ELA 拒绝', elaRejected);

    const constant = cfg(1e-3, 20);
    constant.smb.type = 'constant';
    constant.smb.constant_m_s = 1e-6;
    check('constant SMB 源导数为 0', smbSourceDerivative(constant) === 0);
    check('constant SMB 源项上限为 Infinity', smbSourceDtLimit(constant) === Infinity);

    metric('rejected', ['non_finite_beta', 'unknown_smb_type', 'non_finite_ela']);
  });
}
