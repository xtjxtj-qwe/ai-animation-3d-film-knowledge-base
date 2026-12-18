// FIX-05 C：边界函数 applyBoundaryFlux 的直接行为断言。
// 不再只比较「生产 vs 独立 Jacobian」的同口径结果，而是直接验证函数输出。

import { applyBoundaryFlux } from '../src/grid.mjs';

function baseFlux(n) {
  // 内部面使用可区分的有限值，便于验证"边界处理不改变内部面通量"。
  return Array.from({ length: n + 1 }, (_, j) => -100 + j * 37.5);
}

function internal(q) {
  return q.slice(1, -1);
}

export function registerFix05Boundary(suite) {
  suite.run('FIX05-BOUNDARY', '边界函数直接断言：closed/flux/open、左右边界、非法配置、内部面不变', ({ check, metric }) => {
    const n = 6;
    const leftValue = 0.125;
    const rightValue = -0.375;

    // --- closed：左右边界面通量均为 0 ---
    const qClosed = baseFlux(n);
    const internalClosed = internal(qClosed);
    applyBoundaryFlux(qClosed, { left: { type: 'closed' }, right: { type: 'closed' } }, n);
    check('closed 左边界：面 0 通量=0', qClosed[0] === 0, { left: qClosed[0] });
    check('closed 右边界：面 n 通量=0', qClosed[n] === 0, { right: qClosed[n] });
    check('closed：内部面通量不变', JSON.stringify(internal(qClosed)) === JSON.stringify(internalClosed),
      { before: internalClosed, after: internal(qClosed) });

    // --- flux：左右分别为输入 value_m2_s ---
    const qFlux = baseFlux(n);
    const internalFlux = internal(qFlux);
    applyBoundaryFlux(qFlux, {
      left: { type: 'flux', value_m2_s: leftValue },
      right: { type: 'flux', value_m2_s: rightValue }
    }, n);
    check('flux 左边界：面 0 通量=value_m2_s', qFlux[0] === leftValue, { actual: qFlux[0], expected: leftValue });
    check('flux 右边界：面 n 通量=value_m2_s', qFlux[n] === rightValue, { actual: qFlux[n], expected: rightValue });
    check('flux：内部面通量不变', JSON.stringify(internal(qFlux)) === JSON.stringify(internalFlux),
      { before: internalFlux, after: internal(qFlux) });

    // --- open：左右复制相邻内部面通量 ---
    const qOpen = baseFlux(n);
    const firstInner = qOpen[1];
    const lastInner = qOpen[n - 1];
    const internalOpen = internal(qOpen);
    applyBoundaryFlux(qOpen, { left: { type: 'open' }, right: { type: 'open' } }, n);
    check('open 左边界：面 0 = 面 1', qOpen[0] === firstInner, { actual: qOpen[0], expected: firstInner });
    check('open 右边界：面 n = 面 n-1', qOpen[n] === lastInner, { actual: qOpen[n], expected: lastInner });
    check('open：左复制值不等于右复制值（证明分别取相邻内部面）', qOpen[0] !== qOpen[n],
      { left: qOpen[0], right: qOpen[n] });
    check('open：内部面通量不变', JSON.stringify(internal(qOpen)) === JSON.stringify(internalOpen),
      { before: internalOpen, after: internal(qOpen) });

    // --- 混合边界：左右独立生效 ---
    const qMixed = baseFlux(n);
    applyBoundaryFlux(qMixed, { left: { type: 'closed' }, right: { type: 'open' } }, n);
    check('混合边界：closed 左与 open 右分别生效', qMixed[0] === 0 && qMixed[n] === qMixed[n - 1],
      { left: qMixed[0], right: qMixed[n], innerRight: qMixed[n - 1] });

    // --- 非法配置拒绝 ---
    let unknownTypeRejected = false;
    try { applyBoundaryFlux(baseFlux(n), { left: { type: 'wall' }, right: { type: 'closed' } }, n); }
    catch { unknownTypeRejected = true; }
    check('非法边界类型拒绝', unknownTypeRejected);

    let missingLeftRejected = false;
    try { applyBoundaryFlux(baseFlux(n), { right: { type: 'closed' } }, n); }
    catch { missingLeftRejected = true; }
    check('缺失左边界配置拒绝', missingLeftRejected);

    let missingRightRejected = false;
    try { applyBoundaryFlux(baseFlux(n), { left: { type: 'closed' } }, n); }
    catch { missingRightRejected = true; }
    check('缺失右边界配置拒绝', missingRightRejected);

    let missingFluxValueRejected = false;
    try {
      applyBoundaryFlux(baseFlux(n), { left: { type: 'flux' }, right: { type: 'closed' } }, n);
    } catch { missingFluxValueRejected = true; }
    check('flux 边界缺失 value_m2_s 拒绝', missingFluxValueRejected);

    metric('boundary_types', ['closed', 'flux', 'open']);
    metric('internal_faces_unchanged', true);
    metric('production_code_changed', false);
  });
}
