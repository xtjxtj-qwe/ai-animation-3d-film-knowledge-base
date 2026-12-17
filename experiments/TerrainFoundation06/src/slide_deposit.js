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

  const mobile = new Array(n).fill(0);
  for (const k of sourceIndices) {
    const v0 = thickness[k] * areas[k];
    mobile[k] = v0 * (1 - sourceRetentionFraction);
    thickness[k] *= sourceRetentionFraction;
  }
  const deposit = new Array(n).fill(0);
  let outflow = 0;
  let moved = 0;

  const route = [...new Set([...pathIndices, ...depositIndices])];
  for (let step = 0; step < steps; step++) {
    const next = new Array(n).fill(0);
    for (const k of route) {
      const v = mobile[k] * transferFraction;
      if (v <= 0) continue;
      const pos = route.indexOf(k);
      const dest = pos >= 0 && pos + 1 < route.length ? route[pos + 1] : null;
      mobile[k] -= v;
      moved += v;
      if (dest !== null) next[dest] += v;
      else if (outflowAtLastPathNode) outflow += v;
      else deposit[k] += v;
    }
    for (const k of route) mobile[k] += next[k];
  }

  // Terminal mobile volume: deposit on last cell, or outflow when terminal is open.
  let terminal = 0;
  for (const k of route) {
    const v = mobile[k];
    if (v > 0) {
      if (outflowAtLastPathNode && k === route[route.length - 1]) outflow += v;
      else deposit[k] += v;
      terminal += v;
    }
    mobile[k] = 0;
  }

  const remainVolume = sourceIndices.reduce((s, k) => s + thickness[k] * areas[k], 0);
  const depositVolume = deposit.reduce((s, v) => s + v, 0); // deposit[] stores volume [m3]
  const mobileVolume = mobile.reduce((s, v) => s + v, 0);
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
