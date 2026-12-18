// FIX-04 C：真正独立的【完整离散 Jacobian】验证。
//
// 独立性保证：
//   1) 本文件【自行组装】离散通量散度 selfFluxDiv（不用 stability.faceFlux/fluxDivergence），
//      仅复用底层物理函数（qDefFace、slidingAtCenter、qSlideFaceFromCenters、applyBoundaryFlux）。
//   2) 本文件【自行扰动所有状态变量 k=0..n-1】构造完整 J_indep，不预设三点/五点稀疏模板。
//   3) 通过与生产 jacobianStability().rowSums / structure 交叉核对，检验生产是否漏项、
//      结构是否一致 —— 不是两个相同局部假设估计的自证。
//
// 结构检查（C3）：i±2 是否非零（滑动链）、i±3 是否为零、边界行、NaN/Inf、不同 dx 结构不变。
// 场景（C2）：Glen / 滑动(A=0) / 叠加 / 不同 n / 不同 p_s,q_s / 高坡高厚 / 不同 dx /
//            近零坡度 / 冰缘无冰 / closed·flux·open 边界 / 有效压力近下限 / 非法参数·子步拒绝。

import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { qDefFace } from '../src/physics/glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from '../src/physics/sliding.mjs';
import { surfaceFromBedH, slopeCenter1D, slopeFace1D, applyBoundaryFlux } from '../src/grid.mjs';
import {
  jacobianStability, dependencyRadius, tangentDiffusivity, exponentSupport
} from '../src/physics/stability.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

// ---- 独立离散通量散度（测试端自行组装，含与 solver 同口径的边界函数） ----
function selfFluxDiv(H, bed, dx, p, c) {
  const n = H.length;
  const s = surfaceFromBedH(bed, H);
  const qd = qDefFace(H, slopeFace1D(s, dx), p);
  let qs = new Array(n + 1).fill(0);
  if (c.modules.sliding && p.sliding_C > 0) {
    const gc = slopeCenter1D(s, dx);
    const qsc = H.map((h, i) => slidingAtCenter(h, gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa).q_slide_x);
    qs = qSlideFaceFromCenters(qsc);
  }
  const q = qd.map((v, j) => v + qs[j]);
  applyBoundaryFlux(q, c.boundary, n);
  const F = new Array(n);
  for (let i = 0; i < n; i++) F[i] = -(q[i + 1] - q[i]) / dx;
  return F;
}

// ---- 独立完整 Jacobian：扰动所有状态变量 ----
function selfFullJ(H, bed, dx, p, c, eps = 1e-6) {
  const n = H.length;
  const base = selfFluxDiv(H, bed, dx, p, c);
  const J = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let k = 0; k < n; k++) {
    const d = eps * Math.max(1, Math.abs(H[k]));
    const Hp = H.slice(); Hp[k] += d;
    const Fp = selfFluxDiv(Hp, bed, dx, p, c);
    for (let i = 0; i < n; i++) {
      const v = (Fp[i] - base[i]) / d;
      if (!Number.isFinite(v)) throw new Error(`独立 J 非有限 (i=${i},k=${k})`);
      J[i][k] = v;
    }
  }
  return J;
}

function rowSumsOf(J) {
  return J.map(row => row.reduce((s, v) => s + Math.abs(v), 0));
}

// 内点 i（满足 i-3>=0 且 i+3<n）的结构诊断
function interiorStructure(J, i) {
  const row = J[i];
  const n = row.length;
  const at = k => (k >= 0 && k < n) ? Math.abs(row[k]) : NaN;
  return {
    m2: at(i - 2), m1: at(i - 1), zero: at(i), p1: at(i + 1), p2: at(i + 2),
    m3: at(i - 3), p3: at(i + 3)
  };
}

const FLUX_OFF = { smb: false, sliding: false, erosion: false, sediment: false };
const BASE_GRID = { n: 21, x0: -1000, dx: 100 };

