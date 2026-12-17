/*
 * TASK-02 负向测试：volumeLedger / assertSameGridGeometry 网格一致性检查。
 * 每个负向用例必须证明函数“拒绝输入”（抛错或明确拒绝守恒声明），
 * 而不是只在错误文本中查找关键字。
 * 运行：node tests/test_geometry_mismatch.mjs
 * 输出：validation/stage29_geometry_mismatch_tests.json
 */
import { Recorder } from './test_utils.mjs';
import {
  createGrid, assertSameGridGeometry, GRID_GEOMETRY_FIELDS, getSampleAreaWeights
} from '../src/grid_contract.js';
import { volumeLedger, fillLedger, fillDepressionsPriorityFlood } from '../src/terrain_algorithms.js';

const R = new Recorder('Stage 29 TASK-06 geometry mismatch');

function mk(opts = {}) {
  const elevation = opts.elevation || Array(9).fill(5);
  return createGrid({
    id: opts.id || 'geom-base', width: 3, height: 3, elevation,
    dx_m: opts.dx_m != null ? opts.dx_m : 10,
    dy_m: opts.dy_m != null ? opts.dy_m : 10,
    xOrigin_m: opts.xOrigin_m != null ? opts.xOrigin_m : 0,
    yOrigin_m: opts.yOrigin_m != null ? opts.yOrigin_m : 0,
    horizontalCrs: opts.horizontalCrs || 'local_cartesian_meters',
    horizontalUnit: opts.horizontalUnit || 'm',
    verticalUnit: opts.verticalUnit || 'm',
    verticalDatum: opts.verticalDatum || 'local_reference_zero',
    boundaryPolicy: opts.boundaryPolicy || 'open_edge',
    samplingLayout: opts.samplingLayout || 'cell_centered'
  });
}
function rejects(fn) {
  let threw = false, message = '';
  try { fn(); } catch (e) { threw = true; message = (e && e.message) || String(e); }
  return { threw, message: message.slice(0, 200) };
}
const base = mk();

function mismatchCase(id, field, makeAfter) {
  const after = typeof makeAfter === 'function' ? makeAfter() : mk(makeAfter);
  const ledgerReject = rejects(() => volumeLedger(base, after));
  const directReject = rejects(() => assertSameGridGeometry(base, after));
  R.check(id, '网格一致性负向', `${field} 不一致：volumeLedger 与 assertSameGridGeometry 都必须拒绝输入`,
    'volumeLedger(base, modified) + assertSameGridGeometry(base, modified)',
    { throws: true, field },
    { volumeLedgerThrew: ledgerReject.threw, geometryAssertThrew: directReject.threw, message: ledgerReject.message },
    ledgerReject.threw && directReject.threw);
}

mismatchCase('GM-01', 'xOrigin_m', { xOrigin_m: 1 });
mismatchCase('GM-02', 'yOrigin_m', { yOrigin_m: 1 });
mismatchCase('GM-03', 'horizontalCrs', { horizontalCrs: 'EPSG:4326' });
mismatchCase('GM-04', 'verticalDatum', { verticalDatum: 'EGM2008' });
mismatchCase('GM-05', 'samplingLayout', { samplingLayout: 'grid_nodes' });
mismatchCase('GM-06', 'dx_m', { dx_m: 20 });
mismatchCase('GM-07', 'dy_m', { dy_m: 20 });
// 单位/边界策略在契约层就不允许非 m / 非 open_edge，故用派生对象直接检验几何断言；
// volumeLedger 会在 validateGridContract 阶段拒绝，两种路径都证明“不静默计算”。
mismatchCase('GM-08', 'horizontalUnit', () => ({ ...base, horizontalUnit: 'ft' }));
mismatchCase('GM-09', 'verticalUnit', () => ({ ...base, verticalUnit: 'ft' }));
mismatchCase('GM-10', 'boundaryPolicy', () => ({ ...base, boundaryPolicy: 'closed' }));

// GM-11 cellCount 不一致：grid_nodes(2×2 单元) vs cell_centered(3×3 单元) 必须拒绝；
// assertSameGridGeometry 用最小对象隔离 cellCountX、cellCountY 单独验证。
{
  const nodes = mk({ samplingLayout: 'grid_nodes' });
  const led = rejects(() => volumeLedger(nodes, base));
  const isoX = rejects(() => assertSameGridGeometry({ cellCountX: 2 }, { cellCountX: 3 }));
  const isoY = rejects(() => assertSameGridGeometry({ cellCountY: 2 }, { cellCountY: 3 }));
  R.check('GM-11', 'cellCount 负向', 'cellCountX/cellCountY 不一致必须拒绝：端到端 volumeLedger 与独立字段断言均抛错',
    'volumeLedger(grid_nodes 3×3, cell_centered 3×3) + assertSameGridGeometry 单字段',
    { throws: true, isolatedFields: ['cellCountX', 'cellCountY'] },
    { volumeLedgerThrew: led.threw, message: led.message, cellCountXThrew: isoX.threw, cellCountYThrew: isoY.threw,
      counts: { nodes: [nodes.cellCountX, nodes.cellCountY], centered: [base.cellCountX, base.cellCountY] } },
    led.threw && isoX.threw && isoY.threw);
}

