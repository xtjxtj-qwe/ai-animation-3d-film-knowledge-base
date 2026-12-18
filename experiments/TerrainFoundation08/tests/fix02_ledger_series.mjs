// FIX-02-B/E 验证：侵蚀 stride 四账本一致性 + 时间序列快照账本一致性。
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { approx } from './helpers.mjs';

function cfg(overrides = {}) {
  const { config } = normalizeConfig(overrides);
  requireValid(config);
  return config;
}

const EROSION_BASE = {
  initial: { bed_type: 'slope', bed_value_m: 100, bed_slope: -0.05, H_type: 'constant', H_value_m: 20 },
  grid: { n: 41, x0: -2050, dx: 100 },
  modules: { smb: false, sliding: true, erosion: true, sediment: true },
  params: { sliding_C: 1e-9, erosion_K: 1, erosion_p_e: 2, debris_fraction: 0.8 },
  time: { dt_s: 20, t_end_s: 200 }
};

export function registerFix02BE(suite) {
  // ---------- B stride=1/2/4：侵蚀账本、基底下降、碎屑来源互核 ----------
  suite.run('B-STRIDE', '侵蚀 stride=1/2/4：每步入账、基底用累计量、碎屑一致', ({ check, metric }) => {
    const runs = [];
    for (const stride of [1, 2, 4]) {
      const c = cfg({ ...EROSION_BASE, time: { ...EROSION_BASE.time, ero_stride: stride } });
      const s = new Glacier1D(c);
      s.run();
      const E = s.erosionLedger, L = s.sedLedger;
      const cell = 100, nRuns = 41;
      const expectedBedChange = E.erosion_volume_m3 / (cell * nRuns); // 体积/(面积总和)=平均下切
      const deposited = L.deposit_ground_m3 + L.deposit_lateral_m3 + L.deposit_terminal_m3 + L.deposit_outwash_m3;
      runs.push({ stride, E: { ...E }, L: { ...L }, expectedBedChange, deposited });
      check(`stride=${stride} 侵蚀体积>0`, E.erosion_volume_m3 > 0, { vol: E.erosion_volume_m3 });
      check(`stride=${stride} 侵蚀体积=基底平均下切×总面积`, approx(E.bed_elevation_change_m, expectedBedChange, 1e-9),
        { bedChange: E.bed_elevation_change_m, expectedBedChange });
      check(`stride=${stride} 碎屑产生=侵蚀体积×debris_fraction`, approx(L.debris_produced_m3, E.erosion_volume_m3 * 0.8, 1e-9),
        { debris: L.debris_produced_m3, expected: E.erosion_volume_m3 * 0.8 });
      check(`stride=${stride} 沉积量不超过产生量`, deposited <= L.debris_produced_m3 + 1e-9,
        { deposited, produced: L.debris_produced_m3 });
      check(`stride=${stride} 沉积账闭合`, Math.abs(L.sediment_residual_m3) < 1e-9,
        { residual: L.sediment_residual_m3 });
      check(`stride=${stride} 磨蚀+拔蚀=侵蚀总量`, approx(E.erosion_by_abrasion_m3 + E.erosion_by_plucking_m3, E.erosion_volume_m3, 1e-9));
    }
    // 相同物理时长下比较不同 stride 的累计量；记录误差，不隐瞒。
    const [r1, r2, r4] = runs;
    const relDiff = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-30);
    const maxErosionDiff = Math.max(relDiff(r1.E.erosion_volume_m3, r2.E.erosion_volume_m3), relDiff(r2.E.erosion_volume_m3, r4.E.erosion_volume_m3));
    const maxBedDiff = Math.max(relDiff(r1.E.bed_elevation_change_m, r2.E.bed_elevation_change_m), relDiff(r2.E.bed_elevation_change_m, r4.E.bed_elevation_change_m));
    const maxDebrisDiff = Math.max(relDiff(r1.L.debris_produced_m3, r2.L.debris_produced_m3), relDiff(r2.L.debris_produced_m3, r4.L.debris_produced_m3));
    // 判据：stride 仅改变基底刷新频率，不应改变累计侵蚀/碎屑来源（容差 1e-3）。
    check('stride 间累计侵蚀体积相对差 < 1e-3', maxErosionDiff < 1e-3, { maxErosionDiff });
    check('stride 间基底平均下切相对差 < 1e-3', maxBedDiff < 1e-3, { maxBedDiff });
    check('stride 间碎屑产生量相对差 < 1e-3', maxDebrisDiff < 1e-3, { maxDebrisDiff });
    metric('strides', runs.map(r => ({ stride: r.stride, erosion_m3: r.E.erosion_volume_m3, bed_change_m: r.E.bed_elevation_change_m, debris_m3: r.L.debris_produced_m3 })));
    metric('max_erosion_rel_diff', maxErosionDiff);
    metric('max_bed_rel_diff', maxBedDiff);
    metric('max_debris_rel_diff', maxDebrisDiff);
  });

  // ---------- E 时间序列账本：每快照与当前时刻一致，最终帧与总账一致 ----------
  suite.run('E-SNAPSHOT', '时间序列账本：快照一致、最终帧=总账、禁止复制', ({ check, metric }) => {
    const c = cfg({
      ...EROSION_BASE,
      modules: { smb: true, sliding: true, erosion: true, sediment: true },
      smb: { type: 'ela_linear', beta_s_inv: 1e-7, ela_elevation_m: 110 },
      time: { dt_s: 20, t_end_s: 200, ero_stride: 2 }
    });
    const s = new Glacier1D(c);
    s.run({ snapshotEvery: 2 });
    const H = s.history;
    check('快照数 >= 3', H.length >= 3, { count: H.length });

    let timeMono = true, volumeMatch = true, accumMono = true, eroMono = true, debrisMono = true, diagOK = true;
    for (let i = 0; i < H.length; i++) {
      if (i > 0 && !(H[i].time_s > H[i - 1].time_s)) timeMono = false;
      if (!approx(H[i].volume_m3, H[i].ledgers.ice.ice_volume_final_m3, 1e-9)) volumeMatch = false;
      if (i > 0 && H[i].ledgers.ice.surface_accumulation_m3 < H[i - 1].ledgers.ice.surface_accumulation_m3 - 1e-12) accumMono = false;
      if (i > 0 && H[i].ledgers.erosion.erosion_volume_m3 < H[i - 1].ledgers.erosion.erosion_volume_m3 - 1e-12) eroMono = false;
      if (i > 0 && H[i].ledgers.sediment.debris_produced_m3 < H[i - 1].ledgers.sediment.debris_produced_m3 - 1e-12) debrisMono = false;
      if (!H[i].diagnostics || !('flux_slide_x_m2_s' in H[i].diagnostics) || !('erosion_rate_m_s' in H[i].diagnostics)) diagOK = false;
    }
    check('时间严格单调递增', timeMono);
    check('每帧体积=该帧冰账本 final_volume', volumeMatch);
    check('积累量逐帧非减', accumMono);
    check('侵蚀量逐帧非减', eroMono);
    check('碎屑产生量逐帧非减', debrisMono);
    check('每帧含过程诊断字段', diagOK);

    const first = H[0], final = H[H.length - 1], total = s.result().ledgers;
    check('末帧标记 final=true', final.final === true);
    check('末帧时间=总模拟时间', final.time_s === s.t, { frame: final.time_s, total: s.t });
    check('末帧冰账本=最终总账', approx(final.ledgers.ice.ice_residual_m3, total.ice.ice_residual_m3, 1e-12) && approx(final.ledgers.ice.surface_accumulation_m3, total.ice.surface_accumulation_m3, 1e-9));
    check('末帧侵蚀账本=最终总账', approx(final.ledgers.erosion.erosion_volume_m3, total.erosion.erosion_volume_m3, 1e-9));
    check('末帧沉积账本=最终总账', approx(final.ledgers.sediment.debris_produced_m3, total.sediment.debris_produced_m3, 1e-9));
    check('禁止把最终账本复制到所有历史帧', Math.abs(final.ledgers.erosion.erosion_volume_m3 - first.ledgers.erosion.erosion_volume_m3) > 1e-12,
      { first: first.ledgers.erosion.erosion_volume_m3, final: final.ledgers.erosion.erosion_volume_m3 });

    metric('frame_count', H.length);
    metric('frame_times_s', H.map(f => f.time_s));
    metric('erosion_first_m3', first.ledgers.erosion.erosion_volume_m3);
    metric('erosion_final_m3', final.ledgers.erosion.erosion_volume_m3);
  });
}
