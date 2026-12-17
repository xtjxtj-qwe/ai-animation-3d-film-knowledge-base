#!/usr/bin/env node
/**
 * Stage 29 文档 / 引用结构 / 索引 / 保护检查。
 *
 * 重要边界：本脚本只检查文件是否存在、关键字段、章节引用、测试 JSON 与 git 保护状态；
 * 它不代表物理验证、不代表算法数值正确性、不代表水文/侵蚀模型已校准。
 * 数值结果必须由对应测试脚本重新生成到 validation/，本脚本只读取并核对结构与计数。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const OUT = path.join(ROOT, 'validation', 'stage29_docs_check.json');

const BASELINE = '2339c06f8b8953967c77b45e996d132cfea07b8c';
const EXPECTED_MAIN = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const STAGE27_SOURCE = path.join(REPO, 'experiments', 'TerrainFoundation02', 'data', 'real_dem_mount_rainier.json');
const STAGE27_SOURCE_SHA = '3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194';
const PROTECTED_DIRS = [
  'experiments/TerrainFoundation00',
  'experiments/TerrainFoundation01',
  'experiments/TerrainFoundation02',
  'experiments/TerrainFoundation03',
];
const REQUIRED_PROTECTED_DIRS = [
  'experiments/TerrainFoundation01',
  'experiments/TerrainFoundation02',
  'experiments/TerrainFoundation03',
];

function git(args) {
  try {
    return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (error) {
    return `__ERROR__${error.message}`;
  }
}
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}
function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}
function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function hasAll(text, tokens) {
  return tokens.filter((t) => !text.includes(t));
}

const checks = [];
function check(id, description, fn) {
  let passed = false;
  let detail = '';
  try {
    const result = fn();
    if (result === true || result === undefined) {
      passed = true;
      detail = 'ok';
    } else if (typeof result === 'string') {
      passed = false;
      detail = result;
    } else if (result && typeof result === 'object') {
      passed = Boolean(result.passed);
      detail = result.detail || (passed ? 'ok' : 'failed');
    }
  } catch (error) {
    passed = false;
    detail = `exception: ${error.message}`;
  }
  checks.push({ id, description, passed, detail });
}

const requiredFiles = [
  'README.md', 'CONVENTIONS.md',
  'STAGE29_RESEARCH.md', 'STAGE29_ALGORITHMS.md', 'STAGE29_REFERENCES.md',
  'STAGE29_TOOLS.md', 'STAGE29_DATA_CONTRACT.md', 'STAGE29_MASS_LEDGER.md',
  'STAGE29_EXPERIMENTS.md', 'STAGE29_GAP.md', 'STAGE29_REPORT.md',
  'evidence/EVIDENCE_INDEX.md',
  'src/grid_contract.js', 'src/terrain_algorithms.js',
  'scripts/export_stage29_assets.mjs', 'scripts/compare_landlab.py',
  'scripts/compare_whitebox.py', 'scripts/verify_blender.py',
  'three/stage29_scene.html', 'three/stage29_scene.js',
  'tests/test_utils.mjs', 'tests/test_terrain_algorithms.mjs',
  'tests/test_real_dem.mjs', 'tests/test_browser_qa.mjs', 'tests/test_documents.mjs',
  'tests/test_node_area_weights.mjs', 'tests/test_geometry_mismatch.mjs',
  'data/stage29_real_dem_analysis.json', 'data/stage29_visualization_payload.json',
  'data/compare_square_5x5.json', 'data/compare_square_5x5.asc',
  'data/compare_slope_5x5.json', 'data/compare_nonuniform_4x4.json',
  'renders/stage29_terrain_verified.blend',
  'validation/stage29_algorithm_tests.json', 'validation/stage29_real_dem_run.json',
  'validation/stage29_real_dem_check.json', 'validation/landlab_comparison.json',
  'validation/whitebox_comparison.json', 'validation/blender_report.json',
  'validation/threejs_report.json',
  'validation/stage29_node_area_weights.json', 'validation/stage29_node_volume_ledger.json',
  'validation/stage29_geometry_mismatch_tests.json', 'validation/stage29_task06_summary.json',
];
const referenceDocs = [
  'README.md', 'CONVENTIONS.md', 'STAGE29_RESEARCH.md', 'STAGE29_ALGORITHMS.md',
  'STAGE29_REFERENCES.md', 'STAGE29_TOOLS.md', 'STAGE29_DATA_CONTRACT.md',
  'STAGE29_MASS_LEDGER.md', 'STAGE29_EXPERIMENTS.md', 'STAGE29_GAP.md',
  'STAGE29_REPORT.md', 'evidence/EVIDENCE_INDEX.md',
];
const R29_IDS = ['R29-01', 'R29-02', 'R29-03', 'R29-04', 'R29-05', 'R29-06'];
const R29_DOIS = [
  '10.1016/S0734-189X(84)80047-X', '10.1029/96WR03137', '10.1002/hyp.3360050106',
  '10.1016/j.cageo.2013.04.024', '10.1016/0022-1694(89)90073-5', '10.1109/PROC.1981.11918',
];
const O_IDS = ['O-01', 'O-02', 'O-03', 'O-04', 'O-05', 'O-06', 'O-07', 'O-08'];
const TOOL_NAMES = ['Landlab', 'WhiteboxTools', 'Whitebox Next Gen', 'RichDEM', 'TauDEM', 'GRASS GIS', 'GDAL'];

const actualHead = git(['rev-parse', 'HEAD']);
const actualBranch = git(['rev-parse', '--abbrev-ref', 'HEAD']);

check('D-01', '必需文档、代码、数据、验证文件存在且非空', () => {
  const missing = requiredFiles.filter((rel) => {
    const full = path.join(ROOT, rel);
    return !fs.existsSync(full) || fs.statSync(full).size === 0;
  });
  return missing.length ? `missing: ${missing.join(', ')}` : true;
});

check('D-02', 'README 阶段状态/真实性/运行方法/文档索引完整', () => {
  const t = read('README.md');
  const miss = hasAll(t, [
    'learning/terrain-foundation-04', BASELINE, '开发完成，等待独立审核', '未正式归档',
    'P1_KINEMATIC_MASS_TRANSFER', '不是完整水文模型', 'node tests/run_all.mjs', 'Stage 29', 'ERO-01',
    ...referenceDocs,
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-03', 'CONVENTIONS 数据契约/保护/检查口径完整', () => {
  const t = read('CONVENTIONS.md');
  const miss = hasAll(t, [
    'main', 'Stage 26', 'Stage 27', 'Stage 28', 'P1_KINEMATIC_MASS_TRANSFER',
    'checked_head', 'dx', 'dy', 'south_to_north', 'NoData', '未正式归档',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-04', 'RESEARCH 覆盖 DEM/坡度/坡向/D8/D∞/MFD/Priority-Flood/汇流/流域/账本/三维衔接并引用 R29-01..06', () => {
  const t = read('STAGE29_RESEARCH.md');
  const miss = hasAll(t, [
    '数字高程模型', '非等距', '坡度', '坡向', 'D8', 'D∞', 'MFD', 'Priority-Flood',
    'Flow Accumulation', '流域', '体积', '质量守恒', 'Blender', 'Three.js', '概念边界',
    ...R29_IDS,
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-05', 'ALGORITHMS 覆盖坡度/坡向/D8/D∞/MFD/Priority-Flood/Kahn/账本/局限并引用 R29-01..06', () => {
  const t = read('STAGE29_ALGORITHMS.md');
  const miss = hasAll(t, [
    '非等距', '\\arctan', 'hypot', 'D8', 'D∞', 'MFD', 'Priority-Flood', 'Kahn',
    'volumeLedger', 'massLedger', '未数值实现', 'P1_KINEMATIC_MASS_TRANSFER',
    '不是完整水文模型', '单元', '边界', 'NoData', ...R29_IDS,
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-06', 'REFERENCES 含 R29-01..06 的论文名/作者/年份/DOI/支持公式/适用范围/文档章节', () => {
  const t = read('STAGE29_REFERENCES.md');
  const miss = hasAll(t, [
    ...R29_IDS, ...R29_DOIS, 'O\'Callaghan', 'Tarboton', 'Quinn', 'Barnes', 'Hutchinson', 'Horn',
    '1984', '1997', '1991', '2014', '1989', '1981', '支持的公式', '适用范围与限制', '本项目关联章节',
    'Crossref', '不编造', 'R29-01', 'R29-06', '官方技术资料',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-07', 'REFERENCES 含 O-01..08 官方工具/数据源链接', () => {
  const t = read('STAGE29_REFERENCES.md');
  const miss = hasAll(t, [
    ...O_IDS, 'https://landlab.readthedocs.io/', 'https://www.whiteboxgeo.com/',
    'https://github.com/jblindsay/whitebox_next_gen', 'https://github.com/r-barnes/richdem',
    'https://hydrology.usu.edu/taudem/taudem5/', 'https://grass.osgeo.org/',
    'https://gdal.org/', 'real_dem_mount_rainier.json',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-08', 'ALGORITHMS/RESEARCH 章节引用与 R29-01..06 双向关联存在', () => {
  const alg = read('STAGE29_ALGORITHMS.md');
  const res = read('STAGE29_RESEARCH.md');
  const ref = read('STAGE29_REFERENCES.md');
  const miss = [
    ...R29_IDS.filter((id) => !alg.includes(id)).map((id) => `ALGORITHMS 缺 ${id}`),
    ...R29_IDS.filter((id) => !res.includes(id)).map((id) => `RESEARCH 缺 ${id}`),
    ...['STAGE29_ALGORITHMS.md', 'STAGE29_RESEARCH.md'].filter((s) => !ref.includes(s)),
  ];
  return miss.length ? miss.join('; ') : true;
});

check('D-09', 'TOOLS 覆盖 6+1 工具、许可区分、实际运行/未运行记录、非等距与对照结果', () => {
  const t = read('STAGE29_TOOLS.md');
  const miss = hasAll(t, [
    ...TOOL_NAMES, 'MIT', 'GPL-3.0', 'GPL v3', '非等距', '2.12.0', 'v2.4.0',
    '3/3', '未实际数值对照', '未运行', '许可证', 'GPL',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-10', 'DATA_CONTRACT 覆盖必备字段、非等距真实 DEM 精确数值与 10 类非法契约', () => {
  const t = read('STAGE29_DATA_CONTRACT.md');
  const miss = hasAll(t, [
    'width', 'height', 'elevation', 'dx_m', 'dy_m', 'xOrigin_m', 'yOrigin_m',
    'horizontalCrs', 'verticalDatum', 'nodata', 'cellArea', 'boundaryPolicy',
    'source', 'accuracyScope', 'dataHash', 'truthfulness_level', 'processScope',
    '190.332348', '276.35', '52,598.3443698', '13,465,176.1586688',
    '15,200,921.5228722', '3045.317568', '4421.6', 'grid_nodes', '10 类',
    'ESRI ASCII', 'south_to_north',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-11', 'MASS_LEDGER 覆盖 dx*dy、两种面积包络、体积/质量算例与守恒容差', () => {
  const t = read('STAGE29_MASS_LEDGER.md');
  const miss = hasAll(t, [
    'dx', 'dy', '52,598.3443698', '13,465,176.1586688', '15,200,921.5228722',
    '56,065,785,025.69032', '400', '636,000', '1590', 'NoData', 'tolerance',
    'Stage 30', '固体体积', 'D_v', 'E_v', '10^{-9}', '10^{-12}', 'ledgerConsistent',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-12', 'EXPERIMENTS 覆盖 T-01..T-22、负向测试、工具对照与 Blender/Three.js/时间轴记录', () => {
  const t = read('STAGE29_EXPERIMENTS.md');
  const miss = hasAll(t, [
    ...Array.from({ length: 22 }, (_, i) => `T-${String(i + 1).padStart(2, '0')}`),
    '负向', '3/3', '10/10', '4/4', 'Blender', 'Three.js', 'Remotion', 'HyperFrames',
    'scientific_data_modified', '190.332348', '276.35',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-13', 'STAGE29_GAP 与根 GAPS 均含 GAP-201..207 且全部 OPEN，历史 GAP-182..200 保持 OPEN', () => {
  const stage = read('STAGE29_GAP.md');
  const root = fs.readFileSync(path.join(REPO, '00_Overview', 'GAPS.md'), 'utf8');
  const miss = [];
  for (let n = 201; n <= 207; n++) {
    const id = `GAP-${n}`;
    if (!stage.includes(`| ${id} |`) || !/\|\s*(?:\*\*)?OPEN(?:\*\*)?\s*\|/.test(
      (stage.split('\n').find((line) => line.includes(`| ${id} |`)) || ''))) miss.push(`STAGE29_GAP ${id}`);
    if (!root.includes(`| ${id} |`) || !/\|\s*OPEN\s*\|/.test(
      (root.split('\n').find((line) => line.includes(`| ${id} |`)) || ''))) miss.push(`root GAPS ${id}`);
  }
  for (const token of ['GAP-182', 'GAP-190', 'GAP-191', 'GAP-200', '保持 OPEN', '不得关闭', '未关闭']) {
    if (!stage.includes(token)) miss.push(`STAGE29_GAP ${token}`);
  }
  if (!root.includes('GAP-182～190') || !root.includes('GAP-191～200') || !root.includes('保持 OPEN')) miss.push('root GAPS 历史 OPEN 声明');
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-14', 'EVIDENCE_INDEX 覆盖验证 JSON、数据哈希、截图、保护与“不代表物理验证”声明', () => {
  const t = read('evidence/EVIDENCE_INDEX.md');
  const miss = hasAll(t, [
    'stage29_algorithm_tests.json', 'stage29_real_dem_run.json', 'stage29_real_dem_check.json',
    'landlab_comparison.json', 'whitebox_comparison.json', 'blender_report.json',
    'threejs_report.json', 'stage29_docs_check.json', 'stage29_test_summary.json',
    'stage29_node_area_weights.json', 'stage29_node_volume_ledger.json',
    'stage29_geometry_mismatch_tests.json', 'stage29_task06_summary.json',
    'stage29_real_dem_analysis.json', 'stage29_visualization_payload.json',
    'stage29_terrain_verified.blend', 'stage29_01_elevation.png', 'stage29_07_fill_diff.png',
    '不代表物理验证', '保护', '3a7199f57f3c48b73048310f46c713a1e0a91c1483ef24c29040a849dd62c194',
  ]);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-15', '根 README/INDEX/CHANGELOG/ROADMAP/GAPS 均登记 Stage 29 且状态为等待独立审核', () => {
  const files = {
    readme: fs.readFileSync(path.join(REPO, 'README.md'), 'utf8'),
    index: fs.readFileSync(path.join(REPO, '00_Overview', 'INDEX.md'), 'utf8'),
    changelog: fs.readFileSync(path.join(REPO, '00_Overview', 'CHANGELOG.md'), 'utf8'),
    roadmap: fs.readFileSync(path.join(REPO, '00_Overview', 'MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'), 'utf8'),
    gaps: fs.readFileSync(path.join(REPO, '00_Overview', 'GAPS.md'), 'utf8'),
  };
  const miss = [];
  for (const [name, text] of Object.entries(files)) {
    for (const token of ['Stage 29', 'TerrainFoundation04', 'learning/terrain-foundation-04', '等待独立审核']) {
      if (!text.includes(token)) miss.push(`${name}:${token}`);
    }
  }
  if (!files.index.includes('## 49.')) miss.push('INDEX 缺 §49');
  if (!files.changelog.includes('2026-12-17（TERRAIN-FOUNDATION-04')) miss.push('CHANGELOG 缺 Stage 29 条目');
  if (!files.gaps.includes('GAP-207')) miss.push('GAPS 缺 GAP-207');
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-16', '验证 JSON 全部通过且数量一致（算法22/真实DEM6/节点权重8/节点体积7/几何负向15/Landlab4/Whitebox3/Blender4/Three.js10）', () => {
  const alg = readJson('validation/stage29_algorithm_tests.json');
  const real = readJson('validation/stage29_real_dem_check.json');
  const nodeW = readJson('validation/stage29_node_area_weights.json');
  const nodeV = readJson('validation/stage29_node_volume_ledger.json');
  const geom = readJson('validation/stage29_geometry_mismatch_tests.json');
  const landlab = readJson('validation/landlab_comparison.json');
  const whitebox = readJson('validation/whitebox_comparison.json');
  const blender = readJson('validation/blender_report.json');
  const three = readJson('validation/threejs_report.json');
  const issues = [];
  const countOf = (json) => (json.summary || json);
  const expect = (name, json, total, passed) => {
    const c = countOf(json);
    if (c.total !== total || c.passed !== passed || c.failed !== 0 || json.ok !== true) {
      issues.push(`${name}: total=${c.total} passed=${c.passed} failed=${c.failed} ok=${json.ok}`);
    }
  };
  expect('algorithms', alg, 22, 22);
  expect('real_dem_check', real, 6, 6);
  expect('node_area_weights', nodeW, 8, 8);
  expect('node_volume_ledger', nodeV, 7, 7);
  expect('geometry_mismatch', geom, 15, 15);
  expect('landlab', landlab, 4, 4);
  expect('whitebox', whitebox, 3, 3);
  expect('blender', blender, 4, 4);
  expect('threejs', three, 10, 10);
  const algIds = (alg.checks || []).map((t) => t.id);
  for (let i = 1; i <= 22; i++) if (!algIds.includes(`T-${String(i).padStart(2, '0')}`)) issues.push(`algorithms 缺 T-${String(i).padStart(2, '0')}`);
  if ((alg.checks || []).some((t) => t.pass !== true)) issues.push('algorithms 有未通过项');
  const threeIds = (three.checks || []).map((t) => t.id);
  for (const id of ['TH-01', 'TH-02', 'TH-03', 'TH-04', 'TH-05', 'TH-06', 'TH-07', 'TH-08', 'INT-01', 'INT-02']) {
    if (!threeIds.includes(id)) issues.push(`threejs 缺 ${id}`);
  }
  const wbIds = (whitebox.checks || whitebox.tests || []).map((t) => t.id);
  if (!wbIds.includes('WB-03')) issues.push('whitebox 缺 WB-03');
  return issues.length ? issues.join('; ') : true;
});

check('D-17', '数据哈希与关键数值在 validation JSON 中可追溯且运行前后 Stage 27 源 SHA 不变', () => {
  const run = readJson('validation/stage29_real_dem_run.json');
  const issues = [];
  const srcBefore = run.source_file_sha256_before;
  const srcAfter = run.source_file_sha256_after;
  const elevHash = run.elevation_hash;
  if (srcBefore !== STAGE27_SOURCE_SHA) issues.push(`source before SHA=${srcBefore}`);
  if (srcAfter !== STAGE27_SOURCE_SHA) issues.push(`source after SHA=${srcAfter}`);
  if (elevHash !== '75db08811f2b4005bc058d3eecfc04dbad01f530bd300200dfce2245dd2903b3') issues.push(`elevation hash=${elevHash}`);
  const nowSha = sha256File(STAGE27_SOURCE);
  if (nowSha !== STAGE27_SOURCE_SHA) issues.push(`current source SHA=${nowSha}`);
  const analysis = readJson('data/stage29_real_dem_analysis.json');
  const numeric = JSON.stringify(analysis);
  for (const token of ['190.332348', '276.35', '52598.3443698', '13465176.1586688']) {
    if (!numeric.includes(token)) issues.push(`analysis 缺 ${token}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-18', '状态与真实性声明：等待审核/未归档/P1，不出现“正式归档完成”或伪造正向验证声明', () => {
  const texts = {
    readme: read('README.md'), report: read('STAGE29_REPORT.md'), conventions: read('CONVENTIONS.md'),
  };
  const issues = [];
  for (const [name, t] of Object.entries(texts)) {
    if (!t.includes('P1_KINEMATIC_MASS_TRANSFER')) issues.push(`${name} 缺 P1`);
    if (!t.includes('未正式归档')) issues.push(`${name} 缺 未正式归档`);
    if (/阶段状态[：:]\s*已正式归档/.test(t)) issues.push(`${name} 被写成已正式归档`);
  }
  for (const name of ['readme', 'report']) {
    if (!texts[name].includes('开发完成，等待独立审核')) issues.push(`${name} 缺 开发完成，等待独立审核`);
  }
  for (const t of Object.values(texts)) {
    if (!t.includes('不代表物理验证') && !t.includes('不代表物理模型验证')) issues.push('缺 不代表物理验证');
    if (!t.includes('不启动 Stage 30') && !t.includes('不启动Stage 30')) issues.push('缺 不启动 Stage 30');
  }
  if (!/PHYSICS_VALIDATED/.test(texts.readme) || !/ENGINEERING_VALIDATED/.test(texts.readme)) issues.push('README 缺未达 PHYSICS/ENGINEERING 声明');
  return issues.length ? issues.join('; ') : true;
});

check('D-19', 'Git 保护：分支正确、Stage 26/27/28 保护路径齐备、main 未改、三个目录相对基线无差异且工作区无改动、未创建 Stage 30 目录', () => {
  const issues = [];
  if (actualBranch !== 'learning/terrain-foundation-04') issues.push(`branch=${actualBranch}`);
  const missingProtected = REQUIRED_PROTECTED_DIRS.filter((p) => !PROTECTED_DIRS.includes(p));
  if (missingProtected.length) issues.push(`protected dirs missing: ${missingProtected.join(', ')}`);
  const main = git(['rev-parse', 'main']);
  const originMain = git(['rev-parse', 'origin/main']);
  if (main !== EXPECTED_MAIN) issues.push(`main=${main}`);
  if (originMain !== EXPECTED_MAIN) issues.push(`origin/main=${originMain}`);
  const diff = git(['diff', '--name-only', `${BASELINE}..HEAD`, '--', ...PROTECTED_DIRS]);
  if (diff !== '') issues.push(`protected committed diff=${diff}`);
  const status = git(['status', '--porcelain', '--', ...PROTECTED_DIRS]);
  if (status !== '') issues.push(`protected worktree status=${status}`);
  if (fs.existsSync(path.join(REPO, 'experiments', 'TerrainFoundation05'))) issues.push('TerrainFoundation05 已存在');
  if (fs.existsSync(path.join(ROOT, 'renders', 'stage29_terrain_verified.blend1'))) issues.push('blend1 未清理');
  return issues.length ? issues.join('; ') : true;
});

check('D-20', '报告记录基线/内容冻结/最终 HEAD 区分与 checked_head 口径，检查范围仅结构', () => {
  const t = read('STAGE29_REPORT.md');
  const miss = hasAll(t, [BASELINE, '内容冻结', '最终分支 HEAD', 'checked_head', '构造性自引用', '不代表物理验证']);
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-21', 'TASK-06 修正文档/解析算例/四份验证 JSON 齐备且自洽', () => {
  const tokens = {
    'STAGE29_DATA_CONTRACT.md': ['getSampleAreaWeights', '节点控制面积', 'cellAccountingEnvelopeArea_m2'],
    'STAGE29_ALGORITHMS.md': ['getSampleAreaWeights', 'assertSameGridGeometry', '节点控制面积'],
    'STAGE29_MASS_LEDGER.md': ['50,332,052,655.52453', '56,065,785,025.69032', '节点控制面积'],
    'STAGE29_EXPERIMENTS.md': ['NAW-01', 'NAF-04', 'NAV-05', 'GM-14', 'LL-04'],
    'STAGE29_REPORT.md': ['TASK-06', '修正前 HEAD', '内容冻结', '50,332,052,655.52453'],
    'evidence/EVIDENCE_INDEX.md': ['stage29_node_area_weights.json', 'stage29_node_volume_ledger.json', 'stage29_geometry_mismatch_tests.json', 'stage29_task06_summary.json'],
  };
  const miss = [];
  for (const [file, list] of Object.entries(tokens)) {
    const t = read(file);
    for (const token of list) if (!t.includes(token)) miss.push(`${file}:${token}`);
  }
  const files = ['stage29_node_area_weights.json', 'stage29_node_volume_ledger.json', 'stage29_geometry_mismatch_tests.json', 'stage29_task06_summary.json'];
  for (const f of files) {
    const j = readJson('validation/' + f);
    if (j.ok !== true) miss.push(`${f}:ok=${j.ok}`);
  }
  const docTest = read('tests/test_documents.mjs');
  if (!docTest.includes('D-21')) miss.push('test_documents:缺 D-21');
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

const passed = checks.filter((c) => c.passed).length;
const result = {
  stage: 'Stage 29 / ERO-01',
  task: 'TASK-05 文档、引用结构、索引、GAP 与保护自动检查',
  checked_at_utc: new Date().toISOString(),
  checked_head: actualHead,
  checked_head_is_actual_head: true,
  checked_branch: actualBranch,
  baseline: BASELINE,
  scope: 'docs-reference-index-gap-protection-structure-only-not-physics-validation',
  scope_note: '本检查仅验证文档/引用/索引/GAP/保护结构与 validation JSON 计数一致性；不代表物理验证，不证明算法数值正确、水文模型可信或侵蚀/泥沙模拟已实现。',
  total: checks.length,
  passed,
  failed: checks.length - passed,
  ok: passed === checks.length,
  checks,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ total: result.total, passed: result.passed, failed: result.failed, ok: result.ok, checked_head: actualHead, checked_branch: actualBranch }));
for (const c of checks.filter((x) => !x.passed)) console.log(`FAIL ${c.id}: ${c.detail}`);
process.exit(result.ok ? 0 : 1);