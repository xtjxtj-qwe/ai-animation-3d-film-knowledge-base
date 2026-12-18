// FIX-03-C 独立稳定性验证。
// 关键独立性：本文件的稳定性界限由【本文件自行实现】的前向差分 Jacobian 行和估计，
// 不调用 solver.computeDtLimit() / stability.jacobianStability() 的返回值作为界限。
// 只复用物理通量函数（qDefFace、slidingAtCenter、qSlideFaceFromCenters）与状态场。
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { qDefFace } from '../src/physics/glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from '../src/physics/sliding.mjs';
import { surfaceFromBedH, slopeCenter1D, slopeFace1D } from '../src/grid.mjs';
import { tangentDiffusivity, exponentSupport } from '../src/physics/stability.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

// ---- 独立离散通量散度（与 solver 同物理口径，独立代码路径） ----
function selfFluxDiv(H, bed, dx, p, c) {
  const n = H.length;
  const s = surfaceFromBedH(bed, H);
  const qd = qDefFace(H, slopeFace1D(s, dx), p);
  let qs = new Array(n + 1).fill(0);
  if (c.modules.sliding && p.sliding_C > 0) {
    const gc = slopeCenter1D(s, dx);
    qs = qSlideFaceFromCenters(H.map((h, i) => slidingAtCenter(h, gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa).q_slide_x));
  }
  const F = new Array(n);
  for (let i = 0; i < n; i++) F[i] = -((qd[i + 1] + qs[i + 1]) - (qd[i] + qs[i])) / dx;
  return F;
}

// 独立稳定性界限：前向差分【完整】Jacobian 行和 + safety*2/Rmax。
// FIX-04 修正：原三点模板 [i-1,i,i+1] 漏掉滑动链的 i±2 依赖，系统性低估行和；
// 现扰动所有状态变量 k=0..n-1，覆盖完整五点模板。测试项/断言不变，仅修正局部假设缺陷。
function selfLimit(H, bed, dx, p, c, safety = 0.2) {
  const n = H.length;
  const base = selfFluxDiv(H, bed, dx, p, c);
  let Rmax = 0;
  for (let i = 0; i < n; i++) {
    let row = 0;
    for (let k = 0; k < n; k++) {
      const d = 1e-6 * Math.max(1, Math.abs(H[k]));
      const Hp = H.slice(); Hp[k] += d;
      const Fp = selfFluxDiv(Hp, bed, dx, p, c)[i];
      if (!Number.isFinite(Fp)) throw new Error('独立估计：非有限 Jacobian 项');
      row += Math.abs((Fp - base[i]) / d);
    }
    Rmax = Math.max(Rmax, row);
  }
  return { Rmax, dtLimit: Rmax > 0 ? safety * 2 / Rmax : Infinity };
}

