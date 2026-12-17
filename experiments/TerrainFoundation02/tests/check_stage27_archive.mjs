// Stage 27 正式归档独立一致性审计（不改写归档前 test_documents/DOC-09 口径）。
// 验证：归档状态与归档前审核基线、SHA 语义、92/92 与 Blender/Three.js/DEM 证据引用、
// GAP/真实性状态、main 与 Stage 23～26 保护、归档不改技术文件。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const NO_WRITE = process.argv.includes('--no-write');
const BRANCH = 'learning/terrain-foundation-02';
const STATUS = '独立审核通过，正式归档完成';
const BEFORE = '开发完成，等待独立审核';
const AUDIT_SHA = 'c92749bbccf69908a203692b51ff462eae37dca1';
const CONTENT_FREEZE_SHA = 'd0dd7aa3d29646ac0813482bc5ff5b709a17f857';
const PRIOR_DOC_SHA = '056d4e0a064ed7376b63076582626f077a095c90';
const STAGE26_SHA = 'bb775ff7ad267064d7d2550829d5de1f02264aad';
const MAIN_SHA = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const ARCHIVE_DATE = '2026-12-17';
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/');
const read = r => fs.readFileSync(path.join(ROOT, r), 'utf8');
const existsNonEmpty = r => { const p = path.join(ROOT, r); return fs.existsSync(p) && fs.statSync(p).isFile() && fs.statSync(p).size > 0; };
const sha256 = r => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, r))).digest('hex');
const json = r => JSON.parse(read(r));
const git = args => { try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'git_error:' + e.message; } };
const checks = [];
const add = (id, desc, expected, actual, pass) => checks.push({ id, desc, expected, actual, pass: !!pass, status: pass ? 'PASS' : 'FAIL' });

const docs = {
  rootReadme: 'README.md',
  index: '00_Overview/INDEX.md',
  changelog: '00_Overview/CHANGELOG.md',
  roadmap: '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md',
  rootGaps: '00_Overview/GAPS.md',
  expReadme: 'experiments/TerrainFoundation02/README.md',
  totalIndex: 'experiments/TerrainFoundation02/TERRAIN_TOTAL_INDEX.md',
  conventions: 'experiments/TerrainFoundation02/CONVENTIONS.md',
  report: 'experiments/TerrainFoundation02/reports/STAGE27_REPORT.md',
  testReport: 'experiments/TerrainFoundation02/reports/STAGE27_TEST_REPORT.md',
  archiveReport: 'experiments/TerrainFoundation02/reports/STAGE27_ARCHIVE_REPORT.md',
  evidence: 'experiments/TerrainFoundation02/evidence/EVIDENCE_INDEX.md',
  expGaps: 'experiments/TerrainFoundation02/GAPS/STAGE27_GAPS.md',
  taskA: 'experiments/TerrainFoundation02/reports/TASK_A_REAL_DEM_REPORT.md',
  demInvestigation: 'experiments/TerrainFoundation02/reports/DEM_X_Y_SPACING_INVESTIGATION.md',
  terr04: 'experiments/TerrainFoundation02/TERR_04/README.md',
  terr05: 'experiments/TerrainFoundation02/TERR_05/README.md',
  terr06: 'experiments/TerrainFoundation02/TERR_06/README.md',
};
const text = Object.fromEntries(Object.entries(docs).map(([k, p]) => [k, read(p)]));

// A-01 仓库、分支、归档前审核基线与日期
const branch = git(['branch', '--show-current']);
const head = git(['rev-parse', 'HEAD']);
const ancestorAudit = git(['merge-base', '--is-ancestor', AUDIT_SHA, 'HEAD']);
const ancestorStage26 = git(['merge-base', '--is-ancestor', STAGE26_SHA, 'HEAD']);
const metaDocs = ['report', 'expReadme', 'totalIndex', 'evidence', 'index', 'changelog', 'roadmap', 'expGaps'];
const auditBaselineMissing = metaDocs.filter(k => !text[k].includes(AUDIT_SHA));
const dateMissing = ['report', 'expReadme', 'totalIndex', 'archiveReport', 'index', 'changelog', 'roadmap'].filter(k => !text[k].includes(ARCHIVE_DATE));
add('A-01', '归档在现有 learning/terrain-foundation-02 分支；归档前审核基线 c92749b…、Stage 26 基线 bb775ff… 与归档日期 2026-12-17 记录一致', `branch=${BRANCH}; audit=${AUDIT_SHA}; stage26=${STAGE26_SHA}; date=${ARCHIVE_DATE}`,
  `branch=${branch} head=${head} auditAncestor=${ancestorAudit === ''} stage26Ancestor=${ancestorStage26 === ''} auditMissing=${auditBaselineMissing.join(',') || 'none'} dateMissing=${dateMissing.join(',') || 'none'}`,
  branch === BRANCH && ancestorAudit === '' && ancestorStage26 === '' && auditBaselineMissing.length === 0 && dateMissing.length === 0);

