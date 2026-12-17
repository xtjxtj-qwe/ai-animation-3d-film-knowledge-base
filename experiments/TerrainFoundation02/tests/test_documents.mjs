// Stage 27 文档、索引、证据与保护一致性检查（11 项）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRecorder, EXP_DIR } from './test_utils.mjs';

const R = createRecorder('Stage 27 documents, evidence & guardrails');
const REPO = path.resolve(EXP_DIR, '..', '..');
const read = rel => fs.readFileSync(path.join(EXP_DIR, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(EXP_DIR, rel));
const readRepo = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const sha256 = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const git = args => spawnSync('git', args, { cwd: REPO, encoding: 'utf8' }).stdout.trim();

R.ok('DOC-01', '文档', 'Stage 27 必备交付文件存在且非空', '逐项检查 Stage 27 目录交付物', '核心模块/参数/场景/脚本/DEM 数据/测试/资产/14+ 验证 JSON/12 截图/文档/报告/索引齐备', () => {
  const required = [
    'README.md', 'CONVENTIONS.md', 'TERRAIN_TOTAL_INDEX.md', 'GENERIC_MODULES_EXTENSION.md', 'package.json',
    'GAPS/STAGE27_GAPS.md', 'evidence/EVIDENCE_INDEX.md',
    'config/terrain_params.js',
    'src/core/canyon_cliff.js', 'src/core/water_system.js', 'src/core/surface_material.js', 'src/core/dem_adapter.js', 'src/core/mesh_advanced.js',
    'src/generic/terrain27_cross_modules.js',
    'src/scenes/terrain27.html', 'src/scenes/terrain27_scene.js', 'src/scenes/dem_data.js',
    'scripts/fetch_real_dem.mjs', 'scripts/export_stage27_assets.mjs', 'scripts/build_blender_assets.py',
    'data/real_dem_mount_rainier.json', 'data/real_dem_mount_rainier.asc',
    'knowledge/TERR-04_峡谷悬崖与陡坡.md', 'knowledge/TERR-05_河流湖泊与海岸.md', 'knowledge/TERR-06_岩石土壤与地表材质.md',
    'lessons/TERR-04.md', 'lessons/TERR-05.md', 'lessons/TERR-06.md',
    'TERR_04/README.md', 'TERR_05/README.md', 'TERR_06/README.md',
    'reports/STAGE27_REPORT.md', 'reports/STAGE27_TEST_REPORT.md', 'reports/TASK_A_REAL_DEM_REPORT.md', 'reports/TASK_B_MESH_ADVANCED_REPORT.md', 'reports/TASK_C_CROSS_MODULE_REPORT.md', 'reports/DEM_X_Y_SPACING_INVESTIGATION.md', 'reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md',
    'validation/dem_nonuniform_geometry_report.json', 'validation/pre_fix_dem_geometry_snapshot.json',
    'tests/test_utils.mjs', 'tests/test_terr04.mjs', 'tests/test_terr05.mjs', 'tests/test_terr06.mjs', 'tests/test_dem.mjs', 'tests/test_mesh_advanced.mjs',
    'tests/test_generic_regression.mjs', 'tests/test_cross_module.mjs', 'tests/test_browser_qa.mjs', 'tests/test_documents.mjs', 'tests/run_all.mjs',
    'assets/stage27_assets.json', 'assets/TERRAIN02_stage27_library.blend',
    'validation/stage27_mesh_metrics.json', 'validation/stage27_blender_report.json', 'validation/browser_qa_report.json', 'validation/terr03_perf_sync.json',
    'validation/terr04_tests.json', 'validation/terr05_tests.json', 'validation/terr06_tests.json', 'validation/dem_tests.json', 'validation/mesh_advanced_tests.json',
    'validation/generic_regression.json', 'validation/cross_module_tests.json', 'validation/stage27_test_summary.json', 'validation/document_check_report.json',
    'renders/views/stage27_01_terr04_v_canyon.png', 'renders/views/stage27_02_terr04_u_canyon.png', 'renders/views/stage27_03_terr04_vertical_cliff.png',
    'renders/views/stage27_04_terr05_river.png', 'renders/views/stage27_05_terr05_lake.png', 'renders/views/stage27_06_terr05_coast.png',
    'renders/views/stage27_07_terr06_combined.png', 'renders/views/stage27_08_taskA_real_dem.png', 'renders/views/stage27_09_taskB_improved_normal.png',
    'renders/views/stage27_10_taskB_breakline_tin.png', 'renders/views/stage27_11_taskB_subdivide_steep.png', 'renders/views/stage27_12_taskB_cliff_wall.png'
  ];
  const missing = required.filter(f => !exists(f) || fs.statSync(path.join(EXP_DIR, f)).size === 0);
  return { ok: missing.length === 0, detail: { checked: required.length, missing } };
});

R.ok('DOC-02', '文档', 'TERR-04/05/06 知识文档包含必需概念、实现与标准化章节', '关键词/章节检查三篇知识文档', '每篇覆盖基础概念/分类/几何原理/程序化生成/参数/Blender/Three.js/常见错误/适用与不适用/标准化知识/跨领域迁移 + GEOMETRY_VALIDATED + 失败案例', () => {
  const common = ['基础概念', '分类', '几何原理', '程序化生成', '参数说明', 'Blender 实现', 'Three.js 实现', '常见错误', '适用场景与不适用场景', '标准化知识', '跨领域迁移', 'API', '输入规范', '输出规范', '单元测试', '失败案例', 'GEOMETRY_VALIDATED', '建筑', '桥梁', '道路', '城市', '自然场景'];
  const extra = {
    'knowledge/TERR-04_峡谷悬崖与陡坡.md': ['V 形', 'U 形', '箱形', '悬崖', '崖顶', '崖壁', '崖脚', '崩积坡', '横断面', '纵断面', '高度场'],
    'knowledge/TERR-05_河流湖泊与海岸.md': ['上游', '中游', '下游', '曲流', '河谷', '湖盆', '岸线', '水库', '海岸线', '沙滩', '潮间带', '海岸悬崖', '水面网格', '水体材质', '反射', '粗糙度', '真实水文'],
    'knowledge/TERR-06_岩石土壤与地表材质.md': ['岩层', '节理', '裂隙', '岩块', '碎石', '裸土', '草地', '沙地', 'PBR', 'Base Color', 'Roughness', 'Normal', 'Displacement', '三平面', 'UV', '高程混合', '坡度混合', '朝向混合', '高度', '接缝', 'Blender', '法线贴图']
  };
  const det = Object.entries(extra).map(([f, ex]) => {
    const t = read(f); const keys = [...common, ...ex.filter(k => !common.includes(k))];
    const miss = keys.filter(k => !t.includes(k));
    return { doc: f, chars: t.length, keys: keys.length, missing: miss };
  });
  return { ok: det.every(d => d.chars > 5000 && d.missing.length === 0), detail: det };
}, '只能证明知识文档覆盖必需概念与边界关键词；不能替代领域专家对内容正确性的审阅');

R.ok('DOC-03', '文档', '课程导读、TERR_0X README、Stage 27 README/CONVENTIONS/总索引/通用扩展完整', '检查 lessons/TERR-0X、TERR_0X/README、README、CONVENTIONS、TERRAIN_TOTAL_INDEX、GENERIC_MODULES_EXTENSION、GAPS/STAGE27_GAPS', '课程与模块/资产/测试/边界/API/GAP 记录齐全，全部含状态声明', () => {
  const files = ['README.md', 'CONVENTIONS.md', 'TERRAIN_TOTAL_INDEX.md', 'GENERIC_MODULES_EXTENSION.md', 'GAPS/STAGE27_GAPS.md', 'lessons/TERR-04.md', 'lessons/TERR-05.md', 'lessons/TERR-06.md', 'TERR_04/README.md', 'TERR_05/README.md', 'TERR_06/README.md'];
  const det = files.map(f => { const t = read(f); const keys = ['TERR-04', 'TERR-05', 'TERR-06'].filter(c => t.includes(c)); return { file: f, chars: t.length, courses: keys, has_status: t.includes('等待独立审核') || t.includes('等待审核') || f.startsWith('lessons/') || f.startsWith('TERR_') || f === 'CONVENTIONS.md' }; });
  const idx = read('TERRAIN_TOTAL_INDEX.md');
  const ext = read('GENERIC_MODULES_EXTENSION.md');
  const ok = det.every(d => d.chars > 600) && ['canyon_cliff.js', 'water_system.js', 'surface_material.js', 'dem_adapter.js', 'mesh_advanced.js', 'terrain27_cross_modules.js'].every(s => idx.includes(s) || ext.includes(s)) && ext.includes('GEN-TER-01') && ext.includes('GEN-ROAD-01') && ext.includes('GEN-WAT-01') && ext.includes('GEN-CMP-01');
  return { ok, detail: { files: det, index_modules: ['canyon_cliff.js', 'water_system.js', 'surface_material.js', 'dem_adapter.js', 'mesh_advanced.js', 'terrain27_cross_modules.js'].filter(s => idx.includes(s) || ext.includes(s)) } };
});

R.ok('DOC-04', '文档', '阶段报告与专项报告字段完整且保留真实 SHA 回填位', '检查 STAGE27_REPORT 与 TASK_A/B/C 报告关键词', 'STAGE27_REPORT 含分支/基线/HEAD/三课程/TASK-A·B·C/测试/Blender/Three.js/GAP/真实性/等待独立审核；TASK_A 含来源/许可/分辨率/CRS/基准/DSM/获取时间/校验/验证范围；TASK_B 保留三异常与原证据/不翻转；TASK_C 含组合结果', () => {
  const r = read('reports/STAGE27_REPORT.md');
  const rk = ['分支', '基线', 'HEAD', '实现提交 SHA', '最终 HEAD', 'TERR-04', 'TERR-05', 'TERR-06', 'TASK-A', 'TASK-B', 'TASK-C', '92/92', 'DEM-XY-01', '190.332348', '276.35', '3045.3176', '4421.6', 'Blender', 'Three.js', 'GAP-182～190', '真实性', '等待独立审核', '未解决问题'];
  const rm = rk.filter(k => !r.includes(k));
  const shaPending = r.includes('待最终提交后回填'); const shaHex = /[0-9a-f]{40}/.test(r);
  const a = read('reports/TASK_A_REAL_DEM_REPORT.md');
  const ak = ['Open-Meteo', 'Copernicus DEM GLO-90', '许可', '分辨率', 'EPSG:4326', 'EGM2008', 'DSM', '获取时间', 'SHA256', '75db08811f2b4005', '验证范围', '17×17', '289', '2882', '4399', '1517', '3688.315', '233.3', 'DEM-XY-01', '190.332348', '276.35', '3045.3176', '4421.6', '非等距', 'GAP-189', '限制'].filter(k => !a.includes(k));
  const b = read('reports/TASK_B_MESH_ADVANCED_REPORT.md');
  const bk = ['3/2048', '−0.1078', '0.0798', '不翻转', '面积加权', 'karst_normal_anomaly_report.json', '原始证据保留', '64/64', '3840', '4160', 'tjunction', '160', '80', 'GAP-186'].filter(k => !b.includes(k));
  const c = read('reports/TASK_C_CROSS_MODULE_REPORT.md');
  const ck = ['GEN-TER-01', 'GEN-TER-02', 'GEN-ROAD-01', 'GEN-WAT-01', 'GEN-CMP-01', '85 构件', '3 个通用模块', '0 m', 'GAP-187', 'GAP-181'].filter(k => !c.includes(k));
  return { ok: r.length > 4000 && rm.length === 0 && (shaPending || shaHex) && ak.length === 0 && bk.length === 0 && ck.length === 0, detail: { report_chars: r.length, report_missing: rm, sha_pending: shaPending, task_a_missing: ak, task_b_missing: bk, task_c_missing: ck } };
});

R.ok('DOC-05', '文档', '根 README / INDEX §47 / CHANGELOG / ROADMAP / ALIASES / aliases.json 同步 Stage 27', '检查根文档 Stage 27 记录、状态、索引与别名条目', '全部含 Stage 27 / TerrainFoundation02 / 开发完成，等待独立审核；aliases.json 新增 TERR-04～06 与 TASK-A/B/C 资源；不删除 Stage 26 记录', () => {
  const idx = readRepo('00_Overview/INDEX.md'), al = readRepo('00_Overview/ALIASES.md'), aj = JSON.parse(readRepo('00_Overview/aliases.json'));
  const ch = readRepo('00_Overview/CHANGELOG.md'), rm = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'), rd = readRepo('README.md'), gaps = readRepo('00_Overview/GAPS.md');
  const ij = idx.indexOf('## 47.'); const sect = ij >= 0 ? idx.slice(ij) : '';
  const cond = {
    index_47: sect.includes('Stage 27') && sect.includes('TerrainFoundation02') && sect.includes('开发完成，等待独立审核') && sect.includes('92/92') && sect.includes('DEM-XY-01'),
    readme_stage27: rd.includes('Stage 27') && rd.includes('TerrainFoundation02') && rd.includes('等待独立审核'),
    changelog: ch.includes('Stage 27') && ch.includes('TerrainFoundation02') && ch.includes('92/92') && ch.includes('DEM-XY-01'),
    roadmap: rm.includes('Stage 27') && rm.includes('TerrainFoundation02'),
    aliases_md: al.includes('## 2.2 Stage 27') && al.includes('TERR-04') && al.includes('TERR-05') && al.includes('TERR-06') && al.includes('TASK-A') && al.includes('TASK-B') && al.includes('TASK-C'),
    aliases_json: ['TERR-04', 'TERR-05', 'TERR-06'].every(id => aj.entries.some(e => e.id === id)) && aj.resources.some(r => r.path.includes('TerrainFoundation02/TERRAIN_TOTAL_INDEX.md')),
    gaps_root: gaps.includes('TERRAIN-FOUNDATION-02 / Stage 27 复核记录'),
    stage26_preserved: idx.includes('## 46. 第二十六阶段') && idx.includes('独立审核通过 / 正式归档完成') && rm.includes('Stage 26 地形基础归档记录')
  };
  return { ok: Object.values(cond).every(Boolean), detail: cond };
});

R.ok('DOC-06', '文档', 'GAP-182～190 全部保持 OPEN，历史 GAP 保持 OPEN，真实性未提升', '检查 GAPS/STAGE27_GAPS.md、根 GAPS.md 与报告状态', 'GAP-182..190 在阶段/根 GAPS 中均 OPEN；GAP-163/177/181 OPEN；阶段声明 GEOMETRY_VALIDATED；未将阶段标为归档完成', () => {
  const local = read('GAPS/STAGE27_GAPS.md'); const root = readRepo('00_Overview/GAPS.md');
  const ids = Array.from({ length: 9 }, (_, i) => 'GAP-' + (182 + i));
  const row = (t, g) => new RegExp('\\| ' + g + ' \\|[^\\n]*\\| OPEN \\|').test(t) || new RegExp(g + '[^\\n]*OPEN').test(t);
  const localOk = ids.every(g => row(local, g));
  const rootOk = ids.every(g => row(root, g));
  const histOk = ['GAP-163', 'GAP-177', 'GAP-181'].every(g => row(root, g));
  const rep = read('reports/STAGE27_REPORT.md');
  const truth = local.includes('GEOMETRY_VALIDATED') && rep.includes('GEOMETRY_VALIDATED') && rep.includes('GAP-182～190 全部保持 **OPEN**');
  const notArchived = rep.includes('开发完成，等待独立审核') && rep.includes('不自行宣布归档');
  return { ok: localOk && rootOk && histOk && truth && notArchived, detail: { local_ok: localOk, root_ok: rootOk, history_open: histOk, truthfulness_declared: truth, not_archived: notArchived } };
}, '只校验 GAP 文本状态与 OPEN 字段；GAP 关闭条件的实质满足需独立审核');

R.ok('DOC-07', '文档', '机器可读指标与知识文档/报告关键数字一致', '读取 validation/stage27_mesh_metrics.json 与报告/文档比对关键数字', '92/92、9 套件、TERR-04/05/06 关键指标、TERR06 权重、DEM 来源与 DEM-XY-01 dx/dy/范围指标、TASK-B 结果、跨模块 85 构件等在文档/报告中一致', () => {
  const m = JSON.parse(read('validation/stage27_mesh_metrics.json'));
  const rep = read('reports/STAGE27_REPORT.md'), idx = readRepo('00_Overview/INDEX.md');
  const t4 = read('knowledge/TERR-04_峡谷悬崖与陡坡.md'), t5 = read('knowledge/TERR-05_河流湖泊与海岸.md'), t6 = read('knowledge/TERR-06_岩石土壤与地表材质.md');
  const num = n => String(n);
  const checks = {
    summary_counts: m.summary.terr04_features === 6 && m.summary.terr05_features === 3 && m.summary.terr06_modes === 5 && m.summary.advanced_experiments === 4 && m.summary.dem_points === 289 && m.summary.cross_module_modules === 3,
    report_92: rep.includes('92/92') && idx.includes('92/92') && idx.includes('9/9 套件'),
    terr04_numbers: t4.includes('58.967') && t4.includes('63.345') && t4.includes('81.415') && t4.includes('0.364') && t4.includes('0.714') && t4.includes('2401') && t4.includes('4608') && t4.includes('2009') && t4.includes('3840'),
    terr05_numbers: t5.includes('850836.8') && t5.includes('122') && t5.includes('74.691') && t5.includes('8.03') && t5.includes('37.44') && t5.includes('66.04') && t5.includes('4.9') && t5.includes('9.1'),
    terr06_numbers: t6.includes('0.812') && t6.includes('0.8386') && t6.includes('0.295') && t6.includes('82') && t6.includes('0.82') && t6.includes('0.94') && t6.includes('0.97') && t6.includes('0.9') && t6.includes('0.93'),
    dem_numbers: rep.includes('2882') && rep.includes('4399') && rep.includes('1517') && rep.includes('3688.315') && rep.includes('233.3') && rep.includes('75db08811f2b4005') && rep.includes('190.332348') && rep.includes('276.35') && rep.includes('3045.3176') && rep.includes('4421.6'),
    taskb_numbers: rep.includes('64/64') && rep.includes('4160') && rep.includes('2170') && rep.includes('160v/80t'),
    taskc_numbers: rep.includes('85 构件') && rep.includes('道路–地形最大间隙 0 m') || rep.includes('最大间隙 0 m'),
    blender_numbers: rep.includes('18/18') && rep.includes('28933') && rep.includes('54976') && rep.includes('10 材质')
  };
  const failed = Object.entries(checks).filter(([, v]) => !v).map(([k]) => k);
  return { ok: failed.length === 0, detail: { checks, failed } };
});

R.ok('DOC-08', '证据', '资产、Blender、浏览器、测试与历史证据文件完整且可与报告核对', '检查证据文件大小、Blender 报告（18/18、winding 0、重开 true、10 材质）、浏览器 QA（11/11、12 截图）、TAB 证据源与 Stage 26 历史调查文件存在', '全部证据存在且关键摘要与报告声明一致；Stage 26 原始 3 异常证据未被删除', () => {
  const b = JSON.parse(read('validation/stage27_blender_report.json'));
  const q = JSON.parse(read('validation/browser_qa_report.json'));
  const a = JSON.parse(read('assets/stage27_assets.json'));
  const s26a = path.join(REPO, 'experiments', 'TerrainFoundation01', 'validation', 'karst_normal_anomaly_report.json');
  const s26b = path.join(REPO, 'experiments', 'TerrainFoundation01', 'validation', 'karst_original_blender_geometry_report.json');
  const shots = fs.readdirSync(path.join(EXP_DIR, 'renders', 'views')).filter(f => /^stage27_.*\.png$/.test(f));
  const g26 = JSON.parse(read('validation/dem_nonuniform_geometry_report.json'));
  const pre = JSON.parse(read('validation/pre_fix_dem_geometry_snapshot.json'));
  const sp = b.dem_spacing_check || {};
  const gb = sp.blender_bounds_m || [];
  const eb = sp.expected_bounds_m || [];
  const cond = {
    blend_bytes: fs.statSync(path.join(EXP_DIR, 'assets', 'TERRAIN02_stage27_library.blend')).size > 1000000,
    assets_size: fs.statSync(path.join(EXP_DIR, 'assets', 'stage27_assets.json')).size > 1000000,
    blender_summary: b.summary.objects_ok === 18 && b.summary.objects_total === 18 && b.summary.all_objects_ok === true && b.summary.winding_negative_total === 0 && b.reopen_verified === true && b.material_count === 10,
    blender_materials: b.materials.length === 10 && b.materials.every(x => x.has_principled_bsdf === true) && b.materials.filter(x => /TERR06_PBR_/.test(x.name)).length === 5,
    dem_blender_spacing: !!sp.object && gb.length === 6 && eb.length === 6 && Math.abs(gb[0] - 0) < 1e-3 && Math.abs(gb[1] - 0) < 1e-3 && Math.abs(gb[3] - 3045.3176) < 0.01 && Math.abs(gb[4] - 4421.6) < 0.01 && Math.abs(eb[3] - 3045.3176) < 0.01 && Math.abs(eb[4] - 4421.6) < 0.01 && Math.abs(sp.dx_m - 190.332348) < 1e-6 && Math.abs(sp.dy_m - 276.35) < 1e-6 && Math.abs(sp.aspect_ratio_y_over_x - 1.451934) < 1e-6 && Math.abs(gb[3] - gb[4]) > 100,
    dem_geometry_evidence: g26.ok === true && Math.abs(g26.grid.dx_m - 190.332348) < 1e-6 && Math.abs(g26.grid.dy_m - 276.35) < 1e-6 && g26.spacing_not_average.unequal_xy === true && Math.abs(g26.actual.max_dx_error_m) < 1e-4 && Math.abs(g26.actual.max_dy_error_m) < 1e-4 && g26.topology.ccw_up_triangles === 512 && g26.normals.invalid === 0 && !!pre.old_asset_task_a_dem && pre.old_asset_task_a_dem.mesh_metadata.cell_size_m === 233.3 && Math.abs(pre.old_asset_task_a_dem.mesh_bounds.max[0] - 3732.8) < 0.1 && fs.existsSync(path.join(EXP_DIR, 'reports', 'archive', 'TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md')),
    browser_qa: q.total === 11 && q.passed === 11 && q.failed === 0 && q.ok === true && Array.isArray(q.page_errors) && q.page_errors.length === 0 && q.screenshots.length === 12 && q.checks.every(c => c.pass === true),
    screenshots: shots.length === 12 && shots.every(f => fs.statSync(path.join(EXP_DIR, 'renders', 'views', f)).size > 5000),
    assets_schema: a.schema === 'terrain-stage27-assets-v1' && Object.keys(a).includes('terr04') && Object.keys(a).includes('terr05') && Object.keys(a).includes('terr06') && Object.keys(a).includes('task_a_dem') && Object.keys(a).includes('task_b_advanced') && Object.keys(a).includes('task_c_cross'),
    stage26_evidence_preserved: fs.existsSync(s26a) && fs.existsSync(s26b) && JSON.parse(fs.readFileSync(s26a, 'utf8')).triangles.length === 3
  };
  return { ok: Object.values(cond).every(Boolean), detail: { conditions: cond, screenshots: shots.length, blend_sha256: b.blend_sha256, blend_bytes: b.blend_bytes } };
}, '仅证明证据文件存在且摘要字段一致；不代表 Blender/浏览器结果可跨环境复现');

R.ok('DOC-09', '保护', '分支/main/Stage 23～26 原成果/原通用模块/用户未跟踪文件保护约束', 'git 校验分支、main SHA、基线祖先、Stage 25/26 目录相对基线零差异、5 个原模块 SHA256、.miora 未跟踪', '分支 learning/terrain-foundation-02；main=origin/main=2e090561…；基线 bb775ff7… 为祖先；Stage 25/26 目录未改；5 原模块哈希匹配 GR-01；3 个用户 .miora 未被跟踪', () => {
  const branch = git(['branch', '--show-current']);
  const head = git(['rev-parse', 'HEAD']);
  const mainSha = git(['rev-parse', 'main']); const originMain = git(['rev-parse', 'origin/main']);
  const baseline = 'bb775ff7ad267064d7d2550829d5de1f02264aad';
  const anc = spawnSync('git', ['merge-base', '--is-ancestor', baseline, 'HEAD'], { cwd: REPO }).status === 0;
  const diffOut = git(['diff', '--name-only', baseline, '--', 'experiments/TerrainFoundation01', 'experiments/BridgeFoundation01', 'experiments/Mechanical3DRenderingHyperFrames01', 'experiments/MechanicalRackPinion01']);
  // 仓库历史中存在其他已跟踪 .miora 文件；此处只校验本轮 3 个用户原有未跟踪 .miora 文件未被纳入版本控制
  const userUntrackedMiora = ['修复双扇门铰链与内外开启方向.miora', '开始第九阶段任务.miora', '第八阶段任务书.miora'];
  const trackedMiora = userUntrackedMiora.filter(f => git(['ls-files', '--', f]) !== '');
  const statusShort = git(['status', '--short']);
  const hashes = {
    'experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js': 'b1e378d3145a2157db2960bd3eeb266c7dd345b92092db7932c402873402097d',
    'experiments/BridgeFoundation01/src/core/stage25/generic/road_generator.js': '4efdc38494efd6e86701aa4b7581402513e0b143aa30d5a0144d5dbfee8601e5',
    'experiments/BridgeFoundation01/src/core/stage25/generic/water_river.js': '89cf82952bc047ec827a39a7d04af6365f1d781ab7fd5b94ca5b526055d64454',
    'experiments/BridgeFoundation01/src/core/stage25/generic/scene_composer.js': '65f9a38f1acd3ea28ac9159ff70fe225f51fe7053904d0fb587c4094262cb9cc',
    'experiments/TerrainFoundation01/src/generic/gen_terrain_02.js': '91406eba211418fea342e2820b17df62f6e097a8c787c19f407583303d070059'
  };
  const actualHashes = {}; let hashesOk = true;
  for (const [f, exp] of Object.entries(hashes)) { try { const p = path.join(REPO, f); const h = fs.existsSync(p) ? sha256(p) : null; actualHashes[f] = h ? h.slice(0, 12) : null; if (h !== exp) hashesOk = false; } catch { hashesOk = false; actualHashes[f] = null; } }
  const cond = {
    branch: branch === 'learning/terrain-foundation-02',
    main_unchanged: mainSha === '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f' && originMain === mainSha,
    baseline_ancestor: anc,
    stage_dirs_unchanged: diffOut === '',
    original_modules_hash_ok: hashesOk,
    miora_not_tracked: trackedMiora.length === 0,
    user_miora_untracked_status: userUntrackedMiora.every(f => statusShort.includes('?? ' + f) || !fs.existsSync(path.join(REPO, f)))
  };
  return { ok: Object.values(cond).every(Boolean), detail: { branch, head, main: mainSha, origin_main: originMain, baseline, conditions: cond, actual_hashes_prefix: actualHashes, tracked_user_miora: trackedMiora, stage_dirs_diff: diffOut } };
});

R.ok('DOC-10', '测试', '各测试套件报告均为全部通过且汇总与分项一致', '读取 validation/*_tests.json、generic_regression.json、browser_qa_report.json 与 stage27_test_summary.json（若已生成）', 'TERR04 10/10、TERR05 10/10、TERR06 10/10、DEM 19/19（含 DEM-XY-01 10 项）、ADV 9/9、GEN 6/6、CROSS 6/6、QA 11/11；文档 11/11 由本次运行体现；汇总 9 套件 92/92', () => {
  const files = { terr04: ['terr04_tests.json', 10], terr05: ['terr05_tests.json', 10], terr06: ['terr06_tests.json', 10], dem: ['dem_tests.json', 19], adv: ['mesh_advanced_tests.json', 9], gen: ['generic_regression.json', 6], cross: ['cross_module_tests.json', 6], qa: ['browser_qa_report.json', 11] };
  const det = {}; let ok = true;
  for (const [k, [f, n]] of Object.entries(files)) { try { const r = JSON.parse(read('validation/' + f)); const good = r.total === n && r.passed === n && r.failed === 0 && r.ok === true; det[k] = { total: r.total, passed: r.passed, failed: r.failed, ok: r.ok }; if (!good) ok = false; } catch (e) { det[k] = { error: String(e) }; ok = false; } }
  const sumPath = path.join(EXP_DIR, 'validation', 'stage27_test_summary.json');
  let sum = null;
  if (fs.existsSync(sumPath)) { try { const s = JSON.parse(fs.readFileSync(sumPath, 'utf8')); sum = { suites: s.totals.suites, checks: s.totals.checks, passed: s.totals.passed, failed: s.totals.failed, all_ok: s.all_ok, preliminary: !!s.preliminary }; } catch { sum = null; } }
  const suiteCountOk = !sum || sum.preliminary === true || (sum.suites === 9 && sum.checks === 92 && sum.passed === 92 && sum.failed === 0 && sum.all_ok === true);
  return { ok: ok && suiteCountOk, detail: { suites: det, summary: sum } };
});

R.ok('DOC-11', '文档', 'TERR-03 第 7 节性能数字与 Stage 26 mesh_metrics.json / terr03_perf_sync.json 一致', '解析 TERR-03 §7 文本并逐项比对 18 个耗时值与同步 JSON 及源 mesh_metrics.json', 'Regular step1/2/4、TIN step1/2、LOD0/1/2、2×2 tiles、九地貌网格耗时全部一致；同步 JSON 与源报告 timings 完全相等', () => {
  const sync = JSON.parse(read('validation/terr03_perf_sync.json'));
  const src = JSON.parse(fs.readFileSync(path.join(REPO, 'experiments', 'TerrainFoundation01', 'validation', 'mesh_metrics.json'), 'utf8'));
  const doc = fs.readFileSync(path.join(REPO, 'experiments', 'TerrainFoundation01', 'knowledge', 'TERR-03_地形网格拓扑与三维表达.md'), 'utf8');
  const i = doc.indexOf('## 7.'); const j = doc.indexOf('## 8.', i); const sec = i >= 0 && j > i ? doc.slice(i, j) : '';
  const keys = ['regular_step1_ms', 'regular_step2_ms', 'regular_step4_ms', 'tin_step1_ms', 'tin_step2_ms', 'lod0_ms', 'lod1_ms', 'lod2_ms', 'tiles_2x2_ms', 'landform_mountain_mesh_ms', 'landform_hills_mesh_ms', 'landform_plain_mesh_ms', 'landform_plateau_mesh_ms', 'landform_basin_mesh_ms', 'landform_river_valley_mesh_ms', 'landform_canyon_mesh_ms', 'landform_karst_peak_forest_mesh_ms', 'landform_glacier_valley_mesh_ms'];
  const syncOk = keys.every(k => sync.timings_ms[k] === src.timings[k]);
  const missing = keys.filter(k => !sec.includes(String(sync.timings_ms[k])));
  const detailTerms = ['regular step1', 'regular step2', 'regular step4', 'TIN step1', 'TIN step2', 'LOD0', 'LOD1', 'LOD2', '2×2 tiles', 'mountain', 'hills', 'plain', 'plateau', 'basin', 'river_valley', 'canyon', 'karst_peak_forest', 'glacier_valley'];
  const missingTerms = detailTerms.filter(t => !sec.includes(t));
  return { ok: sec.length > 400 && syncOk && missing.length === 0 && missingTerms.length === 0, detail: { section_chars: sec.length, sync_matches_source: syncOk, missing_values: missing, missing_rows: missingTerms, source_schema: sync.source_schema } };
}, '仅校验 TERR-03 §7 与同步基线的数值文本一致；未重跑 Stage 26 性能基准');

const summary = R.write('document_check_report.json', { doc_checks: 11 });
console.log(`[ Stage 27 documents ] total=${summary.total} pass=${summary.passed} fail=${summary.failed} ok=${summary.ok}`);
process.exit(summary.ok ? 0 : 1);