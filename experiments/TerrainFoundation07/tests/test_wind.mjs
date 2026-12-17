import { makeRunner, assert, assertClose, assertThrows } from './helpers.mjs';
import {
  frictionVelocityFromWindSpeed,
  windSpeedAtHeight,
  frictionVelocityFromShearStress,
  shearStressFromFrictionVelocity,
  thresholdFrictionVelocity,
  bagnoldMassFlux,
  volumeFluxFromMassFlux,
  equilibriumConcentration,
  relaxSaturatedFlux,
  saturationProfile,
  windVectorFromMeteorological,
  duneMigrationSpeedEstimate,
  DEFAULT_AIR_DENSITY,
  DEFAULT_BULK_DENSITY,
  GRAVITY
} from '../src/wind.js';

export function runWindTests() {
  const r = makeRunner();

  r.check('W-01 对数风廓线 u* 定量反算', () => {
    const uStar = frictionVelocityFromWindSpeed({ windSpeed_m_s: 10, referenceHeight_m: 10, roughnessLength_m: 1e-3 });
    const expected = (0.4 * 10) / Math.log(10 / 1e-3);
    assertClose(uStar, expected, 1e-12, 'u* log law');
    assertClose(windSpeedAtHeight({ frictionVelocity_m_s: uStar, height_m: 10, roughnessLength_m: 1e-3 }), 10, 1e-10, 'U inverse');
    return { input: { U: 10, z: 10, z0: 1e-3 }, expected, actual: uStar, unit: 'm/s', tolerance: 1e-12 };
  });

  r.check('W-02 风切应力与摩阻速度换算', () => {
    const tau = shearStressFromFrictionVelocity(0.4343, DEFAULT_AIR_DENSITY);
    const expected = DEFAULT_AIR_DENSITY * 0.4343 * 0.4343;
    assertClose(tau, expected, 1e-12, 'tau = rho u*^2');
    assertClose(frictionVelocityFromShearStress(tau, DEFAULT_AIR_DENSITY), 0.4343, 1e-12, 'u* inverse');
    return { input: { uStar: 0.4343, rho: DEFAULT_AIR_DENSITY }, expected, actual: tau, unit: 'Pa', tolerance: 1e-12 };
  });

  r.check('W-03 起动摩阻速度公式与粒径单调性（模型范围内）', () => {
    const ut = thresholdFrictionVelocity({ grainDiameter_m: 0.00025 });
    const expected = 0.1 * Math.sqrt(((2650 - 1.225) * GRAVITY * 0.00025) / 1.225);
    assertClose(ut, expected, 1e-14, 'u*t d=250um');
    const ut2 = thresholdFrictionVelocity({ grainDiameter_m: 0.0005 });
    assertClose(ut2, ut * Math.sqrt(2), 1e-12, 'u*t scales sqrt(d) within Bagnold model');
    assert(ut2 > ut, 'coarser sand has higher threshold in this formula');
    return { input: { d_m: 0.00025 }, expected, actual: ut, unit: 'm/s', tolerance: 1e-14, note: 'real non-monotonic fine-particle cohesion not modeled' };
  });

  r.check('W-04 阈值以下与阈值处 Bagnold 通量为 0', () => {
    const ut = thresholdFrictionVelocity({ grainDiameter_m: 0.00025 });
    assert(bagnoldMassFlux({ frictionVelocity_m_s: 0.2, thresholdFrictionVelocity_m_s: ut }) === 0, 'below threshold zero');
    assert(bagnoldMassFlux({ frictionVelocity_m_s: ut, thresholdFrictionVelocity_m_s: ut }) === 0, 'at threshold zero');
    return { input: { uStar: 0.2, ut }, expected: 0, actual: 0, unit: 'kg/(m s)', tolerance: 0 };
  });

  r.check('W-05 阈值以上 Bagnold 通量公式与随风速单调增加', () => {
    const ut = thresholdFrictionVelocity({ grainDiameter_m: 0.00025 });
    const q1 = bagnoldMassFlux({ frictionVelocity_m_s: 0.4, thresholdFrictionVelocity_m_s: ut });
    const q2 = bagnoldMassFlux({ frictionVelocity_m_s: 0.5, thresholdFrictionVelocity_m_s: ut });
    const expected1 = (1.5 * 1.225 / 9.81) * Math.pow(0.4, 3);
    const expected2 = (1.5 * 1.225 / 9.81) * Math.pow(0.5, 3);
    assertClose(q1, expected1, 1e-14, 'q at 0.4');
    assertClose(q2, expected2, 1e-14, 'q at 0.5');
    assert(q2 > q1, 'flux increases with wind above threshold');
    return { input: { ut, uStar: [0.4, 0.5] }, expected: [expected1, expected2], actual: [q1, q2], unit: 'kg/(m s)', tolerance: 1e-14 };
  });

  r.check('W-06 体积通量与平衡浓度单位换算', () => {
    const q = 0.012;
    const qv = volumeFluxFromMassFlux(q, DEFAULT_BULK_DENSITY);
    assertClose(qv, q / DEFAULT_BULK_DENSITY, 1e-15, 'qv=q/rho_bulk');
    const c = equilibriumConcentration(q, 10);
    assertClose(c, q / 10, 1e-15, 'c_sat=q/U');
    return { input: { q, rho_bulk: DEFAULT_BULK_DENSITY, U: 10 }, expected: [qv, c], actual: [qv, c], unit: ['m2/s', 'kg/m2'], tolerance: 1e-15 };
  });

  r.check('W-07 饱和松弛解析解 q(L_s)=q_sat(1-e^-1)', () => {
    const qSat = 0.012;
    const q1 = relaxSaturatedFlux({ qIn_kg_m_s: 0, qSat_kg_m_s: qSat, distance_m: 10, saturationLength_m: 10 });
    assertClose(q1, qSat * (1 - Math.exp(-1)), 1e-15, 'one Ls');
    const q2 = relaxSaturatedFlux({ qIn_kg_m_s: q1, qSat_kg_m_s: qSat, distance_m: 10, saturationLength_m: 10 });
    assertClose(q2, qSat * (1 - Math.exp(-2)), 1e-15, 'two Ls');
    assertClose(saturationProfile({ qSat_kg_m_s: qSat, saturationLength_m: 10, distance_m: 10 }), q1, 1e-15, 'analytic profile');
    return { input: { qSat, Ls: 10, ds: 10 }, expected: q1, actual: q1, unit: 'kg/(m s)', tolerance: 1e-15 };
  });

  r.check('W-08 饱和长度响应：Ls 越大同一距离通量越小；Ls=0 瞬时饱和', () => {
    const qSat = 0.012;
    const qShort = relaxSaturatedFlux({ qIn_kg_m_s: 0, qSat_kg_m_s: qSat, distance_m: 10, saturationLength_m: 5 });
    const qLong = relaxSaturatedFlux({ qIn_kg_m_s: 0, qSat_kg_m_s: qSat, distance_m: 10, saturationLength_m: 30 });
    const qInstant = relaxSaturatedFlux({ qIn_kg_m_s: 0, qSat_kg_m_s: qSat, distance_m: 10, saturationLength_m: 0 });
    assert(qShort > qLong && qLong > 0, 'shorter Ls saturates faster');
    assertClose(qInstant, qSat, 1e-15, 'Ls=0 instantaneous');
    return { input: { qSat, distance: 10, Ls: [5, 30, 0] }, expected: 'qShort>qLong>0; Ls0=qSat', actual: [qShort, qLong, qInstant], unit: 'kg/(m s)', tolerance: 1e-15 };
  });

  r.check('W-09 气象风向（来向）到输沙方向（去向）坐标转换', () => {
    const east = windVectorFromMeteorological(270);
    const south = windVectorFromMeteorological(0);
    const ne = windVectorFromMeteorological(225);
    const west = windVectorFromMeteorological(90);
    assertClose(east.x, 1, 1e-12, 'west wind blows east x');
    assertClose(east.y, 0, 1e-12, 'west wind blows east y');
    assertClose(south.x, 0, 1e-12, 'north wind blows south x');
    assertClose(south.y, -1, 1e-12, 'north wind blows south y');
    assertClose(ne.x, Math.SQRT1_2, 1e-12, 'SW wind toward NE x');
    assertClose(ne.y, Math.SQRT1_2, 1e-12, 'SW wind toward NE y');
    assertClose(west.x, -1, 1e-12, 'east wind blows west x');
    assertClose(west.y, 0, 1e-12, 'east wind blows west y');
    return { input: { fromDeg: [270, 0, 225, 90] }, expected: [[1, 0], [0, -1], [0.7071, 0.7071], [-1, 0]], actual: [east, south, ne, west], unit: 'unit vector', tolerance: 1e-12 };
  });

  r.check('W-10 沙丘迁移速度量级估算公式', () => {
    const q = 0.024;
    const H = 4;
    const c = duneMigrationSpeedEstimate({ qSat_kg_m_s: q, bulkDensity_kg_m3: 1600, duneHeight_m: H });
    assertClose(c, q / (1600 * H), 1e-15, 'c_d=q/(rho H)');
    return { input: { q, H }, expected: q / (1600 * H), actual: c, unit: 'm/s', tolerance: 1e-15 };
  });

  r.check('W-11 非法风沙输入拒绝', () => {
    assertThrows(() => thresholdFrictionVelocity({ grainDiameter_m: 0 }), null, 'zero grain');
    assertThrows(() => thresholdFrictionVelocity({ grainDiameter_m: 0.00025, grainDensity_kg_m3: 1.0 }), null, 'rho_s<=rho_a');
    assertThrows(() => frictionVelocityFromWindSpeed({ windSpeed_m_s: 10, referenceHeight_m: 0.0005, roughnessLength_m: 0.001 }), null, 'z<=z0');
    assertThrows(() => frictionVelocityFromWindSpeed({ windSpeed_m_s: -1 }), null, 'negative wind');
    assertThrows(() => bagnoldMassFlux({ frictionVelocity_m_s: 0.4, thresholdFrictionVelocity_m_s: 0 }), null, 'zero threshold');
    assertThrows(() => relaxSaturatedFlux({ qIn_kg_m_s: 0, qSat_kg_m_s: 0.01, distance_m: 1, saturationLength_m: -1 }), null, 'negative Ls');
    assertThrows(() => duneMigrationSpeedEstimate({ qSat_kg_m_s: 0.01, duneHeight_m: 0 }), null, 'zero height');
    return { input: 7, expected: 'RangeError x7', actual: 'RangeError x7', unit: '-', tolerance: 0 };
  });

  return r.results;
}