// A-02 归档状态同步 + 归档前状态历史保留
const statusDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'rootGaps', 'expReadme', 'totalIndex', 'report', 'testReport', 'evidence', 'expGaps', 'conventions', 'terr04', 'terr05', 'terr06', 'taskA', 'demInvestigation'];
const statusMissing = statusDocs.filter(k => !text[k].includes(STATUS));
const beforeKept = text.report.includes(BEFORE) && text.report.includes(STATUS) && text.expGaps.includes(BEFORE) && text.index.includes(BEFORE);
add('A-02', '归档状态“独立审核通过，正式归档完成”同步至根文档与 Stage 27 文档；报告/GAPS/索引保留归档前状态历史，不删除历史记录', STATUS,
  `statusMissing=${statusMissing.join(',') || 'none'} beforeHistoryKept=${beforeKept}`, statusMissing.length === 0 && beforeKept);

// A-03 SHA 语义：内容冻结/前序收尾/归档前审核基线分开，不自引用归档提交 SHA
const shaDocs = ['report', 'expReadme', 'totalIndex', 'evidence', 'index', 'changelog', 'roadmap', 'testReport'];
const freezeMissing = shaDocs.filter(k => !text[k].includes(CONTENT_FREEZE_SHA));
const priorMissing = ['report', 'expReadme', 'totalIndex', 'evidence', 'index', 'changelog', 'roadmap', 'testReport'].filter(k => !text[k].includes(PRIOR_DOC_SHA));
const noPlaceholder = !Object.values(text).some(t => /__ARCHIVE_COMMIT_SHA__|__FINAL_HEAD__/.test(t));
const mislabeled = Object.entries(text).filter(([, t]) => /最终 HEAD[^\n]{0,25}(d0dd7aa|056d4e0|5d88328)/.test(t)).map(([k]) => k);
const selfRefRule = text.report.includes('不在提交自身文件中自引用') && text.report.includes('交付报告记录') && text.testReport.includes('交付报告记录');
add('A-03', 'SHA 语义准确：内容冻结提交 d0dd7aa…、前序文档收尾提交 056d4e0…、归档前审核基线 c92749b… 分开记录；无占位符、不把前序提交标为最终 HEAD、不要求提交自引用归档 SHA', 'content freeze + prior doc + audit baseline recorded; no placeholder; no mislabeled final HEAD; archive SHA by delivery report only',
  `freezeMissing=${freezeMissing.join(',') || 'none'} priorMissing=${priorMissing.join(',') || 'none'} placeholder=${!noPlaceholder} mislabeled=${mislabeled.join(',') || 'none'} selfRefRule=${selfRefRule}`,
  freezeMissing.length === 0 && priorMissing.length === 0 && noPlaceholder && mislabeled.length === 0 && selfRefRule);

// A-04 92/92 技术结果引用一致
const summary = json('experiments/TerrainFoundation02/validation/stage27_test_summary.json');
const totals = summary.totals || {};
const sumOk = summary.all_ok === true && summary.suites?.length === 9 && totals.suites === 9 && totals.suites_ok === 9 && totals.checks === 92 && totals.passed === 92 && totals.failed === 0;
const expectedSuites = [['terr04_tests.json', 10], ['terr05_tests.json', 10], ['terr06_tests.json', 10], ['dem_tests.json', 19], ['mesh_advanced_tests.json', 9], ['generic_regression.json', 6], ['cross_module_tests.json', 6], ['browser_qa_report.json', 11], ['document_check_report.json', 11]];
const suiteBad = expectedSuites.filter(([n, c]) => { const r = json('experiments/TerrainFoundation02/validation/' + n); return !(r.ok === true && r.total === c && r.passed === c && r.failed === 0); }).map(([n]) => n);
const docs92 = ['rootReadme', 'index', 'changelog', 'roadmap', 'expReadme', 'totalIndex', 'report', 'testReport', 'evidence'];
const missing92 = docs92.filter(k => !text[k].includes('92/92'));
add('A-04', '引用原有技术结果：9/9 套件 92/92 PASS/0 FAIL，各分项报告一致且归档不修改测试证据', 'summary 9 suites 92/92 failed=0; all suite reports ok; docs mention 92/92',
  `totals=${JSON.stringify(totals)} all_ok=${summary.all_ok} suiteBad=${suiteBad.join(',') || 'none'} missingDocs=${missing92.join(',') || 'none'}`, sumOk && suiteBad.length === 0 && missing92.length === 0);

