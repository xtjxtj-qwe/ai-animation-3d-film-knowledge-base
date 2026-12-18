// FIX-02-A 验证：完整时间步（非整除终止）与动态稳定性（Glen+滑动、子步、拒绝）。
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { approx } from './helpers.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

export function registerFix02A(suite) {
  // ---------- A1a 非整除终止时间 + 部分步账本 ----------
  suite.run('A-TIMESTEP', '非整除终止时间：精确 t_end 与部分步账本', ({ check, metric }) => {
    const smbConst = 1e-3; // m/s，恒定积累（封闭边界、平坡、无流动）
    const n = 11, dx = 100;
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: 10 },
      grid: { n, x0: -500, dx },
      modules: { smb: true, sliding: false, erosion: false, sediment: false },
      smb: { type: 'constant', constant_m_s: smbConst },
      time: { dt_s: 300, t_end_s: 500 } // 500/300 = 1.67，非整除 → 1 整步 + 1 部分步(200s)
    });
    const s = new Glacier1D(c);
    s.run();
    check('终止时间精确等于 t_end_s（无 Math.round 越界）', s.t === 500, { t: s.t, tEnd: c.time.t_end_s });
    check('步数=2（1 整步 + 1 部分步）', s.stepIndex === 2, { steps: s.stepIndex });
    const expectedAcc = smbConst * n * (dx * 1) * 500;
    check('账本用实际步长：积累量=smb·n·dA·t_end', approx(s.iceLedger.surface_accumulation_m3, expectedAcc, 1e-9),
      { accum: s.iceLedger.surface_accumulation_m3, expectedAcc });
    check('部分步后冰账本闭合', Math.abs(s.iceLedger.ice_residual_m3) < 1e-6, { residual: s.iceLedger.ice_residual_m3 });

    // 第二非整除样例：dt=100, t_end=550 → 6 步（5×100 + 50）
    const c2 = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: 10 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 100, t_end_s: 550 }
    });
    const s2 = new Glacier1D(c2);
    s2.run();
    check('样例2 t_end=550 精确且步数=6', s2.t === 550 && s2.stepIndex === 6, { t: s2.t, steps: s2.stepIndex });
    metric('t_final_s', s.t);
    metric('steps', s.stepIndex);
    metric('expected_accum_m3', expectedAcc);
    metric('actual_accum_m3', s.iceLedger.surface_accumulation_m3);
  });

  // ---------- A2 动态稳定性：Glen+滑动、子步、拒绝、SMB 增厚更新 ----------
  suite.run('A-STABILITY', '动态稳定性：含滑动上限、子步、不可行组合拒绝', ({ check, metric }) => {
    const base = {
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
      grid: { n: 41, x0: -2050, dx: 100 },
      modules: { sliding: true, smb: false, erosion: false, sediment: false },
      time: { dt_s: 50, t_end_s: 100 }
    };

    // (1) A=0 + 滑动开启：上限必须有限（若只算 Glen 则为 Infinity），触发子步。
    const c0 = cfg({ ...base, params: { glen_A: 0, sliding_C: 1e-9 } });
    const s0 = new Glacier1D(c0);
    s0.run();
    check('A=0+滑动：稳定性上限有限且小于 dt', Number.isFinite(s0.stability.dtLimitInitial) && s0.stability.dtLimitInitial < c0.time.dt_s,
      { limit: s0.stability.dtLimitInitial, dt: c0.time.dt_s });
    check('A=0+滑动：触发自适应子步', s0.stability.substepEvents > 0 && s0.stability.nSubstepsTotal > c0.time.t_end_s / c0.time.dt_s,
      { substepEvents: s0.stability.substepEvents, nSubstepsTotal: s0.stability.nSubstepsTotal });
    check('A=0+滑动：每子步长不超过当时的稳定性上限', s0.stability.maxDtToLimitRatio <= 1 + 1e-9,
      { maxDtToLimitRatio: s0.stability.maxDtToLimitRatio, dtLimitMin_s: s0.stability.dtLimitMin_s });
    check('A=0+滑动：无夹零掩盖不稳定', s0.iceLedger.clamp_events === 0, { clamp_events: s0.iceLedger.clamp_events });
    check('A=0+滑动：完成且账本闭合', s0.t === 100 && Math.abs(s0.iceLedger.ice_residual_m3) < 1e-6,
      { t: s0.t, residual: s0.iceLedger.ice_residual_m3 });

    // (2) 高滑动系数 + 低子步上限：必须明确拒绝，不得静默继续。
    const cHi = cfg({ ...base, params: { sliding_C: 1e-6 }, max_substeps_per_step: 10 });
    const sHi = new Glacier1D(cHi);
    let rejected = false, reason = '';
    try { sHi.run(); } catch (e) { rejected = true; reason = e.message; }
    check('高滑动系数超出子步上限被明确拒绝', rejected && sHi.stability.failed && !!sHi.stability.failureReason,
      { rejected, failed: sHi.stability.failed, reason });

    // (3) 同高滑动但子步上限足够：完成，实际步长仍受控。
    const cOK = cfg({ ...base, params: { sliding_C: 1e-6 }, max_substeps_per_step: 100000 });
    const sOK = new Glacier1D(cOK);
    sOK.run();
    check('高滑动+足够子步：完成且每子步长受控', sOK.t === 100 && sOK.stability.maxDtToLimitRatio <= 1 + 1e-9,
      { t: sOK.t, maxDtToLimitRatio: sOK.stability.maxDtToLimitRatio, dtLimitMin_s: sOK.stability.dtLimitMin_s });

    // (4) SMB 增厚后稳定性上限及时更新（每步重算，不是只看初始化）。
    const cGrow = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
      grid: { n: 41, x0: -2050, dx: 100 },
      modules: { sliding: false, smb: true, erosion: false, sediment: false },
      smb: { type: 'constant', constant_m_s: 0.05 }, // 压力测试量级，非物理
      time: { dt_s: 5, t_end_s: 100 }
    });
    const sG = new Glacier1D(cGrow);
    const lim0 = sG.computeDtLimit();
    for (let k = 0; k < 10; k++) sG.step(); // 增厚 2.5 m
    const lim1 = sG.computeDtLimit();
    check('SMB 增厚后稳定性上限变小（动态重算）', lim1 < lim0, { lim0, lim1 });

    // (5) 非法有效压力 + reject 策略：滑动计算必须抛错，不得产生 Inf/NaN。
    const cBad = cfg({ ...base, params: { sliding_C: 1e-9, basal_water_pressure_Pa: 1e9 }, pressure_policy: 'reject' });
    // FIX-03: 稳定性估计用与实际通量同口径的滑动函数；N<=0+reject 在构造期即抛错（更早、更严格）。
    let badRejected = false;
    try { new Glacier1D(cBad).run(); } catch (e) { badRejected = /N<=0|有效压力/.test(e.message); }
    check('N<=0 + reject 策略明确抛错（构造或运行期）', badRejected);

    metric('A0_limit_s', s0.stability.dtLimitInitial);
    metric('A0_dtActualMax_s', s0.stability.dtActualMax_s);
    metric('A0_dtLimitMin_s', s0.stability.dtLimitMin_s);
    metric('A0_substeps', s0.stability.nSubstepsTotal);
    metric('A0_maxSubstepsPerStep', s0.stability.maxSubstepsPerStep);
    metric('A0_maxDtToLimitRatio', s0.stability.maxDtToLimitRatio);
    metric('hi_slide_ok_maxDtToLimitRatio', sOK.stability.maxDtToLimitRatio);
    metric('hi_slide_reject_reason', reason);
    metric('hi_slide_ok_substeps', sOK.stability.nSubstepsTotal);
    metric('SMB_growth_limit_before_s', lim0);
    metric('SMB_growth_limit_after_s', lim1);
  });
}
