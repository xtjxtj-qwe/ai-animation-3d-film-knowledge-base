// FIX-06：SMB 梯度符号契约、显式源项时间分辨率上限与正反馈口径的独立验证。
// 不从求解器读取判据结论；所有数值由真实代码执行产生。

import { normalizeConfig, requireValid, validateConfig } from '../src/config.mjs';
import { computeSMB, smbSourceDerivative, smbSourceDtLimit, smbSourceStepCap } from '../src/physics/smb.mjs';
import { jacobianStability } from '../src/physics/stability.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { approx, relL2 } from './helpers.mjs';

const H0 = 10;
const T_END = 100;
const BETAS = [1e-6, 1e-4, 1e-2];

function cfg(opts = {}) {
  const {
    beta = 1e-3, dt = 20, safety = 0.2, enabled = true,
    type = 'ela_linear', tEnd = T_END
  } = opts;
  const { config } = normalizeConfig({
    grid: { n: 5, x0: 0, dx: 100 },
    time: { dt_s: dt, t_end_s: tEnd },
    stability_safety: safety,
    modules: { smb: enabled, sliding: false, erosion: false, sediment: false },
    params: { glen_A: 0, sliding_C: 0 },
    smb: { type, beta_s_inv: beta, ela_elevation_m: 0, constant_m_s: 1e-6 },
    initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: H0 }
  });
  return config;
}

function runSourceOnly(beta, dt, safety, tEnd = T_END) {
  const c = cfg({ beta, dt, safety, tEnd });
  requireValid(c);
  const solver = new Glacier1D(c);
  solver.run({ snapshotEvery: 1 });
  const fields = solver.result().fields.ice_thickness_m;
  const target = H0 * Math.exp(beta * tEnd);
  const histories = solver.history.map(h => h.ice_thickness_m);
  let finiteNonNeg = true;
  let monotonicGrowth = true;
  for (const row of histories) {
    for (const v of row) if (!Number.isFinite(v) || v < 0) finiteNonNeg = false;
  }
  for (let k = 1; k < histories.length; k++) {
    for (let i = 0; i < histories[k].length; i++) {
      if (histories[k][i] + 1e-12 < histories[k - 1][i]) monotonicGrowth = false;
    }
  }
  return {
    config: c,
    stability: solver.stability,
    fields,
    history: histories,
    err: relL2(fields, fields.map(() => target)),
    target,
    finiteNonNeg,
    monotonicGrowth,
    residual: solver.iceLedger.ice_residual_m3,
    volumeInitial: solver.iceLedger.ice_volume_initial_m3
  };
}