// A-05 Blender 18/18 对象验证结果与资产哈希一致
const blender = json('experiments/TerrainFoundation02/validation/stage27_blender_report.json');
const blendSha = sha256('experiments/TerrainFoundation02/assets/TERRAIN02_stage27_library.blend');
const assetSha = sha256('experiments/TerrainFoundation02/assets/stage27_assets.json');
const sp = blender.dem_spacing_check || {};
const gb = sp.blender_bounds_m || [], eb = sp.expected_bounds_m || [];
const matOk = Array.isArray(blender.materials) && blender.materials.length === 10 && blender.materials.every(m => m.has_principled_bsdf === true) && blender.materials.filter(m => /TERR06_PBR_/.test(m.name)).length === 5;
const blenderOk = blender.summary?.objects_ok === 18 && blender.summary?.objects_total === 18 && blender.summary?.all_objects_ok === true && blender.summary?.total_vertices === 28933 && blender.summary?.total_triangles === 54976 && blender.summary?.winding_negative_total === 0 && blender.reopen_verified === true && blender.material_count === 10 && matOk && blender.blend_sha256 === blendSha && blender.source_asset_sha256 === assetSha && gb.length === 6 && eb.length === 6 && Math.abs(gb[3] - 3045.3176) < 0.01 && Math.abs(gb[4] - 4421.6) < 0.01 && Math.abs(gb[3] - gb[4]) > 100 && Math.abs(sp.dx_m - 190.332348) < 1e-6 && Math.abs(sp.dy_m - 276.35) < 1e-6 && Math.abs(sp.aspect_ratio_y_over_x - 1.451934) < 1e-6;
add('A-05', 'Blender 18/18 对象验证结果保留：28933 顶点/54976 三角形、winding 0、重开验证通过、10 材质、DEM bounds/间距一致；资产 SHA 与报告一致', 'objects 18/18, reopen=true, winding=0, materials=10, DEM bounds [0,0,2882,3045.3176,4421.6,4399], sha match',
  `objects=${blender.summary?.objects_ok}/${blender.summary?.objects_total} reopen=${blender.reopen_verified} winding=${blender.summary?.winding_negative_total} materials=${blender.material_count} demBounds=${JSON.stringify(gb)} assetSha=${assetSha.slice(0, 12)} blendSha=${blendSha.slice(0, 12)}`, blenderOk);

// A-06 Three.js 11/11 浏览器 QA + 12 截图
const qa = json('experiments/TerrainFoundation02/validation/browser_qa_report.json');
const shots = fs.readdirSync(path.join(EXP, 'renders', 'views')).filter(f => /^stage27_.*\.png$/.test(f));
const shotsOk = shots.length === 12 && shots.every(f => fs.statSync(path.join(EXP, 'renders', 'views', f)).size > 1000);
const qaOk = qa.ok === true && qa.total === 11 && qa.passed === 11 && qa.failed === 0 && qa.checks?.length === 11 && qa.checks.every(c => c.pass === true) && Array.isArray(qa.page_errors) && qa.page_errors.length === 0 && shotsOk;
add('A-06', 'Three.js 浏览器 QA 11/11 PASS 与 12 张截图保留（0 页面错误）', 'qa 11/11 ok, checks 11, page_errors empty, 12 screenshots nonempty',
  `qa=${qa.passed}/${qa.total} checks=${qa.checks?.length} errors=${qa.page_errors?.length} screenshots=${shots.length}`, qaOk);

