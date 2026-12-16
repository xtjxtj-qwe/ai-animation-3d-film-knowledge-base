// 文档与索引一致性检查：交付文件存在、课程文档结构、真实性标签、GAP/索引/别名/CHANGELOG、测试边界字段。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createRecorder, EXP_DIR } from './test_utils.mjs';
const require = createRequire(import.meta.url);
const R = createRecorder('Stage 26 documents & index consistency');
const REPO = path.resolve(EXP_DIR, '..', '..');
const read = rel => fs.readFileSync(path.join(EXP_DIR, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(EXP_DIR, rel));
const readRepo = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');

R.ok('DOC-01', '文档', 'Stage 26 必备交付文件存在', '按任务书“必须输出/交付”逐项检查文件路径', '知识文档 3、课程导读 3、数据/脚本/资产/Blender/SVG/截图/测试/报告/GAP/索引齐备', () => {
  const required = [
    'README.md', 'CONVENTIONS.md', 'TERRAIN_TOTAL_INDEX.md', 'GENERIC_MODULES_EXTENSION.md',
    'config/terrain_params.js',
    'src/core/geo_reference.js', 'src/core/teaching_data.js', 'src/core/elevation_grid.js', 'src/core/terrain_analysis.js', 'src/core/terrain_mesh.js', 'src/core/landforms.js',
    'src/generic/gen_terrain_02.js', 'src/scenes/terrain.html', 'src/scenes/terrain_scene.js',
    'scripts/generate_teaching_data.mjs', 'scripts/export_terrain_assets.mjs', 'scripts/generate_drawings.mjs', 'scripts/build_blender_asset.py', 'scripts/investigate_karst_normals.mjs',
    'knowledge/TERR-01_地形坐标高程与地形数据.md', 'knowledge/TERR-02_地貌分类与参数化模型.md', 'knowledge/TERR-03_地形网格拓扑与三维表达.md',
    'lessons/TERR-01.md', 'lessons/TERR-02.md', 'lessons/TERR-03.md',
    'TERR_01/README.md', 'TERR_02/README.md', 'TERR_03/README.md', 'evidence/EVIDENCE_INDEX.md',
    'data/teaching_terrain.json', 'data/teaching_terrain_clean.json', 'data/teaching_terrain_cleaning_report.json', 'data/landforms_metrics.json',
    'assets/terrain_meshes.json', 'assets/TERRAIN01_stage26_library.blend',
    'drawings/TERR-01_contours.svg', 'drawings/TERR-01_slope_aspect.svg', 'drawings/TERR-02_landform_profiles.svg', 'drawings/TERR-03_lod_wireframes.svg',
    'renders/views/terrain_01_overview.png', 'renders/views/terrain_01_exag_2x.png', 'renders/views/terrain_01_slope_mode.png', 'renders/views/terrain_01_contours.png',
    'renders/views/terrain_02_landform_mountain.png', 'renders/views/terrain_02_landform_karst.png', 'renders/views/terrain_03_tin_wireframe.png', 'renders/views/terrain_03_tiles.png', 'renders/views/terrain_03_lod2.png',
    'tests/test_terrain01.mjs', 'tests/test_terrain02.mjs', 'tests/test_terrain03.mjs', 'tests/test_generic_regression.mjs', 'tests/test_browser_qa.mjs', 'tests/test_documents.mjs', 'tests/run_all.mjs', 'tests/test_utils.mjs',
    'validation/terrain01_tests.json', 'validation/terrain02_tests.json', 'validation/terrain03_tests.json', 'validation/generic_regression.json', 'validation/browser_qa_report.json', 'validation/blender_geometry_report.json', 'validation/mesh_metrics.json',
    'validation/karst_normal_anomaly_report.json', 'validation/karst_original_blender_geometry_report.json',
    'reports/STAGE26_REPORT.md', 'reports/STAGE26_TEST_REPORT.md', 'reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md', 'GAPS/STAGE26_GAPS.md', 'package.json'
  ];
  const missing = required.filter(f => !exists(f) || fs.statSync(path.join(EXP_DIR, f)).size === 0);
  return { ok: missing.length === 0, detail: { checked: required.length, missing } };
});
R.ok('DOC-02', '文档', '三篇知识文档包含学习目标/必学知识/实践/常见错误与真实性边界', '关键词与章节检查 knowledge/TERR-01～03', '每篇包含“学习目标”“必须完成的实践”“常见错误”“不能证明”与 GEOMETRY_VALIDATED', () => {
  const docs = ['knowledge/TERR-01_地形坐标高程与地形数据.md', 'knowledge/TERR-02_地貌分类与参数化模型.md', 'knowledge/TERR-03_地形网格拓扑与三维表达.md'];
  const det = docs.map(d => { const t = read(d); const keys = ['学习目标', '必须完成的实践', '常见错误', '不能证明', 'GEOMETRY_VALIDATED']; return { doc: d, chars: t.length, keys: Object.fromEntries(keys.map(k => [k, t.includes(k)])) }; });
  return { ok: det.every(x => x.chars > 3000 && Object.values(x.keys).every(Boolean)), detail: det };
});
R.ok('DOC-03', '文档', '9 地貌分类与知识/课程/资产交叉引用', '检查 TERR-02 文档列出 9 个 id 且含 TERR-01/TERR-03/landforms.js；TERRAIN_TOTAL_INDEX 含三门课程与依赖', '9/9 id 出现；交叉引用齐全', () => {
  const t = read('knowledge/TERR-02_地貌分类与参数化模型.md');
  const ids = ['mountain', 'hills', 'plain', 'plateau', 'basin', 'river_valley', 'canyon', 'karst_peak_forest', 'glacier_valley'];
  const idx = read('TERRAIN_TOTAL_INDEX.md');
  const courseOk = ['TERR-01', 'TERR-02', 'TERR-03'].every(c => idx.includes(c)) && ['landforms.js', 'terrain_mesh.js', 'geo_reference.js'].every(f => idx.includes(f));
  return { ok: ids.every(i => t.includes(i)) && ['TERR-01', 'TERR-03', 'landforms.js'].every(s => t.includes(s)) && courseOk, detail: { landform_ids_present: ids.filter(i => t.includes(i)), index_courses: ['TERR-01', 'TERR-02', 'TERR-03'].filter(c => idx.includes(c)) } };
});
R.ok('DOC-04', '文档', '示意图 SVG 结构完整且为非空教学示意', '解析 4 个 SVG 文件：包含 <svg、闭合标签、path/line/polyline/circle 等图元与说明文字', '4/4 SVG 非空、含 <svg 与 </svg>、>3 KB、含至少 10 个图元', () => {
  const files = ['drawings/TERR-01_contours.svg', 'drawings/TERR-01_slope_aspect.svg', 'drawings/TERR-02_landform_profiles.svg', 'drawings/TERR-03_lod_wireframes.svg'];
  const det = files.map(f => { const t = read(f); const prim = (t.match(/<(path|line|polyline|polygon|circle|rect|text)\b/g) || []).length; return { file: f, bytes: Buffer.byteLength(t), has_svg: t.includes('<svg') && t.includes('</svg>'), primitives: prim }; });
  return { ok: det.every(d => d.bytes > 3000 && d.has_svg && d.primitives >= 10), detail: det };
});
R.ok('DOC-05', '文档', '阶段报告含任务书要求的交付字段', '检查 reports/STAGE26_REPORT.md 关键词：分支、基线 SHA、HEAD、三门课程、文件清单、通用模块、测试、Blender、Three.js、性能、失败案例/GAP、真实性、未完成、后续建议、独立审核', '报告 >3000 字符且 17 个关键词齐全，并声明等待独立审核', () => {
  const t = read('reports/STAGE26_REPORT.md');
  const keys = ['分支', '基线', 'HEAD', 'TERR-01', 'TERR-02', 'TERR-03', '文件清单', '通用模块', '自动化测试', 'Blender', 'Three.js', '性能', 'GAP', '真实性', '未完成', 'Stage 27', '独立审核'];
  const miss = keys.filter(k => !t.includes(k));
  return { ok: t.length > 3000 && miss.length === 0 && (t.includes('等待独立审核') || t.includes('等待人工审核')), detail: { chars: t.length, missing_keys: miss } };
}, '只能证明报告文本覆盖任务书字段与状态声明；不能证明报告数值与资产完全一致（由其余测试与人工审核独立核对）');
R.ok('DOC-06', '文档', 'GAP-182～190 全部在阶段 GAP 与根 GAPS 中记录为 OPEN，历史 GAP 未关闭', '检查 experiments GAPS/STAGE26_GAPS.md 与 00_Overview/GAPS.md', 'GAP-182..190 均存在且 OPEN；根 GAPS 中 GAP-163/177/181 仍 OPEN', () => {
  const local = read('GAPS/STAGE26_GAPS.md'); const root = readRepo('00_Overview/GAPS.md');
  const ids = Array.from({ length: 9 }, (_, i) => 'GAP-' + (182 + i));
  const localOk = ids.every(g => new RegExp('\\| ' + g + ' \\|[^\\n]*\\| OPEN \\|').test(local));
  const rootOk = ids.every(g => new RegExp('\\| ' + g + ' \\|[^\\n]*\\| OPEN \\|').test(root));
  const histOk = ['GAP-163', 'GAP-177', 'GAP-181'].every(g => new RegExp('\\| ' + g + ' \\|[^\\n]*\\| OPEN \\|').test(root));
  return { ok: localOk && rootOk && histOk, detail: { local_ok: localOk, root_ok: rootOk, history_open: histOk, gap_ids: ids } };
});
R.ok('DOC-07', '文档', '根知识库索引 / 别名 / CHANGELOG / 路线图 / README 更新', '检查 00_Overview/INDEX.md、ALIASES.md、aliases.json、CHANGELOG.md、MULTI_DOMAIN_3D_LEARNING_ROADMAP.md、根 README.md 含 Stage 26 地形记录', 'INDEX 含 Stage 26 与“开发完成，等待独立审核”；别名/JSON/CHANGELOG/roadmap/README 含 TerrainFoundation01 或地形基础', () => {
  const idx = readRepo('00_Overview/INDEX.md'), al = readRepo('00_Overview/ALIASES.md'), aj = JSON.parse(readRepo('00_Overview/aliases.json'));
  const ch = readRepo('00_Overview/CHANGELOG.md'), rm = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'), rd = readRepo('README.md');
  const aliasesText = JSON.stringify(aj);
  const cond = {
    index_stage26: idx.includes('Stage 26') && idx.includes('TerrainFoundation01') && idx.includes('开发完成，等待独立审核'),
    aliases_md: al.includes('Stage 26') && al.includes('地形基础'),
    aliases_json: aliasesText.includes('TerrainFoundation01') && aliasesText.includes('terrain-foundation-01'),
    changelog: ch.includes('Stage 26') && ch.includes('TerrainFoundation01'),
    roadmap: rm.includes('Stage 26') && rm.includes('TerrainFoundation01'),
    readme: rd.includes('TerrainFoundation01') && rd.includes('Stage 26')
  };
  return { ok: Object.values(cond).every(Boolean), detail: cond };
});
R.ok('DOC-08', '文档', '真实性标签与测试边界字段完整（防夸大声明）', '检查 config T26、所有 validation 测试报告的每条检查含 cannot_prove，且 teaching_assumption=true、禁止等级未用于通过项', 'T26=GEOMETRY_VALIDATED；5 份测试报告全部 pass=true 且 each check 有非空 cannot_prove；资产 meta 无 PHYSICS/ENGINEERING 通过声明', () => {
  const P = require('../config/terrain_params.js');
  const files = ['terrain01_tests.json', 'terrain02_tests.json', 'terrain03_tests.json', 'generic_regression.json', 'browser_qa_report.json'];
  const det = files.map(f => { const j = JSON.parse(read('validation/' + f)); const bad = j.checks.filter(c => typeof c.cannot_prove !== 'string' || !c.cannot_prove.trim()).map(c => c.id); return { report: f, ok: j.ok === true, total: j.total, failed: j.failed, checks_without_cannot_prove: bad }; });
  const a = JSON.parse(read('assets/terrain_meshes.json'));
  const metaOk = a.meta.truthfulness_level === 'GEOMETRY_VALIDATED' && a.meta.real_world_validation === false && a.meta.teaching_assumption === true && Array.isArray(a.meta.not_allowed_levels) && a.meta.not_allowed_levels.includes('PHYSICS_VALIDATED') && a.meta.not_allowed_levels.includes('ENGINEERING_VALIDATED');
  return { ok: P.meta.truthfulness_level === 'GEOMETRY_VALIDATED' && metaOk && det.every(d => d.ok && d.total > 0 && d.failed === 0 && d.checks_without_cannot_prove.length === 0), detail: { t26_truthfulness: P.meta.truthfulness_level, teaching_assumption: P.meta.teaching_assumption, asset_meta_ok: metaOk, reports: det } };
});
R.ok('DOC-09', '文档', '阶段状态为“开发完成，等待独立审核”，不自行宣布归档', '检查 README/TERRAIN_TOTAL_INDEX/STAGE26_REPORT/INDEX 状态表述', '明确等待独立审核；未写“正式归档”为已完成状态（仅在否定/禁止语境出现）', () => {
  const files = ['README.md', 'TERRAIN_TOTAL_INDEX.md', 'reports/STAGE26_REPORT.md'];
  const det = files.map(f => { const t = read(f); return { file: f, waiting_review: t.includes('等待独立审核'), not_archived_phrase: /未正式归档|尚未正式归档|不自行宣布正式归档/.test(t) }; });
  return { ok: det.every(d => d.waiting_review && d.not_archived_phrase), detail: det };
});
R.ok('DOC-10', '文档', '通用模块评估覆盖任务要求的 7 项能力问题与 GEN-* 盘点', '检查 GENERIC_MODULES_EXTENSION.md 关键词', '含 GEN-TER-01/02、GEN-ROAD-01/WAT-01/CMP-01/ASM-01/KIN-01、真实高程、坐标转换、网格质量、LOD、分块、单位/法线/接缝、向后兼容', () => {
  const t = read('GENERIC_MODULES_EXTENSION.md');
  const keys = ['GEN-TER-01', 'GEN-TER-02', 'GEN-ROAD-01', 'GEN-WAT-01', 'GEN-CMP-01', 'GEN-ASM-01', 'GEN-KIN-01', '真实高程', '坐标转换', '网格质量', 'LOD', '分块', '法线', '接缝', '向后兼容', '回归测试'];
  const miss = keys.filter(k => !t.includes(k));
  return { ok: miss.length === 0, detail: { keys_checked: keys.length, missing: miss } };
});
R.ok('DOC-11', '文档', '机器可读性能指标与文档数字一致', '读取 validation/mesh_metrics.json 顶层 timings，解析 knowledge/TERR-03 §7 表格并核对 reports/STAGE26_REPORT.md §8 精确数字', '18 项 timings 全部与 TERR-03 §7（regular step1/2/4、TIN step1/2、LOD0/1/2、2×2 tiles、9 地貌）逐项精确一致；STAGE26_REPORT §8 同步包含全部精确值', () => {
  const mm = JSON.parse(read('validation/mesh_metrics.json'));
  const doc = read('knowledge/TERR-03_地形网格拓扑与三维表达.md');
  const rep = read('reports/STAGE26_REPORT.md');
  const sec7 = doc.split('## 7. ')[1].split('\n## 8. ')[0];
  const sec8 = rep.split('## 8. ')[1].split('\n## 9. ')[0];
  const rows = {};
  for (const line of sec7.split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map(s => s.trim());
    if (cells.length !== 4 || !/^\d+(?:\.\d+)?$/.test(cells[1])) continue;
    rows[cells[0]] = { raw_ms: cells[1], vertices: cells[2], triangles: cells[3] };
  }
  const expectedLabels = {
    regular_step1_ms: 'regular step1', regular_step2_ms: 'regular step2', regular_step4_ms: 'regular step4',
    tin_step1_ms: 'TIN step1', tin_step2_ms: 'TIN step2',
    lod0_ms: 'LOD0', lod1_ms: 'LOD1', lod2_ms: 'LOD2', tiles_2x2_ms: '2×2 tiles'
  };
  const mismatches = [];
  for (const [key, label] of Object.entries(expectedLabels)) {
    const row = rows[label]; const exp = String(mm.timings[key]);
    if (!row || row.raw_ms !== exp) mismatches.push({ key, label, expected: exp, actual: row ? row.raw_ms : null });
  }
  const landMismatches = [];
  for (const key of Object.keys(mm.timings).filter(k => k.startsWith('landform_') && k.endsWith('_mesh_ms'))) {
    const id = key.slice('landform_'.length, key.length - '_mesh_ms'.length); const exp = String(mm.timings[key]);
    const label = Object.keys(rows).find(l => l.startsWith(id + '（'));
    const row = label ? rows[label] : null;
    if (!row || row.raw_ms !== exp || row.vertices !== '1089' || row.triangles !== '2048') landMismatches.push({ key, id, expected: exp, actual: row || null });
  }
  const reportMissing = Object.keys(mm.timings).filter(k => !sec8.includes(String(mm.timings[k])));
  const oldTokensInDocs = { terr03_old_range_131_150: sec7.includes('131–150'), terr03_old_tile_1_3: sec7.includes('~1.3'), report_old_150: sec8.includes('约 150') };
  const tileRow = rows['2×2 tiles'];
  const tileCountsOk = !!tileRow && tileRow.vertices.includes('4×289') && tileRow.triangles.includes('4×512');
  return { ok: mismatches.length === 0 && landMismatches.length === 0 && reportMissing.length === 0 && tileCountsOk && Object.values(oldTokensInDocs).every(v => !v), detail: { timings_checked: Object.keys(mm.timings).length, table_rows_parsed: Object.keys(rows).length, mismatches, landform_mismatches: landMismatches, report_missing_values: reportMissing, old_tokens: oldTokensInDocs, tile_row: tileRow } };
}, '只证明知识文档 §7 与阶段报告 §8 的数字与当前 mesh_metrics.json 精确一致；不证明计时跨机器稳定性或生产性能');
const summary = R.write('document_check_report.json', { checked_files: 'experiments/TerrainFoundation01 required set + root 00_Overview indexes' });
process.exit(summary.ok ? 0 : 1);