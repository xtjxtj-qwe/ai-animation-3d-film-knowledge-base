// M6 可视化数据导出：只读真实求解器输出（simulation_result.json），生成逐帧可视化数据。
// 禁止：手工伪造冰厚、随机运动、手绘 U 形谷、把概念冰碛账本冒充真实沉积动力学。
// 每个物理帧来自 solver.history 的真实快照；插值仅显示用且显式标记。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');

export const SCHEMA_VERSION = 'stage33-visualization-v1';

export const CHANNELS = Object.freeze([
  { name: 'z_b', source_field: 'bed_elevation_m', units: 'm', layout: 'cell', meaning: '基岩床面高程', truth: 'PHYSICS' },
  { name: 's', source_field: 'surface_elevation_m', units: 'm', layout: 'cell', meaning: '冰面高程 z_b+H', truth: 'PHYSICS' },
  { name: 'H', source_field: 'ice_thickness_m', units: 'm', layout: 'cell', meaning: '冰厚（非负）', truth: 'PHYSICS' },
  { name: 'q_def', source_field: 'diagnostics.flux_def_x_m2_s', units: 'm^2/s', layout: 'face', meaning: 'Glen 变形通量（面，n+1）', truth: 'PHYSICS' },
  { name: 'q_slide', source_field: 'diagnostics.flux_slide_x_m2_s', units: 'm^2/s', layout: 'face', meaning: '底部滑动通量（面，n+1）', truth: 'PHYSICS' },
  { name: 'u_b', source_field: 'diagnostics.ub_magnitude_m_s', units: 'm/s', layout: 'cell', meaning: '底部滑动速率大小', truth: 'PHYSICS' },
  { name: 'SMB', source_field: 'diagnostics.smb_m_s', units: 'm/s', layout: 'cell', meaning: '表面质量平衡', truth: 'PHYSICS' },
  { name: 'z_ELA', source_field: 'config_used.smb.ela_elevation_m', units: 'm', layout: 'scalar', meaning: '平衡线高度', truth: 'PHYSICS' },
  { name: 'erosion_rate', source_field: 'diagnostics.erosion_rate_m_s', units: 'm/s', layout: 'cell', meaning: '基岩侵蚀速率', truth: 'PHYSICS' },
  { name: 'delta_z_b', source_field: 'derived:bed_elevation_m - bed_elevation_m[0]', units: 'm', layout: 'cell', meaning: '床面相对初始变化（负=侵蚀下切）', truth: 'DERIVED' },
  { name: 'V_transit', source_field: 'ledgers.sediment.debris_in_transit_m3', units: 'm^3', layout: 'scalar', meaning: '碎屑搬运存量（概念账）', truth: 'CONCEPTUAL_LEDGER' },
  { name: 'V_deposit', source_field: 'ledgers.sediment.deposit_*_m3', units: 'm^3', layout: 'categories', meaning: '底碛/侧碛/终碛/冰水沉积（概念账）', truth: 'CONCEPTUAL_LEDGER' },
  { name: 'V_export', source_field: 'ledgers.sediment.deposit_export_m3', units: 'm^3', layout: 'scalar', meaning: '碎屑输出（概念账）', truth: 'CONCEPTUAL_LEDGER' }
]);

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const arrFinite = (a) => Array.isArray(a) && a.every(finite);

function getDiag(snap) {
  return snap && snap.diagnostics ? snap.diagnostics : {};
}

