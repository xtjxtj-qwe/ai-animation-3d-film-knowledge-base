// M6 可视化数据导出：只读真实求解器输出（simulation_result.json），生成逐帧可视化数据。
// 禁止：手工伪造冰厚、随机运动、手绘 U 形谷、把概念冰碛账本冒充真实沉积动力学。
// 每个物理帧来自 solver.history 的真实快照；插值仅显示用且显式标记。
// FIX-01：缺失诊断不再静默补零；零值必须有显式契约与逐帧来源标记。

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateSchema, VALIDATOR_VERSION } from '../schema/schema_validator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA_PATH = path.resolve(__dirname, '..', 'schema', 'VISUALIZATION_SCHEMA.json');

export const SCHEMA_VERSION = 'stage33-visualization-v1';
export const VALIDATOR = VALIDATOR_VERSION;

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
  { name: 'delta_z_b', source_field: 'derived:bed_elevation_m - initial_bed_elevation_m', units: 'm', layout: 'cell', meaning: '床面相对初始变化（负=侵蚀下切）', truth: 'DERIVED' },
  { name: 'V_transit', source_field: 'ledgers.sediment.debris_in_transit_m3', units: 'm^3', layout: 'scalar', meaning: '碎屑搬运存量（概念账）', truth: 'CONCEPTUAL_LEDGER' },
  { name: 'V_deposit', source_field: 'ledgers.sediment.deposit_*_m3', units: 'm^3', layout: 'categories', meaning: '底碛/侧碛/终碛/冰水沉积（概念账）', truth: 'CONCEPTUAL_LEDGER' },
  { name: 'V_export', source_field: 'ledgers.sediment.deposit_export_m3', units: 'm^3', layout: 'scalar', meaning: '碎屑输出（概念账）', truth: 'CONCEPTUAL_LEDGER' }
]);

// 显式零值契约：只有对应模块在配置中关闭时，才允许在诊断缺失时输出零值。
export const MODULE_ZERO_CONTRACT = Object.freeze({
  q_slide: { module: 'sliding', policy: 'contract-zero:sliding_disabled' },
  u_b: { module: 'sliding', policy: 'contract-zero:sliding_disabled' },
  SMB: { module: 'smb', policy: 'contract-zero:smb_disabled' },
  erosion_rate: { module: 'erosion', policy: 'contract-zero:erosion_disabled' },
  V_transit: { module: 'sediment', policy: 'contract-zero:sediment_disabled' },
  V_deposit: { module: 'sediment', policy: 'contract-zero:sediment_disabled' },
  V_export: { module: 'sediment', policy: 'contract-zero:sediment_disabled' }
});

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
    data_channels: CHANNELS,
    validation_status: { data_integrity: 'PASS', solver_consistency: 'PASS', truth_label: 'P2_TEACHING_APPROXIMATION' },
    truth_label: 'P2_TEACHING_APPROXIMATION',
    frames
  };
  validatePayload(payload);
  return payload;
}

const CONTRACT_MODULE_BY_POLICY = new Map(
  Object.entries(MODULE_ZERO_CONTRACT).map(([, v]) => [v.policy, v.module])
);

