// M6 可视化数据导出：只读真实求解器输出（simulation_result.json），生成逐帧可视化数据。
// 禁止：手工伪造冰厚、随机运动、手绘 U 形谷、把概念冰碛账本冒充真实沉积动力学。
// 每个物理帧来自 solver.history 的真实快照；插值仅显示用且显式标记。
// FIX-01：缺失诊断不再静默补零；零值必须有显式契约与逐帧来源标记。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateSchema, VALIDATOR_VERSION } from '../schema/schema_validator.mjs';
import {
  CHANNELS, DATA_CHANNELS, MODULE_ZERO_CONTRACT,
  validateChannelIdentity, validateChannelSources, validateChannelLayouts
} from '../schema/channel_identity.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.resolve(__dirname, '..', 'schema', 'VISUALIZATION_SCHEMA.json');

export const SCHEMA_VERSION = 'stage33-visualization-v1';
export const VALIDATOR = VALIDATOR_VERSION;

// FIX-02/03：通道身份、载荷投影与零值契约统一来自 CHANNEL_IDENTITY.json，导出器不再另设定义。
export { CHANNELS, DATA_CHANNELS, MODULE_ZERO_CONTRACT };

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const arrFinite = (a) => Array.isArray(a) && a.every(finite);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const approx = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

function fail(message) {
  throw new Error(message);
}

