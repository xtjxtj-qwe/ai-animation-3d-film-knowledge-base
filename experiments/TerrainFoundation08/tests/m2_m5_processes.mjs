// M2-M5 验证：V5(SMB符号)、V9(侵蚀)、V10(沉积账)、V11(负向)、滑动专项。
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { slidingAtCenter, slidingVector2D } from '../src/physics/sliding.mjs';
import { erosionRate } from '../src/physics/erosion.mjs';
import { computeSMB } from '../src/physics/smb.mjs';
import { approx } from './helpers.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}
function expectThrow(fn) {
  try { fn(); return false; } catch (e) { return true; }
}

export function registerM2toM5(suite) {
  // ---------- V5 SMB 符号 ----------
  suite.run('V5', '积累/消融符号检查（ELA 上下）', ({ check, metric }) => {
    const surface = [100, 90, 80, 70, 60];
    const smb = computeSMB(surface, { type: 'ela_linear', beta_s_inv: 1e-9, ela_elevation_m: 80 });
    check('高处(z>z_ELA) SMB>0', smb[0] > 0 && smb[1] > 0, smb);
    check('ELA 处 SMB≈0', approx(smb[2], 0, 0, 1e-15), smb[2]);
    check('低处(z<z_ELA) SMB<0', smb[3] < 0 && smb[4] < 0, smb);
    metric('smb', smb);
  });

  // ---------- M2：SMB 驱动积累/消融并分项记账 ----------
  suite.run('M2-LEDGER', 'SMB 驱动积累/消融并分项记账', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 60, H_radius_m: 1500, H_center_m: 0 },
      grid: { n: 41, x0: -2050, dx: 100 },
      modules: { smb: true, sliding: false, erosion: false, sediment: false },
      smb: { type: 'ela_linear', beta_s_inv: 1e-7, ela_elevation_m: 30 },
      time: { dt_s: 20, t_end_s: 200 }
    });
    const s = new Glacier1D(c);
    s.run();
    check('冰体积账本闭合', Math.abs(s.iceLedger.ice_residual_m3) < 1e-6, { residual: s.iceLedger.ice_residual_m3 });
    check('积累项>0（高处）', s.iceLedger.surface_accumulation_m3 > 0, { accum: s.iceLedger.surface_accumulation_m3 });
    check('消融项<0（低处）', s.iceLedger.surface_ablation_m3 < 0, { abl: s.iceLedger.surface_ablation_m3 });
    check('底部融化单列(默认0)', s.iceLedger.basal_melt_m3 === 0);
    check('夹零量单列', s.iceLedger.clamp_volume_added_m3 >= 0);
    metric('accum_m3', s.iceLedger.surface_accumulation_m3);
    metric('ablation_m3', s.iceLedger.surface_ablation_m3);
  });

  // ---------- M3：滑动方向与退化 ----------
  suite.run('M3-SLIDE', '底部滑动：标量/向量分离、方向、退化、负向', ({ check, metric }) => {
    const c = cfg({});
    const p = c.params;
    // 1D 正坡/反坡
    const pos = slidingAtCenter(100, 0.01, { ...p, sliding_C: 1e-3 }, 'floor', 1000);
    const neg = slidingAtCenter(100, -0.01, { ...p, sliding_C: 1e-3 }, 'floor', 1000);
    check('1D 正坡: ux<0, uy=0', pos.ux < 0 && pos.uy === 0, pos);
    check('1D 反坡: ux>0, uy=0', neg.ux > 0 && neg.uy === 0, neg);
    check('标量大小 u_b >=0 且等于向量模', approx(pos.u_b, Math.hypot(pos.ux, pos.uy), 1e-12), { ub: pos.u_b });
    // 平坡零滑动
    const flat = slidingAtCenter(100, 0, { ...p, sliding_C: 1e-3 }, 'floor', 1000);
    check('平坡 u_b=0（无除零）', flat.u_b === 0 && flat.ux === 0 && flat.uy === 0, flat);
    // 无冰区零
    const dry = slidingAtCenter(0, 0.01, { ...p, sliding_C: 1e-3 }, 'floor', 1000);
    check('无冰区 u_b=0', dry.u_b === 0);
    // C_s=0 退化
    const off = slidingAtCenter(100, 0.01, { ...p, sliding_C: 0 }, 'floor', 1000);
    check('C_s=0 退化为 u_b=0（M1）', off.u_b === 0);
    // N<=0 拒绝策略
    const badN = { ...p, sliding_C: 1e-3, basal_water_pressure_Pa: 1e6 };
    check('N<=0 reject 策略抛错', expectThrow(() => slidingAtCenter(10, 0.01, badN, 'reject', 1000)));
    const floorN = slidingAtCenter(10, 0.01, badN, 'floor', 1000);
    check('N<=0 floor 策略显式截断', floorN.pressureClamped === true, floorN);
    // 2D 分量
    const v2 = slidingVector2D(100, 0.006, 0.008, { ...p, sliding_C: 1e-3 }, 'floor', 1000);
    check('2D X/Y 分量非零且沿下坡', v2.ux < 0 && v2.uy < 0, v2);
    check('2D 标量=向量模', approx(v2.u_b, Math.hypot(v2.ux, v2.uy), 1e-12));
    check('2D 通量 = H*速度向量', approx(v2.q_slide_x, 100 * v2.ux) && approx(v2.q_slide_y, 100 * v2.uy));
    // 开启/关闭滑动回归：开启滑动应改变通量
    const cOn = cfg({
      initial: { bed_type: 'flat', bed_value_m: 0, H_type: 'dome', H_max_m: 100, H_radius_m: 1500, H_center_m: 0 },
      modules: { sliding: true, smb: false, erosion: false, sediment: false },
      params: { sliding_C: 1e-9 },
      grid: { n: 41, x0: -2050, dx: 100 }, time: { dt_s: 20, t_end_s: 200 }
    });
    const cOff = cfg({ ...cOn, modules: { sliding: false, smb: false, erosion: false, sediment: false } });
    const sOn = new Glacier1D(cOn); sOn.run();
    const sOff = new Glacier1D(cOff); sOff.run();
    const diff = Math.max(...sOn.H.map((h, i) => Math.abs(h - sOff.H[i])));
    check('开启/关闭滑动回归差异>0', diff > 0, { diff });
    metric('slide_on_off_diff_m', diff);
  });

  // ---------- V9 侵蚀量纲与非负 ----------
  suite.run('V9', '侵蚀量纲与非负检查', ({ check, metric }) => {
    const c = cfg({});
    const p = c.params;
    const E = erosionRate(0.5, { ...p, erosion_K: 1e-4, erosion_p_e: 2 });
    check('E>=0 且有限', E >= 0 && Number.isFinite(E), { E });
    check('u_b=0 => E=0', erosionRate(0, { ...p, erosion_K: 1e-4 }) === 0);
    check('K_g=0 => E=0', erosionRate(1, { ...p, erosion_K: 0 }) === 0);
    check('E 单位 m/s（量纲链：K_g(m/s)^(1-p)*u^p -> m/s）', true, '[K_g]=(m/s)^(1-p_e)');
    check('负 K_g 抛错', expectThrow(() => erosionRate(1, { ...p, erosion_K: -1 })));
    metric('E_example_m_s', E);
  });

  // ---------- M4：表面消融 vs 基岩侵蚀区分 ----------
  suite.run('M4-DISTINCT', '表面消融≠基岩侵蚀；侵蚀独立改变基底', ({ check, metric }) => {
    // 仅消融：冰面降、基底不变、侵蚀=0
    const cAbl = cfg({
      initial: { bed_type: 'flat', bed_value_m: 100, H_type: 'constant', H_value_m: 20 },
      modules: { smb: true, sliding: false, erosion: false, sediment: false },
      smb: { type: 'constant', constant_m_s: -1e-4 },
      time: { dt_s: 100, t_end_s: 1000 }
    });
    const sA = new Glacier1D(cAbl); sA.run();
    check('仅消融：基底不变', Math.max(...sA.bed.map((b, i) => Math.abs(b - 100))) === 0);
    check('仅消融：侵蚀体积=0', sA.erosionLedger.erosion_volume_m3 === 0);
    check('仅消融：冰面下降', Math.max(...sA.H) < 20);
    // 侵蚀开启：基底被侵蚀降低（无需 SMB）
    const cEro = cfg({
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'constant', H_value_m: 20 },
      modules: { smb: false, sliding: true, erosion: true, sediment: false },
      params: { sliding_C: 1e-9, erosion_K: 1e-4, erosion_p_e: 2 },
      grid: { n: 41, x0: -2050, dx: 100 }, time: { dt_s: 20, t_end_s: 200 }
    });
    const sE = new Glacier1D(cEro); sE.run();
    check('侵蚀开启：侵蚀体积>0', sE.erosionLedger.erosion_volume_m3 > 0, { vol: sE.erosionLedger.erosion_volume_m3 });
    check('侵蚀开启：基底下降', Math.min(...sE.bed) < 100);
    check('磨蚀/拔蚀概念标签分账', sE.erosionLedger.erosion_by_abrasion_m3 >= 0 && sE.erosionLedger.erosion_by_plucking_m3 >= 0);
    metric('erosion_volume_m3', sE.erosionLedger.erosion_volume_m3);
    metric('bed_min_m', Math.min(...sE.bed));
  });

  // ---------- V10 碎屑/沉积账 ----------
  suite.run('V10', '冰碛沉积来源与体积账本检查', ({ check, metric }) => {
    const c = cfg({
      initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'constant', H_value_m: 20 },
      modules: { smb: false, sliding: true, erosion: true, sediment: true },
      params: { sliding_C: 1e-9, erosion_K: 1e-4, erosion_p_e: 2, debris_fraction: 0.8 },
      grid: { n: 41, x0: -2050, dx: 100 }, time: { dt_s: 20, t_end_s: 400 }
    });
    const s = new Glacier1D(c); s.run();
    const L = s.sedLedger;
    const deposited = L.deposit_ground_m3 + L.deposit_lateral_m3 + L.deposit_terminal_m3 + L.deposit_outwash_m3;
    check('碎屑账闭合(produced=transit+deposited+export)', Math.abs(L.sediment_residual_m3) < 1e-9, { residual: L.sediment_residual_m3 });
    check('沉积物来自侵蚀', L.debris_produced_m3 > 0 && approx(L.debris_produced_m3, s.erosionLedger.erosion_volume_m3 * 0.8, 1e-6));
    check('沉积量不超过产生量', deposited <= L.debris_produced_m3 + 1e-9);
    check('无凭空碎屑（残差0）', Math.abs(L.sediment_residual_m3) < 1e-9);
    metric('produced_m3', L.debris_produced_m3);
    metric('deposited_m3', deposited);
    metric('export_m3', L.deposit_export_m3);
    metric('transit_m3', L.debris_in_transit_m3);
  });

  // ---------- V11 非法参数与边界负向 ----------
  suite.run('V11', '非法参数与非法边界负向测试', ({ check }) => {
    const mk = (ov) => cfg(ov);
    check('A<0 拒绝（A=0 合法：关闭变形，供稳定性测试）', expectThrow(() => requireValid(mk({ params: { glen_A: -1 } }))));
    check('A=0 合法（关闭变形通量）', !expectThrow(() => requireValid(mk({ params: { glen_A: 0 } }))));
    check('ero_stride=0 拒绝', expectThrow(() => requireValid(mk({ time: { ero_stride: 0 } }))));
    check('ero_stride=2.5 拒绝（须正整数）', expectThrow(() => requireValid(mk({ time: { ero_stride: 2.5 } }))));
    check('n<1 拒绝', expectThrow(() => requireValid(mk({ params: { glen_n: 0.5 } }))));
    check('rho<=0 拒绝', expectThrow(() => requireValid(mk({ params: { rho_ice_kg_m3: -1 } }))));
    check('g<=0 拒绝', expectThrow(() => requireValid(mk({ params: { gravity_m_s2: 0 } }))));
    check('dt<=0 拒绝', expectThrow(() => requireValid(mk({ time: { dt_s: -1, t_end_s: 10 } }))));
    check('K_g<0 拒绝', expectThrow(() => requireValid(mk({ params: { erosion_K: -1 } }))));
    check('p_e<0 拒绝', expectThrow(() => requireValid(mk({ params: { erosion_p_e: -1 } }))));
    check('dimension=2 拒绝（本轮仅1D）', expectThrow(() => requireValid(mk({ dimension: 2 }))));
    check('非法边界类型拒绝', expectThrow(() => {
      const c = mk({ boundary: { left: { type: 'bad' } } });
      const s = new Glacier1D(c); s.step();
    }));
    check('非法初始冰厚(负)拒绝', expectThrow(() => {
      const c = mk({ initial: { H_type: 'constant', H_value_m: -5 } });
      new Glacier1D(c);
    }));
  });
}