// GM-12 15 个字段全部被逐项检查（含 rowOrder/width/height），缺一不可
{
  const plain = Object.fromEntries(GRID_GEOMETRY_FIELDS.map(f => [f, 'same']));
  const results = GRID_GEOMETRY_FIELDS.map(f => {
    const modified = { ...plain, [f]: 'different' };
    return { field: f, rejected: rejects(() => assertSameGridGeometry(plain, modified)).threw };
  });
  const led = volumeLedger(base, base);
  R.check('GM-12', '字段完备性', 'assertSameGridGeometry 对 15 个几何/基准字段逐项拒绝；volumeLedger 返回全部 checkedGeometryFields',
    '逐字段 assertSameGridGeometry + volumeLedger(base, base)',
    { fields: GRID_GEOMETRY_FIELDS.length, allRejected: true },
    { fields: GRID_GEOMETRY_FIELDS, results, allRejected: results.every(r => r.rejected), checkedByLedger: led.checkedGeometryFields.length, ledgerOk: led.ledgerConsistent },
    GRID_GEOMETRY_FIELDS.length === 15 && GRID_GEOMETRY_FIELDS.every(f => ['width','height','dx_m','dy_m','rowOrder','samplingLayout','cellCountX','cellCountY','xOrigin_m','yOrigin_m','horizontalCrs','horizontalUnit','verticalUnit','verticalDatum','boundaryPolicy'].includes(f)) &&
    results.every(r => r.rejected) && led.checkedGeometryFields.length === 15 && led.ledgerConsistent);
}

// GM-13 同几何但不同高程基准不允许通过“只改 verticalDatum”绕过（与 GM-04 独立重述为拒绝而非文本匹配）
{
  const after = mk({ verticalDatum: 'EGM2008' });
  let returnedNormally = false;
  try { volumeLedger(base, after); returnedNormally = true; } catch { /* expected rejection */ }
  R.check('GM-13', '高程基准负向', '不同 verticalDatum 时 volumeLedger 不返回账本对象（拒绝而非静默计算）',
    'volumeLedger(base, afterEGM2008) 返回值检查', '不返回正常账本对象',
    { returnedNormally }, !returnedNormally);
}

// GM-14 NoData 掩膜不一致：不抛错，但必须明确拒绝“守恒”声明并报告错配面积
{
  const afterElev = base.elevation.slice(); afterElev[4] = null;
  const after = mk({ elevation: afterElev });
  const led = volumeLedger(base, after);
  const w = getSampleAreaWeights(base);
  const fill = fillDepressionsPriorityFlood(after);
  const fillLed = fillLedger(after, fill);
  R.check('GM-14', 'NoData 掩膜负向', '掩膜不一致：ledgerConsistent=false 且错配面积被显式报告，不能被当作守恒；面积不重复计入',
    'volumeLedger + fillLedger 对不一致掩膜的判定',
    { ledgerConsistent: false, maskMismatchCells: 1, mismatchArea_m2: 100, includedPlusMismatch_m2: 900 },
    { ledgerConsistent: led.ledgerConsistent, maskMismatchCells: led.nodataMaskMismatchCells, maskMismatchArea_m2: led.nodataMaskMismatchArea_m2,
      includedArea_m2: led.includedControlArea_m2, sum_m2: led.includedControlArea_m2 + led.nodataMaskMismatchArea_m2, fullEqualWeight_m2: w.reduce((a, b) => a + b, 0),
      fillConserved: fillLed.conserved },
    led.ledgerConsistent === false && led.nodataMaskMismatchCells === 1 &&
    Math.abs(led.nodataMaskMismatchArea_m2 - 100) < 1e-9 &&
    Math.abs(led.includedControlArea_m2 + led.nodataMaskMismatchArea_m2 - 900) < 1e-9);
}

// GM-15 一致输入仍必须正常通过（防止负向测试把函数改成极端抛错）
{
  const afterElev = base.elevation.map((z, k) => k === 4 ? z + 2 : z);
  const after = mk({ elevation: afterElev });
  const led = volumeLedger(base, after, { expectedDeltaVolume_m3: 2 * 100 });
  R.check('GM-15', '正向对照', '几何/基准/掩膜完全一致且 expectedDelta=200 m³ 时账本正常守恒',
    'volumeLedger(base, afterValid)', { ledgerConsistent: true, residual_m3: 0 },
    { ledgerConsistent: led.ledgerConsistent, delta_m3: led.deltaVolume_m3, residual_m3: led.residual_m3, maskMismatchCells: led.nodataMaskMismatchCells },
    led.ledgerConsistent && Math.abs(led.deltaVolume_m3 - 200) < 1e-9 && led.nodataMaskMismatchCells === 0);
}

const summary = R.write('stage29_geometry_mismatch_tests.json', {
  task: 'TASK-02：网格空间位置/采样布局/高程基准一致性负向测试',
  scope: 'grid-geometry-consistency-negative-tests-not-physics-validation',
  cannot_prove: '只证明不一致输入被拒绝及掩膜不一致不声称守恒；不证明跨基准转换正确性或真实 GIS/测绘一致性。'
});
process.exit(summary.ok ? 0 : 1);