// A-07 DEM-XY-01 修正及几何/修正前证据完整
const g = json('experiments/TerrainFoundation02/validation/dem_nonuniform_geometry_report.json');
const pre = json('experiments/TerrainFoundation02/validation/pre_fix_dem_geometry_snapshot.json');
const demTests = json('experiments/TerrainFoundation02/validation/dem_tests.json');
const demJsonSha = sha256('experiments/TerrainFoundation02/data/real_dem_mount_rainier.json');
const demAscSha = sha256('experiments/TerrainFoundation02/data/real_dem_mount_rainier.asc');
const demGeoOk = g.ok === true && g.grid?.width === 17 && g.grid?.height === 17 && g.grid?.dx_m === 190.332348 && g.grid?.dy_m === 276.35 && g.grid?.cell_size_m === null && g.grid?.non_uniform_grid === true && Math.abs(g.grid?.extent_x_m - 3045.317568) < 0.001 && Math.abs(g.grid?.extent_y_m - 4421.6) < 0.001 && g.actual?.max_dx_error_m === 0 && g.actual?.max_dy_error_m === 0 && Math.abs(g.actual?.first_last_x_m?.[1] - 3045.317568) < 0.001 && Math.abs(g.actual?.first_last_y_m?.[1] - 4421.6) < 0.001 && g.topology?.vertices === 289 && g.topology?.triangles === 512 && g.topology?.ccw_up_triangles === 512 && g.topology?.non_ccw_or_degenerate === 0 && g.topology?.validate_mesh_ok === true && g.topology?.validate_errors?.length === 0 && g.normals?.valid_unit_up === 289 && g.normals?.invalid === 0 && g.spacing_not_average?.unequal_xy === true && Math.abs(g.spacing_not_average?.if_x_used_average_error_at_last_col_m - 688.141216) < 1e-6 && Math.abs(g.spacing_not_average?.if_y_used_average_error_at_last_row_m + 688.141216) < 1e-6;
const preOk = pre.old_asset_task_a_dem?.mesh_metadata?.cell_size_m === 233.3 && Math.abs(pre.old_asset_task_a_dem?.mesh_bounds?.max?.[0] - 3732.8) < 0.1 && Math.abs(pre.old_asset_task_a_dem?.mesh_bounds?.max?.[1] - 3732.8) < 0.1;
const preReportOk = existsNonEmpty('experiments/TerrainFoundation02/reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md') && read('experiments/TerrainFoundation02/reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md').includes('cell_size_m=233.3');
const dataHashOk = demJsonSha === '3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194' && demAscSha === 'd301d2b987bd518358bd936f9efd619df82bb02c460f040997b4bff5ce89c9f0';
const demOk = demGeoOk && preOk && preReportOk && dataHashOk && demTests.total === 19 && demTests.passed === 19 && demTests.failed === 0 && demTests.ok === true;
add('A-07', 'DEM-XY-01 修正及证据完整：dx=190.332348 m / dy=276.35 m 非等距、289v/512t、CCW 512/512、法线 invalid 0、bounds 正确、原始数据与修正前错误证据保留、DEM 19/19 PASS', 'geometry ok; old snapshot bounds 3732.8 & cell_size 233.3; original data hashes unchanged; dem tests 19/19',
  `geo=${g.ok} dx=${g.grid?.dx_m} dy=${g.grid?.dy_m} verts=${g.topology?.vertices} tris=${g.topology?.triangles} ccw=${g.topology?.ccw_up_triangles} normalsInvalid=${g.normals?.invalid} preBounds=${JSON.stringify(pre.old_asset_task_a_dem?.mesh_bounds?.max)} preCell=${pre.old_asset_task_a_dem?.mesh_metadata?.cell_size_m} dataHash=${dataHashOk} preReport=${preReportOk} demTests=${demTests.passed}/${demTests.total}`, demOk);