export function registerFix06SmbContract(suite) {
  suite.run('FIX06-SMB-CONTRACT', 'SMB beta 符号契约与显式源项导数/行和口径', ({ check, metric }) => {
    // beta=0 合法：无高程反馈，导数与源项上限分别为 0 / Infinity。
    const cZero = cfg({ beta: 0 });
    let zeroValid = true;
    try { requireValid(cZero); } catch { zeroValid = false; }
    check('beta=0 合法（无高程反馈）', zeroValid);
    check('beta=0 时源项导数为 0', smbSourceDerivative(cZero) === 0);
    check('beta=0 时 source_dt_cap=Infinity', smbSourceStepCap(cZero) === Infinity);
    const smbZero = computeSMB([5, 10, 15], cZero.smb);
    check('beta=0 时 SMB 恒为 0', smbZero.every(v => v === 0), { smbZero });

    // beta<0 / 非有限值由配置拒绝；不依赖模块开关。
    for (const [label, value] of [['beta<0', -1e-3], ['beta=NaN', Number.NaN], ['beta=Infinity', Number.POSITIVE_INFINITY]]) {
      const bad = cfg({ beta: value });
      const errs = validateConfig(bad).filter(e => e.includes('beta'));
      let rejected = false;
      try { requireValid(bad); } catch { rejected = true; }
      check(`${label} 配置拒绝`, errs.length > 0 && rejected, { errors: errs });
    }
    const badOff = cfg({ beta: -1e-3, enabled: false });
    check('模块关闭时负 beta 仍被配置拒绝', validateConfig(badOff).some(e => e.includes('beta')));

    // 正 beta 数值导数 = beta。
    const cPos = cfg({ beta: 1e-3 });
    requireValid(cPos);
    const surface = [10, 20, 30];
    const dH = 1e-4;
    const dSmb = (computeSMB([surface[0] + dH], cPos.smb)[0] - computeSMB([surface[0]], cPos.smb)[0]) / dH;
    check('正 beta 数值导数 d(SMB)/dH = beta', approx(dSmb, 1e-3, 1e-6, 1e-12), { derivative: dSmb, beta: 1e-3 });

    // constant SMB 与关闭模块均不产生状态依赖。
    const cConst = cfg({ type: 'constant' });
    requireValid(cConst);
    check('constant SMB 源项导数为 0', smbSourceDerivative(cConst) === 0);
    check('constant SMB source_dt_cap=Infinity', smbSourceStepCap(cConst) === Infinity);
    const cOff = cfg({ beta: 1e-3, enabled: false });
    check('SMB 关闭时源项导数为 0', smbSourceDerivative(cOff) === 0);
    check('SMB 关闭时 source_dt_cap=Infinity', smbSourceStepCap(cOff) === Infinity);

    // R_max 使用 |beta|：直接调用纯函数验证公式的绝对值口径（负 beta 仍由配置拒绝）。
    const H = [10, 10, 10, 10, 10];
    const bed = [0, 0, 0, 0, 0];
    const p = cPos.params;
    const dx = cPos.grid.dx;
    const jPos = jacobianStability(H, bed, dx, p, cPos, 0.2, 1e-3);
    const jNegDiagonal = jacobianStability(H, bed, dx, p, cPos, 0.2, -1e-3);
    check('R_max 源项贡献使用 |beta|', jPos.sourceRowSum === 1e-3
      && jNegDiagonal.sourceRowSum === 1e-3
      && approx(jPos.Rmax, jNegDiagonal.Rmax), {
      sourceRowSumPos: jPos.sourceRowSum,
      sourceRowSumNegDiagonal: jNegDiagonal.sourceRowSum,
      RmaxPos: jPos.Rmax,
      RmaxNegDiagonal: jNegDiagonal.Rmax
    });
    check('通量关闭时 R_max = fluxRmax + |beta|', approx(jPos.Rmax, jPos.fluxRmax + 1e-3), {
      Rmax: jPos.Rmax, fluxRmax: jPos.fluxRmax, beta: 1e-3
    });
    check('旧字段名 sourceDtLimit 与新 sourceDtCap 同值', jPos.sourceDtLimit === jPos.sourceDtCap);

    metric('beta_zero_valid', zeroValid);
    metric('numeric_derivative', dSmb);
    metric('source_row_sum', jPos.sourceRowSum);
    metric('Rmax', jPos.Rmax);
  });

  suite.run('FIX06-SMB-CAP-REDUNDANCY', '默认 safety 下源项上限冗余；高 safety 下源项上限生效', ({ check, metric }) => {
    const beta = 1e-3;
    const H = [10, 10, 10, 10, 10];
    const bed = [0, 0, 0, 0, 0];

    // 默认 safety=0.2：行和策略 0.4/beta=400s < 源项上限 1/beta=1000s。
    const cDefault = cfg({ beta, safety: 0.2, dt: 2000, tEnd: 4000 });
    requireValid(cDefault);
    const jDefault = jacobianStability(H, bed, cDefault.grid.dx, cDefault.params, cDefault, 0.2, beta);
    const runDefault = runSourceOnly(beta, 2000, 0.2, 4000);
    check('默认 safety：行和上限 = 0.4/beta', approx(jDefault.empiricalDtLimit, 400), {
      empiricalDtLimit: jDefault.empiricalDtLimit
    });
    check('默认 safety：source_dt_cap = 1/beta', approx(jDefault.sourceDtCap, 1000), {
      sourceDtCap: jDefault.sourceDtCap
    });
    check('默认 safety：实际步长由行和策略约束（源项上限冗余）',
      jDefault.dtLimit === jDefault.empiricalDtLimit
      && jDefault.empiricalDtLimit < jDefault.sourceDtCap
      && runDefault.stability.dtActualMax_s <= 400 * (1 + 1e-9), {
      dtLimit: jDefault.dtLimit,
      sourceDtCap: jDefault.sourceDtCap,
      dtActualMax: runDefault.stability.dtActualMax_s,
      nSubsteps: runDefault.stability.nSubstepsTotal
    });

    // 高 safety=0.9（合法 <1）：行和策略 1.8/beta=1800s > 源项上限 1000s。
    const cHigh = cfg({ beta, safety: 0.9, dt: 2000, tEnd: 4000 });
    requireValid(cHigh);
    const jHigh = jacobianStability(H, bed, cHigh.grid.dx, cHigh.params, cHigh, 0.9, beta);
    const runHigh = runSourceOnly(beta, 2000, 0.9, 4000);
    check('高 safety 合法（0.9<1）', requireValid(cHigh) === true);
    check('高 safety：行和上限 = 1.8/beta', approx(jHigh.empiricalDtLimit, 1800), {
      empiricalDtLimit: jHigh.empiricalDtLimit
    });
    check('高 safety：source_dt_cap = 1/beta', approx(jHigh.sourceDtCap, 1000), {
      sourceDtCap: jHigh.sourceDtCap
    });
    check('高 safety：实际步长被 source_dt_cap 限制',
      jHigh.dtLimit === jHigh.sourceDtCap
      && jHigh.sourceDtCap < jHigh.empiricalDtLimit
      && approx(runHigh.stability.dtActualMax_s, 1000, 1e-9, 1e-9)
      && runHigh.stability.nSubstepsTotal >= 4, {
      dtLimit: jHigh.dtLimit,
      sourceDtCap: jHigh.sourceDtCap,
      empiricalDtLimit: jHigh.empiricalDtLimit,
      dtActualMax: runHigh.stability.dtActualMax_s,
      nSubsteps: runHigh.stability.nSubstepsTotal
    });
    check('高 safety 实际最大步长大于默认 safety（对照生效）',
      runHigh.stability.dtActualMax_s > runDefault.stability.dtActualMax_s,
      { high: runHigh.stability.dtActualMax_s, default: runDefault.stability.dtActualMax_s });
    check('两种 safety 均满足逐子步上限比例 <=1',
      runDefault.stability.maxDtToLimitRatio <= 1 + 1e-12
      && runHigh.stability.maxDtToLimitRatio <= 1 + 1e-12,
      { defaultRatio: runDefault.stability.maxDtToLimitRatio, highRatio: runHigh.stability.maxDtToLimitRatio });

    metric('default_safety', {
      safety: 0.2, empirical_dt_s: jDefault.empiricalDtLimit,
      source_dt_cap_s: jDefault.sourceDtCap, effective_dt_s: jDefault.dtLimit,
      dt_actual_max_s: runDefault.stability.dtActualMax_s,
      n_substeps: runDefault.stability.nSubstepsTotal
    });
    metric('high_safety', {
      safety: 0.9, empirical_dt_s: jHigh.empiricalDtLimit,
      source_dt_cap_s: jHigh.sourceDtCap, effective_dt_s: jHigh.dtLimit,
      dt_actual_max_s: runHigh.stability.dtActualMax_s,
      n_substeps: runHigh.stability.nSubstepsTotal
    });
  });

  suite.run('FIX06-SMB-GRADIENT', '三个正 beta 梯度：正反馈增长、账本闭合、粗细步长误差', ({ check, metric }) => {
    const rows = [];
    for (const beta of BETAS) {
      const coarse = runSourceOnly(beta, 20, 0.2, T_END);
      const fine = runSourceOnly(beta, 5, 0.2, T_END);

      check(`beta=${beta}：H 全程有限且非负`, coarse.finiteNonNeg && fine.finiteNonNeg, {
        coarse: coarse.finiteNonNeg, fine: fine.finiteNonNeg
      });
      check(`beta=${beta}：冰量账本残差在浮点容差内`,
        Math.abs(coarse.residual) <= 1e-9 * Math.max(1, coarse.volumeInitial), {
        residual: coarse.residual, V0: coarse.volumeInitial
      });
      check(`beta=${beta}：H 单调增长，正反馈不误报为振荡`,
        coarse.monotonicGrowth && fine.monotonicGrowth
        && coarse.fields[0] > H0 && fine.fields[0] > H0, {
        H0, coarseFinal: coarse.fields[0], fineFinal: fine.fields[0]
      });
      check(`beta=${beta}：首步放大因子 = 1+beta*dt（显式正反馈）`,
        approx(coarse.history[0][0] / H0, 1 + beta * 20, 1e-8, 1e-12), {
        ratio: coarse.history[0][0] / H0, expected: 1 + beta * 20
      });
      check(`beta=${beta}：细步长误差更小（时间分辨率敏感）`, fine.err < coarse.err, {
        coarseErr: coarse.err, fineErr: fine.err
      });
      check(`beta=${beta}：逐子步长 <= 当时上限`, coarse.stability.maxDtToLimitRatio <= 1 + 1e-12, {
        ratio: coarse.stability.maxDtToLimitRatio
      });

      rows.push({
        beta,
        coarse_dt_s: 20,
        coarse_error: coarse.err,
        fine_dt_s: 5,
        fine_error: fine.err,
        H_final_m: coarse.fields[0],
        analytic_H_final_m: coarse.target,
        first_step_ratio: coarse.history[0][0] / H0,
        expected_first_step_ratio: 1 + beta * 20,
        residual_m3: coarse.residual,
        finite_non_negative: coarse.finiteNonNeg,
        monotonic_growth: coarse.monotonicGrowth,
        source_dt_cap_s: coarse.stability.sourceDtCap_s,
        Rmax: coarse.stability.Rmax,
        sourceRowSum: coarse.stability.sourceRowSum
      });
    }
    metric('cases', rows);
  });
}
