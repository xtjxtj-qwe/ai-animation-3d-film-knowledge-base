// M6 数据契约与导出一致性测试（Gate B）。
// 判据：数据全部来自真实求解器；通道完整/单位/布局正确；冰面与基底分离；
// 侵蚀与消融分离；碎屑账本一致；时间轴映射；插值边界；非法数据拒绝；Blender 数据完整。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { exportFromResult, validatePayload, validatePayloadDetailed, interpolateFrame, CHANNELS, DATA_CHANNELS, VALIDATOR } from '../visualization/exporters/export_visualization.mjs';
import { validateSchema, VALIDATOR_VERSION, SUPPORTED_KEYWORDS } from '../visualization/schema/schema_validator.mjs';
import {
  CHANNEL_IDENTITY, CHANNEL_IDENTITY_VERSION, CHANNEL_NAMES,
  ALLOWED_SOURCE_POLICIES, SOURCE_POLICY_VERSION
} from '../visualization/schema/channel_identity.mjs';
import { TestSuite } from './helpers.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function demoResult() {
  const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, 'configs/example_m6_demo.json'), 'utf8'));
  const { config } = normalizeConfig(raw);
  requireValid(config);
  const s = new Glacier1D(config);
  s.run({ snapshotEvery: 1 });
  return { result: { ...s.result(), config_used: config }, solver: s, config };
}