// A-08 Stage 27 全部交付文件存在
const deliverables = [
  'README.md', 'CONVENTIONS.md', 'TERRAIN_TOTAL_INDEX.md', 'GENERIC_MODULES_EXTENSION.md',
  'reports/STAGE27_REPORT.md', 'reports/STAGE27_TEST_REPORT.md', 'reports/STAGE27_ARCHIVE_REPORT.md', 'reports/TASK_A_REAL_DEM_REPORT.md', 'reports/DEM_X_Y_SPACING_INVESTIGATION.md', 'reports/TASK_B_MESH_ADVANCED_REPORT.md', 'reports/TASK_C_CROSS_MODULE_REPORT.md', 'reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md',
  'knowledge/TERR-04_峡谷悬崖与陡坡.md', 'knowledge/TERR-05_河流湖泊与海岸.md', 'knowledge/TERR-06_岩石土壤与地表材质.md',
  'lessons/TERR-04.md', 'lessons/TERR-05.md', 'lessons/TERR-06.md', 'TERR_04/README.md', 'TERR_05/README.md', 'TERR_06/README.md',
  'config/terrain_params.js', 'src/core/canyon_cliff.js', 'src/core/water_system.js', 'src/core/surface_material.js', 'src/core/dem_adapter.js', 'src/core/mesh_advanced.js', 'src/generic/terrain27_cross_modules.js', 'src/scenes/terrain27.html', 'src/scenes/terrain27_scene.js', 'src/scenes/dem_data.js',
  'scripts/fetch_real_dem.mjs', 'scripts/export_stage27_assets.mjs', 'scripts/build_blender_assets.py',
  'data/real_dem_mount_rainier.json', 'data/real_dem_mount_rainier.asc', 'assets/stage27_assets.json', 'assets/TERRAIN02_stage27_library.blend',
  'validation/stage27_mesh_metrics.json', 'validation/stage27_blender_report.json', 'validation/browser_qa_report.json', 'validation/terr03_perf_sync.json', 'validation/dem_nonuniform_geometry_report.json', 'validation/pre_fix_dem_geometry_snapshot.json', 'validation/stage27_test_summary.json', 'validation/document_check_report.json', 'validation/dem_tests.json', 'validation/mesh_advanced_tests.json', 'validation/generic_regression.json', 'validation/cross_module_tests.json', 'validation/terr04_tests.json', 'validation/terr05_tests.json', 'validation/terr06_tests.json',
  'GAPS/STAGE27_GAPS.md', 'evidence/EVIDENCE_INDEX.md', 'tests/check_stage27_archive.mjs'
].map(p => 'experiments/TerrainFoundation02/' + p).concat(['00_Overview/INDEX.md', '00_Overview/CHANGELOG.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '00_Overview/GAPS.md', 'README.md']);
const missingDeliverables = deliverables.filter(p => !existsNonEmpty(p));
add('A-08', 'Stage 27 全部交付文件（课程文档/导读/模块/资产/Blender/Three.js/测试/报告/证据/审计）存在且非空', 'all deliverables exist non-empty',
  `count=${deliverables.length} missing=${missingDeliverables.join(',') || 'none'}`, missingDeliverables.length === 0);

// A-09 GAP-182～190 与历史 GAP 保持 OPEN
const parseGaps = t => { const m = {}; for (const line of t.split(/\r?\n/)) { const x = line.match(/^\|\s*(GAP-\d+)\s*\|\s*([^|]*)\|/); if (!x) continue; const cells = line.split('|').map(s => s.trim()); m[x[1]] = cells[6] || ''; } return m; };
const rootGaps = parseGaps(text.rootGaps), expGaps = parseGaps(text.expGaps);
const newGaps = Array.from({ length: 9 }, (_, i) => `GAP-${182 + i}`);
const histGaps = ['GAP-163', 'GAP-177', 'GAP-181'];
const gapBad = [...newGaps.filter(id => rootGaps[id] !== 'OPEN' || expGaps[id] !== 'OPEN'), ...histGaps.filter(id => rootGaps[id] !== 'OPEN')];
add('A-09', 'GAP-182～190 全部保持 OPEN，历史 GAP-163/177/181 保持 OPEN，归档不关闭任何 GAP', 'GAP-182..190 OPEN in root & STAGE27_GAPS; GAP-163/177/181 OPEN in root',
  `new=${newGaps.map(id => `${id}:${rootGaps[id]}/${expGaps[id]}`).join(' ')} hist=${histGaps.map(id => `${id}:${rootGaps[id]}`).join(' ')}`, gapBad.length === 0);

// A-10 真实性等级保持 GEOMETRY_VALIDATED
const metrics = json('experiments/TerrainFoundation02/validation/stage27_mesh_metrics.json');
const truthDocs = ['rootReadme', 'index', 'changelog', 'roadmap', 'rootGaps', 'expReadme', 'totalIndex', 'report', 'testReport', 'evidence', 'expGaps', 'archiveReport'];
const truthMissing = truthDocs.filter(k => !text[k].includes('GEOMETRY_VALIDATED'));
const falseUpgrade = truthDocs.filter(k => /真实性等级(?:上限)?[：:]\s*\*\*?(?:PHYSICS_VALIDATED|ENGINEERING_VALIDATED)/.test(text[k]));
const truthOk = metrics.truthfulness_level === 'GEOMETRY_VALIDATED' && truthMissing.length === 0 && falseUpgrade.length === 0;
add('A-10', '真实性等级保持 GEOMETRY_VALIDATED，未标记为 PHYSICS_VALIDATED / ENGINEERING_VALIDATED；真实 DEM 仅代表采样/坐标/网格/可视化管线验证', 'metrics truthfulness=GEOMETRY_VALIDATED; docs GEOMETRY_VALIDATED; no affirmative upgrade',
  `metrics=${metrics.truthfulness_level} missing=${truthMissing.join(',') || 'none'} falseUpgrade=${falseUpgrade.join(',') || 'none'}`, truthOk);

// A-11 相对归档前审核基线未修改任何技术源码/参数/资产/知识/渲染/测试源码与技术验证报告
const protectedPaths = [
  'experiments/TerrainFoundation02/src', 'experiments/TerrainFoundation02/config', 'experiments/TerrainFoundation02/assets', 'experiments/TerrainFoundation02/data', 'experiments/TerrainFoundation02/renders', 'experiments/TerrainFoundation02/knowledge', 'experiments/TerrainFoundation02/lessons', 'experiments/TerrainFoundation02/scripts',
  'experiments/TerrainFoundation02/tests/test_terr04.mjs', 'experiments/TerrainFoundation02/tests/test_terr05.mjs', 'experiments/TerrainFoundation02/tests/test_terr06.mjs', 'experiments/TerrainFoundation02/tests/test_dem.mjs', 'experiments/TerrainFoundation02/tests/test_mesh_advanced.mjs', 'experiments/TerrainFoundation02/tests/test_generic_regression.mjs', 'experiments/TerrainFoundation02/tests/test_cross_module.mjs', 'experiments/TerrainFoundation02/tests/test_browser_qa.mjs', 'experiments/TerrainFoundation02/tests/test_documents.mjs', 'experiments/TerrainFoundation02/tests/run_all.mjs', 'experiments/TerrainFoundation02/tests/test_utils.mjs',
  'experiments/TerrainFoundation02/validation/stage27_mesh_metrics.json', 'experiments/TerrainFoundation02/validation/stage27_blender_report.json', 'experiments/TerrainFoundation02/validation/browser_qa_report.json', 'experiments/TerrainFoundation02/validation/terr03_perf_sync.json', 'experiments/TerrainFoundation02/validation/dem_nonuniform_geometry_report.json', 'experiments/TerrainFoundation02/validation/pre_fix_dem_geometry_snapshot.json', 'experiments/TerrainFoundation02/validation/dem_tests.json', 'experiments/TerrainFoundation02/validation/mesh_advanced_tests.json', 'experiments/TerrainFoundation02/validation/generic_regression.json', 'experiments/TerrainFoundation02/validation/cross_module_tests.json', 'experiments/TerrainFoundation02/validation/stage27_test_summary.json', 'experiments/TerrainFoundation02/validation/document_check_report.json', 'experiments/TerrainFoundation02/validation/terr04_tests.json', 'experiments/TerrainFoundation02/validation/terr05_tests.json', 'experiments/TerrainFoundation02/validation/terr06_tests.json',
  'experiments/TerrainFoundation02/logs/terr04_tests.log', 'experiments/TerrainFoundation02/logs/terr05_tests.log', 'experiments/TerrainFoundation02/logs/terr06_tests.log', 'experiments/TerrainFoundation02/logs/dem_tests.log', 'experiments/TerrainFoundation02/logs/mesh_advanced_tests.log', 'experiments/TerrainFoundation02/logs/generic_regression.log', 'experiments/TerrainFoundation02/logs/cross_module_tests.log', 'experiments/TerrainFoundation02/logs/browser_qa_report.log', 'experiments/TerrainFoundation02/logs/document_check_report.log',
  'experiments/TerrainFoundation02/reports/archive/TASK_A_REAL_DEM_REPORT_pre_DEM-XY-01.md'
];
const dirtyProtected = git(['diff', '--name-only', AUDIT_SHA, '--', ...protectedPaths]);
add('A-11', '归档相对归档前审核基线 c92749b… 未修改技术源码/模型/参数/资产/知识/渲染/测试源码/测试日志与技术验证报告', 'git diff protected technical paths empty',
  dirtyProtected || 'empty', dirtyProtected === '');

// A-12 Stage 23～26 与既有归档目录零修改
const protectedDirs = ['experiments/TerrainFoundation01', 'experiments/BridgeFoundation01', 'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02', 'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04', 'experiments/ArchitectureFoundation05', 'experiments/ArchitectureFoundation06', 'experiments/ArchitectureFoundation07'];
const dirtyPrior = git(['diff', '--name-only', AUDIT_SHA, '--', ...protectedDirs]);
const dirtyPriorVsStage26 = git(['diff', '--name-only', STAGE26_SHA, 'HEAD', '--', ...protectedDirs]);
add('A-12', 'Stage 23～26 及既有建筑/桥梁归档目录相对归档前审核基线与 Stage 26 基线零修改', 'git diff prior archive dirs empty',
  `vsAudit=${dirtyPrior || 'empty'} vsStage26Baseline=${dirtyPriorVsStage26 || 'empty'}`, dirtyPrior === '' && dirtyPriorVsStage26 === '');

// A-13 分支与 main 保护
const mainNow = git(['rev-parse', 'main']);
const originMainNow = git(['rev-parse', 'origin/main']);
add('A-13', '仅在现有 learning/terrain-foundation-02 分支操作，main 与 origin/main 保持 2e090561… 未修改，未新建仓库/分支', `${BRANCH}; main=${MAIN_SHA}; origin/main=${MAIN_SHA}`,
  `branch=${branch} main=${mainNow} origin/main=${originMainNow}`, branch === BRANCH && mainNow === MAIN_SHA && originMainNow === MAIN_SHA);

// A-14 归档审计入口/报告齐全（一致性 JSON 与本地日志由本次脚本运行生成，*.log 被 .gitignore 忽略不提交）
const archiveFiles = ['experiments/TerrainFoundation02/reports/STAGE27_ARCHIVE_REPORT.md', 'experiments/TerrainFoundation02/tests/check_stage27_archive.mjs'];
const archiveFilesMissing = archiveFiles.filter(p => !existsNonEmpty(p));
const archiveReportOk = text.archiveReport.includes(AUDIT_SHA) && text.archiveReport.includes(STATUS) && text.archiveReport.includes(BEFORE) && text.archiveReport.includes(CONTENT_FREEZE_SHA) && text.archiveReport.includes(PRIOR_DOC_SHA) && text.archiveReport.includes('归档提交') && text.archiveReport.includes('交付报告');
add('A-14', '归档审计报告与审计脚本齐全（一致性 JSON 与日志由脚本本次运行生成）；归档报告含归档前后状态、归档前审核基线、内容冻结/前序提交与交付报告 SHA 规则', 'archive report/script exist; archive report cites required metadata',
  `missing=${archiveFilesMissing.join(',') || 'none'} reportMeta=${archiveReportOk}`, archiveFilesMissing.length === 0 && archiveReportOk);

// A-15 文档归档检查与技术测试分开，不改写归档前文档检查口径
const dcr = json('experiments/TerrainFoundation02/validation/document_check_report.json');
const dcrOk = dcr.ok === true && dcr.total === 11 && dcr.passed === 11 && dcr.failed === 0 && dcr.checks?.length === 11 && dcr.checks.every(c => c.pass === true);
const separationOk = text.archiveReport.includes('归档前文档检查') && text.archiveReport.includes('冒充技术测试') && text.conventions.includes('文档检查 PASS 与技术测试 PASS 分开记录') && text.evidence.includes('归档前文档检查快照，保留不覆盖');
add('A-15', '归档前文档检查 11/11 快照保留（document_check_report.json unchanged via A-11），归档后独立审计与之分开；明确文档检查 PASS 不冒充技术测试', 'document_check_report 11/11 intact; separation wording in report/conventions/evidence',
  `dcr=${dcr.passed}/${dcr.total} ok=${dcr.ok} separation=${separationOk}`, dcrOk && separationOk);

// A-16 归档改动仅限文档/审计文件，无技术源码/资产/测试证据意外变化
const allowedTracked = new Set([
  'README.md', '00_Overview/INDEX.md', '00_Overview/CHANGELOG.md', '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', '00_Overview/GAPS.md',
  'experiments/TerrainFoundation02/README.md', 'experiments/TerrainFoundation02/TERRAIN_TOTAL_INDEX.md', 'experiments/TerrainFoundation02/CONVENTIONS.md', 'experiments/TerrainFoundation02/evidence/EVIDENCE_INDEX.md', 'experiments/TerrainFoundation02/GAPS/STAGE27_GAPS.md', 'experiments/TerrainFoundation02/reports/STAGE27_REPORT.md', 'experiments/TerrainFoundation02/reports/STAGE27_TEST_REPORT.md', 'experiments/TerrainFoundation02/reports/TASK_A_REAL_DEM_REPORT.md', 'experiments/TerrainFoundation02/reports/DEM_X_Y_SPACING_INVESTIGATION.md', 'experiments/TerrainFoundation02/TERR_04/README.md', 'experiments/TerrainFoundation02/TERR_05/README.md', 'experiments/TerrainFoundation02/TERR_06/README.md'
]);
const dirtyTracked = git(['diff', '--name-only', AUDIT_SHA]).split(/\r?\n/).filter(Boolean);
const unexpectedTracked = dirtyTracked.filter(p => !allowedTracked.has(p));
const untracked = git(['ls-files', '--others', '--exclude-standard']).split(/\r?\n/).filter(Boolean);
const allowedUntracked = new Set([
  'experiments/TerrainFoundation02/reports/STAGE27_ARCHIVE_REPORT.md', 'experiments/TerrainFoundation02/tests/check_stage27_archive.mjs', 'experiments/TerrainFoundation02/validation/archive_consistency_report.json', 'experiments/TerrainFoundation02/logs/archive_consistency.log',
  '修复双扇门铰链与内外开启方向.miora', '开始第九阶段任务.miora', '第八阶段任务书.miora'
]);
const unexpectedUntracked = untracked.filter(p => !allowedUntracked.has(p));
add('A-16', '归档改动仅限状态/文档/索引/审计证据文件（+ 用户原有 3 个未跟踪 .miora 不在提交内），无其他文件变化', 'tracked diff subset allowed archive docs; untracked subset allowed archive files + 3 user .miora',
  `tracked=${dirtyTracked.length} unexpectedTracked=${unexpectedTracked.join(',') || 'none'} untracked=${untracked.length} unexpectedUntracked=${unexpectedUntracked.join(',') || 'none'}`, unexpectedTracked.length === 0 && unexpectedUntracked.length === 0);

const passed = checks.filter(c => c.pass).length;
const failed = checks.length - passed;
const report = {
  schema: 'terrain-stage27-archive-consistency-v1',
  generated_by: 'tests/check_stage27_archive.mjs',
  generated_at: new Date().toISOString(),
  task: 'TERRAIN-FOUNDATION-02-STAGE27-FINAL-ARCHIVE',
  stage: 27,
  branch: BRANCH,
  status: STATUS,
  status_before: BEFORE,
  archive_date: ARCHIVE_DATE,
  audit_baseline_sha: AUDIT_SHA,
  content_freeze_sha: CONTENT_FREEZE_SHA,
  prior_doc_closeout_sha: PRIOR_DOC_SHA,
  stage26_baseline_sha: STAGE26_SHA,
  archive_commit_sha: null,
  final_branch_head: null,
  sha_record_note: '本次正式归档提交 SHA 与 GitHub 分支最终 HEAD 由交付报告记录；不在归档提交自身文件中自引用',
  checked_head: head,
  main_sha: MAIN_SHA,
  totals: { checks: checks.length, passed, failed },
  ok: failed === 0,
  separation_note: '本报告为归档后文档/保护一致性审计，不替代技术测试；92/92、Blender 18/18、Three.js 11/11、DEM-XY-01 几何结果为归档前独立技术审核已通过的既有结果引用，本次归档未重跑或改写。',
  checks
};
if (!NO_WRITE) {
  fs.writeFileSync(path.join(EXP, 'validation', 'archive_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
  const lines = [`[${report.generated_at}] TERRAIN-FOUNDATION-02-STAGE27-FINAL-ARCHIVE archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) auditBaseline=${AUDIT_SHA} contentFreeze=${CONTENT_FREEZE_SHA} archiveCommit=recorded_in_delivery_report`];
  for (const c of checks) lines.push(`[${c.status}] ${c.id} ${c.desc} | expected=${c.expected} | actual=${c.actual}`);
  fs.writeFileSync(path.join(EXP, 'logs', 'archive_consistency.log'), lines.join('\n') + '\n');
}
console.log(`Stage 27 archive consistency: ${passed}/${checks.length} PASS (failed=${failed}) auditBaseline=${AUDIT_SHA.slice(0, 7)} contentFreeze=${CONTENT_FREEZE_SHA.slice(0, 7)}`);
for (const c of checks.filter(c => !c.pass)) console.log(`FAIL ${c.id} ${c.desc} :: expected=${c.expected} actual=${c.actual}`);
process.exit(report.ok ? 0 : 1);