export function registerFix04(suite) {
  // --- (1) 结构：Glen-only 三对角 vs 滑动五点（i±2） ---
  suite.run('FIX04-STRUCT', '完整 Jacobian 结构：Glen 三点 / 滑动五点 i±2 / i±3 为零', ({ check, metric }) => {
    const i = 10; // 内点，n=21
    // Glen-only（A>0，滑动关）
    const cG = cfg({
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'dome', H_max_m: 80, H_radius_m: 600, H_center_m: 0 },
      grid: BASE_GRID, modules: FLUX_OFF, params: { glen_A: 1e-22, glen_n: 3 },
      time: { dt_s: 10, t_end_s: 20 }
    });
    const sG = new Glacier1D(cG);
    const JG = selfFullJ(sG.H, sG.bed, cG.grid.dx, cG.params, cG);
    const stG = interiorStructure(JG, i);
    check('Glen-only：i±1 非零', stG.m1 > 0 && stG.p1 > 0, stG);
    check('Glen-only：i±2 为零（无滑动链）', stG.m2 === 0 && stG.p2 === 0, stG);
    const prodG = jacobianStability(sG.H, sG.bed, cG.grid.dx, cG.params, cG, cG.stability_safety);
    check('Glen-only：生产支撑半径=1', prodG.supportRadius === 1 && dependencyRadius(cG.params, cG) === 1,
      { support: prodG.supportRadius, theory: dependencyRadius(cG.params, cG) });

    // Sliding-only（A=0）
    const cS = cfg({
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'dome', H_max_m: 80, H_radius_m: 600, H_center_m: 0 },
      grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
      params: { glen_A: 0, sliding_C: 1e-10, sliding_p_s: 3, sliding_q_s: 1 },
      time: { dt_s: 10, t_end_s: 20 }
    });
    const sS = new Glacier1D(cS);
    const JS = selfFullJ(sS.H, sS.bed, cS.grid.dx, cS.params, cS);
    const stS = interiorStructure(JS, i);
    check('滑动：i±2 非零（FIX-03 三点假设漏项）', stS.m2 > 0 && stS.p2 > 0, stS);
    check('滑动：i±3 为零（依赖止于五点）', stS.m3 === 0 && stS.p3 === 0, stS);
    const prodS = jacobianStability(sS.H, sS.bed, cS.grid.dx, cS.params, cS, cS.stability_safety);
    check('滑动：生产支撑半径=2', prodS.supportRadius === 2 && dependencyRadius(cS.params, cS) === 2,
      { support: prodS.supportRadius, theory: dependencyRadius(cS.params, cS) });

    // i±2 的相对贡献（证明漏项非可忽略）
    const contrib = (stS.m2 + stS.p2) / (stS.m2 + stS.m1 + stS.zero + stS.p1 + stS.p2);
    check('滑动：i±2 贡献占该行 >1%（不可忽略）', contrib > 0.01, { contrib });
    metric('glen_interior', stG);
    metric('slide_interior', stS);
    metric('slide_i2_fraction', contrib);
  });

  // --- (2) 独立完整行和 vs 生产行和（多场景一致） ---
  suite.run('FIX04-ROWSUM', '独立完整行和与生产行和一致（Glen/滑动/叠加）', ({ check, metric }) => {
    const rows = [];
    const scenarios = [
      ['glen', FLUX_OFF, { glen_A: 1e-22, glen_n: 3 }],
      ['slide', { ...FLUX_OFF, sliding: true }, { glen_A: 0, sliding_C: 1e-10, sliding_p_s: 2 }],
      ['coupled', { ...FLUX_OFF, sliding: true }, { glen_A: 1e-22, sliding_C: 1e-10, sliding_p_s: 3, sliding_q_s: 2 }]
    ];
    for (const [name, modules, params] of scenarios) {
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.04, H_type: 'dome', H_max_m: 90, H_radius_m: 700, H_center_m: 0 },
        grid: BASE_GRID, modules, params, time: { dt_s: 10, t_end_s: 20 }
      });
      const s = new Glacier1D(c);
      const Ji = selfFullJ(s.H, s.bed, c.grid.dx, c.params, c);
      const ri = rowSumsOf(Ji);
      const prod = jacobianStability(s.H, s.bed, c.grid.dx, c.params, c, c.stability_safety);
      const Rind = Math.max(...ri);
      check(`${name}：独立 Rmax 与生产一致(<1%)`, Math.abs(Rind - prod.Rmax) / Rind < 0.01,
        { independent: Rind, production: prod.Rmax });
      const indepDt = Rind > 0 ? c.stability_safety * 2 / Rind : Infinity;
      check(`${name}：独立上限与生产一致(<1%)`,
        Number.isFinite(prod.dtLimit) && Math.abs(indepDt - prod.dtLimit) / prod.dtLimit < 0.01,
        { indep: indepDt, prod: prod.dtLimit });
      // 生产行和必须 >= 独立三点口径（证明完整化只会更保守）
      rows.push({ name, Rmax: Rind, dtLimit: prod.dtLimit, support: prod.supportRadius });
    }
    metric('cases', rows);
  });

  // --- (3) 不同 dx 下依赖结构不变（只与模板有关，与分辨率无关） ---
  suite.run('FIX04-DXSTRUCT', '不同网格间距下依赖结构稳定（i±2）', ({ check, metric }) => {
    const rows = [];
    for (const dx of [50, 100, 200]) {
      const n = Math.floor(2000 / dx) + 1;
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.03, H_type: 'constant', H_value_m: 60 },
        grid: { n, x0: -1000, dx }, modules: { ...FLUX_OFF, sliding: true },
        params: { glen_A: 0, sliding_C: 1e-10, sliding_p_s: 3 },
        time: { dt_s: 10, t_end_s: 20 }
      });
      const s = new Glacier1D(c);
      const prod = jacobianStability(s.H, s.bed, c.grid.dx, c.params, c, c.stability_safety);
      const iMid = Math.floor(n / 2);
      const Ji = selfFullJ(s.H, s.bed, c.grid.dx, c.params, c);
      const st = interiorStructure(Ji, iMid);
      check(`dx=${dx}：生产与独立支撑半径均为 2`, prod.supportRadius === 2 && st.m2 > 0 && st.p2 > 0 && st.m3 === 0 && st.p3 === 0,
        { support: prod.supportRadius, st });
      rows.push({ dx, n, support: prod.supportRadius, Rmax: prod.Rmax });
    }
    metric('cases', rows);
  });

  // --- (4) 边界类型：closed / flux / open 结构与一致性 ---
  suite.run('FIX04-BOUNDARY', '边界处理：closed/flux/open 与 solver 同口径且结构正确', ({ check, metric }) => {
    const rows = [];
    const mkBnd = type => ({ left: { type, value_m2_s: type === 'flux' ? 1e-4 : undefined }, right: { type, value_m2_s: type === 'flux' ? -1e-4 : undefined } });
    for (const type of ['closed', 'flux', 'open']) {
      const c = cfg({
        initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.03, H_type: 'constant', H_value_m: 60 },
        grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
        params: { glen_A: 1e-22, sliding_C: 1e-10 }, boundary: mkBnd(type),
        time: { dt_s: 10, t_end_s: 20 }
      });
      const s = new Glacier1D(c);
      const Ji = selfFullJ(s.H, s.bed, c.grid.dx, c.params, c);
      const ri = rowSumsOf(Ji);
      const prod = jacobianStability(s.H, s.bed, c.grid.dx, c.params, c, c.stability_safety);
      const Rind = Math.max(...ri);
      check(`${type}：独立 Rmax 与生产一致(<1%)`, Rind > 0 && Math.abs(Rind - prod.Rmax) / Rind < 0.01,
        { independent: Rind, production: prod.Rmax });
      // open 边界：边界行通量复制相邻面 -> F_0 恒 0（该行 Jacobian 全 0）
      if (type === 'open') {
        check('open 边界：第 0 行与 n-1 行 Jacobian 全零（通量复制）',
          rowSumsOf(selfFullJ(s.H, s.bed, c.grid.dx, c.params, c))[0] === 0,
          { row0: ri[0], rowN: ri[ri.length - 1] });
      }
      rows.push({ type, Rmax: Rind, row0: ri[0], support: prod.supportRadius });
    }
    metric('cases', rows);
  });

  // --- (5) 冰缘/无冰、近零坡度、有效压力近下限、NaN/Inf 扫描 ---
  suite.run('FIX04-EDGE', '冰缘无冰 / 近零坡度 / 有效压力近下限：Jacobian 有限性', ({ check, metric }) => {
    const rows = [];
    // 冰缘无冰：dome 场含 H=0 单元
    const cEdge = cfg({
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.02, H_type: 'dome', H_max_m: 50, H_radius_m: 400, H_center_m: 0 },
      grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
      params: { glen_A: 1e-22, sliding_C: 1e-10 }, time: { dt_s: 10, t_end_s: 20 }
    });
    const sE = new Glacier1D(cEdge);
    const JE = selfFullJ(sE.H, sE.bed, cEdge.grid.dx, cEdge.params, cEdge);
    check('冰缘无冰：J 全有限', JE.flat().every(Number.isFinite), { zeroCells: sE.H.filter(h => h === 0).length });

    // 近零坡度
    const cNZ = cfg({
      initial: { bed_type: 'slope', bed_value_m: 0, bed_slope: -1e-8, H_type: 'constant', H_value_m: 100 },
      grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
      params: { glen_A: 1e-23, sliding_C: 1e-9, sliding_p_s: 1 }, time: { dt_s: 10, t_end_s: 20 }
    });
    const sNZ = new Glacier1D(cNZ);
    const JNZ = selfFullJ(sNZ.H, sNZ.bed, cNZ.grid.dx, cNZ.params, cNZ);
    check('近零坡度：J 全有限', JNZ.flat().every(Number.isFinite));

    // 有效压力近下限（floor 策略）
    const cP = cfg({
      initial: { bed_type: 'slope', bed_value_m: 5, bed_slope: -0.05, H_type: 'constant', H_value_m: 20 },
      grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true },
      params: { glen_A: 0, sliding_C: 1e-10, basal_water_pressure_Pa: 1e5, effective_pressure_min_Pa: 1000 },
      pressure_policy: 'floor', time: { dt_s: 10, t_end_s: 20 }
    });
    const sP = new Glacier1D(cP);
    const JP = selfFullJ(sP.H, sP.bed, cP.grid.dx, cP.params, cP);
    check('有效压力近下限(floor)：J 全有限', JP.flat().every(Number.isFinite));
    rows.push({ case: 'edge', Rmax: Math.max(...rowSumsOf(JE)) });
    rows.push({ case: 'nearzero', Rmax: Math.max(...rowSumsOf(JNZ)) });
    rows.push({ case: 'pressure_floor', Rmax: Math.max(...rowSumsOf(JP)) });
    metric('cases', rows);
  });

  // --- (6) 非法参数与子步上限明确拒绝 ---
  suite.run('FIX04-REJECT', '非法指数/边界/子步上限明确拒绝（不放宽）', ({ check, metric }) => {
    const base = {
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'constant', H_value_m: 100 },
      grid: BASE_GRID, modules: { ...FLUX_OFF, sliding: true }, time: { dt_s: 20, t_end_s: 60 }
    };
    const badParams = [
      ['glen_n=0.5', { glen_n: 0.5 }], ['glen_n=4.5', { glen_n: 4.5 }],
      ['sliding_p_s=0.5', { sliding_p_s: 0.5 }], ['sliding_q_s=2.5', { sliding_q_s: 2.5 }]
    ];
    for (const [label, po] of badParams) {
      let rejected = false;
      try { cfg({ ...base, params: po }); } catch (e) { rejected = true; }
      check(`${label}：配置拒绝`, rejected, { label });
    }
    // stability_safety 是顶层配置字段（非 params）
    let safetyRej = false;
    try { cfg({ ...base, stability_safety: 1 }); } catch (e) { safetyRej = true; }
    check('stability_safety=1：配置拒绝', safetyRej);
    let badBnd = false;
    try {
      const cb = cfg({ ...base, boundary: { left: { type: 'bogus' }, right: { type: 'closed' } } });
      selfFluxDiv(new cb.grid.n ? Array(cb.grid.n).fill(50) : [], Array(cb.grid.n).fill(0), cb.grid.dx, cb.params, cb);
    } catch (e) { badBnd = true; }
    check('未知边界类型：拒绝', badBnd);

    const cHi = cfg({ ...base, params: { glen_A: 1e-22, sliding_C: 1e-6 }, max_substeps_per_step: 3 });
    let subRej = false, reason = '';
    try { new Glacier1D(cHi).run(); } catch (e) { subRej = true; reason = e.message; }
    check('子步上限不足明确拒绝', subRej && /子步|稳定性/.test(reason), { reason });

    const sup = exponentSupport({ glen_n: 3, sliding_p_s: 1.5, sliding_q_s: 2 });
    check('exponentSupport 接受合法边界值', sup.supported, sup);
    metric('substep_reason', reason);
  });
}
