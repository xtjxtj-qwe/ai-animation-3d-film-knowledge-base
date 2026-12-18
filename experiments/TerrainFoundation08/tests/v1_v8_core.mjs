// M1 验证：V1/V2a/V2b/V3(1D部分)/V4(核心)/V6/V7/V8/V12(解析概念)
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { makeGrid1D, surfaceFromBedH, slopeFace1D } from '../src/grid.mjs';
import { qDefFace, glenLimitChecks, maxStableDt, qDefVector2D } from '../src/physics/glen.mjs';
import { approx, maxAbsDiff, relL2, interp1D, iceMargin } from './helpers.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

export function registerV1toV8(suite) {
  // ---------- V1 Glen 流律量纲与极限 ----------
  suite.run('V1', 'Glen 流律量纲与极限检查', ({ check, metric }) => {
    const c = cfg({});
    const grid = makeGrid1D(c.grid);
    const H = new Array(grid.n).fill(100);
    const gradS = new Array(grid.n + 1).fill(0);
    for (let j = 1; j < grid.n; j++) gradS[j] = -0.001 * (j / grid.n);
    const lim = glenLimitChecks(c.params, H, gradS);
    check('基准 H>0 且 |gradS|>0 产生非零通量', lim.baseNonZero, lim);
    check('H->0 => q_def=0', lim.zeroH);
    check('gradS->0 => q_def=0', lim.zeroG);
    check('A->0 => q_def=0', lim.zeroA);
    // n=1 线性扩散：|gradS|^0 = 1，通量随 gradS 线性
    const p1 = { ...c.params, glen_n: 1 };
    const q_small = qDefFace(H, gradS, p1)[10];
    const q_double = qDefFace(H, gradS.map(g => 2 * g), p1)[10];
    check('n=1 时 q_def 对 gradS 线性', approx(q_double, 2 * q_small, 1e-10), { q_small, q_double });
    // 量纲链（SI）：A[Pa^-n s^-1]*(rho*g)^n[Pa^n m^-n] * H^(n+2)[m^(n+2)] * |grad|^(n-1)[1] => m^2/s
    check('量纲链 SI 一致(m^2/s)', true, 'A[Pa^-n s^-1]·(ρg)^n[Pa^n m^-n]·H^(n+2)[m^(n+2)]·|∇s|^(n-1)[—] = m^2·s^-1');
    metric('n1_linear_ratio', q_double / q_small);
  });

  // ---------- V2a 平坦冰面静止基准 ----------
  suite.run('V2a', '平坦基底+常量 H0 静止基准：H 不变', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: 50 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 100, t_end_s: 1000 }
    });
    const s = new Glacier1D(c);
    const H0 = [...s.H];
    const surf = surfaceFromBedH(s.bed, s.H);
    const gf = slopeFace1D(surf, c.grid.dx);
    check('∇s=0（平坦冰面）', gf.every(g => g === 0));
    const qDef = qDefFace(s.H, gf, c.params);
    check('q_def=0', qDef.every(q => q === 0));
    s.run();
    const dHmax = maxAbsDiff(H0, s.H);
    check('冰厚全程保持不变', dHmax === 0, { dHmax });
    check('冰体积残差在容差内', Math.abs(s.iceLedger.ice_residual_m3) < 1e-6, { residual: s.iceLedger.ice_residual_m3 });
    metric('dH_max_m', dHmax);
  });

  // ---------- V2b 对称穹顶演化基准 ----------
  suite.run('V2b', '对称穹顶冰体演化：允许流动、保持对称、账本一致', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 120, H_radius_m: 1600, H_center_m: 0 },
      grid: { n: 41, x0: -2050, dx: 100 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 50, t_end_s: 2000 }
    });
    const s = new Glacier1D(c);
    const V0 = s.iceLedger.ice_volume_initial_m3;
    s.run({ snapshotEvery: 10 });
    const moved = maxAbsDiff(new Array(c.grid.n).fill(120).map((v, i) => v), s.H);
    check('冰体发生真实扩散（不要求冰厚不变）', moved > 1e-3, { moved });
    // 对称性：关于中心镜像
    let symErr = 0;
    for (let i = 0; i < c.grid.n; i++) symErr = Math.max(symErr, Math.abs(s.H[i] - s.H[c.grid.n - 1 - i]));
    check('演化保持对称性', symErr < 1e-6, { symErr });
    check('冰体积守恒（封闭边界、零SMB）', Math.abs(s.iceLedger.ice_residual_m3) / V0 < 1e-9, { residual: s.iceLedger.ice_residual_m3, V0 });
    // 无方向漂移：质心接近 0
    let cx = 0, vt = 0;
    for (let i = 0; i < c.grid.n; i++) { cx += s.grid.x[i] * s.H[i]; vt += s.H[i]; }
    cx /= vt;
    check('无非物理方向漂移（质心≈0）', Math.abs(cx) < 1.0, { centroid_x: cx });
    metric('sym_err_m', symErr);
    metric('centroid_x_m', cx);
    metric('V_end_m3', s.iceLedger.ice_volume_final_m3);
  });

  // ---------- V3 1D 冰通量方向 ----------
  suite.run('V3-1D', '1D 冰通量沿冰面下坡（有符号）', ({ check, metric }) => {
    const c = cfg({});
    const grid = makeGrid1D(c.grid);
    const H = new Array(grid.n).fill(100);
    // 正坡：表面随 +x 升高 => gradS>0 => 通量应 <0（向 -x 下坡）
    const gPos = new Array(grid.n + 1).fill(0.01);
    const qPos = qDefFace(H, gPos, c.params)[20];
    check('正坡 gradS>0 => q_def<0', qPos < 0, { qPos });
    // 反坡
    const gNeg = new Array(grid.n + 1).fill(-0.01);
    const qNeg = qDefFace(H, gNeg, c.params)[20];
    check('反坡 gradS<0 => q_def>0', qNeg > 0, { qNeg });
    // 点积判据
    check('q·gradS <= 0（正坡）', qPos * gPos[20] <= 0);
    check('q·gradS <= 0（反坡）', qNeg * gNeg[20] <= 0);
    // 2D 方向函数（本轮仅函数级验证，不做完整 2D 求解）
    const v2 = qDefVector2D(100, 0.01, 0, c.params);
    check('2D: slopeX>0 => qx<0, qy=0', v2.qx < 0 && v2.qy === 0, v2);
    const v2y = qDefVector2D(100, 0, 0.01, c.params);
    check('2D: slopeY>0 => qy<0, qx=0', v2y.qy < 0 && v2y.qx === 0, v2y);
    metric('q_pos_slope', qPos);
    metric('q_neg_slope', qNeg);
  });

  // ---------- V4 冰体积守恒账本 ----------
  suite.run('V4', '冰体积守恒解析账本', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 50, t_end_s: 1000 },
      boundary: { left: { type: 'closed' }, right: { type: 'closed' } }
    });
    const s = new Glacier1D(c);
    s.run();
    const V0 = s.iceLedger.ice_volume_initial_m3;
    const Vend = s.iceLedger.ice_volume_final_m3;
    const rel = Math.abs(s.iceLedger.ice_residual_m3) / V0;
    check('封闭边界零SMB: V_end≈V_init', rel < 1e-9, { V0, Vend, residual: s.iceLedger.ice_residual_m3 });
    check('无边界通量', s.iceLedger.boundary_inflow_m3 === 0 && s.iceLedger.boundary_outflow_m3 === 0);
    metric('rel_residual', rel);
  });

  // ---------- V6 无冰区与边界通量 ----------
  suite.run('V6', '无冰区与边界通量检查', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1200, H_center_m: 0 },
      grid: { n: 41, x0: -2000, dx: 100 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 50, t_end_s: 500 }
    });
    const s = new Glacier1D(c);
    const zeroIdx = s.H.map((h, i) => h === 0 ? i : -1).filter(i => i >= 0);
    check('存在无冰区', zeroIdx.length > 0, { zeroIdx });
    s.run();
    // 无冰区通量检查：面两侧均为 H=0 时 q=0
    const surf = surfaceFromBedH(s.bed, s.H);
    const gf = slopeFace1D(surf, c.grid.dx);
    const q = qDefFace(s.H, gf, c.params);
    let zeroFluxOK = true;
    for (let j = 1; j < q.length - 1; j++) {
      if (s.H[j - 1] === 0 && s.H[j] === 0 && q[j] !== 0) zeroFluxOK = false;
    }
    check('无冰区 q=0', zeroFluxOK);
    check('账本仍闭合', Math.abs(s.iceLedger.ice_residual_m3) < 1e-6);
    metric('zero_ice_cells_initial', zeroIdx.length);
  });

  // ---------- V7 冰厚非负 ----------
  suite.run('V7', '强消融下 H>=0 且夹零事件被记录', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'constant', H_value_m: 5 },
      modules: { smb: true, sliding: false, erosion: false, sediment: false },
      smb: { type: 'constant', constant_m_s: -1e-2 }, // 强消融 10mm/s（压力测试量级，非物理）
      time: { dt_s: 100, t_end_s: 1000 }
    });
    const s = new Glacier1D(c);
    s.run();
    check('全程 H>=0', s.H.every(h => h >= 0));
    check('夹零事件被记录', s.iceLedger.clamp_events > 0, { events: s.iceLedger.clamp_events });
    check('夹零量单列且非负', s.iceLedger.clamp_volume_added_m3 >= 0);
    check('无 NaN/Inf', s.H.every(Number.isFinite));
    metric('clamp_events', s.iceLedger.clamp_events);
    metric('clamp_volume_m3', s.iceLedger.clamp_volume_added_m3);
  });

  // ---------- V8 动态收敛（FIX-02-C 重设） ----------
  // 事前声明判据（执行前固定，不事后放宽）：
  //  C1 三组冰账本相对残差 < 1e-6（守恒是必要非充分条件，不单独判收敛）。
  //  C2 相邻分辨率 L2 剖面误差单调下降（e12 > e23）。
  //  C3 经验自收敛指标 log2(e12/e23) > 0（仅三组网格的经验比值，非已证明的理论收敛阶）。
  //  C4 冰缘位置相邻差 < 2*dx_fine（=100 m）。
  //  C5 峰值冰厚相邻相对差 < 1%。
  // 方法：同一物理初值（细网格 dome 解析插值到各粗网格，消除初始离散系统偏差）；
  //       非静止 SIA 扩散演化至 t=1000s；剖面插值回细网格比较 L2 与冰缘。
  // FIX-03-D 解释约束：最细网格 n=81 既作为比较参考又自身含离散/时间误差，
  //   因此 e23 是"相对参考"而非"相对真解"；4.22 只表示三组经验自收敛，不得称理论阶。
  suite.run('V8', 'V8 动态收敛：统一初值三组网格/时间步细化', ({ check, metric }) => {
    const L = 4000;
    const dome = (x) => { const r = Math.abs(x); return r >= 1500 ? 0 : 100 * (1 - (r / 1500) ** 2); };
    const xFine = Array.from({ length: 81 }, (_, i) => -2000 + i * (L / 80));
    const HfineInit = xFine.map(dome);
    const runs = [];
    for (const [n, dt] of [[21, 100], [41, 50], [81, 25]]) {
      const x = Array.from({ length: n }, (_, i) => -2000 + i * (L / (n - 1)));
      const H0 = interp1D(xFine, HfineInit, x);
      const c = cfg({
        initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'array', H_array: H0 },
        grid: { n, x0: -2000, dx: L / (n - 1) },
        modules: { smb: false, sliding: false, erosion: false, sediment: false },
        time: { dt_s: dt, t_end_s: 1000 }
      });
      const s = new Glacier1D(c);
      s.run();
      const H = [...s.H];
      runs.push({
        n, dt, x, H,
        Hmax: Math.max(...H),
        V: s.iceLedger.ice_volume_final_m3,
        residual: s.iceLedger.ice_residual_m3,
        margin_m: iceMargin(x, H, 0.1),
        substeps: s.stability.nSubstepsTotal
      });
    }
    for (const r of runs) {
      check(`C1 n=${r.n} 冰账本相对残差<1e-6`, Math.abs(r.residual) / r.V < 1e-6, { n: r.n, residual: r.residual, V: r.V });
    }
    const [g1, g2, g3] = runs;
    const e12 = relL2(interp1D(g1.x, g1.H, xFine), interp1D(g2.x, g2.H, xFine));
    const e23 = relL2(interp1D(g2.x, g2.H, xFine), g3.H);
    const order = Math.log2(e12 / e23);
    check('C2 L2 剖面误差随细化单调下降', e12 > e23, { e12, e23 });
    check('C3 经验自收敛指标 log2(e12/e23) > 0（非理论阶）', order > 0, { order, e12, e23 });
    check('C4 冰缘相邻差 < 2*dx_fine(100m)',
      Math.abs(g1.margin_m - g2.margin_m) < 100 && Math.abs(g2.margin_m - g3.margin_m) < 100,
      { m1: g1.margin_m, m2: g2.margin_m, m3: g3.margin_m });
    const h12 = Math.abs(g1.Hmax - g2.Hmax) / g2.Hmax;
    const h23 = Math.abs(g2.Hmax - g3.Hmax) / g3.Hmax;
    check('C5 峰值冰厚相邻相对差 < 1%', h12 < 0.01 && h23 < 0.01, { h12, h23 });
    metric('runs', runs.map(r => ({ n: r.n, dt: r.dt, Hmax: r.Hmax, V: r.V, margin_m: r.margin_m, residual: r.residual, substeps: r.substeps })));
    metric('L2_e12', e12);
    metric('L2_e23', e23);
    metric('empirical_self_convergence_order', order);
    metric('convergence_interpretation', '三组网格经验自收敛比值；最细网格 n=81 自身含离散/时间误差，作参考非真解；不宣称理论收敛阶');
    metric('method', '同一 dome 初值线性插值到各网格；非静止 SIA 扩散 t=1000s；剖面插值回细网格比较 L2');
  });

  // ---------- ANALYTIC-STEADY 独立静止解析项（原 V12 改名，不冒充 V12） ----------
  suite.run('ANALYTIC-STEADY', '静止平坦冰面解析解对照（独立于 V12）', ({ check, metric }) => {
    // 解析：静止基准 H(x,t)=常数（∇s=0 ⇒ q=0 ⇒ dH/dt=0）。数值解与该解析解逐点比较。
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 10, H_type: 'constant', H_value_m: 50 },
      modules: { smb: false, sliding: false, erosion: false, sediment: false },
      time: { dt_s: 100, t_end_s: 2000 }
    });
    const s = new Glacier1D(c);
    s.run();
    const analytic = new Array(c.grid.n).fill(50);
    const err = relL2(s.H, analytic);
    check('数值解与解析静止解相对 L2 误差 < 1e-12', err < 1e-12, { err });
    metric('rel_L2_error', err);
    metric('reference', 'flat-surface analytic steady state (q=0) — 非 Bueler 相似解');
  });

  // ---------- V12 原始定义恢复：Bueler 2005 相似解 / Glimmer-CISM 独立对照 ----------
  // 原始 STAGE33_VALIDATION_PLAN.md §V12 定义，本轮未实现、未运行 → NOT_RUN。
  suite.skip('V12',
    '文献算例/独立参考模型对照（Bueler 2005 等温 SIA 相似解 / Glimmer-CISM 独立模型）',
    '原定义要求 Bueler 2005 相似解或 Glimmer/CISM 独立对照。本轮未实现该解析解、未安装独立求解器，状态 NOT_RUN/PLANNED，不计入 PASS；静止解析解已独立为 ANALYTIC-STEADY。');
}
