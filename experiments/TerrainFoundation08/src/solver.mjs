// Stage33 1D 守恒求解器：M1 SIA/Glen 核心 + SMB + 滑动 + 侵蚀 + 沉积概念账。
// 严格分阶段：modules 开关控制；M1 核心不依赖任何后续模块。
// 时间推进：显式 + 动态稳定性自适应子步；守恒面通量差分。真实性 P2，未标定，未做物理验证。
//
// FIX-02 修正：
//  A1 终止时间精确等于 t_end_s；余量用部分时间步；禁止 Math.round 越界。
//  A2 稳定性上限同时计入 Glen 变形与底部滑动；每主步按当前状态重算；自适应子步；
//     无法满足时明确报错；不依赖负冰厚夹零掩盖不稳定。
//  B  每个实际子步的侵蚀量都进账本；ero_stride 仅延迟基底更新，用累计区间侵蚀深度；
//     碎屑每子步产生并与侵蚀同步；erosion_volume/bed_elevation_change/debris_produced 可互核。
//  E  snapshot 携带当前时刻账本快照与过程诊断；最终帧与最终总账一致。

import { makeGrid1D, surfaceFromBedH, slopeCenter1D, slopeFace1D, applyBoundaryFlux } from './grid.mjs';
import { qDefFace, maxStableDt, glenCoefficient, faceThickness } from './physics/glen.mjs';
import { slidingAtCenter, qSlideFaceFromCenters } from './physics/sliding.mjs';
import { jacobianStability, tangentDiffusivity } from './physics/stability.mjs';
import { erosionRate, splitByMechanism } from './physics/erosion.mjs';
import { computeSMB, smbSourceDerivative, smbSourceStepCap } from './physics/smb.mjs';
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

// 浅拷贝派生场（数组逐字段复制），供快照使用，避免引用后续被改写。
function copyFields(f) {
  if (!f) return null;
  const o = {};
  for (const [k, v] of Object.entries(f)) o[k] = Array.isArray(v) ? [...v] : v;
  return o;
}