export function registerM6(suite) {
  suite.run('M6-SCHEMA', 'M6 数据契约：13 通道、单位/布局/真实性标签、schema_version', ({ check, metric }) => {
    const names = CHANNELS.map(c => c.name);
    check('13 个必需通道齐全', names.length === 13 && ['z_b', 's', 'H', 'q_def', 'q_slide', 'u_b', 'SMB', 'z_ELA', 'erosion_rate', 'delta_z_b', 'V_transit', 'V_deposit', 'V_export'].every(k => names.includes(k)), { names });
    check('通道单位显式', CHANNELS.every(c => typeof c.units === 'string' && c.units.length > 0));
    check('面/单元布局明确', CHANNELS.every(c => ['cell', 'face', 'scalar', 'categories'].includes(c.layout)));
    check('真实性标签区分物理与概念账', CHANNELS.some(c => c.truth === 'PHYSICS') && CHANNELS.some(c => c.truth === 'CONCEPTUAL_LEDGER'));
    const schemaPath = path.resolve(ROOT, 'visualization/schema/VISUALIZATION_SCHEMA.json');
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    check('schema_version 与契约一致', schema.schema_version === 'stage33-visualization-v1', { schema_version: schema.schema_version });
    check('schema 要求 truth_label=P2', schema.properties.truth_label.const === 'P2_TEACHING_APPROXIMATION' && schema.properties.validation_status.properties.truth_label.const === 'P2_TEACHING_APPROXIMATION');
    check('FIX-02 通道唯一源与导出器 CHANNELS 完全一致', JSON.stringify(CHANNELS) === JSON.stringify(CHANNEL_IDENTITY.channels) && CHANNEL_NAMES.length === 13);
    check('FIX-02 Schema 语义版本/唯一性约束与身份源一致',
      schema.properties.data_channels['x-semantic'] === CHANNEL_IDENTITY_VERSION
      && schema.properties.data_channels.uniqueItemProperties[0] === 'name');
    check('FIX-02 Schema name enum 与身份源一致',
      JSON.stringify(schema.properties.data_channels.items.properties.name.enum) === JSON.stringify(CHANNEL_NAMES));
    metric('channel_names', names);
    metric('identity_version', CHANNEL_IDENTITY_VERSION);
  });

  suite.run('M6-EXPORT', 'M6 导出：真实求解器数据一致性、冰面/基底分离、侵蚀/消融分离、账本', ({ check, metric }) => {
    const { result, solver, config } = demoResult();
    const viz = exportFromResult(result, { solverCommit: 'TEST', frameDurationS: 0.2 });
    check('导出通过内部完整性校验', validatePayload(viz) === true);
    check('帧数=求解器快照数', viz.frames.length === result.history.length, { frames: viz.frames.length, history: result.history.length });
    check('网格与求解器一致', viz.grid_definition.n === result.grid.n && Math.abs(viz.grid_definition.dx - result.grid.dx) < 1e-12);
    check('物理时间单调且终止=t_end', viz.frames.every((f, i) => i === 0 || f.physical_time_s > viz.frames[i - 1].physical_time_s)
      && Math.abs(viz.frames[viz.frames.length - 1].physical_time_s - config.time.t_end_s) < 1e-9);

    // 逐帧与求解器快照逐字段一致（不允许伪造）
    let maxFieldDiff = 0;
    for (let i = 0; i < result.history.length; i++) {
      const snap = result.history[i], ch = viz.frames[i].channels;
      for (let j = 0; j < result.grid.n; j++) {
        maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.z_b[j] - snap.bed_elevation_m[j]));
        maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.H[j] - snap.ice_thickness_m[j]));
        maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.s[j] - snap.surface_elevation_m[j]));
        maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.delta_z_b[j] - (snap.bed_elevation_m[j] - result.history[0].bed_elevation_m[j])));
      }
      maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.V_transit - snap.ledgers.sediment.debris_in_transit_m3));
      maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.V_export - snap.ledgers.sediment.deposit_export_m3));
      maxFieldDiff = Math.max(maxFieldDiff, Math.abs(ch.V_deposit.ground - snap.ledgers.sediment.deposit_ground_m3));
    }
    check('每帧逐字段与求解器快照一致（max差<1e-9）', maxFieldDiff < 1e-9, { maxFieldDiff });
    check('冰面与基底分离（s=z_b+H 且二者非同值）',
      viz.frames.every(f => f.channels.s.every((s, i) => Math.abs(s - (f.channels.z_b[i] + f.channels.H[i])) < 1e-9))
      && viz.frames.some(f => f.channels.H.some(h => h > 1)));

    // 侵蚀（delta_z_b）与消融（SMB<0）分离：二者符号/来源不同
    const last = viz.frames[viz.frames.length - 1];
    const hasErosion = last.channels.delta_z_b.some(v => v < -1e-9);
    const framesWithAblation = viz.frames.filter(f => f.channels.SMB.some(v => v < 0)).length;
    const framesWithAccumulation = viz.frames.filter(f => f.channels.SMB.some(v => v > 0)).length;
    check('侵蚀与消融独立通道均存在且非混淆', hasErosion && framesWithAblation > 0 && framesWithAccumulation > 0,
      { minDeltaZb: Math.min(...last.channels.delta_z_b), framesWithAblation, framesWithAccumulation });
    check('消融随冰面演化可消失（末帧无消融但序列有，非伪造）',
      framesWithAblation >= 20 && framesWithAblation < viz.frames.length,
      { framesWithAblation, total: viz.frames.length, note: '末段冰面抬升使 ELA 以下无冰，属真实演化；不要求末帧必有消融' });

    // 碎屑账本闭合
    const sed = solver.sedLedger;
    const depSum = last.channels.V_deposit.ground + last.channels.V_deposit.lateral + last.channels.V_deposit.terminal + last.channels.V_deposit.outwash;
    check('碎屑账本：产生=存量+沉积+输出（残差<1e-9）',
      Math.abs(sed.debris_produced_m3 - (sed.debris_in_transit_m3 + depSum + sed.deposit_export_m3)) < 1e-9,
      { produced: sed.debris_produced_m3, residual: sed.sediment_residual_m3 });
    check('四类沉积通道独立非零', Object.values(last.channels.V_deposit).every(v => v > 0));
    check('物理时间与动画时间分离', viz.frames.every(f => Math.abs(f.animation_time_s - f.physical_time_s / viz.time_scale.acceleration_ratio) < 1e-9));
    check('truth_label 保持 P2', viz.truth_label === 'P2_TEACHING_APPROXIMATION' && viz.validation_status.truth_label === 'P2_TEACHING_APPROXIMATION');
    metric('frames', viz.frames.length);
    metric('max_field_diff', maxFieldDiff);
    metric('last_delta_z_b_min_m', Math.min(...last.channels.delta_z_b));
    metric('last_V_deposit', last.channels.V_deposit);
  });

  suite.run('M6-INTERP', 'M6 时间轴插值边界与显示标记', ({ check, metric }) => {
    const { result } = demoResult();
    const viz = exportFromResult(result, { solverCommit: 'TEST' });
    const [f0, f1] = viz.frames;
    let rejected = 0;
    for (const alpha of [0, 1, -0.1, 1.1, NaN]) {
      try { interpolateFrame(f0, f1, alpha); } catch { rejected++; }
    }
    check('插值边界 alpha∉(0,1) 与非有限值拒绝', rejected === 5, { rejected });
    const mid = interpolateFrame(f0, f1, 0.5);
    check('插值帧显式标记 interpolated=true', mid.interpolated === true);
    check('插值帧物理时间落在两帧之间', mid.physical_time_s > f0.physical_time_s && mid.physical_time_s < f1.physical_time_s);
    check('插值帧冰厚非负有限', mid.channels.H.every(v => Number.isFinite(v) && v >= 0));
    check('插值帧不冒充物理证据（原帧仍 available）', viz.frames.every(f => f.interpolated === false));
    metric('mid_physical_time_s', mid.physical_time_s);
  });

  suite.run('M6-REJECT', 'M6 无效数据拒绝', ({ check, metric }) => {
    const { result } = demoResult();
    const viz = exportFromResult(result, { solverCommit: 'TEST' });
    let rejected = 0;
    const bad = structuredClone(viz);
    bad.frames[0].channels.H[0] = -1;
    try { validatePayload(bad); } catch { rejected++; }
    const bad2 = structuredClone(viz);
    bad2.frames[1].physical_time_s = bad2.frames[0].physical_time_s - 1;
    try { validatePayload(bad2); } catch { rejected++; }
    const bad3 = structuredClone(viz);
    bad3.frames[0].channels.s[0] += 10;
    try { validatePayload(bad3); } catch { rejected++; }
    const bad4 = structuredClone(viz);
    bad4.frames[0].channels.q_def.pop();
    try { validatePayload(bad4); } catch { rejected++; }
    const bad5 = structuredClone(viz);
    bad5.frames[0].channels.V_transit = NaN;
    try { validatePayload(bad5); } catch { rejected++; }
    check('负冰厚/时间倒退/冰面失配/面布局错/非有限账本均拒绝', rejected === 5, { rejected });
    metric('rejected_cases', rejected);
  });

  suite.run('M6-BLENDER-DATA', 'M6 Blender 导入数据完整性：文件存在/帧数/几何通道', ({ check, metric }) => {
    const vizPath = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');
    const scriptPath = path.resolve(ROOT, 'visualization/blender/import_glacier.py');
    const viz = JSON.parse(fs.readFileSync(vizPath, 'utf8'));
    check('可视化数据文件存在且 schema 正确', fs.existsSync(vizPath) && viz.schema_version === 'stage33-visualization-v1');
    check('Blender 导入脚本存在', fs.existsSync(scriptPath));
    check('帧数>=20（可用于动态演示）', viz.frames.length >= 20, { frames: viz.frames.length });
    check('每帧含 z_b/s/H 几何通道', viz.frames.every(f => f.channels.z_b.length === f.channels.s.length && f.channels.s.length === f.channels.H.length));
    check('保留真实物理单位与映射', viz.spatial_units === 'm' && viz.vertical_units === 'm' && viz.time_scale.acceleration_ratio > 0);
    metric('frames', viz.frames.length);
    metric('acceleration_ratio', viz.time_scale.acceleration_ratio);
  });

  suite.run('M6-SCHEMA-VALIDATOR', 'FIX-01 JSON Schema 真正验证：schema 驱动正向/负向', ({ check, metric }) => {
    const schemaPath = path.resolve(ROOT, 'visualization/schema/VISUALIZATION_SCHEMA.json');
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    const dataPath = path.resolve(ROOT, 'outputs/visualization/m6_demo_visualization.json');
    const payload = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

    check('验证器版本与导出器一致', VALIDATOR === VALIDATOR_VERSION, { validator: VALIDATOR });
    check('合法 13 通道实际导出数据通过 Schema', validateSchema(payload, schema) === true);
    let rejected = 0;
    const invalidLayout = structuredClone(payload);
    invalidLayout.data_channels[0].layout = 'vertex';
    try { validateSchema(invalidLayout, schema); } catch { rejected++; }
    const missingRequired = structuredClone(payload);
    delete missingRequired.frames[0].channel_sources;
    try { validateSchema(missingRequired, schema); } catch { rejected++; }
    const badTruth = structuredClone(payload);
    badTruth.truth_label = 'PHYSICS_VALIDATED';
    try { validateSchema(badTruth, schema); } catch { rejected++; }
    const badFrame = structuredClone(payload);
    delete badFrame.frames[0].channels.H;
    try { validateSchema(badFrame, schema); } catch { rejected++; }
    const badDeposit = structuredClone(payload);
    badDeposit.frames[0].channels.V_deposit.ground = -1;
    try { validateSchema(badDeposit, schema); } catch { rejected++; }
    check('非法布局/缺字段/非法 truth/坏帧/负沉积全部拒绝', rejected === 5, { rejected });

    const layouts = structuredClone(payload);
    const byName = Object.fromEntries(layouts.data_channels.map(c => [c.name, c]));
    byName.z_ELA.layout = 'scalar';
    byName.V_deposit.layout = 'categories';
    check('scalar/categories 布局通过 Schema', validateSchema(layouts, schema) === true);

    let unsupportedRejected = 0;
    const badSchema = { type: 'object', properties: { a: { type: 'number', patternProperties: {} } } };
    try { validateSchema({ a: 1 }, badSchema); } catch { unsupportedRejected++; }
    check('未支持 Schema 关键字不被静默忽略', unsupportedRejected === 1 && SUPPORTED_KEYWORDS.includes('definitions'));
    metric('validator', VALIDATOR);
    metric('rejected_cases', rejected);
  });

  suite.run('M6-EXPORT-STRICT', 'FIX-01 缺失数据拒绝与合法零值契约', ({ check, metric }) => {
    const { result } = demoResult();
    let rejected = 0;

    const noQdef = structuredClone(result);
    delete noQdef.history[0].diagnostics.flux_def_x_m2_s;
    try { exportFromResult(noQdef); } catch { rejected++; }
    const noQslide = structuredClone(result);
    delete noQslide.history[0].diagnostics.flux_slide_x_m2_s;
    try { exportFromResult(noQslide); } catch { rejected++; }
    const noSmbOn = structuredClone(result);
    noSmbOn.modules.smb = true;
    delete noSmbOn.history[0].diagnostics.smb_m_s;
    try { exportFromResult(noSmbOn); } catch { rejected++; }
    const wrongLen = structuredClone(result);
    wrongLen.history[0].diagnostics.smb_m_s.pop();
    try { exportFromResult(wrongLen); } catch { rejected++; }
    const nonFinite = structuredClone(result);
    nonFinite.history[0].diagnostics.ub_magnitude_m_s[0] = NaN;
    try { exportFromResult(nonFinite); } catch { rejected++; }
    check('缺失 q_def/q_slide/SMB、长度错误、NaN 全部拒绝', rejected === 5, { rejected });

    const smbOff = structuredClone(result);
    smbOff.modules.smb = false;
    for (const snap of smbOff.history) delete snap.diagnostics.smb_m_s;
    const vizOff = exportFromResult(smbOff, { solverCommit: 'TEST' });
    const smbZero = vizOff.frames.every(f => f.channels.SMB.every(v => v === 0));
    const smbSource = vizOff.frames.every(f => f.channel_sources.SMB === 'contract-zero:smb_disabled');
    check('模块关闭且契约允许时输出合法零值并标记来源', smbZero && smbSource && validatePayload(vizOff) === true);
    check('真实求解器结果未被导出器改写', result.history.every(s => Array.isArray(s.diagnostics.smb_m_s)));
    metric('rejected_cases', rejected);
    metric('contract_zero_policy', 'contract-zero:smb_disabled');
  });

  suite.run('M6-TIME-STRICT', 'FIX-01 时间序列与标记严格校验', ({ check, metric }) => {
    const { result } = demoResult();
    const viz = exportFromResult(result, { solverCommit: 'TEST' });
    let rejected = 0;

    const dupTime = structuredClone(viz);
    dupTime.frames[1].physical_time_s = dupTime.frames[0].physical_time_s;
    try { validatePayload(dupTime); } catch { rejected++; }
    const backTime = structuredClone(viz);
    backTime.frames[2].physical_time_s = backTime.frames[1].physical_time_s - 1;
    try { validatePayload(backTime); } catch { rejected++; }
    const badAnim = structuredClone(viz);
    badAnim.frames[5].animation_time_s *= 2;
    try { validatePayload(badAnim); } catch { rejected++; }
    const multiFinal = structuredClone(viz);
    multiFinal.frames[3].is_final = true;
    try { validatePayload(multiFinal); } catch { rejected++; }
    const noFinal = structuredClone(viz);
    noFinal.frames[noFinal.frames.length - 1].is_final = false;
    try { validatePayload(noFinal); } catch { rejected++; }
    const badInterp = structuredClone(viz);
    badInterp.frames[2].interpolated = true;
    badInterp.frames[2].channel_sources.q_def = 'interpolated:display-only';
    badInterp.frames[2].is_final = false;
    try { validatePayload(badInterp); } catch { rejected++; }
    const badSurface = structuredClone(viz);
    badSurface.frames[2].channels.s[0] += 1;
    try { validatePayload(badSurface); } catch { rejected++; }
    const negDeposit = structuredClone(viz);
    negDeposit.frames[1].channels.V_deposit.terminal = -1;
    try { validatePayload(negDeposit); } catch { rejected++; }
    check('重复/倒退时间、错映射、多末帧、缺末帧、插值标记、冰面失配、负沉积全部拒绝', rejected === 8, { rejected });

    const marked = structuredClone(viz);
    marked.frames[2].interpolated = true;
    for (const key of Object.keys(marked.frames[2].channel_sources)) marked.frames[2].channel_sources[key] = 'interpolated:display-only';
    marked.frames[2].is_final = false;
    check('插值帧标记与 display-only 来源一致时不误拒绝', validatePayload(marked) === true);
    metric('rejected_cases', rejected);
  });

  suite.run('M6-FIX03-STRICT', 'FIX-03 Gate B/C：逐通道来源策略与六项时间元数据严格校验', ({ check, metric }) => {
    const { result } = demoResult();
    const viz = exportFromResult(result, { solverCommit: 'TEST' });
    check('13 通道均有逐通道合法来源策略（唯一身份文件）',
      SOURCE_POLICY_VERSION === CHANNEL_IDENTITY.source_policy_version
      && CHANNEL_NAMES.every(name => Array.isArray(ALLOWED_SOURCE_POLICIES[name]) && ALLOWED_SOURCE_POLICIES[name].length > 0)
      && CHANNEL_IDENTITY.channels.every(c => Array.isArray(c.allowed_source_policies)));
    check('载荷 data_channels 仅携带身份字段，不重复写入策略',
      JSON.stringify(viz.data_channels) === JSON.stringify(DATA_CHANNELS));

    const wrong = structuredClone(viz);
    wrong.frames[0].channel_sources.z_ELA = 'contract-zero:smb_disabled';
    const wr = validatePayloadDetailed(wrong);
    check('全局合法但通道不允许的来源被拒绝', !wr.ok && wr.categories.includes('SOURCE_POLICY'), { categories: wr.categories });

    const cases = [
      o => { delete o.physical_time.t_start_s; },
      o => { delete o.physical_time.t_end_s; },
      o => { delete o.animation_time.frame_count; },
      o => { delete o.animation_time.frame_duration_s; },
      o => { delete o.animation_time.total_duration_s; },
      o => { delete o.time_scale.acceleration_ratio; },
      o => { o.animation_time.total_duration_s += 0.01; },
      o => { o.time_scale.acceleration_ratio = 0; },
      o => { o.frames[1].frame_index = true; },
      o => { o.frames[1].source_step = false; },
      o => { o.frames[0].channels.V_deposit.extra = 0; }
    ];
    let rejected = 0;
    for (const mutate of cases) {
      const o = structuredClone(viz);
      mutate(o);
      if (!validatePayloadDetailed(o).ok) rejected++;
    }
    check('缺失/非法时间元数据、布尔索引、额外沉积类别全部拒绝', rejected === cases.length, { rejected, total: cases.length });
    metric('rejected_cases', rejected);
    metric('source_policy_version', SOURCE_POLICY_VERSION);
  });
}

// 单独运行：node tests/m6_visualization.mjs
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const suite = new TestSuite({
    stage: 'Stage33 M6 FIX-01', truth_label: 'P2_TEACHING_APPROXIMATION',
    status: 'DATA_CONTRACT_ONLY_NOT_PHYSICS_VALIDATION', validator: VALIDATOR
  });
  registerM6(suite);
  const result = suite.summary();
  const logPath = path.resolve(ROOT, 'outputs/m6_test_log.json');
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  fs.writeFileSync(logPath, JSON.stringify(result, null, 2), 'utf8');
  console.log(JSON.stringify(result.byStatus));
  for (const rec of result.records) {
    console.log(`${rec.id}\t${rec.status}\t${rec.checks.length} checks`);
    for (const c of rec.checks.filter(x => !x.pass)) console.log('  FAIL:', c.desc, JSON.stringify(c.detail));
    if (rec.error) console.log('  ERROR:', rec.error);
  }
  console.log('日志:', logPath);
  process.exitCode = result.byStatus.FAIL ? 1 : 0;
}
