// REVIEW-FIX-01~04 新增/独立数值验证。
// 每条用例返回结构化 input/expected/actual/tolerance/fail_reason，失败原因由 check() 捕获。
import {
  check, grid, assert, approx, assertClose, assertRejects, numericCase
} from './helpers.mjs';
import { createGrid, controlSpans, openBoundaryFaces, sharedFaceLength, getSampleAreaWeights, neighborIndices } from '../src/grid31.js';
import { relaxRepose } from '../src/relaxation.js';
import { diffuseSlope, stableTimeStep } from '../src/diffusion.js';
import { infiniteSlopeFS, fsGrid } from '../src/infinite_slope.js';
import { kinematicSlide, validateSlideLedger } from '../src/slide_deposit.js';

const TOL = 1e-9;

export function runReviewFixTests() {
  const out = [];

  // ---------- FIX-02 几何辅助函数本身 ----------
  out.push(check('RF-GEO-01 cell_centered 边界法向距离 dx/2 与 dy/2', () => {
    const g = grid(3, 4, Array(12).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'cell_centered' });
    const west = openBoundaryFaces(g, 0).find((f) => f.direction === 'west');
    const south = openBoundaryFaces(g, 0).find((f) => f.direction === 'south');
    assertClose(west.normalDistance_m, 5, TOL, 'west normalDistance=dx/2');
    assertClose(south.normalDistance_m, 15, TOL, 'south normalDistance=dy/2');
    return numericCase(
      { dx_m: 10, dy_m: 30, layout: 'cell_centered', corner_index: 0 },
      { west_d: 5, south_d: 15 },
      { west_d: west.normalDistance_m, south_d: south.normalDistance_m },
      TOL, 'm', '角点两独立外露面，分别取 dx/2、dy/2'
    );
  }));

  out.push(check('RF-GEO-02 grid_nodes 控制面积与角点/边缘/内部面长', () => {
    const g = grid(4, 4, Array(16).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes' });
    const corner = controlSpans(g, 0);
    const edge = controlSpans(g, 1);
    const interior = controlSpans(g, 5);
    assertClose(corner.controlArea_m2, 10 * 30 / 4, TOL, 'corner control area');
    assertClose(edge.controlArea_m2, 10 * 30 / 2, TOL, 'edge control area');
    assertClose(interior.controlArea_m2, 10 * 30, TOL, 'interior control area');
    return numericCase(
      { dx_m: 10, dy_m: 30, layout: 'grid_nodes' },
      { corner_m2: 75, edge_m2: 150, interior_m2: 300 },
      { corner_m2: corner.controlArea_m2, edge_m2: edge.controlArea_m2, interior_m2: interior.controlArea_m2 },
      TOL, 'm2', '与 Stage29 getSampleAreaWeights 定义一致（只读复用，不改 Stage29）'
    );
  }));

  out.push(check('RF-GEO-03 dx/dy 交换后边界对称性', () => {
    const a = grid(3, 4, Array(12).fill(1), { dx_m: 10, dy_m: 30 });
    const b = grid(4, 3, Array(12).fill(1), { dx_m: 30, dy_m: 10 });
    const aWest = openBoundaryFaces(a, 0).find((f) => f.direction === 'west');
    const bSouth = openBoundaryFaces(b, 0).find((f) => f.direction === 'south');
    assertClose(aWest.normalDistance_m, bSouth.normalDistance_m, TOL, 'swap symmetry');
    assertClose(aWest.faceLength_m, bSouth.faceLength_m, TOL, 'swap face length');
    return numericCase(
      { gridA: 'dx10 dy30 west', gridB: 'dx30 dy10 south' },
      { normalDistance_m: 5, faceLength_m: 30 },
      { normalDistance_m: bSouth.normalDistance_m, faceLength_m: bSouth.faceLength_m },
      TOL, 'm', '交换 dx/dy 后 x 向边界 ↔ y 向边界'
    );
  }));

  // ---------- FIX-01 扩散开放边界独立解析算例 ----------
  // 1D 一维坡面：单单元宽度，左边界开放，ref=0。解析：V = dt*D*(z-ref)/(dx/2)*(dy) / ...
  // 用单列网格（width=2,height=3）取一个角点 west 面：面长=dy/2，法向距离=dx/2。
  out.push(check('RF-DIFF-01 开放边界流出体积解析对照（正向）', () => {
    const g = grid(3, 3, Array(9).fill(10), { dx_m: 10, dy_m: 20, samplingLayout: 'cell_centered' });
    const D = 2, dt = 0.1, ref = 0;
    const r = diffuseSlope(g, { model: 'linear', D_m2_s: D, dt_s: dt, steps: 1, boundary: 'open', boundaryReferenceElevation_m: ref });
    // 初值均一：内部无梯度，仅边界外流。解析总量 = Σ_faces dt*D*(z-ref)/d*L。
    let analytic = 0;
    for (let k = 0; k < 9; k++) {
      for (const f of openBoundaryFaces(g, k)) {
        analytic += dt * D * ((g.elevation[k] - ref) / f.normalDistance_m) * f.faceLength_m;
      }
    }
    assertClose(r.ledger.outflowVolume_m3, analytic, 1e-9, 'outflow analytic');
    assertClose(r.ledger.externalInputVolume_m3, 0, TOL, 'no input');
    return numericCase(
      { D_m2_s: D, dt_s: dt, z_m: 10, ref_m: 0, dx_m: 10, dy_m: 20 },
      { outflow_m3: analytic, input_m3: 0 },
      { outflow_m3: r.ledger.outflowVolume_m3, input_m3: r.ledger.externalInputVolume_m3 },
      1e-9, 'm3', '量纲 q[m2/s]*L[m]*dt[s]=m3；非面积乘子'
    );
  }));

  out.push(check('RF-DIFF-02 反向边界输入（ref>z）记作外部输入而非负流出', () => {
    const g = grid(3, 3, Array(9).fill(0), { dx_m: 10, dy_m: 20 });
    const D = 2, dt = 0.1, ref = 8;
    const r = diffuseSlope(g, { model: 'linear', D_m2_s: D, dt_s: dt, steps: 1, boundary: 'open', boundaryReferenceElevation_m: ref });
    assert(r.ledger.externalInputVolume_m3 > 0, 'external input must be positive');
    assert(r.ledger.outflowVolume_m3 === 0, 'outflow must be zero when ref>z');
    assertClose(r.ledger.conservationError_m3, 0, 1e-8, 'ledger with input');
    return numericCase(
      { z_m: 0, ref_m: 8, D_m2_s: D, dt_s: dt },
      { outflow_m3: 0, input_gt_zero: true, conservationError_m3: 0 },
      { outflow_m3: r.ledger.outflowVolume_m3, input_m3: r.ledger.externalInputVolume_m3, conservationError_m3: r.ledger.conservationError_m3 },
      1e-8, 'm3', '负体积转为外部输入，不得误标为负向 outflow'
    );
  }));

  out.push(check('RF-DIFF-03 水平/垂直边界面长区分（dx≠dy）', () => {
    const g = grid(3, 3, Array(9).fill(5), { dx_m: 10, dy_m: 30 });
    const r = diffuseSlope(g, { model: 'linear', D_m2_s: 1, dt_s: 0.1, steps: 1, boundary: 'open', boundaryReferenceElevation_m: 0 });
    const byDir = r.ledger.outflowByDirection_m3;
    assertClose(byDir.west, byDir.east, TOL, 'west=east');
    assertClose(byDir.south, byDir.north, TOL, 'south=north');
    // west 面长=dy=30、法向=dx/2=5；south 面长=dx=10、法向=dy/2=15 → 比值应为 (30/5)/(10/15)=9
    assertClose(byDir.west / byDir.south, 9, TOL, 'west/south face flux ratio');
    return numericCase(
      { dx_m: 10, dy_m: 30, z_m: 5 },
      { west_over_south: 9, west_m3: byDir.west, south_m3: byDir.south },
      { west_over_south: byDir.west / byDir.south, west_m3: byDir.west, south_m3: byDir.south },
      TOL, 'm3', '左右法向 dx/2、上下法向 dy/2；面长分取 dy、dx'
    );
  }));

  out.push(check('RF-DIFF-04 cell_centered 与 grid_nodes 开放边界各守恒', () => {
    const mk = (layout) => grid(4, 4, Array(16).fill(7), { dx_m: 10, dy_m: 30, samplingLayout: layout });
    const cc = diffuseSlope(mk('cell_centered'), { D_m2_s: 1, dt_s: 0.05, steps: 1, boundary: 'open', boundaryReferenceElevation_m: 0 });
    const gn = diffuseSlope(mk('grid_nodes'), { D_m2_s: 1, dt_s: 0.05, steps: 1, boundary: 'open', boundaryReferenceElevation_m: 0 });
    assertClose(cc.ledger.conservationError_m3, 0, 1e-8, 'cc ledger');
    assertClose(gn.ledger.conservationError_m3, 0, 1e-8, 'gn ledger');
    assert(cc.ledger.outflowVolume_m3 !== gn.ledger.outflowVolume_m3, 'layouts must differ');
    return numericCase(
      { layouts: ['cell_centered', 'grid_nodes'], dx_m: 10, dy_m: 30 },
      { cc_error: 0, gn_error: 0, different_outflow: true },
      { cc_error: cc.ledger.conservationError_m3, gn_error: gn.ledger.conservationError_m3, cc_outflow: cc.ledger.outflowVolume_m3, gn_outflow: gn.ledger.outflowVolume_m3 },
      1e-8, 'm3', '两种采样使用各自控制面几何，不混用'
    );
  }));

  out.push(check('RF-DIFF-05 不同时间步收敛性', () => {
    const g = grid(6, 6, Array.from({ length: 36 }, (_, k) => (k === 14 || k === 21 ? 20 : 0)), { dx_m: 10, dy_m: 10 });
    const D = 1;
    const dtMax = stableTimeStep(g, D);
    const dts = [dtMax / 2, dtMax / 8, dtMax / 32];
    const finals = dts.map((dt) => {
      const steps = Math.max(1, Math.round(1 / dt));
      return diffuseSlope(g, { model: 'linear', D_m2_s: D, dt_s: dt, steps, boundary: 'closed' }).elevation;
    });
    const diffs = [
      Math.max(...finals[0].map((v, k) => Math.abs(v - finals[2][k]))),
      Math.max(...finals[1].map((v, k) => Math.abs(v - finals[2][k])))
    ];
    assert(diffs[0] >= diffs[1], 'smaller dt should be closer to reference');
    return numericCase(
      { dt_s: dts, total_time_s: 1, dtMax_s: dtMax },
      { monotonic_convergence: true },
      { diff_coarse_m: diffs[0], diff_fine_m: diffs[1] },
      TOL, 'm', '固定总时长，步长减半误差应单调下降'
    );
  }));

  out.push(check('RF-DIFF-06 非线性正则化参数敏感性', () => {
    const g = grid(5, 5, Array.from({ length: 25 }, (_, k) => (k === 12 ? 30 : 0)), { dx_m: 10, dy_m: 10 });
    const run = (clampRatio) => diffuseSlope(g, { model: 'nonlinear', D_m2_s: 1, dt_s: 0.05, steps: 1, Sc: 0.5, clampRatio, boundary: 'closed' }).ledger.absoluteFluxVolume_m3;
    const a = run(0.5), b = run(0.9), c = run(0.99);
    assert(a < b && b < c, 'higher clampRatio (closer to Sc) must increase flux');
    return numericCase(
      { clampRatio: [0.5, 0.9, 0.99], Sc: 0.5 },
      { monotonic_increasing: true },
      { flux_m3: [a, b, c] },
      TOL, 'm3', 'clamp 越接近 1 放大因子越大但保持有限'
    );
  }));

  // ---------- FIX-04 松弛定量对照 ----------
  out.push(check('RF-REL-01 非等距网格单步定量解析', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 12, 0, 0, 0, 0], { dx_m: 10, dy_m: 30 });
    const A = getSampleAreaWeights(g)[4];
    const tanT = Math.tan(20 * Math.PI / 180);
    const Ex = 12 - 10 * tanT;
    const Ey = 12 - 30 * tanT;
    // 四邻居：左右各一、上下各一；每边体积 alpha*A/2*E，故合计 alpha*A/2*(2Ex+2Ey)=alpha*A*(Ex+Ey)
    const analytic = 0.5 * A * (Ex + Ey);
    const r = relaxRepose(g, { reposeAngleDeg: 20, alpha: 0.5, maxIterations: 1, boundary: 'closed' });
    assertClose(r.ledger.transferredVolume_m3, analytic, 1e-6, 'analytic transfer');
    return numericCase(
      { dx_m: 10, dy_m: 30, z_center_m: 12, alpha: 0.5, repose_deg: 20 },
      { transferred_m3: analytic },
      { transferred_m3: r.ledger.transferredVolume_m3 },
      1e-6, 'm3', '面积调和平均 × 超限；多邻居来源受 cap 限制'
    );
  }));

  out.push(check('RF-REL-02 每轮最大超限单调下降', () => {
    const g = grid(5, 5, Array.from({ length: 25 }, (_, k) => (k === 12 ? 40 : 0)), { dx_m: 10, dy_m: 10 });
    const r = relaxRepose(g, { reposeAngleDeg: 30, maxIterations: 30, tolerance_m: 1e-3 });
    const h = r.ledger.history;
    for (let n = 1; n < h.length; n++) {
      assert(h[n].maxExceedance_m <= h[n - 1].maxExceedance_m + TOL, `iteration ${n} exceedance increased`);
    }
    return numericCase(
      { iterations: r.ledger.iterations, tolerance_m: 1e-3 },
      { monotone_non_increasing: true },
      { first_m: h[0].maxExceedance_m, last_m: h[h.length - 1].maxExceedance_m },
      TOL, 'm', '逐轮检查，不只首尾'
    );
  }));

  out.push(check('RF-REL-03 开放边界四方向分工（dx≠dy）', () => {
    const g = grid(3, 3, Array(9).fill(20), { dx_m: 10, dy_m: 30 });
    const r = relaxRepose(g, { reposeAngleDeg: 30, alpha: 1, boundary: 'open', boundaryReferenceElevation_m: 0, maxIterations: 1 });
    const b = r.ledger.outflowByDirection_m3;
    assertClose(b.west, b.east, TOL + 1e-9, 'west=east');
    assertClose(b.south, b.north, TOL + 1e-9, 'south=north');
    assertClose(Object.values(b).reduce((s, v) => s + v, 0), r.ledger.outflowVolume_m3, 1e-9, 'direction sum');
    return numericCase(
      { dx_m: 10, dy_m: 30, z_m: 20 },
      { west_m3: b.west, south_m3: b.south, sum_eq_outflow: true },
      { west_m3: b.west, east_m3: b.east, south_m3: b.south, north_m3: b.north, total_m3: r.ledger.outflowVolume_m3 },
      1e-9, 'm3', '角点双独立面按面长占比分摊，不重复扣减'
    );
  }));

  out.push(check('RF-REL-04 floor 下限物理含义（基底以上可搬运）', () => {
    const g = grid(3, 3, [0, 0, 0, 0, 10, 0, 0, 0, 0]);
    const r = relaxRepose(g, { reposeAngleDeg: 0, alpha: 1, maxIterations: 1, floorElevation_m: 8 });
    assert(r.elevation[4] >= 8 - TOL, 'must not transfer below floor (material base)');
    const avail = (10 - 8) * getSampleAreaWeights(g)[4];
    assert(r.ledger.transferredVolume_m3 <= avail + TOL, 'transfer bounded by mass above floor');
    return numericCase(
      { z_center_m: 10, floor_m: 8, repose_deg: 0 },
      { min_elevation_m: 8, max_transfer_m3: avail },
      { final_elevation_m: r.elevation[4], transferred_m3: r.ledger.transferredVolume_m3 },
      TOL, 'm / m3', 'floor 表示不可搬运的材料基底高程，非数学截断技巧'
    );
  }));

  // ---------- FIX-04 FS 完整公式与单位 ----------
  out.push(check('RF-FS-01 含黏聚力完整公式独立算例', () => {
    const inp = { c_kPa: 10, phi_deg: 30, gamma_kN_m3: 20, depth_m: 5, beta_deg: 20, u_kPa: 0 };
    const fs = infiniteSlopeFS(inp);
    const b = 20 * Math.PI / 180, p = 30 * Math.PI / 180;
    const expected = (10e3 + (20e3 * 5 * Math.cos(b) ** 2 - 0) * Math.tan(p)) / (20e3 * 5 * Math.sin(b) * Math.cos(b));
    assertClose(fs, expected, 1e-12, 'cohesion FS');
    return numericCase(inp, { FS: expected }, { FS: fs }, 1e-12, '-', 'SI 换算：kPa*1e3=Pa, kN/m3*1e3=N/m3');
  }));

  out.push(check('RF-FS-02 含孔隙水压力完整公式独立算例', () => {
    const inp = { c_kPa: 8, phi_deg: 32, gamma_kN_m3: 19, depth_m: 4, beta_deg: 25, u_kPa: 15 };
    const fs = infiniteSlopeFS(inp);
    const b = 25 * Math.PI / 180, p = 32 * Math.PI / 180;
    const expected = (8e3 + (19e3 * 4 * Math.cos(b) ** 2 - 15e3) * Math.tan(p)) / (19e3 * 4 * Math.sin(b) * Math.cos(b));
    assertClose(fs, expected, 1e-12, 'pore-pressure FS');
    const dry = infiniteSlopeFS({ ...inp, u_kPa: 0 });
    assert(fs < dry, 'pore pressure must reduce FS');
    return numericCase(inp, { FS: expected, dry_FS_gt: true }, { FS: fs, dry_FS: dry }, 1e-12, '-', '有效应力 (γ z cos²β - u)');
  }));

  out.push(check('RF-FS-03 单位换算独立验证（同物理态两种写法）', () => {
    // 同一物理状态：c=0,u=0 时 FS=tanφ/tanβ，与重度/深度数值写法无关（只要单位一致）。
    const a = infiniteSlopeFS({ c_kPa: 0, phi_deg: 35, gamma_kN_m3: 20, depth_m: 2, beta_deg: 20, u_kPa: 0 });
    const expected = Math.tan(35 * Math.PI / 180) / Math.tan(20 * Math.PI / 180);
    assertClose(a, expected, 1e-12, 'unit-consistent FS');
    return numericCase(
      { c_kPa: 0, phi_deg: 35, gamma_kN_m3: 20, depth_m: 2, beta_deg: 20 },
      { FS: expected }, { FS: a }, 1e-12, '-', 'kPa→Pa、kN/m3→N/m3 同乘 1e3，FS 不变'
    );
  }));

  out.push(check('RF-FS-04 坡角/摩擦角/黏聚力/孔压趋势', () => {
    const base = { c_kPa: 5, phi_deg: 30, gamma_kN_m3: 20, depth_m: 3, beta_deg: 20, u_kPa: 5 };
    const betaUp = infiniteSlopeFS({ ...base, beta_deg: 30 });
    const phiUp = infiniteSlopeFS({ ...base, phi_deg: 40 });
    const cUp = infiniteSlopeFS({ ...base, c_kPa: 20 });
    const uUp = infiniteSlopeFS({ ...base, u_kPa: 15 });
    const baseFs = infiniteSlopeFS(base);
    assert(betaUp < baseFs && phiUp > baseFs && cUp > baseFs && uUp < baseFs, 'monotonic trends');
    return numericCase(
      base,
      { beta_up_down: true, phi_up_up: true, c_up_up: true, u_up_down: true },
      { base: baseFs, betaUp, phiUp, cUp, uUp },
      TOL, '-', 'β↑FS↓、φ↑FS↑、c↑FS↑、u↑FS↓'
    );
  }));

  out.push(check('RF-FS-05 NoData 邻接坡度处理', () => {
    const g = grid(3, 3, [1, 2, 3, 2, null, 4, 3, 4, 5]);
    const r = fsGrid(g, { c_kPa: 0, phi_deg: 35, gamma_kN_m3: 20, depth_m: 2 });
    assert(r.fs[4] === null, 'NoData cell must stay null');
    assert(r.fs.every((v) => v === null || Number.isFinite(v)), 'all valid FS finite');
    assert(r.validCount === 8, 'valid count excludes only NoData');
    return numericCase(
      { nodata_index: 4, layout: 'cell_centered' },
      { null_at_nodata: true, validCount: 8 },
      { center: r.fs[4], validCount: r.validCount },
      TOL, '-', 'NoData 邻接处坡度用可用邻居计算，不对 null 求导'
    );
  }));

  // ---------- FIX-03 滑移负向与多路径 ----------
  const sg = () => grid(5, 4, Array(20).fill(10), { dx_m: 10, dy_m: 10 });
  const good = (over = {}) => ({
    sourceIndices: [0], initialThickness_m: 4, pathIndices: [0, 1, 2], depositIndices: [3],
    transferFraction: 0.5, steps: 6, sourceRetentionFraction: 0.25, ...over
  });

  out.push(check('RF-SLIDE-01 源/路径/堆积索引有效唯一且非 NoData', () => {
    const g = sg();
    const withNull = grid(5, 4, Array(20).fill(10), { dx_m: 10, dy_m: 10 });
    withNull.elevation[7] = null;
    const bads = [
      ['out_of_range', good({ sourceIndices: [99] })],
      ['duplicate_source', good({ sourceIndices: [0, 0] })],
      ['bad_path', good({ pathIndices: [0, -1] })],
      ['duplicate_deposit', good({ depositIndices: [3, 3] })],
      ['nodata_source', good({ sourceIndices: [7] })]
    ];
    const rejected = [];
    for (const [label, opts] of bads) {
      const target = label === 'nodata_source' ? withNull : g;
      assertRejects(() => kinematicSlide(target, opts), label);
      rejected.push(label);
    }
    return numericCase({ cases: rejected }, { all_rejected: true }, { rejected }, TOL, '-', '索引/唯一性/NoData 全负向');
  }));

  out.push(check('RF-SLIDE-02 比例/厚度/卷吸/冲突负向', () => {
    const g = sg();
    const bads = [
      ['transfer_zero', good({ transferFraction: 0 })],
      ['transfer_one', good({ transferFraction: 1 })],
      ['retention_negative', good({ sourceRetentionFraction: -0.1 })],
      ['thickness_negative', good({ initialThickness_m: -1 })],
      ['thickness_nan', good({ initialThickness_m: NaN })],
      ['entrainment_nonzero', good({ entrainmentVolume_m3: 5 })],
      ['deposit_overlap_path', good({ depositIndices: [2] })],
      ['deposit_overlap_source', good({ depositIndices: [0] })]
    ];
    for (const [label, opts] of bads) assertRejects(() => kinematicSlide(g, opts), label);
    return numericCase({ cases: bads.map(([l]) => l) }, { all_rejected: true }, { rejected_count: bads.length }, TOL, '-', '卷吸未实现必须显式为 0');
  }));

  out.push(check('RF-SLIDE-03 多源区多路径节点账本与确定性', () => {
    const g = sg();
    const opts = {
      sourceIndices: [0, 5], initialThickness_m: [3, ...Array(19).fill(0)],
      pathIndices: [0, 1, 6, 11], depositIndices: [16, 17],
      transferFraction: 0.4, steps: 10, sourceRetentionFraction: 0.1, outflowAtLastPathNode: false
    };
    const a = kinematicSlide(g, opts);
    const b = kinematicSlide(g, opts);
    const v = validateSlideLedger(a.ledger);
    assert(v.ok, 'ledger must balance: ' + v.problems.join(','));
    assert(JSON.stringify(a.ledger) === JSON.stringify(b.ledger), 'deterministic');
    assert(a.ledger.movedVolume_m3 >= a.ledger.depositVolume_m3 - TOL, 'moved is cumulative >= final deposit');
    return numericCase(
      { sources: [0, 5], path: opts.pathIndices, deposit: opts.depositIndices, steps: 10 },
      { balanceError_m3: 0, deterministic: true },
      { balanceError_m3: a.ledger.balanceError_m3, moved_m3: a.ledger.movedVolume_m3, deposit_m3: a.ledger.depositVolume_m3 },
      TOL, 'm3', 'movedVolume 为累计输运量，不进守恒等式'
    );
  }));

  out.push(check('RF-SLIDE-04 路径终点开放流出与堆积对照', () => {
    const g = sg();
    const base = {
      sourceIndices: [0], initialThickness_m: 4, pathIndices: [0, 1, 2], depositIndices: [],
      transferFraction: 0.6, steps: 8
    };
    const out = kinematicSlide(g, { ...base, outflowAtLastPathNode: true });
    const dep = kinematicSlide(g, { ...base, outflowAtLastPathNode: false });
    assert(out.ledger.outflowVolume_m3 > 0, 'open terminal must outflow');
    // 中间路径节点未搬完的残余可在中途沉积；但终点外流模式下终点残余必须流出而非堆在终点。
    assert(out.ledger.depositVolume_m3 < dep.ledger.depositVolume_m3, 'open terminal deposits less than closed');
    assert((out.depositVolume[2] || 0) === 0, 'no deposit at open terminal cell');
    assert(dep.ledger.depositVolume_m3 > 0, 'closed terminal must deposit');
    assert(dep.ledger.outflowVolume_m3 === 0, 'closed terminal no outflow');
    assert(validateSlideLedger(out.ledger).ok && validateSlideLedger(dep.ledger).ok, 'both ledgers balance');
    return numericCase(
      { outflowAtLastPathNode: [true, false] },
      { open_outflow_gt0: true, closed_deposit_gt0: true },
      { open_outflow_m3: out.ledger.outflowVolume_m3, closed_deposit_m3: dep.ledger.depositVolume_m3 },
      TOL, 'm3', '终点规则明确区分流出与堆积'
    );
  }));

  out.push(check('RF-SLIDE-05 账本公式本身不能伪造守恒', () => {
    const fake = {
      initialVolume_m3: 100, entrainmentVolume_m3: 0, sourceRemainVolume_m3: 0,
      depositVolume_m3: 0, outflowVolume_m3: 100, mobileVolume_m3: 0,
      movedVolume_m3: -5, balanceError_m3: 0
    };
    const v = validateSlideLedger(fake);
    assert(!v.ok && v.problems.includes('negative_moved'), 'fake ledger must fail');
    return numericCase(fake, { ok: false, has_negative_moved: true }, { ok: v.ok, problems: v.problems }, TOL, '-', '负累计输运量必须被拒绝');
  }));

  // =====================================================================
  // TASK-REVIEW-FIX-06（最后一轮）：顺序边界、多源区、几何独立验证
  // =====================================================================

  // ---------- FIX-06-01 顺序更新开放边界：来源共同上限 ----------
  out.push(check('RF6-SEQ-01 一来源同时向内部邻居与开放边界转移', () => {
    const g = grid(3, 3, [10, 0, 0, 0, 0, 0, 0, 0, 0], { dx_m: 10, dy_m: 10 });
    const floor = 8;
    const r = relaxRepose(g, {
      reposeAngleDeg: 0, alpha: 1, maxIterations: 1,
      boundary: 'open', boundaryReferenceElevation_m: 0,
      floorElevation_m: floor, updateMode: 'sequential'
    });
    assert(r.elevation[0] >= floor - 1e-9, 'source must not fall below floor');
    assert(r.ledger.outflowVolume_m3 > 0, 'outflow must be positive');
    assert(r.ledger.transferredVolume_m3 > 0, 'internal transfer must occur');
    assertClose(r.ledger.conservationError_m3, 0, 1e-8, 'ledger closed');
    return numericCase(
      { mode: 'sequential', source_cell: 0, z_m: 10, floor_m: floor, dx_m: 10, dy_m: 10 },
      { min_source_z_m: floor, outflow_gt0: true, transfer_gt0: true, conservationError_m3: 0 },
      { source_z_m: r.elevation[0], outflow_m3: r.ledger.outflowVolume_m3,
        transfer_m3: r.ledger.transferredVolume_m3, conservationError_m3: r.ledger.conservationError_m3 },
      1e-8, 'm / m3', '内部与边界共用 (z-floor)*A 上限，逐笔重算'
    );
  }));

  out.push(check('RF6-SEQ-02 一来源同时面对两个开放边界', () => {
    const g = grid(3, 3, Array(9).fill(10), { dx_m: 10, dy_m: 10 });
    const floor = 8;
    const r = relaxRepose(g, {
      reposeAngleDeg: 0, alpha: 1, maxIterations: 1,
      boundary: 'open', boundaryReferenceElevation_m: 0,
      floorElevation_m: floor, updateMode: 'sequential'
    });
    const b = r.ledger.outflowByDirection_m3;
    assert(b.west > 0 && b.south > 0, 'both exposed faces at corner must outflow');
    assert(r.elevation.every((v) => v >= floor - 1e-9), 'no cell below floor');
    assertClose(b.west + b.east + b.south + b.north, r.ledger.outflowVolume_m3, 1e-9, 'direction sum');
    assertClose(r.ledger.conservationError_m3, 0, 1e-8, 'ledger closed');
    return numericCase(
      { mode: 'sequential', layout: 'cell_centered corner', dx_m: 10, dy_m: 10, floor_m: floor },
      { west_gt0: true, south_gt0: true, min_z_m: floor, conservationError_m3: 0 },
      { west_m3: b.west, south_m3: b.south, min_z_m: Math.min(...r.elevation),
        conservationError_m3: r.ledger.conservationError_m3 },
      1e-8, 'm / m3', '角点两独立外露面按面长分摊，逐笔重算来源剩余'
    );
  }));

  out.push(check('RF6-SEQ-03 非等距角点两开放方向（顺序模式）', () => {
    const g = grid(3, 3, Array(9).fill(20), { dx_m: 10, dy_m: 30 });
    const r = relaxRepose(g, {
      reposeAngleDeg: 30, alpha: 1, boundary: 'open', boundaryReferenceElevation_m: 0,
      updateMode: 'sequential', maxIterations: 1
    });
    const b = r.ledger.outflowByDirection_m3;
    assert(b.west > 0 && b.south > 0, 'both directions positive');
    assertClose(b.west, b.east, 1e-9, 'west=east');
    assertClose(b.south, b.north, 1e-9, 'south=north');
    assertClose(b.west + b.east + b.south + b.north, r.ledger.outflowVolume_m3, 1e-9, 'direction sum');
    assertClose(r.ledger.conservationError_m3, 0, 1e-8, 'ledger closed');
    return numericCase(
      { mode: 'sequential', dx_m: 10, dy_m: 30, z_m: 20 },
      { west_m3: b.west, south_m3: b.south, conservationError_m3: 0 },
      { west_m3: b.west, east_m3: b.east, south_m3: b.south, north_m3: b.north,
        conservationError_m3: r.ledger.conservationError_m3 },
      1e-8, 'm3', '顺序与非等距法向距离一致性'
    );
  }));

  out.push(check('RF6-SEQ-04 多轮顺序更新来源不低于材料基底', () => {
    const g = grid(5, 5, Array.from({ length: 25 }, (_, k) => (k === 12 ? 30 : 0)), { dx_m: 10, dy_m: 10 });
    const floor = 6;
    const r = relaxRepose(g, {
      reposeAngleDeg: 15, alpha: 0.5, boundary: 'open', boundaryReferenceElevation_m: 0,
      floorElevation_m: floor, updateMode: 'sequential', maxIterations: 25, tolerance_m: 1e-4
    });
    // floor 约束只限制“可搬运量=(z-floor)*A”；z<floor 的单元 available=0，保持原高程不再被搬运。
    // 因此正确断言：每个单元高程 >= min(初始高程, floor)。
    const ok = r.elevation.every((v, k) => v === null || v >= Math.min(g.elevation[k], floor) - 1e-9);
    assert(ok, 'no cell may transfer below its available material base');
    assert(r.elevation[12] >= floor - 1e-9, 'high source must not fall below floor');
    assertClose(r.ledger.conservationError_m3, 0, 1e-8, 'ledger closed');
    return numericCase(
      { mode: 'sequential', iterations: r.ledger.iterations, floor_m: floor, center_z0_m: 30 },
      { center_min_z_m: floor, conservationError_m3: 0 },
      { center_z_m: r.elevation[12], conservationError_m3: r.ledger.conservationError_m3 },
      1e-8, 'm / m3', '每轮每次转移后重新核对 (z-floor)*A；z<floor 单元不可搬运'
    );
  }));

  out.push(check('RF6-SEQ-05 同步模式行为不变（对照保护）', () => {
    const g = grid(3, 3, [10, 0, 0, 0, 0, 0, 0, 0, 0], { dx_m: 10, dy_m: 10 });
    const floor = 8;
    const opt = {
      reposeAngleDeg: 0, alpha: 1, maxIterations: 1,
      boundary: 'open', boundaryReferenceElevation_m: 0,
      floorElevation_m: floor, updateMode: 'synchronous'
    };
    const expected = 0.5 * getSampleAreaWeights(g)[0] * (10 - floor) * 4; // 内部两邻居 + 两面，等权时 cap 后合计 = (z-floor)*A，故为 (z-floor)*A
    const r = relaxRepose(g, opt);
    // 同步模式每来源总转移恰为 (z-floor)*A
    assertClose(r.ledger.transferredVolume_m3, getSampleAreaWeights(g)[0] * (10 - floor), 1e-9, 'sync transfer = available');
    assert(r.elevation[0] >= floor - 1e-9, 'sync source above floor');
    return numericCase(
      { mode: 'synchronous (unchanged)', source_cell: 0, z_m: 10, floor_m: floor },
      { transfer_m3: getSampleAreaWeights(g)[0] * (10 - floor) },
      { transfer_m3: r.ledger.transferredVolume_m3, outflow_m3: r.ledger.outflowVolume_m3 },
      1e-9, 'm3', '修复仅作用于 sequential 分支，同步公式未改'
    );
  }));

  // ---------- FIX-06-02 多源区分别核对 ----------
  out.push(check('RF6-SRC-01 两源区正厚度、均参与输运、逐源去向闭合', () => {
    const g = grid(5, 4, Array(20).fill(10), { dx_m: 10, dy_m: 10 });
    const th = Array(20).fill(0); th[0] = 3; th[5] = 2; // 两源区均正厚度
    const r = kinematicSlide(g, {
      sourceIndices: [0, 5], initialThickness_m: th,
      pathIndices: [0, 1, 5, 6], depositIndices: [11, 12],
      transferFraction: 0.5, steps: 12, sourceRetentionFraction: 0.1,
      outflowAtLastPathNode: false
    });
    const d = r.sourceDetails;
    assert(Array.isArray(d) && d.length === 2, 'two source details');
    assert(d.every((x) => x.initialVolume_m3 > 0), 'both sources have positive initial volume');
    assert(d.every((x) => x.movedVolume_m3 > 0), 'both sources actually transported');
    assert(d.every((x) => Math.abs(x.balanceError_m3) < 1e-9), 'each source ledger closes');
    const sumInit = d.reduce((s, x) => s + x.initialVolume_m3, 0);
    const sumDep = d.reduce((s, x) => s + x.depositVolume_m3, 0);
    const sumOut = d.reduce((s, x) => s + x.outflowVolume_m3, 0);
    assertClose(sumInit, r.ledger.initialVolume_m3, 1e-9, 'initial sum matches aggregate');
    assertClose(sumDep + sumOut, r.ledger.depositVolume_m3 + r.ledger.outflowVolume_m3, 1e-9, 'destinations match aggregate');
    return numericCase(
      { sources: [0, 5], thickness_m: [3, 2], path: [0, 1, 5, 6], deposit: [11, 12] },
      { both_moved: true, each_balanceError_m3: 0, sum_initial: sumInit },
      { src0: { moved_m3: d[0].movedVolume_m3, deposit_m3: d[0].depositVolume_m3, remain_m3: d[0].sourceRemainVolume_m3, error_m3: d[0].balanceError_m3 },
        src1: { moved_m3: d[1].movedVolume_m3, deposit_m3: d[1].depositVolume_m3, remain_m3: d[1].sourceRemainVolume_m3, error_m3: d[1].balanceError_m3 } },
      1e-9, 'm3', '逐源剩余/输运/去向分别核对，非仅总账本闭合'
    );
  }));

  out.push(check('RF6-SRC-02 源区进入 NoData 邻接被拒绝', () => {
    const g = grid(5, 4, Array(20).fill(10), { dx_m: 10, dy_m: 10 });
    g.elevation[7] = null;
    assertRejects(() => kinematicSlide(g, {
      sourceIndices: [7], initialThickness_m: 3,
      pathIndices: [7, 8], depositIndices: [9], transferFraction: 0.5, steps: 4
    }), 'source in NoData');
    assertRejects(() => kinematicSlide(g, {
      sourceIndices: [0], initialThickness_m: 3,
      pathIndices: [0, 7], depositIndices: [9], transferFraction: 0.5, steps: 4
    }), 'path through NoData');
    return numericCase(
      { nodata_index: 7, cases: ['source_in_nodata', 'path_through_nodata'] },
      { all_rejected: true },
      { all_rejected: true },
      TOL, '-', '源/路径指向 NoData 一律拒绝，不虚构物质'
    );
  }));

  // ---------- FIX-06-03 控制面几何独立验证 ----------
  out.push(check('RF6-GEO-01 cell_centered 水平/垂直共享面长', () => {
    const g = grid(4, 4, Array(16).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'cell_centered' });
    const hnb = neighborIndices(g, 5).find((n) => n.di !== 0 && n.dj === 0);
    const vnb = neighborIndices(g, 5).find((n) => n.di === 0 && n.dj !== 0);
    const hL = sharedFaceLength(g, 5, hnb.index, hnb);
    const vL = sharedFaceLength(g, 5, vnb.index, vnb);
    assertClose(hL, 30, TOL, 'horizontal shared face = dy');
    assertClose(vL, 10, TOL, 'vertical shared face = dx');
    return numericCase(
      { layout: 'cell_centered', dx_m: 10, dy_m: 30 },
      { horizontal_face_m: 30, vertical_face_m: 10 },
      { horizontal_face_m: hL, vertical_face_m: vL },
      TOL, 'm', '共享面长取控制域切向跨度交集，非面积反推'
    );
  }));

  out.push(check('RF6-GEO-02 grid_nodes 角点/边缘/内部共享面长', () => {
    const g = grid(4, 4, Array(16).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes' });
    const cornerHorizontal = neighborIndices(g, 0).find((n) => n.di !== 0 && n.dj === 0);
    const cornerVertical = neighborIndices(g, 0).find((n) => n.di === 0 && n.dj !== 0);
    const edgeBottom = neighborIndices(g, 1).find((n) => n.di !== 0 && n.dj === 0);
    const interiorH = neighborIndices(g, 5).find((n) => n.di !== 0 && n.dj === 0);
    const interiorV = neighborIndices(g, 5).find((n) => n.di === 0 && n.dj !== 0);
    const vals = {
      cornerH: sharedFaceLength(g, 0, cornerHorizontal.index, cornerHorizontal),
      cornerV: sharedFaceLength(g, 0, cornerVertical.index, cornerVertical),
      edgeH: sharedFaceLength(g, 1, edgeBottom.index, edgeBottom),
      interiorH: sharedFaceLength(g, 5, interiorH.index, interiorH),
      interiorV: sharedFaceLength(g, 5, interiorV.index, interiorV)
    };
    assertClose(vals.cornerH, 15, TOL, 'corner horizontal = dy/2');
    assertClose(vals.cornerV, 5, TOL, 'corner vertical = dx/2');
    assertClose(vals.edgeH, 15, TOL, 'edge horizontal = dy/2 corner-to-edge');
    assertClose(vals.interiorH, 30, TOL, 'interior horizontal = dy');
    assertClose(vals.interiorV, 10, TOL, 'interior vertical = dx');
    return numericCase(
      { layout: 'grid_nodes', dx_m: 10, dy_m: 30 },
      { cornerH_m: 15, cornerV_m: 5, edgeH_m: 15, interiorH_m: 30, interiorV_m: 10 },
      vals, TOL, 'm', '角点控制跨度 dx/2、dy/2；内部取全跨度'
    );
  }));

  out.push(check('RF6-GEO-03 dx/dy 交换后共享面长对称性', () => {
    const a = grid(4, 4, Array(16).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'cell_centered' });
    const b = grid(4, 4, Array(16).fill(1), { dx_m: 30, dy_m: 10, samplingLayout: 'cell_centered' });
    const hA = neighborIndices(a, 5).find((n) => n.di !== 0 && n.dj === 0);
    const vB = neighborIndices(b, 5).find((n) => n.di === 0 && n.dj !== 0);
    const la = sharedFaceLength(a, 5, hA.index, hA);
    const lb = sharedFaceLength(b, 5, vB.index, vB);
    assertClose(la, lb, TOL, 'swap symmetry');
    return numericCase(
      { gridA: 'dx10 dy30 horizontal', gridB: 'dx30 dy10 vertical' },
      { face_m: 30 },
      { faceA_m: la, faceB_m: lb }, TOL, 'm', '交换 dx/dy 后水平↔垂直面对称'
    );
  }));

  out.push(check('RF6-GEO-04 NoData 邻接不改变面长几何', () => {
    const g = grid(3, 3, [1, 1, 1, 1, 1, 1, 1, null, 1], { dx_m: 10, dy_m: 30, samplingLayout: 'cell_centered' });
    // k=7 与中心 k=4 为垂直邻居（同一列，dj=1），是四邻域内的 NoData 单元。
    const nb = neighborIndices(g, 4).find((n) => n.index === 7);
    assert(nb && nb.dj !== 0 && nb.di === 0, 'k=7 must be a vertical four-neighbor of k=4');
    const L = sharedFaceLength(g, 4, 7, nb);
    assertClose(L, 10, TOL, 'geometry independent of NoData value (vertical face = dx)');
    return numericCase(
      { layout: 'cell_centered', nodata_neighbor: 7, dx_m: 10, dy_m: 30 },
      { vertical_face_m: 10 },
      { vertical_face_m: L }, TOL, 'm', '几何辅助只看采样布局/位置，NoData 由调用方过滤'
    );
  }));

  out.push(check('RF6-GEO-05 角点两个外露面分别计算', () => {
    const cells = grid(3, 3, Array(9).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'cell_centered' });
    const nodes = grid(3, 3, Array(9).fill(1), { dx_m: 10, dy_m: 30, samplingLayout: 'grid_nodes' });
    const cfaces = openBoundaryFaces(cells, 0);
    const nfaces = openBoundaryFaces(nodes, 0);
    const pick = (fs, d) => fs.find((f) => f.direction === d);
    assertClose(pick(cfaces, 'west').faceLength_m, 30, TOL, 'cell west face=dy');
    assertClose(pick(cfaces, 'south').faceLength_m, 10, TOL, 'cell south face=dx');
    assertClose(pick(nfaces, 'west').faceLength_m, 15, TOL, 'node west face=dy/2');
    assertClose(pick(nfaces, 'south').faceLength_m, 5, TOL, 'node south face=dx/2');
    return numericCase(
      { corner_index: 0, dx_m: 10, dy_m: 30 },
      { cell_west_m: 30, cell_south_m: 10, node_west_m: 15, node_south_m: 5 },
      { cell_west_m: pick(cfaces, 'west').faceLength_m, cell_south_m: pick(cfaces, 'south').faceLength_m,
        node_west_m: pick(nfaces, 'west').faceLength_m, node_south_m: pick(nfaces, 'south').faceLength_m },
      TOL, 'm', '角点两个外露面独立给出，不重复扣减来源'
    );
  }));

  out.push(check('RF6-GEO-06 两布局开放边界通量解析对照', () => {
    const D = 1, dt = 0.1, z = 10, ref = 0;
    const analytic = (layout) => {
      const g = grid(3, 3, Array(9).fill(z), { dx_m: 10, dy_m: 30, samplingLayout: layout });
      let sum = 0;
      for (let k = 0; k < 9; k++) {
        for (const f of openBoundaryFaces(g, k)) {
          sum += dt * D * ((z - ref) / f.normalDistance_m) * f.faceLength_m;
        }
      }
      return sum;
    };
    const run = (layout) => diffuseSlope(
      grid(3, 3, Array(9).fill(z), { dx_m: 10, dy_m: 30, samplingLayout: layout }),
      { model: 'linear', D_m2_s: D, dt_s: dt, steps: 1, boundary: 'open', boundaryReferenceElevation_m: ref }
    ).ledger.outflowVolume_m3;
    const aCC = analytic('cell_centered'), rCC = run('cell_centered');
    const aGN = analytic('grid_nodes'), rGN = run('grid_nodes');
    assertClose(rCC, aCC, 1e-9, 'cell_centered analytic');
    assertClose(rGN, aGN, 1e-9, 'grid_nodes analytic');
    assert(Math.abs(aCC - aGN) > 1, 'layouts must give different total outflow');
    return numericCase(
      { dx_m: 10, dy_m: 30, z_m: 10, D_m2_s: D, dt_s: dt },
      { cell_centered_m3: aCC, grid_nodes_m3: aGN },
      { cell_centered_m3: rCC, grid_nodes_m3: rGN },
      1e-9, 'm3', '解析=Σ dt·D·(z-ref)/法向距离·面长；两种布局各自独立'
    );
  }));

  return out;
}