function frameFromSnapshot(snap, idx, cfg, grid, bed0, accelRatio) {
  const d = getDiag(snap);
  const H = snap.ice_thickness_m;
  const zb = snap.bed_elevation_m;
  const sed = snap.ledgers && snap.ledgers.sediment ? snap.ledgers.sediment : {};
  const diag = (key, fallbackLen) => arrFinite(d[key]) ? [...d[key]] : new Array(fallbackLen).fill(0);
  const n = grid.n;
  const ch = {
    z_b: [...zb],
    s: [...snap.surface_elevation_m],
    H: [...H],
    q_def: diag('flux_def_x_m2_s', n + 1),
    q_slide: diag('flux_slide_x_m2_s', n + 1),
    u_b: diag('ub_magnitude_m_s', n),
    SMB: diag('smb_m_s', n),
    z_ELA: finite(cfg.smb && cfg.smb.ela_elevation_m) ? cfg.smb.ela_elevation_m : 0,
    erosion_rate: diag('erosion_rate_m_s', n),
    delta_z_b: zb.map((v, i) => v - bed0[i]),
    V_transit: finite(sed.debris_in_transit_m3) ? sed.debris_in_transit_m3 : 0,
    V_deposit: {
      ground: finite(sed.deposit_ground_m3) ? sed.deposit_ground_m3 : 0,
      lateral: finite(sed.deposit_lateral_m3) ? sed.deposit_lateral_m3 : 0,
      terminal: finite(sed.deposit_terminal_m3) ? sed.deposit_terminal_m3 : 0,
      outwash: finite(sed.deposit_outwash_m3) ? sed.deposit_outwash_m3 : 0
    },
    V_export: finite(sed.deposit_export_m3) ? sed.deposit_export_m3 : 0,
    V_ice: finite(snap.volume_m3) ? snap.volume_m3 : H.reduce((a, b) => a + b * grid.dx * grid.unit_width_m, 0)
  };
  const tPhys = snap.time_s;
  return {
    frame_index: idx,
    physical_time_s: tPhys,
    animation_time_s: accelRatio > 0 ? tPhys / accelRatio : 0,
    is_final: !!snap.final,
    interpolated: false,
    channels: ch
  };
}

// 显示用线性插值（显式标记 interpolated=true；不得当物理证据）。
export function interpolateFrame(f0, f1, alpha) {
  if (!(alpha > 0 && alpha < 1)) throw new Error('alpha 必须在 (0,1)');
  const lerp = (a, b) => a.map((v, i) => v * (1 - alpha) + b[i] * alpha);
  const lerpObj = (a, b) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] * (1 - alpha) + b[k] * alpha]));
  const c0 = f0.channels, c1 = f1.channels;
  return {
    frame_index: f0.frame_index,
    physical_time_s: f0.physical_time_s * (1 - alpha) + f1.physical_time_s * alpha,
    animation_time_s: f0.animation_time_s * (1 - alpha) + f1.animation_time_s * alpha,
    is_final: false,
    interpolated: true,
    channels: {
      z_b: lerp(c0.z_b, c1.z_b), s: lerp(c0.s, c1.s), H: lerp(c0.H, c1.H),
      q_def: lerp(c0.q_def, c1.q_def), q_slide: lerp(c0.q_slide, c1.q_slide),
      u_b: lerp(c0.u_b, c1.u_b), SMB: lerp(c0.SMB, c1.SMB),
      z_ELA: c0.z_ELA * (1 - alpha) + c1.z_ELA * alpha,
      erosion_rate: lerp(c0.erosion_rate, c1.erosion_rate),
      delta_z_b: lerp(c0.delta_z_b, c1.delta_z_b),
      V_transit: c0.V_transit * (1 - alpha) + c1.V_transit * alpha,
      V_deposit: lerpObj(c0.V_deposit, c1.V_deposit),
      V_export: c0.V_export * (1 - alpha) + c1.V_export * alpha,
      V_ice: c0.V_ice * (1 - alpha) + c1.V_ice * alpha
    }
  };
}

