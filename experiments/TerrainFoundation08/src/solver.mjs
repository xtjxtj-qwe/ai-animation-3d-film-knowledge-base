// Stage33 1D 守恒求解器：M1 SIA/Glen 核心 + SMB + 滑动 + 侵蚀 + 沉积概念账。
// 严格分阶段：modules 开关控制；M1 核心不依赖任何后续模块。
// 时间推进：显式，守恒面通量差分。真实性 P2，未标定，未做物理验证。

import { makeGrid1D, surfaceFromBedH, slopeCenter1D, slopeFace1D } from './grid.mjs';
import { qDefFace, maxStableDt } from './physics/glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from './physics/sliding.mjs';
import { erosionRate, splitByMechanism } from './physics/erosion.mjs';
import { computeSMB } from './physics/smb.mjs';
import { createIceLedger, accumulateIce, finalizeIce, volumeOf } from './ledger/ice_ledger.mjs';
import { createSedimentLedger, transferSediment, finalizeSediment, createErosionLedger } from './ledger/sediment_ledger.mjs';
import { paramMetadataTable } from './config.mjs';

function buildInitial(c, grid) {
  const ini = c.initial;
  const n = grid.n;
  const bed = new Array(n);
  const H = new Array(n);
  for (let i = 0; i < n; i++) {
    if (ini.bed_type === 'flat') bed[i] = ini.bed_value_m;
    else if (ini.bed_type === 'slope') bed[i] = ini.bed_value_m + ini.bed_slope * grid.x[i];
    else if (ini.bed_type === 'array' && Array.isArray(ini.bed_array)) bed[i] = ini.bed_array[i];
    else throw new Error(`未知 bed_type: ${ini.bed_type}`);
  }
  if (ini.H_type === 'constant') H.fill(ini.H_value_m);
  else if (ini.H_type === 'dome') {
    for (let i = 0; i < n; i++) {
      const r = Math.abs(grid.x[i] - ini.H_center_m);
      H[i] = r >= ini.H_radius_m ? 0 : ini.H_max_m * (1 - (r / ini.H_radius_m) ** 2);
    }
  } else if (ini.H_type === 'array' && Array.isArray(ini.H_array)) {
    for (let i = 0; i < n; i++) H[i] = ini.H_array[i];
  } else throw new Error(`未知 H_type: ${ini.H_type}`);
  for (let i = 0; i < n; i++) {
    if (!(Number.isFinite(H[i]) && H[i] >= 0)) throw new Error('初始冰厚非法（必须有限且非负）');
  }
  return { bed, H };
}

export class Glacier1D {
  constructor(config) {
    this.c = config;
    this.grid = makeGrid1D(config.grid);
    const ini = buildInitial(config, this.grid);
    this.bed = ini.bed;
    this.H = ini.H;
    this.t = 0;
    this.stepIndex = 0;
    const V0 = volumeOf(this.H, this.grid.cellArea);
    this.iceLedger = createIceLedger(V0, this.grid.unitWidth);
    this.erosionLedger = createErosionLedger();
    this.sedLedger = createSedimentLedger();
    this.history = [];
    this.lastFields = null;
    this.stability = { dtLimitInitial: null, dtUsed: config.time.dt_s, exceeded: false };
    this.checkStabilityInitial();
  }

  checkStabilityInitial() {
    const s = surfaceFromBedH(this.bed, this.H);
    const gf = slopeFace1D(s, this.grid.dx);
    const lim = maxStableDt(this.H, gf, this.c.params, this.grid.dx, this.c.stability_safety);
    this.stability.dtLimitInitial = lim;
    if (this.c.time.dt_s > lim) {
      this.stability.exceeded = true;
      throw new Error(`时间步 ${this.c.time.dt_s}s 超过稳定性上限 ${lim.toFixed(1)}s`);
    }
  }

  snapshot(extra = {}) {
    const s = surfaceFromBedH(this.bed, this.H);
    this.history.push({
      step: this.stepIndex,
      time_s: this.t,
      bed_elevation_m: [...this.bed],
      ice_thickness_m: [...this.H],
      surface_elevation_m: s,
      volume_m3: volumeOf(this.H, this.grid.cellArea),
      ...extra
    });
  }