function getPath(obj, fieldPath) {
  let cur = obj;
  for (const key of fieldPath.split('.')) {
    if (!isPlainObject(cur) || !(key in cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

function moduleDisabled(modules, contract) {
  return !!(modules && contract && modules[contract.module] === false);
}

function resolveArray(snap, fieldPath, expectedLen, label, modules, channel) {
  const raw = getPath(snap, fieldPath);
  if (raw !== undefined) {
    if (!Array.isArray(raw)) fail(`${label}: 字段 ${fieldPath} 结构错误（应为数组）`);
    if (raw.length !== expectedLen) fail(`${label}: 字段 ${fieldPath} 长度 ${raw.length} ≠ ${expectedLen}`);
    if (!arrFinite(raw)) fail(`${label}: 字段 ${fieldPath} 含 NaN/Infinity 或非数值`);
    return { values: [...raw], policy: 'solver-field' };
  }
  const contract = MODULE_ZERO_CONTRACT[channel];
  if (moduleDisabled(modules, contract)) {
    return { values: new Array(expectedLen).fill(0), policy: contract.policy };
  }
  fail(`${label}: 必需诊断字段 ${fieldPath} 缺失（无合法零值契约）`);
}

function resolveScalar(snap, fieldPath, label, modules, channel) {
  const raw = getPath(snap, fieldPath);
  if (raw !== undefined) {
    if (!finite(raw)) fail(`${label}: 字段 ${fieldPath} 非有限数值`);
    return { value: raw, policy: 'solver-field' };
  }
  const contract = MODULE_ZERO_CONTRACT[channel];
  if (moduleDisabled(modules, contract)) return { value: 0, policy: contract.policy };
  fail(`${label}: 必需字段 ${fieldPath} 缺失（无合法零值契约）`);
}

function frameFromSnapshot(snap, idx, cfg, grid, initialBed, accelRatio, modules) {
  const n = grid.n;
  const label = `frame ${idx}`;
  const H = snap.ice_thickness_m;
  const zb = snap.bed_elevation_m;
  const s = snap.surface_elevation_m;
  if (!arrFinite(H) || H.length !== n || !H.every(v => v >= 0)) fail(`${label}: ice_thickness_m 非法或存在负冰厚`);
  if (!arrFinite(zb) || zb.length !== n) fail(`${label}: bed_elevation_m 非法`);
  if (!arrFinite(s) || s.length !== n) fail(`${label}: surface_elevation_m 非法`);
  for (let i = 0; i < n; i++) {
    if (!approx(s[i], zb[i] + H[i])) fail(`${label}: 冰面 s ≠ z_b+H @${i}`);
  }
  if (!finite(snap.time_s) || snap.time_s < 0) fail(`${label}: time_s 非法`);
  if (!Number.isInteger(snap.step) || snap.step < 0) fail(`${label}: step 非法`);

  const qDef = resolveArray(snap, 'diagnostics.flux_def_x_m2_s', n + 1, label, modules, 'q_def');
  const qSl = resolveArray(snap, 'diagnostics.flux_slide_x_m2_s', n + 1, label, modules, 'q_slide');
  const ub = resolveArray(snap, 'diagnostics.ub_magnitude_m_s', n, label, modules, 'u_b');
  const smb = resolveArray(snap, 'diagnostics.smb_m_s', n, label, modules, 'SMB');
  const ero = resolveArray(snap, 'diagnostics.erosion_rate_m_s', n, label, modules, 'erosion_rate');
  const ela = resolveScalar({ config_used: cfg }, 'config_used.smb.ela_elevation_m', label, modules, 'z_ELA');
  const transit = resolveScalar(snap, 'ledgers.sediment.debris_in_transit_m3', label, modules, 'V_transit');
  const vGround = resolveScalar(snap, 'ledgers.sediment.deposit_ground_m3', label, modules, 'V_deposit');
  const vLateral = resolveScalar(snap, 'ledgers.sediment.deposit_lateral_m3', label, modules, 'V_deposit');
  const vTerminal = resolveScalar(snap, 'ledgers.sediment.deposit_terminal_m3', label, modules, 'V_deposit');
  const vOutwash = resolveScalar(snap, 'ledgers.sediment.deposit_outwash_m3', label, modules, 'V_deposit');
  const vExport = resolveScalar(snap, 'ledgers.sediment.deposit_export_m3', label, modules, 'V_export');
  const volume = finite(snap.volume_m3)
    ? snap.volume_m3
    : H.reduce((acc, h) => acc + h * grid.dx * grid.unit_width_m, 0);
  if (!finite(volume) || volume < 0) fail(`${label}: volume_m3 非法`);

  const policy = {
    z_b: 'solver-field', s: 'solver-field', H: 'solver-field', z_ELA: ela.policy,
    q_def: qDef.policy, q_slide: qSl.policy, u_b: ub.policy, SMB: smb.policy,
    erosion_rate: ero.policy, delta_z_b: 'derived-from-solver-fields',
    V_transit: transit.policy, V_deposit: vGround.policy, V_export: vExport.policy
  };
  if (vGround.policy !== vLateral.policy || vGround.policy !== vTerminal.policy || vGround.policy !== vOutwash.policy) {
    fail(`${label}: V_deposit 四类来源不一致`);
  }

  return {
    frame_index: idx,
    source_step: snap.step,
    physical_time_s: snap.time_s,
    animation_time_s: accelRatio > 0 ? snap.time_s / accelRatio : 0,
    is_final: snap.final === true,
    interpolated: false,
    channel_sources: policy,
    channels: {
      z_b: [...zb],
      s: [...s],
      H: [...H],
      q_def: qDef.values,
      q_slide: qSl.values,
      u_b: ub.values,
      SMB: smb.values,
      z_ELA: ela.value,
      erosion_rate: ero.values,
      delta_z_b: zb.map((v, i) => v - initialBed[i]),
      V_transit: transit.value,
      V_deposit: {
        ground: vGround.value, lateral: vLateral.value,
        terminal: vTerminal.value, outwash: vOutwash.value
      },
      V_export: vExport.value,
      V_ice: volume
    }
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
    source_step: f0.source_step,
    physical_time_s: f0.physical_time_s * (1 - alpha) + f1.physical_time_s * alpha,
    animation_time_s: f0.animation_time_s * (1 - alpha) + f1.animation_time_s * alpha,
    is_final: false,
    interpolated: true,
    channel_sources: Object.fromEntries(Object.keys(f0.channel_sources).map(k => [k, 'interpolated:display-only'])),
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
  const modules = isPlainObject(result.modules) ? result.modules : {};
  const grid = result.grid;
  if (!isPlainObject(grid) || (grid.dimension !== undefined && grid.dimension !== 1)) fail('仅支持 1D 求解器结果');
  if (!Number.isInteger(grid.n) || grid.n < 3) fail('grid.n 非法');
  if (!arrFinite(grid.x) || grid.x.length !== grid.n) fail('grid.x 非法');
  if (!finite(grid.dx) || grid.dx <= 0 || !finite(grid.unit_width_m) || grid.unit_width_m <= 0) fail('grid.dx/unit_width_m 非法');
  if (!(frameDurationS > 0)) fail('frameDurationS 必须为正');
  const history = Array.isArray(result.history) ? result.history : [];
  if (history.length === 0) fail('求解器结果无历史快照；请用 snapshotEvery>0 运行');
  const initialBed = history[0].bed_elevation_m;
  if (!arrFinite(initialBed) || initialBed.length !== grid.n) fail('初始床面数组非法');
  const accel = finite(result.time && result.time.time_acceleration_ratio) ? result.time.time_acceleration_ratio : 1;
  if (!(accel > 0) || !finite(accel)) fail('time_acceleration_ratio 非法');

  const frames = history.map((snap, i) => frameFromSnapshot(snap, i, cfg, grid, initialBed, accel, modules));
  for (let i = 1; i < frames.length; i++) {
    if (frames[i].physical_time_s <= frames[i - 1].physical_time_s) fail('物理时间未严格递增');
    if (frames[i].source_step <= frames[i - 1].source_step) fail('source_step 未严格递增');
  }
  const finalIdx = frames.map((f, i) => f.is_final ? i : -1).filter(i => i >= 0);
  if (finalIdx.length !== 1 || finalIdx[0] !== frames.length - 1) fail('必须且只有末帧 is_final=true');

  const payload = {
    schema_version: SCHEMA_VERSION,
    model_version: 'Stage33-M1-M5-v0.1.0',
    solver_commit: solverCommit,
    parameter_set: {
      params: result.params || {},
      modules,
      smb: cfg.smb || {},
      sediment: cfg.sediment || {}
    },
    grid_definition: {
      dimension: 1, n: grid.n, x: [...grid.x], dx: grid.dx,
      unit_width_m: grid.unit_width_m, initial_bed_elevation_m: [...initialBed]
    },
    physical_time: {
      t_start_s: frames[0].physical_time_s,
      t_end_s: frames[frames.length - 1].physical_time_s,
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
    data_channels: DATA_CHANNELS,
    validation_status: { data_integrity: 'PASS', solver_consistency: 'PASS', truth_label: 'P2_TEACHING_APPROXIMATION' },
    truth_label: 'P2_TEACHING_APPROXIMATION',
    frames
  };
  validatePayload(payload);
  return payload;
}

// 真实 JSON Schema 验证 + 跨字段语义校验（FIX-02：错误带类别，便于双端对照）。
export function validatePayloadDetailed(p) {
  const errs = [];
  const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  try {
    validateSchema(p, schema, { instanceRoot: p });
  } catch (e) {
    errs.push('SCHEMA: ' + e.message);
  }

  if (!isPlainObject(p)) return { ok: false, errors: ['STRUCTURE: 顶层非对象'], categories: ['STRUCTURE'] };
  // FIX-04：显式覆盖 Schema 实际使用的必需字段/额外字段规则，保证双端错误类别可对应。
  const topAllowed = Object.keys(schema.properties || {});
  for (const key of schema.required || []) if (!(key in p)) errs.push(`STRUCTURE: 顶层缺少必需字段 ${key}`);
  for (const key of Object.keys(p)) if (!topAllowed.includes(key)) errs.push(`STRUCTURE: 顶层额外字段 ${key}`);
  for (const key of ['model_version', 'solver_commit']) {
    if (typeof p[key] !== 'string' || p[key].length < 1) errs.push(`SCHEMA: ${key} 必须为非空字符串`);
  }
  // 语义类别必须显式出现在详细结果中，不能只藏在 schema 聚合异常里。
  for (const e of validateChannelIdentity(p.data_channels)) errs.push(e);
  const grid = isPlainObject(p.grid_definition) ? p.grid_definition : {};
  const n = grid.n;
  const initialBed = grid.initial_bed_elevation_m;
  if (grid.dimension !== 1) errs.push('STRUCTURE: grid_definition.dimension 必须为 1');
  if (!Number.isInteger(n) || n < 3) errs.push('STRUCTURE: grid_definition.n 非法');
  if (!arrFinite(grid.x) || grid.x.length < 3) errs.push('NONFINITE: grid.x 非法');
  if (!finite(grid.dx) || grid.dx <= 0) errs.push('STRUCTURE: grid.dx 非法');
  if (!finite(grid.unit_width_m) || grid.unit_width_m <= 0) errs.push('STRUCTURE: grid.unit_width_m 非法');
  if (!arrFinite(initialBed) || initialBed.length !== n) errs.push('NONFINITE: grid.initial_bed_elevation_m 非法');
  const gridAllowed = ['dimension', 'n', 'x', 'dx', 'unit_width_m', 'initial_bed_elevation_m'];
  for (const key of Object.keys(grid)) if (!gridAllowed.includes(key)) errs.push(`STRUCTURE: grid_definition 额外字段 ${key}`);
  if (!isPlainObject(p.parameter_set)) errs.push('STRUCTURE: parameter_set 必须为对象');
  if (!isPlainObject(p.parameter_set) || !isPlainObject(p.parameter_set.modules)) {
    errs.push('STRUCTURE: parameter_set.modules 必须为对象');
  }
  const modules = isPlainObject(p.parameter_set) && isPlainObject(p.parameter_set.modules) ? p.parameter_set.modules : {};
  const status = isPlainObject(p.validation_status) ? p.validation_status : {};
  if (!isPlainObject(p.validation_status)) errs.push('STRUCTURE: validation_status 必须为对象');
  for (const key of ['data_integrity', 'solver_consistency']) {
    if (!['PASS', 'FAIL'].includes(status[key])) errs.push(`SCHEMA: validation_status.${key} 非法`);
  }
  if (status.truth_label !== 'P2_TEACHING_APPROXIMATION') errs.push('SCHEMA: validation_status.truth_label 非法');
  for (const key of Object.keys(status)) {
    if (!['data_integrity', 'solver_consistency', 'truth_label'].includes(key)) {
      errs.push(`STRUCTURE: validation_status 额外字段 ${key}`);
    }
  }

  // FIX-03 Gate C：六项时间元数据必须存在、类型正确、有限；映射关系独立执行。
  if (!isPlainObject(p.physical_time)) errs.push('STRUCTURE: physical_time 必须为对象');
  const physical = isPlainObject(p.physical_time) ? p.physical_time : {};
  if (!finite(physical.t_start_s) || physical.t_start_s < 0) errs.push('TIME_MAPPING: physical_time.t_start_s 缺失、非有限或为负');
  if (!finite(physical.t_end_s) || physical.t_end_s <= 0) errs.push('TIME_MAPPING: physical_time.t_end_s 缺失或非正');
  if (!finite(physical.dt_ice_s) || physical.dt_ice_s <= 0) errs.push('TIME_MAPPING: physical_time.dt_ice_s 缺失或非正');
  if (physical.dt_ero_s !== null && (!finite(physical.dt_ero_s) || physical.dt_ero_s < 0)) {
    errs.push('TIME_MAPPING: physical_time.dt_ero_s 非法');
  }
  for (const key of Object.keys(physical)) {
    if (!['t_start_s', 't_end_s', 'dt_ice_s', 'dt_ero_s'].includes(key)) {
      errs.push(`STRUCTURE: physical_time 额外字段 ${key}`);
    }
  }
  if (!isPlainObject(p.animation_time)) errs.push('STRUCTURE: animation_time 必须为对象');
  const anim = isPlainObject(p.animation_time) ? p.animation_time : {};
  if (!Number.isInteger(anim.frame_count) || anim.frame_count < 1) errs.push('TIME_MAPPING: animation_time.frame_count 非法');
  if (!finite(anim.frame_duration_s) || anim.frame_duration_s <= 0) errs.push('TIME_MAPPING: animation_time.frame_duration_s 非法');
  if (!finite(anim.total_duration_s) || anim.total_duration_s <= 0) errs.push('TIME_MAPPING: animation_time.total_duration_s 非法');
  for (const key of Object.keys(anim)) {
    if (!['frame_count', 'frame_duration_s', 'total_duration_s'].includes(key)) {
      errs.push(`STRUCTURE: animation_time 额外字段 ${key}`);
    }
  }
  if (!isPlainObject(p.time_scale)) errs.push('STRUCTURE: time_scale 必须为对象');
  const scale = isPlainObject(p.time_scale) ? p.time_scale : {};
  const accel = scale.acceleration_ratio;
  if (!finite(accel) || accel <= 0) errs.push('TIME_MAPPING: acceleration_ratio 缺失或非正');
  if (typeof scale.interpretation !== 'string' || scale.interpretation.length < 1) {
    errs.push('TIME_MAPPING: time_scale.interpretation 必须为非空字符串');
  }
  if (scale.vertical_exaggeration !== undefined
    && (!finite(scale.vertical_exaggeration) || scale.vertical_exaggeration < 1)) {
    errs.push('TIME_MAPPING: vertical_exaggeration 必须 >=1 且有限');
  }
  for (const key of Object.keys(scale)) {
    if (!['acceleration_ratio', 'interpretation', 'vertical_exaggeration'].includes(key)) {
      errs.push(`STRUCTURE: time_scale 额外字段 ${key}`);
    }
  }

  const frames = Array.isArray(p.frames) ? p.frames : [];
  if (frames.length === 0) errs.push('STRUCTURE: frames 为空');
  const frameCount = frames.length;
  if (Number.isInteger(anim.frame_count) && anim.frame_count !== frameCount) errs.push('TIME_MAPPING: animation_time.frame_count 与帧数不一致');
  if (finite(anim.frame_duration_s) && finite(anim.total_duration_s)
    && !approx(anim.total_duration_s, frameCount * anim.frame_duration_s)) {
    errs.push('TIME_MAPPING: animation_time.total_duration_s 映射错误');
  }
  if (frameCount > 0) {
    const first = isPlainObject(frames[0]) ? frames[0] : null;
    const last = isPlainObject(frames[frameCount - 1]) ? frames[frameCount - 1] : null;
    if (!first || !finite(physical.t_start_s) || !finite(first.physical_time_s)
      || !approx(physical.t_start_s, first.physical_time_s)) errs.push('TIME_MAPPING: t_start_s 与首帧不一致');
    if (!last || !finite(physical.t_end_s) || !finite(last.physical_time_s)
      || !approx(physical.t_end_s, last.physical_time_s)) errs.push('TIME_MAPPING: t_end_s 与末帧不一致');
  }

  let finalCount = 0;
  for (let fi = 0; fi < frameCount; fi++) {
    const f = frames[fi];
    const label = `frame ${fi}`;
    if (!isPlainObject(f)) { errs.push(`STRUCTURE: ${label} 非对象`); continue; }
    if (!isPlainObject(f.channels)) errs.push(`STRUCTURE: ${label}: channels 非对象`);
    const c = isPlainObject(f.channels) ? f.channels : {};
    const frameAllowed = ['frame_index', 'source_step', 'physical_time_s', 'animation_time_s', 'is_final', 'interpolated', 'channel_sources', 'channels'];
    for (const key of Object.keys(f)) if (!frameAllowed.includes(key)) errs.push(`STRUCTURE: ${label} 额外字段 ${key}`);
    for (const e of validateChannelLayouts(c, n)) errs.push(e.replace(/^([A-Z_]+):/, `$1: ${label}:`));
    const src = f.channel_sources;
    if (!Number.isInteger(f.frame_index) || f.frame_index !== fi) errs.push(`STRUCTURE: ${label}: frame_index 不连续或类型非法`);
    if (!Number.isInteger(f.source_step) || f.source_step < 0) errs.push(`TIME_MAPPING: ${label}: source_step 非法`);
    if (typeof f.is_final !== 'boolean') errs.push(`STRUCTURE: ${label}: is_final 非布尔`);
    if (typeof f.interpolated !== 'boolean') errs.push(`STRUCTURE: ${label}: interpolated 非布尔`);
    if (!finite(f.physical_time_s) || !finite(f.animation_time_s)) {
      errs.push(`NONFINITE: ${label}: 时间非有限`);
    } else {
      if (f.physical_time_s < 0 || f.animation_time_s < 0) errs.push(`STRUCTURE: ${label}: 时间不得为负`);
      if (fi > 0 && isPlainObject(frames[fi - 1]) && finite(frames[fi - 1].physical_time_s)
        && f.physical_time_s <= frames[fi - 1].physical_time_s) errs.push(`TIME_MAPPING: ${label}: 物理时间重复/倒退`);
      if (finite(accel) && accel > 0 && !approx(f.animation_time_s, f.physical_time_s / accel)) {
        errs.push(`TIME_MAPPING: ${label}: 动画时间映射错误`);
      }
    }
    if (fi > 0 && isPlainObject(frames[fi - 1])
      && (!Number.isInteger(frames[fi - 1].source_step) || f.source_step <= frames[fi - 1].source_step)) {
      errs.push(`TIME_MAPPING: ${label}: source_step 未递增`);
    }
    if (f.is_final === true) {
      finalCount++;
      if (fi !== frameCount - 1) errs.push(`STRUCTURE: ${label}: 非末帧标记 is_final`);
    }
    if (f.interpolated === true && f.is_final === true) errs.push(`INTERPOLATION: ${label}: 插值帧不可标 is_final`);
    for (const e of validateChannelSources(src, { interpolated: f.interpolated === true, modules, channels: c, frameIndex: fi })) errs.push(e);

    // FIX-04：布局/类型/数值下限由 validateChannelLayouts 从 CHANNEL_IDENTITY.json 派生，不再在导出器重复分类。
    if (arrFinite(c.z_b) && arrFinite(c.s) && arrFinite(c.H)
      && c.z_b.length === n && c.s.length === n && c.H.length === n) {
      for (let i = 0; i < n; i++) {
        if (!approx(c.s[i], c.z_b[i] + c.H[i])) errs.push(`GEOMETRY: ${label}: 冰面≠基底+冰厚 @${i}`);
        if (arrFinite(initialBed) && !approx(c.delta_z_b[i], c.z_b[i] - initialBed[i])) errs.push(`GEOMETRY: ${label}: delta_z_b 与初始基底差值不一致 @${i}`);
      }
    }
  }
  if (frameCount > 0 && (finalCount !== 1 || !isPlainObject(frames[frameCount - 1])
    || frames[frameCount - 1].is_final !== true)) {
    errs.push('STRUCTURE: 必须且只有末帧 is_final=true');
  }

  return { ok: errs.length === 0, errors: errs, categories: [...new Set(errs.map(e => e.split(':')[0]))] };
}

export function validatePayload(p) {
  const result = validatePayloadDetailed(p);
  if (!result.ok) {
    const error = new Error('可视化数据校验失败: '
      + result.errors.slice(0, 20).join('; ')
      + (result.errors.length > 20 ? ` …共 ${result.errors.length} 项` : ''));
    error.errors = result.errors;
    error.categories = result.categories;
    throw error;
  }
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
    validation: payload.validation_status, schema_validator: VALIDATOR
  }, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
