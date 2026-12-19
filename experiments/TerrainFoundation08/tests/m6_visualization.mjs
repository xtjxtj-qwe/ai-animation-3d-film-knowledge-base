// M6 数据契约与导出一致性测试（Gate B）。
// 判据：数据全部来自真实求解器；通道完整/单位/布局正确；冰面与基底分离；
// 侵蚀与消融分离；碎屑账本一致；时间轴映射；插值边界；非法数据拒绝；Blender 数据完整。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeConfig, requireValid } from '../src/config.mjs';
import { Glacier1D } from '../src/solver.mjs';
import { exportFromResult, validatePayload, interpolateFrame, CHANNELS } from '../visualization/exporters/export_visualization.mjs';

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
    metric('channel_names', names);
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
}