  step() {
    const c = this.c;
    const p = c.params;
    const n = this.grid.n;
    const dx = this.grid.dx;
    const dt = c.time.dt_s;
    const sOld = surfaceFromBedH(this.bed, this.H);

    // --- M1: SIA/Glen 内部变形通量 ---
    const gf = slopeFace1D(sOld, dx);
    const qDef = qDefFace(this.H, gf, p);

    // --- M3: 底部滑动（可选） ---
    let qSlide = new Array(n + 1).fill(0);
    let slideCenters = [];
    if (c.modules.sliding && p.sliding_C > 0) {
      const gc = slopeCenter1D(sOld, dx);
      slideCenters = this.H.map((h, i) => slidingAtCenter(h, gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa));
      const qSc = slideCenters.map(r => r.q_slide_x);
      qSlide = qSlideFaceFromCenters(qSc);
    }

    // 总通量（面）：q_i = q_def + q_slide
    const qTotal = qDef.map((q, j) => q + qSlide[j]);

    // 边界处理
    for (const [side, faceIdx] of [['left', 0], ['right', n]]) {
      const bc = c.boundary[side];
      if (bc.type === 'closed') qTotal[faceIdx] = 0;
      else if (bc.type === 'flux') qTotal[faceIdx] = bc.value_m2_s;
      else if (bc.type === 'open') qTotal[faceIdx] = qTotal[faceIdx === 0 ? 1 : n - 1];
      else throw new Error(`未知边界类型: ${bc.type}`);
    }

    // --- SMB 与底部融化（可选） ---
    let smb = new Array(n).fill(0);
    if (c.modules.smb) smb = computeSMB(sOld, c.smb);
    const basalMelt = new Array(n).fill(p.basal_melt_m_s);
    for (let i = 0; i < n; i++) {
      if (this.H[i] === 0) basalMelt[i] = 0;
      if (!(basalMelt[i] >= 0) || !Number.isFinite(basalMelt[i])) throw new Error('底部融化非法（须>=0 且有限）');
    }

    // 冰厚更新（守恒散度）+ 非负夹零
    const Hraw = new Array(n);
    let clampAddedVolume = 0;
    for (let i = 0; i < n; i++) {
      const divq = (qTotal[i + 1] - qTotal[i]) / dx;
      Hraw[i] = this.H[i] + dt * (-divq + smb[i] - basalMelt[i]);
      if (!Number.isFinite(Hraw[i])) throw new Error('冰厚更新产生 NaN/Inf');
    }
    for (let i = 0; i < n; i++) {
      if (Hraw[i] < 0) { clampAddedVolume += (-Hraw[i]) * this.grid.cellArea; this.H[i] = 0; }
      else this.H[i] = Hraw[i];
    }

    const volumeNow = volumeOf(this.H, this.grid.cellArea);
    accumulateIce(this.iceLedger, {
      dA: this.grid.cellArea, dt, smb, basalMelt,
      qFace: qTotal, volumeAfterClamp: volumeNow, clampAdded: clampAddedVolume
    });

    // --- M4: 侵蚀与基底更新（可选） ---
    let erosionNow = new Array(n).fill(0);
    if (c.modules.erosion) {
      const eroDt = c.time.dt_ero_s || dt;
      const shouldUpdateBed = (this.stepIndex % (c.time.ero_stride || 1)) === 0;
      let erosionVolStep = 0;
      const gc = slopeCenter1D(surfaceFromBedH(this.bed, this.H), dx);
      for (let i = 0; i < n; i++) {
        const ub = slideCenters.length ? slideCenters[i].u_b : (c.modules.sliding && p.sliding_C > 0 ? slidingAtCenter(this.H[i], gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa).u_b : 0);
        const E = erosionRate(ub, p);
        erosionNow[i] = E;
        const dv = E * this.grid.cellArea * eroDt;
        erosionVolStep += dv;
      }
      if (shouldUpdateBed) {
        for (let i = 0; i < n; i++) this.bed[i] -= erosionNow[i] * eroDt;
        this.erosionLedger.bed_elevation_change_m += erosionNow.reduce((a, b) => a + b, 0) / n * eroDt;
      }
      this.erosionLedger.erosion_volume_m3 += erosionVolStep;
      const split = splitByMechanism(erosionVolStep, p.abrasion_fraction);
      this.erosionLedger.erosion_by_abrasion_m3 += split.abrasion;
      this.erosionLedger.erosion_by_plucking_m3 += split.plucking;
      this.erosionLedger._steps++;

      // --- M5: 碎屑/沉积概念账（可选） ---
      if (c.modules.sediment && shouldUpdateBed) {
        const produced = erosionVolStep * p.debris_fraction;
        transferSediment(this.sedLedger, produced, c.sediment);
      }
    }

    this.t += dt;
    this.stepIndex++;
    // 末步派生场（单元中心/面），按数据契约字段名固定；供导出与可视化消费。
    // 1D：y 分量恒为 0（保留字段，明确语义）；x 通量有符号。
    const slideU = slideCenters.length ? slideCenters : new Array(n).fill({ u_b: 0, ux: 0, uy: 0, N: 0 });
    this.lastFields = {
      smb_m_s: [...smb],
      basal_melt_m_s: [...basalMelt],
      erosion_rate_m_s: [...erosionNow],
      ub_magnitude_m_s: slideU.map(r => r.u_b),
      ux_velocity_m_s: slideU.map(r => r.ux),
      uy_velocity_m_s: slideU.map(r => r.uy),
      flux_def_x_m2_s: [...qDef],
      flux_def_y_m2_s: new Array(n + 1).fill(0),
      flux_slide_x_m2_s: [...qSlide],
      flux_slide_y_m2_s: new Array(n + 1).fill(0),
      flux_total_x_m2_s: [...qTotal],
      effective_pressure_Pa: slideU.map(r => r.N)
    };
    return this.lastFields;
  }

  run({ snapshotEvery = 0 } = {}) {
    const total = Math.round(this.c.time.t_end_s / this.c.time.dt_s);
    for (let k = 0; k < total; k++) {
      this.step();
      if (snapshotEvery > 0 && (this.stepIndex % snapshotEvery === 0 || k === total - 1)) this.snapshot();
    }
    finalizeIce(this.iceLedger);
    finalizeSediment(this.sedLedger);
    return this;
  }

  result() {
    const s = surfaceFromBedH(this.bed, this.H);
    return {
      schema_version: this.c.schema_version,
      truth_label: this.c.truth_label,
      status: this.c.status,
      dimension: 1,
      grid: { n: this.grid.n, x: this.grid.x, dx: this.grid.dx, unit_width_m: this.grid.unitWidth },
      time: { t_s: this.t, dt_s: this.c.time.dt_s, time_acceleration_ratio: this.c.display.time_acceleration_ratio },
      fields: {
        bed_elevation_m: [...this.bed],
        ice_thickness_m: [...this.H],
        surface_elevation_m: s,
        slope_x: slopeFace1D(s, this.grid.dx),
        ...(this.lastFields || {})
      },
      ledgers: {
        ice: this.iceLedger,
        erosion: this.erosionLedger,
        sediment: this.sedLedger
      },
      stability: this.stability,
      param_metadata: paramMetadataTable(),
      params: this.c.params,
      modules: this.c.modules,
      history: this.history
    };
  }
}
