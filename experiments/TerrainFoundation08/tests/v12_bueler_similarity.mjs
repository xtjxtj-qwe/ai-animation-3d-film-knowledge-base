// V12-BUELER-1D：Bueler et al. (2005) Result 2 一维等温 SIA 相似解独立验证。
//
// 事前固定判据（执行前确定，不因结果事后放宽；见 STAGE33_V12_BUELER_VALIDATION.md）：
//  C1 解析解自洽：gamma=1/11（rel<1e-12）；三时刻体积相对差<1e-6；h(t,0)=t^-gamma*h1（rel<1e-10）
//  C2 SI 单位：Gamma/(n+2) 与求解器 glenCoefficient 相对差<1e-12；年制 h1→SI 因子=(sec/year)^gamma
//  C3 内部误差（|x|<0.6*L1）相对 L1：最细网格<2%，且随 dx 减小单调下降
//  C4 全剖面误差：最细网格 relL1<10%、relL2<15%（一阶显式 + min 面冰厚 + 冰缘钉扎格式；
//     文献 CISM Glide 二阶隐式在 2km 网格下误差亦集中于冰缘，rms 6.43m/max 32.8m）
//  C5 冰缘位置：|L_num-L_ana|<3*dx（最细网格），绝对误差随 dx 减小单调下降
//  C6 体积守恒：|ice_residual|/V0 < 1e-6
//  C7 趋势：解析中心厚度单调下降、解析冰缘单调扩张；数值中心厚度同趋势
//  C8 三组网格 relL1/relL2/innerL1 均单调下降；明确观测冰缘误差主导现象
//  C9 拒绝：t<=0、h1<=0、非法 n、年制 h1 误当 SI（必须显式换算）均抛错
//
// 冰缘钉扎（格式限制，非实现错误）：qDefFace 用 faceThickness=min(H_left,H_right)，
// 一旦某面一侧 H=0 则该面通量为 0，数值冰缘无法越过初始有冰区最外格点。
// 这是 V12 的主要误差来源，必须如实报告，不得删除冰缘区域美化误差。

import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { glenCoefficient } from '../src/physics/glen.mjs';
import {
  SECONDS_PER_YEAR, buelerGammaExponent, buelerGamma, buelerLambdaTilde,
  buelerH1FromCenterThickness, buelerH1ToSI, buelerThickness, buelerProfile,
  buelerMargin, buelerVolume, buelerSIUnitChecks
} from '../src/physics/bueler.mjs';
import { iceMargin } from './helpers.mjs';

const relErr = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);

function profileMetrics(xs, H, Ha, L1) {
  let l1 = 0, l2n = 0, l2d = 0, maxe = 0, den = 0;
  let inum = 0, iden = 0, ic = 0, enum_ = 0, eden = 0, ec = 0;
  for (let i = 0; i < xs.length; i++) {
    const d = Math.abs(H[i] - Ha[i]);
    l1 += d; den += Ha[i]; l2n += d * d; l2d += Ha[i] * Ha[i];
    maxe = Math.max(maxe, d);
    if (Math.abs(xs[i]) < 0.6 * L1) { inum += d; iden += Ha[i]; ic++; }
    else { enum_ += d; eden += Ha[i]; ec++; }
  }
  return {
    relL1: l1 / (den || 1),
    relL2: Math.sqrt(l2n / (l2d || 1)),
    Linf: maxe,
    innerRelL1: inum / (iden || 1),
    edgeRelL1: enum_ / (eden || 1),
    innerCells: ic, edgeCells: ec,
    numMargin: iceMargin(xs, H, 0.1),
    anaMargin: L1
  };
}

function runGrid(n, dx, t0, t1, h1, params) {
  const x0 = -((n - 1) * dx) / 2;
  const xs = Array.from({ length: n }, (_, i) => x0 + i * dx);
  const H0 = buelerProfile(t0, xs, h1, params);
  const { config } = normalizeConfig({
    grid: { n, x0, dx },
    time: { dt_s: 1e8, t_end_s: t1 - t0 },
    initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'array', H_array: H0 },
    modules: { smb: false, sliding: false, erosion: false, sediment: false },
    params
  });
  requireValid(config);
  const s = new Glacier1D(config);
  s.run();
  const Ha = buelerProfile(t1, xs, h1, params);
  const m = profileMetrics(xs, s.H, Ha, buelerMargin(t1, h1, params));
  const V0 = s.iceLedger.ice_volume_initial_m3;
  return {
    n, dx, x0, xs, H: [...s.H], Ha,
    H0, ...m,
    centerNum: s.H[Math.floor(n / 2)], centerAna: Ha[Math.floor(n / 2)],
    volume: s.iceLedger.ice_volume_final_m3,
    volResidual: s.iceLedger.ice_residual_m3,
    volRelResidual: Math.abs(s.iceLedger.ice_residual_m3) / V0,
    clampEvents: s.iceLedger.clamp_events,
    substeps: s.stability.nSubstepsTotal,
    dtActualMax_s: s.stability.dtActualMax_s,
    dtLimitMin_s: s.stability.dtLimitMin_s
  };
}

