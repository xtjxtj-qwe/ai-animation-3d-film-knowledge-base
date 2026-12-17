// ERO-03-04: controlled kinematic slide->deposit mass transfer experiment.
// Explicitly NOT a dynamic landslide/debris-flow model.
import { assertValidGrid, getSampleAreaWeights } from './grid31.js';

export function kinematicSlide(grid, options) {
  assertValidGrid(grid);
  const {
    sourceIndices,
    initialThickness_m,
    pathIndices = [],
    depositIndices = [],
    transferFraction = 0.5,
    steps = 8,
    entrainmentVolume_m3 = 0,
    sourceRetentionFraction = 0,
    outflowAtLastPathNode = true
  } = options;

  // REVIEW-FIX-03 输入验证：所有索引必须有效且唯一、非 NoData；体积与比例必须有限合法。
  const n = grid.elevation.length;
  const validIndex = (k) => Number.isInteger(k) && k >= 0 && k < n;
  const notNoData = (k) => grid.elevation[k] !== null && Number.isFinite(grid.elevation[k]);
  const unique = (arr) => new Set(arr).size === arr.length;

  if (!Array.isArray(sourceIndices) || sourceIndices.length === 0) throw new RangeError('sourceIndices required (non-empty array)');
  if (!sourceIndices.every(validIndex)) throw new RangeError('sourceIndices contains invalid index');
  if (!unique(sourceIndices)) throw new RangeError('sourceIndices must be unique');
  if (!Array.isArray(pathIndices)) throw new RangeError('pathIndices must be an array');
  if (!pathIndices.every(validIndex)) throw new RangeError('pathIndices contains invalid index');
  if (!unique(pathIndices)) throw new RangeError('pathIndices must be unique');
  if (!Array.isArray(depositIndices)) throw new RangeError('depositIndices must be an array');
  if (!depositIndices.every(validIndex)) throw new RangeError('depositIndices contains invalid index');
  if (!unique(depositIndices)) throw new RangeError('depositIndices must be unique');
  const checked = [...sourceIndices, ...pathIndices, ...depositIndices];
  if (!checked.every(notNoData)) throw new RangeError('source/path/deposit indices must not point to NoData');

  const sourceSet = new Set(sourceIndices);
  const pathSet = new Set(pathIndices);
  const depositSet = new Set(depositIndices);
  // 合法组合：source 可作为 path 起点（运动起点）；deposit 必须独立于 source 与 path。
  if ([...depositSet].some((k) => sourceSet.has(k) || pathSet.has(k))) {
    throw new RangeError('depositIndices must not overlap sourceIndices or pathIndices');
  }

  if (!(transferFraction > 0 && transferFraction < 1)) throw new RangeError('transferFraction must be in (0,1)');
  if (!(sourceRetentionFraction >= 0 && sourceRetentionFraction <= 1)) throw new RangeError('sourceRetentionFraction must be in [0,1]');
  if (!Number.isInteger(steps) || steps < 1) throw new RangeError('steps must be positive integer');
  // 卷吸未实现：必须显式为 0；非零（含负数）一律拒绝，不虚构卷吸量。
  if (entrainmentVolume_m3 !== 0) throw new RangeError('entrainment not implemented: entrainmentVolume_m3 must be exactly 0');
  if (typeof outflowAtLastPathNode !== 'boolean') throw new RangeError('outflowAtLastPathNode must be boolean');

  const areas = getSampleAreaWeights(grid);
  const thickness = new Array(n).fill(0);
  if (typeof initialThickness_m === 'number') {
    if (!(Number.isFinite(initialThickness_m) && initialThickness_m >= 0)) throw new RangeError('initialThickness_m must be finite non-negative');
    for (const k of sourceIndices) thickness[k] = initialThickness_m;
  } else if (Array.isArray(initialThickness_m) && initialThickness_m.length === n) {
    for (const k of sourceIndices) {
      const t = initialThickness_m[k];
      if (!(Number.isFinite(t) && t >= 0)) throw new RangeError(`initialThickness_m[${k}] must be finite non-negative`);
      thickness[k] = t;
    }
  } else {
    throw new RangeError('initialThickness_m must be finite non-negative scalar or full-length array');
  }
  const initialVolume = sourceIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  if (!(initialVolume >= 0)) throw new RangeError('initialVolume must be non-negative');

  const route = [...new Set([...pathIndices, ...depositIndices])];
  const initialThickness = thickness.slice();

  // 输运核心：给定初始可动体积分布，沿 route 逐步转移。输运对来源完全线性，
  // 因此可按源区独立重跑得到逐源去向，而不改变合计账本（只做线性叠加）。
  function transport(mobile0) {
    const mobile = mobile0.slice();
    const dep = new Array(n).fill(0);
    let out = 0;
    let movedVol = 0;
    let terminalVol = 0;
    for (let step = 0; step < steps; step++) {
      const next = new Array(n).fill(0);
      for (const k of route) {
        const v = mobile[k] * transferFraction;
        if (v <= 0) continue;
        const pos = route.indexOf(k);
        const dest = pos >= 0 && pos + 1 < route.length ? route[pos + 1] : null;
        mobile[k] -= v;
        movedVol += v;
        if (dest !== null) next[dest] += v;
        else if (outflowAtLastPathNode) out += v;
        else dep[k] += v;
      }
      for (const k of route) mobile[k] += next[k];
    }
    for (const k of route) {
      const v = mobile[k];
      if (v > 0) {
        if (outflowAtLastPathNode && k === route[route.length - 1]) out += v;
        else dep[k] += v;
        terminalVol += v;
      }
      mobile[k] = 0;
    }
    return { dep, out, movedVol, terminalVol, mobileVol: mobile.reduce((s, v) => s + v, 0) };
  }

  // 合计账本：与修正前完全相同的算法（所有源区可动体积叠加后一次输运）。
  const mobile0 = new Array(n).fill(0);
  for (const k of sourceIndices) {
    const v0 = initialThickness[k] * areas[k];
    mobile0[k] = v0 * (1 - sourceRetentionFraction);
    thickness[k] = initialThickness[k] * sourceRetentionFraction;
  }
  const agg = transport(mobile0);
  const deposit = agg.dep;
  const outflow = agg.out;
  const moved = agg.movedVol;
  const terminal = agg.terminalVol;

  // 逐源明细（TASK-06-02）：每个源区独立输运，分别给出剩余/输运/堆积/流出/最终去向。
  const sourceDetails = sourceIndices.map((k) => {
    const v0 = initialThickness[k] * areas[k];
    const remain = initialThickness[k] * sourceRetentionFraction * areas[k];
    const one = new Array(n).fill(0);
    one[k] = v0 * (1 - sourceRetentionFraction);
    const t = transport(one);
    const depVol = t.dep.reduce((s, v) => s + v, 0);
    return {
      sourceIndex: k,
      initialVolume_m3: v0,
      sourceRemainVolume_m3: remain,
      movedVolume_m3: t.movedVol,
      depositVolume_m3: depVol,
      outflowVolume_m3: t.out,
      terminalDepositVolume_m3: t.terminalVol,
      mobileVolume_m3: t.mobileVol,
      balanceError_m3: v0 - (remain + depVol + t.out + t.mobileVol)
    };
  });

  const remainVolume = sourceIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  const depositVolume = deposit.reduce((s, v) => s + v, 0); // deposit[] stores volume [m3]
  const mobileVolume = agg.mobileVol;
  const ledger = {
    // 守恒：V0 + Ventrain = Vsource_remain + Vdeposit + Voutflow + Vmobile
    initialVolume_m3: initialVolume,
    entrainmentVolume_m3: entrainmentVolume_m3,
    sourceRemainVolume_m3: remainVolume,
    depositVolume_m3: depositVolume,
    outflowVolume_m3: outflow,
    mobileVolume_m3: mobileVolume,
    // movedVolume 是逐步累计输运量（同一物质可被多次搬运），不是独立物质总量，不进守恒等式。
    movedVolume_m3: moved,
    movedVolumeNote: 'cumulative transported volume; not unique mass; excluded from conservation balance',
    terminalDepositVolume_m3: terminal,
    balanceError_m3: initialVolume + entrainmentVolume_m3 - (remainVolume + depositVolume + outflow + mobileVolume)
  };
  return {
    thickness,
    depositVolume: deposit,
    sourceSet: [...sourceSet],
    route,
    ledger,
    // REVIEW-FIX-06 逐源账本：用于分别核对每个源区的剩余量/输运量/最终去向。
    sourceDetails,
    truthfulness: 'P2_KINEMATIC_MASS_TRANSFER'
  };
}

export function validateSlideLedger(ledger, tol = 1e-9) {
  const problems = [];
  const fields = {
    initialVolume_m3: 'initial',
    sourceRemainVolume_m3: 'source_remain',
    depositVolume_m3: 'deposit',
    outflowVolume_m3: 'outflow',
    mobileVolume_m3: 'mobile'
  };
  for (const [f, label] of Object.entries(fields)) {
    const v = ledger[f];
    if (!Number.isFinite(v)) problems.push('nonfinite_' + label);
    else if (v < -tol) problems.push('negative_' + label);
  }
  if (ledger.entrainmentVolume_m3 !== 0) problems.push('entrainment_not_zero');
  if (Math.abs(ledger.balanceError_m3) > tol) problems.push('volume_balance_error');
  // 账本公式本身不能伪造守恒：初始体积必须真实为正、moved 必须能解释 deposit+outflow 的来源。
  if (!(ledger.initialVolume_m3 > 0)) problems.push('no_initial_mass');
  if (ledger.movedVolume_m3 < 0) problems.push('negative_moved');
  return { ok: problems.length === 0, problems };
}