// 运行场景并返回独立复核所需指标。
function runScenario(c, { snapshot = false } = {}) {
  const s = new Glacier1D(c);
  const init = { H: [...s.H], bed: [...s.bed] };
  const indep = selfLimit(init.H, init.bed, c.grid.dx, c.params, c, c.stability_safety);
  const tangents = tangentDiffusivity(init.H, init.bed, c.grid.dx, c.params, c);
  const Tg = tangents.length ? Math.max(...tangents.map(t => t.T_g)) : 0;
  const TH = tangents.length ? Math.max(...tangents.map(t => t.T_H)) : 0;
  const Dsec = tangents.length ? Math.max(...tangents.map(t => t.D_sec)) : 0;
  let rejected = false, reason = '';
  try { s.run({ snapshotEvery: snapshot ? 1 : 0 }); }
  catch (e) { rejected = true; reason = e.message; }
  const H = s.H;
  const finite = H.every(Number.isFinite);
  const negative = H.some(h => h < 0);
  // 数值爆炸诊断：单步冰厚跳变超过初始峰值 50% 视为非物理振荡/爆炸。
  // 不使用"无源时 Hmax 单调不增"判据：倾斜基底会驱动冰体向低处堆积，Hmax 上升是真实物理。
  let oscillation = false, HmaxSeries = [], maxStepJump = 0;
  if (snapshot && !rejected && s.history.length > 1) {
    HmaxSeries = s.history.map(fr => Math.max(...fr.ice_thickness_m));
    const initMax = Math.max(...init.H, 1);
    for (let k = 1; k < s.history.length; k++) {
      const prev = s.history[k - 1].ice_thickness_m;
      const cur = s.history[k].ice_thickness_m;
      for (let i = 0; i < cur.length; i++) {
        const jump = Math.abs(cur[i] - prev[i]);
        if (jump > maxStepJump) maxStepJump = jump;
        if (jump > 0.5 * initMax) oscillation = true;
      }
    }
  }
  return {
    s, init, indep, Tg, TH, Dsec, rejected, reason, finite, negative, oscillation, HmaxSeries, maxStepJump,
    metrics: {
      H_max_init_m: Math.max(...init.H),
      bed_slope: c.initial.bed_slope ?? 0,
      dx_m: c.grid.dx,
      glen_n: c.params.glen_n,
      glen_A: c.params.glen_A,
      sliding_p_s: c.params.sliding_p_s,
      sliding_q_s: c.params.sliding_q_s,
      sliding_C: c.params.sliding_C,
      tangent_T_g_max: Tg,
      tangent_T_H_max: TH,
      secant_D_max: Dsec,
      tangent_over_secant: Dsec > 0 ? (Tg + TH) / Dsec : null,
      independent_Rmax: indep.Rmax,
      independent_dt_limit_s: indep.dtLimit,
      solver_dt_limit_initial_s: s.stability.dtLimitInitial,
      dt_actual_max_s: s.stability.dtActualMax_s,
      substeps: s.stability.nSubstepsTotal,
      stability_ratio: s.stability.maxDtToLimitRatio,
      rejected, rejection_reason: reason,
      finite, negative_thickness: negative, oscillation, max_step_jump_m: maxStepJump
    }
  };
}

function assertClean(check, r, label) {
  check(`${label}：无非有限值`, r.finite, { finite: r.finite });
  check(`${label}：无负冰厚`, !r.negative, { negative: r.negative });
  check(`${label}：无数值爆炸/振荡`, !r.oscillation, { maxStepJump_m: r.maxStepJump, HmaxSeries: r.HmaxSeries.slice(0, 8) });
  check(`${label}：步长比 <=1`, r.rejected || r.s.stability.maxDtToLimitRatio <= 1 + 1e-9,
    { ratio: r.s.stability.maxDtToLimitRatio });
}

const DOME = { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 120, H_radius_m: 1500, H_center_m: 0 };
const BASE_GRID = { n: 41, x0: -2050, dx: 100 };
const FLUX_OFF = { smb: false, sliding: false, erosion: false, sediment: false };