export function registerV12(suite) {
  const params = { rho_ice_kg_m3: 910, gravity_m_s2: 9.81, glen_n: 3, glen_A: 1e-23 };
  const t0 = 5 * SECONDS_PER_YEAR;
  const t1 = 10 * SECONDS_PER_YEAR;
  const h1 = buelerH1FromCenterThickness(100, t0, params);
  const gamma = buelerGammaExponent(params.glen_n);

  suite.run('V12-BUELER-1D', 'Bueler 2005 一维等温 SIA 相似解：单位/初值/误差/冰缘/账本/三网格', ({ check, metric }) => {
    // --- C1a gamma 与 SI 单位 ---
    check('C1a gamma(n=3)=1/11', relErr(gamma, 1 / 11) < 1e-12, { gamma, expected: 1 / 11 });
    const unit = buelerSIUnitChecks(params);
    check('C1a Gamma=2(rho g)^n A 有限正', Number.isFinite(unit.Gamma) && unit.Gamma > 0, { Gamma: unit.Gamma });

    // --- C2 SI 换算与求解器 C 一致 ---
    check('C2a Gamma/(n+2) == glenCoefficient（同 SIA 方程约定）',
      relErr(unit.C_solver_via_Gamma, glenCoefficient(params)) < 1e-12,
      { viaGamma: unit.C_solver_via_Gamma, solver: glenCoefficient(params) });
    check('C2b 年制 h1→SI 因子=(sec/year)^gamma',
      relErr(unit.h1_year_to_si_factor, Math.pow(SECONDS_PER_YEAR, gamma)) < 1e-12,
      { factor: unit.h1_year_to_si_factor, expected: Math.pow(SECONDS_PER_YEAR, gamma) });
    check('C2c h1 量纲指数=m*s^gamma（非纯厚度）',
      relErr(unit.h1_si_unit_exponent_s, gamma) < 1e-12,
      { exponent: unit.h1_si_unit_exponent_s });
    metric('unit_checks', unit);

    // --- C9 非法输入拒绝 ---
    let rej = 0;
    for (const [t, h] of [[0, h1], [-1, h1], [t0, 0], [t0, -1]]) {
      try { buelerThickness(t, 0, h, params); } catch { rej++; }
    }
    try { buelerGammaExponent(0); } catch { rej++; }
    check('C9 非法 t/h1/n 均拒绝', rej === 5, { rejected: rej });
    // 年制 h1 若被误当 SI 使用，中心厚度不等于参考值（证明必须显式换算）
    const h1Wrong = 100; // 误把"以年给出的 h1"当 SI
    check('C9 年制 h1 误当 SI 会得到错误中心厚度（拒绝静默混用）',
      relErr(buelerThickness(t0, 0, h1Wrong, params), 100) > 0.1,
      { wrongCenter: buelerThickness(t0, 0, h1Wrong, params), correctCenter: 100 });

    // --- C1b 解析解自洽：h(t,0)=t^-gamma*h1；体积守恒；趋势 ---
    const Hc0 = buelerThickness(t0, 0, h1, params);
    const Hc1 = buelerThickness(t1, 0, h1, params);
    check('C1b h(t0,0)=参考中心厚度 100m', relErr(Hc0, 100) < 1e-10, { Hc0 });
    const V0a = buelerVolume(t0, h1, params);
    const V1a = buelerVolume(t1, h1, params);
    const mVa = buelerVolume(2 * t1, h1, params);
    check('C1c 解析体积三时刻守恒（零积累）',
      relErr(V1a, V0a) < 1e-6 && relErr(mVa, V0a) < 1e-6,
      { V0a, V1a, mVa });
    const Ls = [t0, 1.5 * t0, 2 * t0].map(t => buelerMargin(t, h1, params));
    check('C1d 解析冰缘随 t^gamma 单调扩张', Ls[0] < Ls[1] && Ls[1] < Ls[2], { Ls });
    check('C1e 解析中心厚度随时间衰减', Hc1 < Hc0, { Hc0, Hc1 });
    metric('analytic', { t0, t1, h1, Hc0, Hc1, V0a, Ls, gamma });

    // --- A1/A2：解析初值与多时刻剖面 ---
    const xsCheck = [-600, -400, 0, 400, 600];
    const p0 = buelerProfile(t0, xsCheck, h1, params);
    const p1 = buelerProfile(t1, xsCheck, h1, params);
    check('A1 解析初值非负有限且中心最大', p0.every(v => Number.isFinite(v) && v >= 0) && p0[2] === Math.max(...p0), { p0 });
    check('A1 解析初值关于 x=0 对称', relErr(p0[0], p0[4]) < 1e-12 && relErr(p0[1], p0[3]) < 1e-12);
    check('A2 不同时刻解析剖面存在且中心下降', p1.every(v => Number.isFinite(v) && v >= 0) && p1[2] < p0[2], { p0, p1 });
    const outside = buelerThickness(t0, buelerMargin(t0, h1, params) + 1, h1, params);
    check('A2 |x|>=L(t) 冰厚为 0', outside === 0, { outside });

    // --- C6/C8：三组网格真实对照 ---
    const grids = [[21, 80], [41, 40], [81, 20]].map(([n, dx]) => runGrid(n, dx, t0, t1, h1, params));
    for (const g of grids) {
      check(`C6 n=${g.n} 体积相对残差<1e-6（封闭+零SMB）`, g.volRelResidual < 1e-6,
        { n: g.n, residual: g.volResidual, V: g.volume });
      check(`C6 n=${g.n} 无 NaN/负厚/夹零`, g.H.every(v => Number.isFinite(v) && v >= 0) && g.clampEvents === 0);
      check(`C7 n=${g.n} 数值中心厚度随时间衰减`, g.centerNum < Hc0,
        { centerNum: g.centerNum, Hc0 });
    }
    const [g1, g2, g3] = grids;
    // --- A3/A4/A5：最细网格误差范数（C3/C4 事前判据）---
    check('A3 最细网格相对 L1 < 10%', g3.relL1 < 0.10, { relL1: g3.relL1 });
    check('A4 最细网格相对 L2 < 15%', g3.relL2 < 0.15, { relL2: g3.relL2 });
    check('A5 最细网格内部相对 L1 < 2%', g3.innerRelL1 < 0.02, { innerRelL1: g3.innerRelL1 });
    check('C3 内部误差随网格细化单调下降', g1.innerRelL1 > g2.innerRelL1 && g2.innerRelL1 > g3.innerRelL1,
      { e1: g1.innerRelL1, e2: g2.innerRelL1, e3: g3.innerRelL1 });
    check('C8 全剖面 L1/L2 随网格细化单调下降',
      g1.relL1 > g2.relL1 && g2.relL1 > g3.relL1 && g1.relL2 > g2.relL2 && g2.relL2 > g3.relL2,
      { L1: grids.map(g => g.relL1), L2: grids.map(g => g.relL2) });
    // --- A6：冰缘位置独立判定（最外 H>0.1 格点）---
    const marginErrs = grids.map(g => Math.abs(g.numMargin - g.anaMargin));
    check('A6 最细网格冰缘误差 < 3*dx', marginErrs[2] < 3 * g3.dx,
      { errs: marginErrs, dx: grids.map(g => g.dx), ana: g3.anaMargin });
    check('C5 冰缘绝对误差随网格细化下降', marginErrs[0] > marginErrs[1] && marginErrs[1] > marginErrs[2], { marginErrs });
    check('C8 冰缘误差主导被明确观测（edgeRelL1 > innerRelL1）',
      g3.edgeRelL1 > g3.innerRelL1, { edge: g3.edgeRelL1, inner: g3.innerRelL1 });

    metric('grids', grids.map(g => ({
      n: g.n, dx: g.dx, relL1: g.relL1, relL2: g.relL2, Linf: g.Linf,
      innerRelL1: g.innerRelL1, edgeRelL1: g.edgeRelL1,
      numMargin: g.numMargin, anaMargin: g.anaMargin,
      marginErr: Math.abs(g.numMargin - g.anaMargin),
      volRelResidual: g.volRelResidual, substeps: g.substeps,
      dtActualMax_s: g.dtActualMax_s, dtLimitMin_s: g.dtLimitMin_s
    })));
    metric('empirical_grid_error_order_L1', Math.log2(g2.relL1 / g3.relL1));
    metric('limitation', 'ice-margin pinning by min-face-thickness: numerical margin cannot advance beyond outermost initially-iced cell; error dominated by margin; not a physics validation');
  });

  // V12-CISM：保持 NOT_RUN，不冒充 Bueler PASS 为整体 PASS。
  suite.skip('V12-CISM',
    'CISM/Glimmer 独立参考模型对照（未安装、未运行）',
    '调研见 STAGE33_V12_CISM_RESEARCH.md：官方仓库 CISM/cism，当前发布 2.0.x（GMD 论文描述 2.1）；LGPL（官网）/开源；Fortran90+CMake+netCDF(+MPI)，需 Linux/Mac 编译环境。Bueler/Halfar 解析测试存在但为 2D 径向，非本 1D 直接可比；本环境未安装，状态 NOT_RUN，不计入 PASS。');
}
