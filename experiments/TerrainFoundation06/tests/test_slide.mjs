import { check, grid, assert, approx } from './helpers.mjs';
import { kinematicSlide, validateSlideLedger } from '../src/slide_deposit.js';

export function runSlideTests() {
  const out = [];
  const g = () => grid(5, 2, Array(10).fill(10), { dx_m: 10, dy_m: 10 });

  out.push(check('D-01 体积账本闭合', () => {
    const r = kinematicSlide(g(), {
      sourceIndices: [0], initialThickness_m: 4,
      pathIndices: [0, 1, 2], depositIndices: [3],
      transferFraction: 0.5, steps: 6, sourceRetentionFraction: 0.25
    });
    const v = validateSlideLedger(r.ledger);
    assert(v.ok, 'ledger must balance: ' + v.problems.join(','));
    return r.ledger;
  }));

  out.push(check('D-02 源区保留体积为正', () => {
    const r = kinematicSlide(g(), {
      sourceIndices: [0], initialThickness_m: 4, pathIndices: [0, 1], depositIndices: [2],
      transferFraction: 0.5, steps: 4, sourceRetentionFraction: 0.25
    });
    assert(r.ledger.sourceRemainVolume_m3 > 0, 'source retention required');
    return r.ledger.sourceRemainVolume_m3;
  }));

  out.push(check('D-03 堆积体积为正', () => {
    const r = kinematicSlide(g(), {
      sourceIndices: [0], initialThickness_m: 4, pathIndices: [0, 1], depositIndices: [2],
      transferFraction: 0.5, steps: 6, sourceRetentionFraction: 0
    });
    assert(r.ledger.depositVolume_m3 > 0, 'deposit must be positive');
    return r.ledger.depositVolume_m3;
  }));

  out.push(check('D-04 未实现卷吸则 V_entrain=0', () => {
    const r = kinematicSlide(g(), {
      sourceIndices: [0], initialThickness_m: 2, pathIndices: [0, 1], depositIndices: [2],
      transferFraction: 0.5, steps: 3
    });
    assert(r.ledger.entrainmentVolume_m3 === 0, 'no fabricated entrainment');
    return r.ledger.entrainmentVolume_m3;
  }));

  out.push(check('D-05 负向：只凹不堆被拒绝', () => {
    const fake = {
      initialVolume_m3: 100, entrainmentVolume_m3: 0,
      sourceRemainVolume_m3: 0, depositVolume_m3: -10,
      outflowVolume_m3: 110, mobileVolume_m3: 0, balanceError_m3: 0
    };
    const v = validateSlideLedger(fake);
    assert(!v.ok && v.problems.includes('negative_deposit'), 'fake ledger must fail');
    return v.problems;
  }));

  out.push(check('D-06 重复运行确定性', () => {
    const opts = {
      sourceIndices: [0], initialThickness_m: 3, pathIndices: [0, 1, 2], depositIndices: [3],
      transferFraction: 0.4, steps: 8, sourceRetentionFraction: 0.1
    };
    const a = kinematicSlide(g(), opts);
    const b = kinematicSlide(g(), opts);
    assert(JSON.stringify(a.ledger) === JSON.stringify(b.ledger), 'ledger deterministic');
    return 'identical';
  }));

  out.push(check('D-07 末端开放边界流出', () => {
    const r = kinematicSlide(g(), {
      sourceIndices: [0], initialThickness_m: 4, pathIndices: [0, 1, 2], depositIndices: [],
      transferFraction: 0.6, steps: 8, outflowAtLastPathNode: true
    });
    assert(r.ledger.outflowVolume_m3 > 0, 'outflow expected');
    const v = validateSlideLedger(r.ledger);
    assert(v.ok, 'ledger with outflow must balance');
    return r.ledger.outflowVolume_m3;
  }));

  return out;
}