// 当前时刻冰账本残差（不修改账本），与 finalizeIce 同式。
function iceResidualNow(L, volumeNow) {
  return volumeNow - (
    L.ice_volume_initial_m3 + L.surface_accumulation_m3 + L.surface_ablation_m3
    - L.basal_melt_m3 + L.boundary_inflow_m3 - L.boundary_outflow_m3
    + L.clamp_volume_added_m3
  );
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
    // B: 待刷新到基底的累计侵蚀深度（每单元，m）；仅在 stride 边界应用。
    this.pendingErosionDepth = new Array(this.grid.n).fill(0);
    this.stability = {
      dtLimitInitial: null,        // 初始状态的稳定性上限（s）
      dtLimitMin_s: Infinity,      // 全程最小稳定性上限
      dtActualMax_s: 0,            // 全程最大实际子步长
      nSubstepsTotal: 0,           // 累计子步数
      maxSubstepsPerStep: 0,       // 单主步最大子步数
      substepEvents: 0,            // 触发子步的主步数
      maxDtToLimitRatio: 0,        // 全程 max(实际子步长 / 当时稳定性上限)，须 <=1
      Rmax: null,                  // FIX-06: 初始总行和上界 = 通量行和 + |beta| (1/s)
      fluxRmax: null,              // 初始仅通量 Jacobian 行和 (1/s)
      sourceRowSum: null,          // 初始 SMB 显式源项对角绝对值 |beta| (1/s)
      sourceDtCap_s: Infinity,     // 显式源项保守时间分辨率上限 1/beta；beta=0 为 Infinity
      sourceDtLimit_s: Infinity,   // 兼容 FIX-05 字段名，语义同 sourceDtCap_s
      tangentRatioMax: null,       // FIX-03: 初始 max(T_total / D_sec)（切线/割线比）
      basis: 'FIX-06 empirical conservative Jacobian row-sum + source_dt_cap (beta>=0; not a proof)',
      exceeded: false,             // 初始 dt 是否超过初始上限（信息性，不再抛错）
      failed: false,               // 是否出现无法满足的稳定性条件
      failureReason: null
    };
    this.checkStabilityInitial();
  }

  // 初始化稳定性诊断：只记录上限，不再因 dt>limit 抛错（由自适应子步处理）。
  checkStabilityInitial() {
    const s = surfaceFromBedH(this.bed, this.H);
    const gf = slopeFace1D(s, this.grid.dx);
    // 旧割线口径（仅参考，禁止作为步长依据）：FIX-03 已被 Jacobian 行和取代。
    const limGlenSecant = maxStableDt(this.H, gf, this.c.params, this.grid.dx, this.c.stability_safety);
    const lim = this.computeDtLimit();
    this.stability.dtLimitInitial = lim;
    this.stability.dtLimitGlenSecantOnlyInitial = limGlenSecant;
    const beta = smbSourceDerivative(this.c);
    const J = jacobianStability(this.H, this.bed, this.grid.dx, this.c.params, this.c, this.c.stability_safety, beta);
    this.stability.Rmax = J.Rmax;
    this.stability.fluxRmax = J.fluxRmax;
    this.stability.sourceRowSum = J.sourceRowSum;
    this.stability.sourceDtCap_s = smbSourceStepCap(this.c);
    this.stability.sourceDtLimit_s = this.stability.sourceDtCap_s;
    const tangents = tangentDiffusivity(this.H, this.bed, this.grid.dx, this.c.params, this.c);
    this.stability.tangentRatioMax = tangents.length
      ? Math.max(...tangents.map(t => t.D_sec > 0 ? t.T_total / t.D_sec : 1)) : 1;
    this.stability.exceeded = Number.isFinite(lim) && this.c.time.dt_s > lim;
  }

  // FIX-06: 当前状态上限 = min(safety*2/R_max, source_dt_cap)。
  // R_max = max_i(Σ_j|J_flux,ij| + |beta|)；source_dt_cap = 1/beta（beta=0 为 Infinity），
  // 仅限制显式源项的时间分辨率（放大因子 g=1+beta*dt<=2），不声称防振荡或系统稳定。
  // 不用割线扩散系数：Glen 指数 n、滑动指数 p_s 时切线为割线的 n/p_s 倍。
  // 经验性保守界限，非无条件稳定证明。无法满足时由 step() 明确报错。
  computeDtLimit() {
    const beta = smbSourceDerivative(this.c);
    const j = jacobianStability(
      this.H, this.bed, this.grid.dx, this.c.params, this.c, this.c.stability_safety, beta
    );
    this.stability.Rmax = j.Rmax;
    this.stability.fluxRmax = j.fluxRmax;
    this.stability.sourceRowSum = j.sourceRowSum;
    this.stability.sourceDtCap_s = smbSourceStepCap(this.c);
    this.stability.sourceDtLimit_s = this.stability.sourceDtCap_s;
    return j.dtLimit;
  }

  _ledgerSnapshot() {
    return {
      ice: { ...this.iceLedger },
      erosion: { ...this.erosionLedger },
      sediment: { ...this.sedLedger }
    };
  }

  snapshot(extra = {}) {
    const s = surfaceFromBedH(this.bed, this.H);
    const volume = volumeOf(this.H, this.grid.cellArea);
    this.history.push({
      step: this.stepIndex,
      time_s: this.t,
      bed_elevation_m: [...this.bed],
      ice_thickness_m: [...this.H],
      surface_elevation_m: s,
      volume_m3: volume,
      ice_residual_now_m3: iceResidualNow(this.iceLedger, volume),
      ledgers: this._ledgerSnapshot(),
      diagnostics: copyFields(this.lastFields),
      ...extra
    });
  }

  // 单个物理子步（固定 dtSub）。所有账本按实际 dtSub 累计。
  _substep(dtSub) {
    const c = this.c;
    const p = c.params;
    const n = this.grid.n;
    const dx = this.grid.dx;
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

    // FIX-04 B2：边界处理改用 grid.applyBoundaryFlux，与稳定性估计共用同一实现。
    applyBoundaryFlux(qTotal, c.boundary, n);

    // --- SMB 与底部融化（可选） ---
    let smb = new Array(n).fill(0);
    if (c.modules.smb) smb = computeSMB(sOld, c.smb);
    const basalMelt = new Array(n).fill(p.basal_melt_m_s);
    for (let i = 0; i < n; i++) {
      if (this.H[i] === 0) basalMelt[i] = 0;
      if (!(basalMelt[i] >= 0) || !Number.isFinite(basalMelt[i])) throw new Error('底部融化非法（须>=0 且有限）');
    }

    // 冰厚更新（守恒散度）+ 非负夹零（夹零量为诊断，不隐藏）
    const Hraw = new Array(n);
    let clampAddedVolume = 0;
    for (let i = 0; i < n; i++) {
      const divq = (qTotal[i + 1] - qTotal[i]) / dx;
      Hraw[i] = this.H[i] + dtSub * (-divq + smb[i] - basalMelt[i]);
      if (!Number.isFinite(Hraw[i])) throw new Error('冰厚更新产生 NaN/Inf（可能不稳定：请减小 dt 或启用子步）');
    }
    for (let i = 0; i < n; i++) {
      if (Hraw[i] < 0) { clampAddedVolume += (-Hraw[i]) * this.grid.cellArea; this.H[i] = 0; }
      else this.H[i] = Hraw[i];
    }

    const volumeNow = volumeOf(this.H, this.grid.cellArea);
    accumulateIce(this.iceLedger, {
      dA: this.grid.cellArea, dt: dtSub, smb, basalMelt,
      qFace: qTotal, volumeAfterClamp: volumeNow, clampAdded: clampAddedVolume
    });

    // --- M4: 侵蚀（每子步进账本）与 M5: 碎屑（每子步产生，与侵蚀同步） ---
    let erosionNow = new Array(n).fill(0);
    if (c.modules.erosion) {
      const gc = slopeCenter1D(surfaceFromBedH(this.bed, this.H), dx);
      let erosionVolSub = 0;
      for (let i = 0; i < n; i++) {
        const ub = slideCenters.length ? slideCenters[i].u_b
          : (c.modules.sliding && p.sliding_C > 0 ? slidingAtCenter(this.H[i], gc[i], p, c.pressure_policy, p.effective_pressure_min_Pa).u_b : 0);
        const E = erosionRate(ub, p);
        erosionNow[i] = E;
        const depth = E * dtSub;              // 本子步基岩下切深度（m）
        this.pendingErosionDepth[i] += depth; // 累计到 stride 边界统一应用
        erosionVolSub += depth * this.grid.cellArea;
      }
      this.erosionLedger.erosion_volume_m3 += erosionVolSub;
      const split = splitByMechanism(erosionVolSub, p.abrasion_fraction);
      this.erosionLedger.erosion_by_abrasion_m3 += split.abrasion;
      this.erosionLedger.erosion_by_plucking_m3 += split.plucking;
      this.erosionLedger._steps++;
      if (c.modules.sediment) {
        const produced = erosionVolSub * p.debris_fraction;
        transferSediment(this.sedLedger, produced, c.sediment);
      }
    }

    // 末子步派生场（单元中心/面），按数据契约字段名固定；供导出与可视化消费。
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
  }

  // 单个主推进步：每个子步前按当前状态重算稳定性上限，动态切子步。
  // 不满足（子步数超上限 / 上限非法）时明确报错，不静默继续、不靠夹零掩盖。
  // dtStepOverride 用于部分时间步；isLastMainStep 用于 stride 尾部 flush。
  step(dtStepOverride = null, isLastMainStep = false) {
    const c = this.c;
    const dtStep = Number.isFinite(dtStepOverride) ? dtStepOverride : c.time.dt_s;
    if (!(dtStep > 0) || !Number.isFinite(dtStep)) throw new Error('步长必须为正有限值');
    const cap = c.max_substeps_per_step || 100000;
    const eps = Math.max(1e-12, dtStep * 1e-12);
    let remaining = dtStep;
    let nSub = 0;

    while (remaining > eps) {
      const limit = this.computeDtLimit(); // 每个子步重算，反映冰厚/SMB 演化后的当前状态
      const dtSub = Number.isFinite(limit) ? Math.min(remaining, limit) : remaining;
      if (!(dtSub > 0) || !Number.isFinite(dtSub)) {
        this.stability.failed = true;
        this.stability.failureReason = `稳定性无法满足：子步长非法（remaining=${remaining}s, limit=${limit}s）`;
        throw new Error(this.stability.failureReason);
      }
      nSub++;
      if (nSub > cap) {
        this.stability.failed = true;
        this.stability.failureReason = `稳定性无法满足：需 >${cap} 子步（dt=${dtStep}s, 当前 limit=${limit}s, sliding=${c.modules.sliding}）`;
        throw new Error(this.stability.failureReason);
      }
      this._substep(dtSub);
      this.stability.dtLimitMin_s = Math.min(this.stability.dtLimitMin_s, limit);
      this.stability.dtActualMax_s = Math.max(this.stability.dtActualMax_s, dtSub);
      if (Number.isFinite(limit)) this.stability.maxDtToLimitRatio = Math.max(this.stability.maxDtToLimitRatio, dtSub / limit);
      remaining -= dtSub;
      if (remaining < eps) break;
    }
    this.stability.nSubstepsTotal += nSub;
    this.stability.maxSubstepsPerStep = Math.max(this.stability.maxSubstepsPerStep, nSub);
    if (nSub > 1) this.stability.substepEvents++;

    this.t += dtStep;
    this.stepIndex++;

    // B: stride 边界（或最后主步）把累计侵蚀深度应用到基底，并记录平均下切。
    const stride = Math.max(1, Math.floor(c.time.ero_stride || 1));
    if (c.modules.erosion && (this.stepIndex % stride === 0 || isLastMainStep)) {
      let meanDepth = 0;
      for (let i = 0; i < this.grid.n; i++) {
        this.bed[i] -= this.pendingErosionDepth[i];
        meanDepth += this.pendingErosionDepth[i];
      }
      this.erosionLedger.bed_elevation_change_m += meanDepth / this.grid.n;
      this.pendingErosionDepth.fill(0);
    }
    return this.lastFields;
  }

  // A1: while 推进；末段用部分时间步；终止时间精确等于 t_end_s；禁止 Math.round 越界。
  run({ snapshotEvery = 0 } = {}) {
    const tEnd = this.c.time.t_end_s;
    const eps = Math.max(1e-9, Math.abs(tEnd) * 1e-12);
    let guard = 0;
    const guardMax = 10000000;
    while (this.t < tEnd - eps) {
      const remain = tEnd - this.t;
      const dtStep = Math.min(this.c.time.dt_s, remain);
      const isLast = remain <= this.c.time.dt_s + eps;
      this.step(dtStep, isLast);
      if (++guard > guardMax) throw new Error('推进步数超限（疑似配置错误）');
      if (snapshotEvery > 0 && (this.stepIndex % snapshotEvery === 0 || isLast)) this.snapshot();
    }
    // 消除浮点累加误差，确保终止时间精确。
    this.t = tEnd;
    finalizeIce(this.iceLedger);
    finalizeSediment(this.sedLedger);

    // E: 保证存在最终快照，且其账本为最终总账（含残差）。
    const last = this.history[this.history.length - 1];
    if (!last || Math.abs(last.time_s - tEnd) > eps) this.snapshot({ final: true });
    else {
      last.final = true;
      last.ledgers = this._ledgerSnapshot();
      last.ice_residual_now_m3 = this.iceLedger.ice_residual_m3;
      last.diagnostics = copyFields(this.lastFields);
    }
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
      time: { t_s: this.t, dt_s: this.c.time.dt_s, t_end_s: this.c.time.t_end_s, time_acceleration_ratio: this.c.display.time_acceleration_ratio },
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