export function registerFix03(suite) {
  // --- (1) 仅 Glen 变形：不同指数，切线/割线比应约等于 n ---
  suite.run('FIX03-GLEN', '稳定性：仅 Glen 变形通量（不同 n）', ({ check, metric }) => {
    const rows = [];
    for (const nVal of [1, 2, 3, 4]) {
      const c = cfg({
        initial: DOME, grid: BASE_GRID, modules: FLUX_OFF,
        params: { glen_A: 1e-22, glen_n: nVal },
        time: { dt_s: 50, t_end_s: 200 }
      });
      const r = runScenario(c, { snapshot: true });
      rows.push({ n: nVal, ...r.metrics });
      check(`n=${nVal}：独立界限有限且求解器上限与其一致`,
        Number.isFinite(r.indep.dtLimit) && Math.abs(r.indep.dtLimit - r.s.stability.dtLimitInitial) / r.indep.dtLimit < 1e-3,
        { indep: r.indep.dtLimit, solver: r.s.stability.dtLimitInitial });
      check(`n=${nVal}：切线/割线比 >= n（含冰厚依赖保守项）`,
        r.metrics.tangent_over_secant === null || r.metrics.tangent_over_secant >= nVal * 0.99,
        { ratio: r.metrics.tangent_over_secant, n: nVal });
      assertClean(check, r, `n=${nVal}`);
    }
    metric('cases', rows);
  });

  // --- (2) 仅底部滑动（A=0）：不同 p_s / q_s ---
  suite.run('FIX03-SLIDE', '稳定性：仅滑动通量 A=0（不同 p_s、q_s）', ({ check, metric }) => {
    const rows = [];
    for (const [pVal, qVal] of [[1, 0], [2, 1], [3, 1], [3, 2]]) {
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.02, H_type: 'constant', H_value_m: 60 },
        grid: BASE_GRID,
        modules: { ...FLUX_OFF, sliding: true },
        params: { glen_A: 0, sliding_C: 1e-10, sliding_p_s: pVal, sliding_q_s: qVal },
        time: { dt_s: 20, t_end_s: 100 }
      });
      const r = runScenario(c, { snapshot: true });
      rows.push({ p_s: pVal, q_s: qVal, ...r.metrics });
      check(`p_s=${pVal},q_s=${qVal}：A=0 时独立界限仍有限（非 Infinity）`,
        Number.isFinite(r.indep.dtLimit) && r.indep.dtLimit > 0,
        { indep: r.indep.dtLimit });
      check(`p_s=${pVal},q_s=${qVal}：切线/割线比 >= p_s`,
        r.metrics.tangent_over_secant !== null && r.metrics.tangent_over_secant >= pVal * 0.99,
        { ratio: r.metrics.tangent_over_secant, p_s: pVal });
      assertClean(check, r, `p_s=${pVal},q_s=${qVal}`);
    }
    metric('cases', rows);
  });

  // --- (3) Glen + 滑动叠加：耦合后行和应不小于单一机制 ---
  suite.run('FIX03-COUPLED', '稳定性：Glen + 滑动叠加（行和保守性）', ({ check, metric }) => {
    const base = {
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.03, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
      grid: BASE_GRID, time: { dt_s: 20, t_end_s: 100 }
    };
    const rG = runScenario(cfg({ ...base, modules: FLUX_OFF, params: { glen_A: 1e-22 } }), {});
    const rS = runScenario(cfg({ ...base, modules: { ...FLUX_OFF, sliding: true }, params: { glen_A: 0, sliding_C: 1e-9 } }), {});
    const rC = runScenario(cfg({ ...base, modules: { ...FLUX_OFF, sliding: true }, params: { glen_A: 1e-22, sliding_C: 1e-9 } }), { snapshot: true });
    check('叠加后独立行和 >= 单一机制行和',
      rC.indep.Rmax >= Math.max(rG.indep.Rmax, rS.indep.Rmax) * (1 - 1e-9),
      { coupled: rC.indep.Rmax, glen: rG.indep.Rmax, slide: rS.indep.Rmax });
    check('叠加后独立上限 <= 单一机制最严上限',
      rC.indep.dtLimit <= Math.min(rG.indep.dtLimit, rS.indep.dtLimit) * (1 + 1e-9),
      { coupled: rC.indep.dtLimit, glen: rG.indep.dtLimit, slide: rS.indep.dtLimit });
    assertClean(check, rC, 'coupled');
    metric('glen_Rmax', rG.indep.Rmax);
    metric('slide_Rmax', rS.indep.Rmax);
    metric('coupled_Rmax', rC.indep.Rmax);
    metric('coupled_limit_s', rC.indep.dtLimit);
  });

  // --- (4) 高坡度/高冰厚/不同网格压力测试 ---
  suite.run('FIX03-STRESS', '稳定性：高坡度、高冰厚、不同网格间距', ({ check, metric }) => {
    const rows = [];
    for (const dx of [50, 100, 200]) {
      const n = Math.floor(3000 / dx) + 1;
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 300, bed_slope: -0.25, H_type: 'constant', H_value_m: 300 },
        grid: { n, x0: -1500, dx },
        modules: { ...FLUX_OFF, sliding: true },
        params: { glen_A: 1e-23, glen_n: 3, sliding_C: 1e-10, sliding_p_s: 3, sliding_q_s: 1 },
        time: { dt_s: 100, t_end_s: 300 }
      });
      const r = runScenario(c, { snapshot: true });
      rows.push({ dx, ...r.metrics });
      check(`dx=${dx}m：独立估计与求解器上限一致`,
        Number.isFinite(r.indep.dtLimit) && Math.abs(r.indep.dtLimit - r.s.stability.dtLimitInitial) / r.indep.dtLimit < 1e-3,
        { indep: r.indep.dtLimit, solver: r.s.stability.dtLimitInitial });
      assertClean(check, r, `dx=${dx}`);
    }
    // dx 加倍时扩散型上限近似 x4（允许因子 2~8 的非严格范围，仅作顺序量级检查）
    const [a, b, c3] = rows;
    check('稳定性上限随 dx 增大呈扩散型量级增长（定性）',
      b.independent_dt_limit_s > a.independent_dt_limit_s && c3.independent_dt_limit_s > b.independent_dt_limit_s,
      { limits: rows.map(r => r.independent_dt_limit_s) });
    metric('cases', rows);
  });

  // --- (5) 接近零坡度：切线奇异性边界 ---
  suite.run('FIX03-NEARZERO', '稳定性：接近零坡度（n=1/3、p_s=1）', ({ check, metric }) => {
    const rows = [];
    for (const nVal of [1, 3]) {
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 0, bed_slope: -1e-8, H_type: 'constant', H_value_m: 100 },
        grid: BASE_GRID,
        modules: { ...FLUX_OFF, sliding: true },
        params: { glen_A: 1e-23, glen_n: nVal, sliding_C: 1e-9, sliding_p_s: 1, sliding_q_s: 1 },
        time: { dt_s: 10, t_end_s: 40 }
      });
      const r = runScenario(c, { snapshot: true });
      rows.push({ n: nVal, ...r.metrics });
      check(`n=${nVal} 近零坡度：无 NaN/Inf/负厚/振荡`,
        r.finite && !r.negative && !r.oscillation, { finite: r.finite, negative: r.negative, oscillation: r.oscillation });
      assertClean(check, r, `nearzero n=${nVal}`);
    }
    metric('cases', rows);
  });

  // --- (6) 拒绝路径：指数范围 + 子步上限 ---
  suite.run('FIX03-REJECT', '稳定性：不支持指数与子步上限明确拒绝', ({ check, metric }) => {
    const base = {
      initial: DOME, grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
      time: { dt_s: 50, t_end_s: 100 }
    };
    const bad = [
      ['glen_n=0.5', { glen_n: 0.5 }],
      ['glen_n=5', { glen_n: 5 }],
      ['sliding_p_s=0.5', { sliding_p_s: 0.5 }],
      ['sliding_p_s=5', { sliding_p_s: 5 }],
      ['sliding_q_s=-1', { sliding_q_s: -1 }],
      ['sliding_q_s=3', { sliding_q_s: 3 }]
    ];
    for (const [label, po] of bad) {
      let rejected = false;
      try { cfg({ ...base, params: po }); } catch (e) { rejected = true; }
      check(`${label}：配置校验明确拒绝`, rejected, { label });
    }
    const caps = exponentSupport({ glen_n: 0.5, sliding_p_s: 3, sliding_q_s: 1 });
    check('exponentSupport 与 validateConfig 口径一致（拒绝 n=0.5）', !caps.supported && caps.reasons.length > 0,
      { reasons: caps.reasons });
    const good = exponentSupport({ glen_n: 3, sliding_p_s: 3, sliding_q_s: 1 });
    check('exponentSupport 接受合法指数', good.supported, good);

    const cHi = cfg({
      ...base,
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'constant', H_value_m: 100 },
      params: { glen_A: 1e-22, sliding_C: 1e-6 },
      max_substeps_per_step: 5
    });
    let subRejected = false, reason = '';
    try { new Glacier1D(cHi).run(); } catch (e) { subRejected = true; reason = e.message; }
    check('子步上限不足被明确拒绝（非静默继续）', subRejected && /子步|稳定性/.test(reason), { reason });
    metric('rejected_exponents', ['glen_n<1', 'glen_n>4', 'sliding_p_s<1', 'sliding_p_s>4', 'sliding_q_s<0', 'sliding_q_s>2']);
    metric('substep_reject_reason', reason);
  });
}