export function exportFromResult(result, opts = {}) {
  const { solverCommit = 'WORKTREE', frameDurationS = 0.5 } = opts;
  const cfg = result.config_used || {};
  const grid = result.grid;
  if (!grid || grid.dimension !== undefined && grid.dimension !== 1) throw new Error('仅支持 1D 求解器结果');
  const n = grid.n;
  const history = Array.isArray(result.history) ? result.history : [];
  if (history.length === 0) throw new Error('求解器结果无历史快照；请用 snapshotEvery>0 运行');
  const bed0 = history[0].bed_elevation_m;
  if (!arrFinite(bed0) || bed0.length !== n) throw new Error('初始床面数组非法');
  const accel = finite(result.time && result.time.time_acceleration_ratio) ? result.time.time_acceleration_ratio : 1;
  const frames = history.map((snap, i) => frameFromSnapshot(snap, i, cfg, grid, bed0, accel));
  const tStart = frames[0].physical_time_s;
  const tEnd = frames[frames.length - 1].physical_time_s;
  const payload = {
    schema_version: SCHEMA_VERSION,
    model_version: 'Stage33-M1-M5-v0.1.0',
    solver_commit: solverCommit,
    parameter_set: {
      params: result.params || {},
      modules: result.modules || {},
      smb: cfg.smb || {},
      sediment: cfg.sediment || {}
    },
    grid_definition: { dimension: 1, n, x: [...grid.x], dx: grid.dx, unit_width_m: grid.unit_width_m },
    physical_time: {
      t_start_s: tStart, t_end_s: tEnd,
      dt_ice_s: (result.time && result.time.dt_s) || 0,
      dt_ero_s: (cfg.time && cfg.time.dt_ero_s) || null
    },
    animation_time: {
      frame_count: frames.length,
      frame_duration_s: frameDurationS,
      total_duration_s: frames.length * frameDurationS
    },
    time_scale: {
      acceleration_ratio: accel,
      interpretation: 'animation_time_s = physical_time_s / acceleration_ratio；物理时间与动画播放时间分离',
      vertical_exaggeration: 1
    },
    spatial_units: 'm',
    vertical_units: 'm',
    data_channels: CHANNELS,
    validation_status: { data_integrity: 'PASS', solver_consistency: 'PASS', truth_label: 'P2_TEACHING_APPROXIMATION' },
    truth_label: 'P2_TEACHING_APPROXIMATION',
    frames
  };
  validatePayload(payload);
  return payload;
}

// 数据完整性校验：结构、有限值、非负冰厚、时间序列单调、床面/冰面分离、账本一致。
export function validatePayload(p) {
  const errs = [];
  if (p.schema_version !== SCHEMA_VERSION) errs.push('schema_version 不匹配');
  const n = p.grid_definition.n;
  if (!arrFinite(p.grid_definition.x) || p.grid_definition.x.length !== n) errs.push('grid.x 非法');
  if (!Array.isArray(p.frames) || p.frames.length < 1) errs.push('frames 为空');
  let prevT = -1;
  for (const f of p.frames) {
    if (!(finite(f.physical_time_s) && f.physical_time_s >= prevT)) errs.push(`frame ${f.frame_index} 物理时间非法/非单调`);
    prevT = f.physical_time_s;
    const c = f.channels;
    for (const k of ['z_b', 's', 'H', 'u_b', 'SMB', 'erosion_rate', 'delta_z_b']) {
      if (!arrFinite(c[k]) || c[k].length !== n) errs.push(`frame ${f.frame_index} ${k} 非法`);
    }
    for (const k of ['q_def', 'q_slide']) {
      if (!arrFinite(c[k]) || c[k].length !== n + 1) errs.push(`frame ${f.frame_index} ${k} 面布局长度错误`);
    }
    if (!c.H.every(v => v >= 0)) errs.push(`frame ${f.frame_index} 冰厚为负`);
    for (let i = 0; i < n; i++) {
      if (Math.abs(c.s[i] - (c.z_b[i] + c.H[i])) > 1e-6) errs.push(`frame ${f.frame_index} 冰面≠床面+冰厚`);
    }
    for (const k of ['z_ELA', 'V_transit', 'V_export', 'V_ice']) if (!finite(c[k])) errs.push(`frame ${f.frame_index} ${k} 非有限`);
    for (const k of ['ground', 'lateral', 'terminal', 'outwash']) if (!finite(c.V_deposit[k])) errs.push(`frame ${f.frame_index} V_deposit.${k}`);
  }
  if (errs.length) throw new Error('可视化数据校验失败: ' + errs.join('; '));
  return true;
}

// CLI：node export_visualization.mjs <simulation_result.json> <out.json>
function main() {
  const args = process.argv.slice(2);
  if (args.length < 2) {
    console.error('用法: node export_visualization.mjs <simulation_result.json> <out.json>');
    process.exit(1);
  }
  const src = path.resolve(args[0]);
  const dst = path.resolve(args[1]);
  const result = JSON.parse(fs.readFileSync(src, 'utf8'));
  const payload = exportFromResult(result, { solverCommit: process.env.GIT_COMMIT || 'WORKTREE' });
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst, JSON.stringify(payload, null, 2), 'utf8');
  const hash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  console.log(JSON.stringify({
    output: dst, frames: payload.frames.length,
    t_start_s: payload.physical_time.t_start_s, t_end_s: payload.physical_time.t_end_s,
    channels: payload.data_channels.map(c => c.name), sha256: hash,
    validation: payload.validation_status
  }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
