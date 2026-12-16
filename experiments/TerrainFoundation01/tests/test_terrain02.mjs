// TERR-02 自动化测试：地貌分类体系、9 种参数化地貌模型、形态特征规则、资产对应、异常输入。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const P = require('../config/terrain_params.js');
const L = require('../src/core/landforms.js');
const G = require('../src/core/elevation_grid.js');
const R = createRecorder('TERR-02 landform classification & parametric models');
const defs = L.landformDefs();
const all = L.generateAll();
const byId = Object.fromEntries(all.map(x => [x.def.id, x]));
const results = Object.fromEntries(all.map(x => [x.def.id, L.validateLandform(x.grid)]));
const CANNOT_MORPH = '只能证明教学参数函数输出满足预设形态侧写；不能证明真实地貌成因、演化、分类学完备性或测绘/地质工程精度';

R.ok('CLS-01', 'TERR-02', '地貌分类体系定义完整（9 类，覆盖任务要求的 ≥8 类）', '读取 config.landforms 与 landforms.landformDefs()', '数量=9，id 唯一，每类含 zh/en/mechanism/section/color/params 且非空', () => {
  const ids = defs.map(d => d.id); const uniq = new Set(ids).size === ids.length;
  const fields = defs.every(d => d.id && d.zh && d.en && d.mechanism && d.mechanism.length > 8 && d.section && /^#[0-9a-f]{6}$/i.test(d.color) && d.params && Object.keys(d.params).length >= 4);
  const required = ['mountain', 'hills', 'plain', 'plateau', 'basin', 'river_valley', 'canyon', 'karst_peak_forest', 'glacier_valley'];
  return { ok: defs.length === 9 && uniq && fields && required.every(r => ids.includes(r)), detail: { count: defs.length, ids, required_present: required.every(r => ids.includes(r)) } };
}, "不能证明分类体系与现行地理学教材/国标逐条一致");
R.ok('CLS-02', 'TERR-02', '地貌类型与课程关联索引字段存在', '检查 config.landforms 的 section（剖面/结构说明）与 mechanism（形成机制）及 TERR-01/03 关联键', '每类均有 section、mechanism，总索引/知识文档中建立关联（见文档检查测试）', () => {
  const ok = defs.every(d => typeof d.section === 'string' && d.section.length > 4 && typeof d.mechanism === 'string' && d.mechanism.length > 8);
  const relFile = path.join(EXP_DIR, 'knowledge', 'TERR-02_地貌分类与参数化模型.md');
  const hasDoc = fs.existsSync(relFile);
  return { ok: ok && hasDoc, detail: { section_mechanism_ok: ok, related_index_doc_exists: hasDoc } };
});
R.ok('MODEL-01', 'TERR-02', '9 种地貌模型均为确定性参数函数且数据有效', 'generateAll() 两次生成比较 data 哈希；validateGrid 检查 33×33、无 null、来源= synthetic_parametric_landform', '9/9 网格有效、两次生成一致、truthfulness_level=GEOMETRY_VALIDATED、teaching_assumption=true', () => {
  const a2 = L.generateAll();
  const det = all.map((x, k) => { const same = JSON.stringify(x.grid.data) === JSON.stringify(a2[k].grid.data); const v = G.validateGrid(x.grid); return { id: x.def.id, same, valid: v.ok, truth: x.grid.truthfulness_level, source: x.grid.source.type }; });
  return { ok: det.every(d => d.same && d.valid && d.truth === 'GEOMETRY_VALIDATED' && d.source === 'synthetic_parametric_landform'), detail: det };
}, '不能证明与真实地貌数据吻合');
R.ok('MODEL-02', 'TERR-02', '形态特征规则 9/9 通过（非随机噪声山包）', 'validateLandform(grid) 对每种地貌检查 FEATURE_RULES：高差、坡度、峰数、顶部/谷底宽比、高低占比等', '9 种全部 feature_pass=true 且 ok=true', () => {
  const det = Object.fromEntries(defs.map(d => { const r = results[d.id]; return [d.id, { ok: r.ok, feature_pass: r.feature_pass, rule: r.feature_rule, failed: r.errors }]; }));
  return { ok: defs.every(d => results[d.id].ok && results[d.id].feature_pass), detail: det };
}, CANNOT_MORPH);
R.ok('MODEL-03', 'TERR-02', '各类地貌关键形态差异可区分（跨类型对比）', '比较 metrics：relief、mean_slope、high_fraction、center_mean_minus_mean、center_row_floor_fraction、peak_count、base_flat_fraction、low_floor_flat_fraction', '平原起伏<丘陵<山地；高原 high_fraction≥0.25；盆地中心低；峡谷谷底占比<河谷；冰川谷底宽平占比>峡谷；喀斯特峰数≥7 且基面平', () => {
  const m = Object.fromEntries(defs.map(d => [d.id, results[d.id].metrics]));
  const cond = {
    relief_plain_lt_hills_lt_mountain: m.plain.relief_m < m.hills.relief_m && m.hills.relief_m < m.mountain.relief_m,
    slope_plain_lt_hills_lt_mountain: m.plain.mean_slope_deg < m.hills.mean_slope_deg && m.hills.mean_slope_deg < m.mountain.mean_slope_deg,
    plateau_high_flat: m.plateau.high_fraction >= 0.25,
    basin_center_low: m.basin.center_mean_minus_mean_m < -60,
    canyon_narrower_floor_than_river: m.canyon.center_row_floor_fraction < m.river_valley.center_row_floor_fraction,
    glacier_floor_wider_than_river: m.glacier_valley.center_row_floor_fraction > m.river_valley.center_row_floor_fraction,
    karst_many_peaks: m.karst_peak_forest.peak_count >= 7 && m.karst_peak_forest.base_flat_fraction >= 0.35
  };
  return { ok: Object.values(cond).every(Boolean), detail: { cond, summary: Object.fromEntries(Object.keys(m).map(k => [k, { relief_m: Math.round(m[k].relief_m * 10) / 10, mean_slope_deg: Math.round(m[k].mean_slope_deg * 100) / 100, peak_count: m[k].peak_count, center_row_floor_fraction: Math.round(m[k].center_row_floor_fraction * 1000) / 1000, base_flat_fraction: Math.round(m[k].base_flat_fraction * 1000) / 1000 }])) } };
}, CANNOT_MORPH);
R.ok('MODEL-04', 'TERR-02', '参数范围与异常输入检查', 'generateLandform(def) 对非法 id 抛错；validateLandform 对未知 landform_id / 被篡改平坦网格判失败；params 字段数值均有限', 'params 全为有限非负数；非法 id 抛 unknown landform；未知 id 与被篡改平坦网格均返回 ok=false', () => {
  const paramsFinite = defs.every(d => Object.values(d.params).every(v => Number.isFinite(v) && v >= 0));
  let threwUnknown = false; try { L.generateLandform({ id: 'not_a_landform', params: {} }); } catch (e) { threwUnknown = /unknown landform/.test(e.message); }
  const badGrid = Object.assign({}, byId.plain.grid, { landform_id: 'unknown_xx' }); const vb = L.validateLandform(badGrid);
  const tampered = Object.assign({}, byId.hills.grid, { data: byId.hills.grid.data.map(() => 77) }); const vt = L.validateLandform(tampered);
  return { ok: paramsFinite && threwUnknown && vb.ok === false && vt.ok === false, detail: { params_finite_nonneg: paramsFinite, unknown_landform_throws: threwUnknown, unknown_id_validation: vb.errors, flat_tamper_validation: vt.errors } };
}, '只能证明参数域有限与非法输入会被拒绝；不能证明参数取值符合真实地貌测量范围或成因规律');
R.ok('MODEL-05', 'TERR-02', '地貌剖面数据（中心行/中心列）存在且可复现', 'generateLandform→profile 读取：比较 assets 中的 profile_center_row / profile_center_col 与网格中心行/列', '中心行 33 点、中心列 33 点，z_m 值等于网格对应行/列', () => {
  const g = byId.mountain.grid; const row = []; const col = []; const H = g.height, W = g.width; const jc = Math.floor(H / 2), ic = Math.floor(W / 2);
  for (let i = 0; i < W; i++) row.push(g.data[jc * W + i]); for (let j = 0; j < H; j++) col.push(g.data[j * W + ic]);
  const assets = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json'), 'utf8'));
  const am = assets.landforms.find(x => x.id === 'mountain');
  const assetRow = am ? am.profile_center_row.map(p => p.z_m) : []; const assetCol = am ? am.profile_center_col.map(p => p.z_m) : [];
  const ok = !!am && JSON.stringify(assetRow) === JSON.stringify(row) && JSON.stringify(assetCol) === JSON.stringify(col);
  return { ok, detail: { row_len: row.length, col_len: col.length, matches_asset: !!ok } };
}, '只能证明资产剖面与网格中心行列一致；不能证明剖面符合真实地貌实测剖面或地质解释');
R.ok('ASSET-01', 'TERR-02', '地貌分类与模型资产一一对应（9 类 ↔ 9 个网格/网格资产）', '比较 config.landforms id、assets/terrain_meshes.json landforms[].id、data/landforms_metrics.json', 'id 集合完全一致、数量=9、无缺漏/多余；每个资产 mesh_validation.ok=true、feature_validation.ok=true', () => {
  const assets = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json'), 'utf8'));
  const md = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'mesh_metrics.json'), 'utf8'));
  const lmRaw = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'data', 'landforms_metrics.json'), 'utf8'));
  const lm = Array.isArray(lmRaw) ? lmRaw : Object.values(lmRaw);
  const cfgIds = defs.map(d => d.id).sort();
  const assetIds = assets.landforms.map(x => x.id).sort();
  const metricIds = lm.map(x => x.id).sort();
  const per = assets.landforms.map(x => ({ id: x.id, grid_valid: G.validateGrid(x.grid).ok, mesh_valid: x.mesh_validation && x.mesh_validation.ok === true, feature_ok: x.feature_validation && x.feature_validation.ok === true, asset_zh_match: defs.find(d => d.id === x.id).zh === x.zh }));
  return { ok: JSON.stringify(cfgIds) === JSON.stringify(assetIds) && JSON.stringify(cfgIds) === JSON.stringify(metricIds) && per.every(p => p.grid_valid && p.mesh_valid && p.feature_ok && p.asset_zh_match), detail: { cfg_count: cfgIds.length, asset_count: assetIds.length, metric_count: metricIds.length, per } };
}, '该对应只保证教学资产与配置一致；不证明资产为真实地貌');
R.ok('ASSET-02', 'TERR-02', '地貌网格资产几何有效性与规模', '读取 assets landforms[].mesh：validateMesh 风格检查 positions/normals/indices 长度与索引范围', '33×33 网格共 1089 顶点、2048 三角形；位置/法线有限；索引 < 顶点数；无 NaN', () => {
  const assets = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'terrain_meshes.json'), 'utf8'));
  const det = assets.landforms.map(x => { const m = x.mesh; const pos = m.positions; const idx = m.indices; const finite = pos.every(Number.isFinite) && m.normals.every(Number.isFinite); const inRange = idx.every(k => Number.isInteger(k) && k >= 0 && k < pos.length / 3); return { id: x.id, vertices: pos.length / 3, triangles: idx.length / 3, finite, inRange }; });
  return { ok: det.every(d => d.vertices === 1089 && d.triangles === 2048 && d.finite && d.inRange), detail: det };
});
R.ok('ASSET-03', 'TERR-02', '地貌模型与剖面可关联到 TERR-01/TERR-03 课程（知识文档存在性检查）', '检查 knowledge/lessons 文档中交叉引用 TERR-01/TERR-03 与网格生成模块', 'TERR-02 知识文档和课程导读存在且提到 TERR-01、TERR-03、landforms.js', () => {
  const k = fs.readFileSync(path.join(EXP_DIR, 'knowledge', 'TERR-02_地貌分类与参数化模型.md'), 'utf8');
  const l = fs.readFileSync(path.join(EXP_DIR, 'lessons', 'TERR-02.md'), 'utf8');
  return { ok: ['TERR-01', 'TERR-03', 'landforms.js'].every(s => k.includes(s)) && l.includes('TERR-02'), detail: { knowledge_chars: k.length, lesson_chars: l.length } };
});
const summary = R.write('terrain02_tests.json', { course: 'TERR-02', landforms: defs.map(d => d.id), truthfulness_level: 'GEOMETRY_VALIDATED', summary: Object.fromEntries(defs.map(d => [d.id, { ok: results[d.id].ok, feature_rule: results[d.id].feature_rule, relief_m: results[d.id].metrics.relief_m, mean_slope_deg: results[d.id].metrics.mean_slope_deg }])) });
process.exit(summary.ok ? 0 : 1);