// 真实 JSON Schema 验证 + 跨字段语义校验。
export function validatePayload(p) {
  const schema = JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  validateSchema(p, schema);

  const errs = [];
  const n = p.grid_definition.n;
  const initialBed = p.grid_definition.initial_bed_elevation_m;
  if (!arrFinite(initialBed) || initialBed.length !== n) errs.push('grid.initial_bed_elevation_m 非法');
  const modules = p.parameter_set && p.parameter_set.modules ? p.parameter_set.modules : {};
  const accel = p.time_scale.acceleration_ratio;
  const frameCount = p.frames.length;

  if (p.animation_time.frame_count !== frameCount) errs.push('animation_time.frame_count 与帧数不一致');
  if (!approx(p.animation_time.total_duration_s, frameCount * p.animation_time.frame_duration_s)) errs.push('animation_time.total_duration_s 映射错误');
  if (!approx(p.physical_time.t_start_s, p.frames[0].physical_time_s)) errs.push('physical_time.t_start_s 与首帧不一致');
  if (!approx(p.physical_time.t_end_s, p.frames[frameCount - 1].physical_time_s)) errs.push('physical_time.t_end_s 与末帧不一致');

  let finalCount = 0;
  for (let fi = 0; fi < frameCount; fi++) {
    const f = p.frames[fi];
    const c = f.channels;
    const src = f.channel_sources;
    if (f.frame_index !== fi) errs.push(`frame ${fi}: frame_index 不连续`);
    if (!finite(f.physical_time_s) || !finite(f.animation_time_s)) {
      errs.push(`frame ${fi}: 时间非有限`);
      continue;
    }
    if (fi > 0 && f.physical_time_s <= p.frames[fi - 1].physical_time_s) errs.push(`frame ${fi}: 物理时间重复/倒退`);
    if (fi > 0 && f.source_step <= p.frames[fi - 1].source_step) errs.push(`frame ${fi}: source_step 未递增`);
    if (!approx(f.animation_time_s, f.physical_time_s / accel)) errs.push(`frame ${fi}: 动画时间映射错误`);
    if (f.is_final) {
      finalCount++;
      if (fi !== frameCount - 1) errs.push(`frame ${fi}: 非末帧标记 is_final`);
    }
    if (f.interpolated && f.is_final) errs.push(`frame ${fi}: 插值帧不可标 is_final`);
    const sourcePolicies = Object.values(src);
    if (f.interpolated && !sourcePolicies.every(p => p === 'interpolated:display-only')) {
      errs.push(`frame ${fi}: 插值帧来源未标为 display-only`);
    }
    if (!f.interpolated && sourcePolicies.some(p => p === 'interpolated:display-only')) {
      errs.push(`frame ${fi}: 非插值帧误标 display-only 来源`);
    }

    for (const k of ['z_b', 's', 'H', 'u_b', 'SMB', 'erosion_rate', 'delta_z_b']) {
      if (!arrFinite(c[k]) || c[k].length !== n) errs.push(`frame ${fi}: ${k} 长度/数值非法`);
    }
    for (const k of ['q_def', 'q_slide']) {
      if (!arrFinite(c[k]) || c[k].length !== n + 1) errs.push(`frame ${fi}: ${k} 非 n+1 面布局`);
    }
    if (arrFinite(c.H) && !c.H.every(v => v >= 0)) errs.push(`frame ${fi}: 冰厚为负`);
    if (arrFinite(c.z_b) && arrFinite(c.s) && arrFinite(c.H)) {
      for (let i = 0; i < n; i++) {
        if (!approx(c.s[i], c.z_b[i] + c.H[i])) errs.push(`frame ${fi}: 冰面≠基底+冰厚 @${i}`);
        if (arrFinite(initialBed) && !approx(c.delta_z_b[i], c.z_b[i] - initialBed[i])) errs.push(`frame ${fi}: delta_z_b 与初始基底差值不一致 @${i}`);
      }
    }
    for (const k of ['z_ELA', 'V_transit', 'V_export', 'V_ice']) if (!finite(c[k])) errs.push(`frame ${fi}: ${k} 非有限`);
    for (const k of ['ground', 'lateral', 'terminal', 'outwash']) {
      if (!finite(c.V_deposit[k]) || c.V_deposit[k] < 0) errs.push(`frame ${fi}: V_deposit.${k} 非法`);
    }

    for (const [name, policy] of Object.entries(src)) {
      const module = CONTRACT_MODULE_BY_POLICY.get(policy);
      if (module && modules[module] !== false) errs.push(`frame ${fi}: ${name} 使用零值契约但模块 ${module} 未关闭`);
      if (policy === 'contract-zero:sliding_disabled' && !(modules.sliding === false)) errs.push(`frame ${fi}: ${name} sliding 零值契约无效`);
      if (policy.startsWith('contract-zero:') && !policyMatchesValue(name, c[name], policy)) {
        errs.push(`frame ${fi}: ${name} 标为零值契约但数值非零`);
      }
    }
    if (src.q_def !== 'solver-field' && !f.interpolated) errs.push(`frame ${fi}: q_def 必须来自求解器`);
    if (src.delta_z_b !== 'derived-from-solver-fields' && !f.interpolated) errs.push(`frame ${fi}: delta_z_b 必须为派生来源`);
  }
  if (finalCount !== 1 || p.frames[frameCount - 1].is_final !== true) errs.push('必须且只有末帧 is_final=true');

  if (errs.length) throw new Error('可视化数据校验失败: ' + errs.slice(0, 20).join('; ') + (errs.length > 20 ? ` …共 ${errs.length} 项` : ''));
  return true;
}

function policyMatchesValue(channel, value, policy) {
  if (!policy.startsWith('contract-zero:')) return true;
  if (Array.isArray(value)) return value.every(v => v === 0);
  if (isPlainObject(value)) return Object.values(value).every(v => v === 0);
  return value === 0;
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
