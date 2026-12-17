#!/usr/bin/env node
/**
 * Stage 30 文档 / 引用结构 / GAP / 保护 一致性检查。
 *
 * 重要边界：本脚本只检查文件是否存在、关键字段、章节/引用/GAP 编号与 git 保护状态；
 * 它不代表物理验证，不代表算法数值正确性，不证明水文/侵蚀/泥沙模型已实现或已校准。
 * Stage 30 为 R0_RESEARCH 研究阶段：无算法代码、无侵蚀求解器、无三维资产。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const OUT = path.join(ROOT, 'validation', 'stage30_docs_check.json');

const BASELINE = 'd93430a4e1ce7442d3448a551a1121145c8e88aa';
const EXPECTED_MAIN = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const STAGE29_ARCHIVE = 'ac61dabbaf710233470267dbb91a32dc57e4b43f';
const PROTECTED_DIRS = [
  'experiments/TerrainFoundation00',
  'experiments/TerrainFoundation01',
  'experiments/TerrainFoundation02',
  'experiments/TerrainFoundation03',
  'experiments/TerrainFoundation04',
];
const REQUIRED_PROTECTED_DIRS = [
  'experiments/TerrainFoundation01',
  'experiments/TerrainFoundation02',
  'experiments/TerrainFoundation03',
  'experiments/TerrainFoundation04',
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
function readRepo(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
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
  'README.md',
  'STAGE30_RUNOFF_RESEARCH.md',
  'STAGE30_RIVER_GEOMORPHOLOGY.md',
  'STAGE30_EROSION_MODELS.md',
  'STAGE30_TOOLS_RESEARCH.md',
  'STAGE30_3D_VISUALIZATION_DESIGN.md',
  'STAGE30_TECHNICAL_ASSESSMENT.md',
  'STAGE30_REFERENCES.md',
  'STAGE30_REPORT.md',
  'STAGE30_GAP.md',
  'evidence/EVIDENCE_INDEX.md',
  'tests/check_stage30_docs.mjs',
];
const actualHead = git(['rev-parse', 'HEAD']);
const actualBranch = git(['rev-parse', '--abbrev-ref', 'HEAD']);

check('D-01', '必需文档与脚本存在且非空', () => {
  const miss = [];
  for (const rel of requiredFiles) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) { miss.push(`${rel}(missing)`); continue; }
    if (fs.statSync(p).size < 200) miss.push(`${rel}(too-small)`);
  }
  return miss.length ? `missing/empty: ${miss.join(', ')}` : true;
});

check('D-02', '真实性等级 R0_RESEARCH 与不宣称声明（不出现无否定的正向能力声称）', () => {
  const issues = [];
  for (const rel of ['README.md', 'STAGE30_REPORT.md', 'STAGE30_TECHNICAL_ASSESSMENT.md']) {
    const t = read(rel);
    if (!t.includes('R0_RESEARCH')) issues.push(`${rel}:缺 R0_RESEARCH`);
  }
  const report = read('STAGE30_REPORT.md');
  for (const tok of ['不代表物理验证', '未正式归档', '不启动 Stage 31', '未开发完整侵蚀算法', '未制作正式样片']) {
    if (!report.includes(tok)) issues.push(`REPORT 缺 ${tok}`);
  }
  // 禁止无否定的正向能力声称：命中短语时要求其前 200 字符内存在否定/禁止词（覆盖列表式声明）
  const forbidden = ['已实现真实水力侵蚀', '已实现真实河流地貌演化', '已实现真实泥沙输运', '已通过物理验证', '已达到工程验证等级'];
  const negations = ['严禁声称', '不得声称', '未', '不', '禁止', '非'];
  const allDocs = requiredFiles.filter((f) => f.endsWith('.md') && f !== 'STAGE30_GAP.md');
  for (const rel of allDocs) {
    const t = read(rel);
    for (const phrase of forbidden) {
      let idx = t.indexOf(phrase);
      while (idx !== -1) {
        const window = t.slice(Math.max(0, idx - 200), idx);
        if (!negations.some((n) => window.includes(n))) {
          issues.push(`${rel}: 无否定正向声称 "${phrase}"`);
        }
        idx = t.indexOf(phrase, idx + phrase.length);
      }
    }
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-03', '六份研究/评估文档关键章节与核心概念齐备', () => {
  const tokens = {
    'STAGE30_RUNOFF_RESEARCH.md': ['超渗产流', '饱和产流', 'Horton', 'Dunne', '不是水流流量', '降雨盈余'],
    'STAGE30_RIVER_GEOMORPHOLOGY.md': ['河床下切', '河岸侧蚀', '中心线', '基准面', '纵剖面', '横断面'],
    'STAGE30_EROSION_MODELS.md': ['USLE', 'RUSLE', 'Stream Power Law', 'Meyer-Peter', 'Exner', 'Shields', '经验模型', '过程模型'],
    'STAGE30_TOOLS_RESEARCH.md': ['Landlab', 'CAESAR-Lisflood', 'CHILD', 'Badlands', 'FastScape', 'GRASS GIS', 'WhiteboxTools', 'Whitebox Next Gen', 'GIS 水文分析工具', '地貌演化模型'],
    'STAGE30_3D_VISUALIZATION_DESIGN.md': ['科学计算数据与视觉表现数据分离', '高度贴图', '时间尺度', 'Blender', 'Three.js', 'Remotion'],
    'STAGE30_TECHNICAL_ASSESSMENT.md': ['最值得学习的成熟工具', '最值得深入研究的模型', '最小实验', 'ERO-03', '不能解决'],
  };
  const miss = [];
  for (const [file, list] of Object.entries(tokens)) {
    const t = read(file);
    for (const tok of list) if (!t.includes(tok)) miss.push(`${file}:${tok}`);
  }
  return miss.length ? `missing: ${miss.join(', ')}` : true;
});

check('D-04', '参考文献编号完整定义且均被正文引用（R-30-01..20 / O-30-01..15 / S-30-01..02）', () => {
  const refs = read('STAGE30_REFERENCES.md');
  const issues = [];
  for (let i = 1; i <= 20; i++) {
    const id = `R-30-${String(i).padStart(2, '0')}`;
    if (!refs.includes(id)) issues.push(`refs 缺 ${id}`);
  }
  for (let i = 1; i <= 15; i++) {
    const id = `O-30-${String(i).padStart(2, '0')}`;
    if (!refs.includes(id)) issues.push(`refs 缺 ${id}`);
  }
  for (let i = 1; i <= 2; i++) {
    const id = `S-30-${String(i).padStart(2, '0')}`;
    if (!refs.includes(id)) issues.push(`refs 缺 ${id}`);
  }
  const bodyDocs = ['STAGE30_RUNOFF_RESEARCH.md', 'STAGE30_RIVER_GEOMORPHOLOGY.md', 'STAGE30_EROSION_MODELS.md', 'STAGE30_TOOLS_RESEARCH.md', 'STAGE30_3D_VISUALIZATION_DESIGN.md', 'STAGE30_TECHNICAL_ASSESSMENT.md'];
  const body = bodyDocs.map((f) => read(f)).join('\n');
  const allIds = [
    ...Array.from({ length: 20 }, (_, i) => `R-30-${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 15 }, (_, i) => `O-30-${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 2 }, (_, i) => `S-30-${String(i + 1).padStart(2, '0')}`),
  ];
  for (const id of allIds) if (!body.includes(id)) issues.push(`正文未引用 ${id}`);
  return issues.length ? issues.join('; ') : true;
});

check('D-05', 'GAP-208～214 已登记且全部 OPEN，历史 GAP-182～207 保持 OPEN', () => {
  const issues = [];
  const gapDoc = read('STAGE30_GAP.md');
  const overview = readRepo('00_Overview/GAPS.md');
  for (let i = 208; i <= 214; i++) {
    const id = `GAP-${i}`;
    if (!gapDoc.includes(id)) issues.push(`STAGE30_GAP 缺 ${id}`);
    if (!overview.includes(id)) issues.push(`GAPS.md 缺 ${id}`);
  }
  for (let i = 182; i <= 207; i++) {
    const id = `GAP-${i}`;
    if (!overview.includes(id)) issues.push(`GAPS.md 缺历史 ${id}`);
    if (new RegExp(`${id}\\s*\\|[^\\n]*CLOSED`).test(overview)) issues.push(`${id} 被标记 CLOSED`);
  }
  if (!gapDoc.includes('全部 OPEN')) issues.push('STAGE30_GAP 缺 全部 OPEN 声明');
  return issues.length ? issues.join('; ') : true;
});

check('D-06', 'Git 保护：分支正确、main 未改、Stage 26/27/28/29 无差异、Stage30 目录存在、未创建 Stage31', () => {
  const issues = [];
  if (actualBranch !== 'learning/terrain-foundation-05') issues.push(`branch=${actualBranch}`);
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
  if (!fs.existsSync(path.join(REPO, 'experiments', 'TerrainFoundation05'))) issues.push('TerrainFoundation05 不存在');
  if (fs.existsSync(path.join(REPO, 'experiments', 'TerrainFoundation06'))) issues.push('TerrainFoundation06(Stage31) 已存在');
  return issues.length ? issues.join('; ') : true;
});

check('D-07', 'Stage 29 归档提交存在且未改（ac61dab）', () => {
  const type = git(['cat-file', '-t', STAGE29_ARCHIVE]);
  if (type !== 'commit') return `cat-file -t ${STAGE29_ARCHIVE}=${type}`;
  return true;
});

check('D-08', 'ERO-02/ERO-03 边界与 Stage 29 衔接声明齐备', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  const river = read('STAGE30_RIVER_GEOMORPHOLOGY.md');
  const report = read('STAGE30_REPORT.md');
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  if (!run.includes('ERO-03')) issues.push('RUNOFF 缺 ERO-03 边界');
  if (!river.includes('ERO-03')) issues.push('RIVER 缺 ERO-03 边界');
  if (!report.includes('ERO-03')) issues.push('REPORT 缺 ERO-03 边界');
  if (!assess.includes('ERO-03')) issues.push('ASSESSMENT 缺 ERO-03 边界');
  if (!run.includes('terrain-erosion-grid-v1')) issues.push('RUNOFF 缺 Stage29 契约');
  if (!assess.includes('terrain-erosion-grid-v1')) issues.push('ASSESSMENT 缺 Stage29 契约');
  if (!report.includes('未修改 Stage 29')) issues.push('REPORT 缺 未修改 Stage 29');
  if (!report.includes('GAP-208')) issues.push('REPORT 缺 GAP-208');
  return issues.length ? issues.join('; ') : true;
});

check('D-09', '阶段状态：研究完成等待审核、未归档、未启动 Stage 31、R0_RESEARCH', () => {
  const t = read('STAGE30_REPORT.md') + '\n' + read('README.md');
  const issues = [];
  for (const tok of ['研究完成，等待独立审核', '未正式归档', '不启动 Stage 31', 'R0_RESEARCH']) {
    if (!t.includes(tok)) issues.push(`缺 ${tok}`);
  }
  if (/阶段状态[：:]\s*已(正式)?归档/.test(t)) issues.push('被写成已正式归档');
  return issues.length ? issues.join('; ') : true;
});

check('D-10', 'Manning n 单位：SI 量纲 s·m⁻¹ᐟ³（不得标为无量纲），公式含变量/单位/适用条件', () => {
  const issues = [];
  const manningUnit = /s·m⁻¹ᐟ³|s\\cdot m\^\{-1\/3\}|s·m\^\(-1\/3\)/;
  const unitDocs = [
    'STAGE30_RUNOFF_RESEARCH.md',
    'STAGE30_EROSION_MODELS.md',
    'STAGE30_TOOLS_RESEARCH.md',
    'STAGE30_3D_VISUALIZATION_DESIGN.md',
    'STAGE30_TECHNICAL_ASSESSMENT.md',
    'README.md',
    'STAGE30_REPORT.md',
  ];
  for (const rel of unitDocs) {
    if (!manningUnit.test(read(rel))) issues.push(`${rel}: 缺 Manning n 量纲 s·m⁻¹ᐟ³`);
  }
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of ['不是无量纲', '水力半径', '能量坡降', '不等于地形坡度', '通用水流求解器', 'manningN', 'manning_n']) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  const ero = read('STAGE30_EROSION_MODELS.md');
  for (const tok of ['不是无量纲', '水力半径', '能量坡降', '不是地形坡度', '通用水流求解器', 'V = \\frac{1}{n}\\,R^{2/3}\\,S_f^{1/2}']) {
    if (!ero.includes(tok)) issues.push(`EROSION_MODELS 缺 ${tok}`);
  }
  // 禁止把 Manning n 正向写成无量纲：命中时要求其前 12 字符内有否定词
  const bad = [/Manning[^。\n]{0,25}无量纲/g, /n[^。\n]{0,8}为无量纲/g];
  for (const rel of unitDocs) {
    const t = read(rel);
    for (const re of bad) {
      let m;
      while ((m = re.exec(t)) !== null) {
        const win = t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 25);
        if (!/不|非|错误|禁止|不得/.test(win)) issues.push(`${rel}: 疑似把 Manning n 写成无量纲 "${m[0]}"`);
      }
    }
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-11', '水量平衡：地表/土壤/合并控制体、入渗抵消、速率/累计形式、GRASS rain 口径、简化假设', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of [
    '地表控制体',
    '土壤控制体',
    '合并控制体',
    'P = I + ET_{\\mathrm{surface}} + R_s + \\frac{dS_{\\mathrm{surface}}}{dt}',
    'P_{\\mathrm{cum}} = I_{\\mathrm{cum}} + ET_{\\mathrm{surface,cum}} + R_{s,\\mathrm{cum}} + \\Delta S_{\\mathrm{surface}}',
    'I = ET_{\\mathrm{soil}} + D + \\frac{dS_{\\mathrm{soil}}}{dt}',
    'I_{\\mathrm{cum}} = ET_{\\mathrm{soil,cum}} + D_{\\mathrm{cum}} + \\Delta S_{\\mathrm{soil}}',
    'P = ET_{\\mathrm{total}} + R_s + D + \\frac{d(S_{\\mathrm{surface}} + S_{\\mathrm{soil}})}{dt}',
    'P_{\\mathrm{cum}} = ET_{\\mathrm{total,cum}} + R_{s,\\mathrm{cum}} + D_{\\mathrm{cum}} + \\Delta(S_{\\mathrm{surface}} + S_{\\mathrm{soil}})',
    '内部通量',
    '抵消',
    '实际地表出流',
    '降雨盈余',
    '地表洼蓄',
    '土壤储水变化',
    '深层渗漏',
    '地下水排出',
    '潜在地表径流源项',
    'rainfall excess',
    'rain-infilt',
    '简化假设',
    '修正前',
  ]) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  // 旧式量纲混用公式只允许出现在"修正前"说明行
  for (const line of run.split('\n')) {
    if (/P\s*=\s*I\s*\+\s*Et\s*\+\s*Rs/.test(line) && !line.includes('修正前')) {
      issues.push('RUNOFF 旧式 P = I + Et + Rs + ΔS 未标为修正前');
    }
    if (/P\s*=\s*I\s*\+\s*ET\s*\+\s*R_s\s*\+\s*\\frac\{dS\}\{dt\}/.test(line) && !line.includes('修正前')) {
      issues.push('RUNOFF 仍把含土壤水的控制体写成 P = I + ET + R_s + dS/dt（未拆分控制体）');
    }
  }
  const report = read('STAGE30_REPORT.md');
  for (const tok of ['地表控制体', '土壤控制体', '合并控制体', '内部通量', '抵消', '多算', 'rainfall excess', '不得把降雨盈余直接等同实际地表出流']) {
    if (!report.includes(tok)) issues.push(`REPORT 缺 ${tok}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-12', 'Landlab OverlandFlow 研究：组件、字段/参数、职责区分、网格适配未验证、有条件结论', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of [
    'OverlandFlow',
    'OverlandFlowBates',
    'KinwaveImplicitOverlandFlow',
    'StreamPowerEroder',
    'surface_water__depth',
    'surface_water__discharge',
    'calc_time_step',
    '非等距',
    '190.332348',
    '276.35',
    '未验证',
    '有条件结论',
  ]) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  const tools = read('STAGE30_TOOLS_RESEARCH.md');
  for (const tok of ['2A.', 'OverlandFlow', 'OverlandFlowBates', 'KinwaveImplicitOverlandFlow', 'StreamPowerEroder', 'O-30-10', 'R-30-18', 'R-30-19', 'R-30-20', '有条件结论', '不能互相替代']) {
    if (!tools.includes(tok)) issues.push(`TOOLS 缺 ${tok}`);
  }
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  for (const tok of ['OverlandFlow', 'KinwaveImplicitOverlandFlow', 'StreamPowerEroder', 'D8', '有条件结论', '不声称']) {
    if (!assess.includes(tok)) issues.push(`ASSESSMENT 缺 ${tok}`);
  }
  const refs = read('STAGE30_REFERENCES.md');
  for (const tok of ['R-30-18', 'R-30-19', 'R-30-20', 'O-30-10']) {
    if (!refs.includes(tok)) issues.push(`REFERENCES 缺 ${tok}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-13', 'FastScape 许可区分：顶层 BSD-3-Clause 与核心依赖 GPLv3 分层，不作整体 BSD 推断，法务待确认', () => {
  const issues = [];
  const tools = read('STAGE30_TOOLS_RESEARCH.md');
  for (const tok of ['BSD-3-Clause', 'GPLv3', 'GPL-3.0', 'fastscapelib-fortran', 'fastscapelib', 'xarray-simlab', 'numba', 'numpy', '不得由顶层 BSD', '待确认', 'O-30-11', 'O-30-15']) {
    if (!tools.includes(tok)) issues.push(`TOOLS 缺 ${tok}`);
  }
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  for (const tok of ['BSD-3-Clause', 'GPL-3.0', 'fastscapelib-fortran', '待确认']) {
    if (!assess.includes(tok)) issues.push(`ASSESSMENT 缺 ${tok}`);
  }
  const refs = read('STAGE30_REFERENCES.md');
  for (let i = 11; i <= 15; i++) {
    const id = `O-30-${String(i).padStart(2, '0')}`;
    if (!refs.includes(id)) issues.push(`REFERENCES 缺 ${id}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-14', 'CAESAR-Lisflood 论文 DOI 10.1002/esp.3478、卷期页码、来源类型与未安装运行声明', () => {
  const issues = [];
  const refs = read('STAGE30_REFERENCES.md');
  for (const tok of ['10.1002/esp.3478', 'Earth Surface Processes and Landforms', '38(15)', '1897', '1906', 'R-30-16', 'Crossref']) {
    if (!refs.includes(tok)) issues.push(`REFERENCES 缺 ${tok}`);
  }
  const tools = read('STAGE30_TOOLS_RESEARCH.md');
  for (const tok of ['10.1002/esp.3478', 'Earth Surface Processes and Landforms', '38(15)', '1897', '404', '未安装', 'Crossref', '不得把论文中的能力自动视为当前任意版本']) {
    if (!tools.includes(tok)) issues.push(`TOOLS 缺 ${tok}`);
  }
  const report = read('STAGE30_REPORT.md');
  if (!report.includes('10.1002/esp.3478')) issues.push('REPORT 缺 CAESAR DOI');
  return issues.length ? issues.join('; ') : true;
});

check('D-15', '公式与变量单位表：水量平衡/Manning/剪切应力/Stream Power/SPL/Exner/输沙率含单位与限制', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of ['变量定义与单位表', '速率形式单位', '累计形式单位']) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  const ero = read('STAGE30_EROSION_MODELS.md');
  for (const tok of ['SI 单位', 'm/s', 'm³/s', 's·m⁻¹ᐟ³', 'Pa', 'm²/s', 'Exner', 'Stream Power Law', 'Shields', '适用条件', '局限']) {
    if (!ero.includes(tok)) issues.push(`EROSION_MODELS 缺 ${tok}`);
  }
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  for (const tok of ['公式与单位审核摘要', '公式 / 关系', '河床剪切应力', 'Stream Power', 'Exner', '无量纲输沙率', '不得混用不同维度输沙率定义', '不能替代人工科学审核']) {
    if (!assess.includes(tok)) issues.push(`ASSESSMENT 缺 ${tok}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-16', '阶段状态与 GAP 一致性：审核修正说明、GAP-208～214 仍 OPEN、未归档/未启动 Stage31、R0 不升级', () => {
  const issues = [];
  const report = read('STAGE30_REPORT.md');
  for (const tok of ['研究完成，等待独立审核', '未正式归档', '不启动 Stage 31', 'R0_RESEARCH', '审核修正', 'TASK-01', 'TASK-06', 'TASK-07', 'TASK-09', '自动检查不能替代人工科学审核']) {
    if (!report.includes(tok)) issues.push(`REPORT 缺 ${tok}`);
  }
  const gap = read('STAGE30_GAP.md');
  for (let i = 208; i <= 214; i++) {
    const id = `GAP-${i}`;
    const re = new RegExp(`${id}[^\\n]*\\|\\s*OPEN\\s*\\|`);
    if (!re.test(gap)) issues.push(`STAGE30_GAP ${id} 非 OPEN 或缺失`);
  }
  if (!gap.includes('GPL-3.0')) issues.push('STAGE30_GAP 缺 FastScape 依赖许可进展');
  if (/GAP-20[8-9][^\n]*CLOSED|GAP-21[0-4][^\n]*CLOSED/.test(gap)) issues.push('STAGE30_GAP 出现 CLOSED');
  return issues.length ? issues.join('; ') : true;
});

check('D-17', 'TASK-07 控制体：地表/土壤/合并定义、入渗通量抵消、数值例子与单位核算、R_s 与 D 区分', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of ['1.1.6', '数值例子', '单位核算', '28\\ \\mathrm{mm/h}', '速率与累计量不得相加', 'R_e \\neq R_s', '不是同一物理量', '深层渗漏/地下水排出', '地表控制体', '土壤控制体', '合并控制体']) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  for (const tok of ['地表控制体', '土壤控制体', '合并控制体', '内部通量', '数值例子（20 = 5+5+2+8 mm/h）', '入渗 \\(I\\) 是地表—土壤界面通量']) {
    if (!assess.includes(tok)) issues.push(`ASSESSMENT 缺 ${tok}`);
  }
  const report = read('STAGE30_REPORT.md');
  for (const tok of ['1.1.6', '5+5+2+8=20', '28\\neq20', '内部通量', '抵消']) {
    if (!report.includes(tok)) issues.push(`REPORT 缺 ${tok}`);
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-18', 'TASK-08 Stream Power：整段总功率 Ω_total（W）、单位河长 Ω（W/m）、单位河宽 Ω/B（W/m²）、单位床面面积 ω（W/m²），SI 量纲核对，功率指标≠侵蚀速率', () => {
  const issues = [];
  const ero = read('STAGE30_EROSION_MODELS.md');
  for (const tok of [
    '总河流功率',
    '\\Omega_{\\mathrm{total}} = \\rho_w g Q \\Delta h = \\rho_w g Q S L',
    '单位河长功率',
    '\\Omega = \\rho_w g Q S',
    '单位河宽功率',
    '\\Omega/B = \\rho_w g q S',
    '单位床面面积功率',
    '\\omega = \\tau_b V',
    '量纲核对',
    '**W**',
    '**W/m**',
    '**W/m²**',
    '不是侵蚀速率',
    '换算条件',
    '棱柱形宽浅矩形断面',
    '不得把',
  ]) {
    if (!ero.includes(tok)) issues.push(`EROSION_MODELS 缺 ${tok}`);
  }
  // 跨文档一致性：其余关键文档须同时出现"整段总功率(W) / 单位河长(W/m) / 单位河宽与单位床面面积(W/m²)"口径
  const cross = {
    'STAGE30_TECHNICAL_ASSESSMENT.md': ['总河流功率', '单位河长功率', '单位河宽功率', '单位床面面积功率', '\\Omega_{\\mathrm{total}} = \\rho_w g Q S L', '\\Omega = \\rho_w g Q S', '\\Omega/B = \\rho_w g q S', '\\omega = \\tau_b V', 'W/m²', '不是侵蚀速率'],
    'STAGE30_REPORT.md': ['总河流功率', '单位河长功率', '单位河宽功率', '单位床面面积功率', '\\Omega_{\\mathrm{total}}', 'W/m²', '不是侵蚀速率'],
    'README.md': ['总河流功率', '单位河长功率', '单位河宽功率', '单位床面面积功率', '\\Omega_{\\mathrm{total}}', 'W/m²', '不是侵蚀速率'],
    'STAGE30_REFERENCES.md': ['总河流功率', '单位河长功率', '单位河宽功率', '单位床面面积功率', '\\Omega_{\\mathrm{total}}', '不是侵蚀速率'],
  };
  for (const [rel, toks] of Object.entries(cross)) {
    const t = read(rel);
    for (const tok of toks) if (!t.includes(tok)) issues.push(`${rel} 缺 ${tok}`);
  }
  // 证据索引须记录 SI 量纲核算（W/m、W/m² 与整段 W 的更正）
  const ev = read('evidence/EVIDENCE_INDEX.md');
  for (const tok of ['量纲核算', 'W/m', 'W/m²']) {
    if (!ev.includes(tok)) issues.push(`EVIDENCE_INDEX 缺 ${tok}`);
  }
  // 禁止旧错误：ω = ρgQS（应为 Ω）；ω = ρgqS（应为 Ω/B）；把 ρgQS 直接标 W；把 Ω/B 直接标 W/m
  const allDocs = [
    ['read', 'STAGE30_EROSION_MODELS.md'],
    ['read', 'STAGE30_TECHNICAL_ASSESSMENT.md'],
    ['read', 'STAGE30_REPORT.md'],
    ['read', 'README.md'],
    ['read', 'STAGE30_REFERENCES.md'],
    ['read', 'STAGE30_RIVER_GEOMORPHOLOGY.md'],
    ['readRepo', '00_Overview/CHANGELOG.md'],
    ['readRepo', '00_Overview/INDEX.md'],
    ['readRepo', 'README.md'],
  ];
  for (const [fn, rel] of allDocs) {
    const t = fn === 'read' ? read(rel) : readRepo(rel);
    for (const line of t.split('\n')) {
      if (line.includes('修正前')) continue;
      if (/\\omega\s*=\s*\\rho_?w?\s*g\s*Q\s*S/.test(line)) issues.push(`${rel}: 仍把总功率写成 ω = ρgQS`);
      if (/\\omega\s*=\s*\\rho_?w?\s*g\s*q\s*S/.test(line)) issues.push(`${rel}: 单位河宽功率应写 Ω/B 而非 ω = ρgqS`);
      if (/\\Omega\s*=\s*\\rho_?w?\s*g\s*Q\s*S\\\)（\*?\*?W\*?\*?[；），、]/.test(line)) issues.push(`${rel}: 仍把 Ω=ρgQS 直接标为 W（应为 W/m，整段总功率须乘 L）`);
      if (/\\Omega\/B\s*=\s*\\rho_?w?\s*g\s*q\s*S\\\)（\*?\*?W\/m\*?\*?[；），、]/.test(line)) issues.push(`${rel}: 仍把 Ω/B 直接标为 W/m（应为 W/m²）`);
    }
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-19', 'TASK-09 Manning：经典恒定均匀流关系与非恒定浅水阻力闭合区分，三个 Landlab 组件参数不同，避免绝对化表述', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of [
    '经典 Manning 关系',
    '恒定均匀',
    '阻力闭合',
    '非恒定浅水',
    '动量方程',
    '连续方程',
    '不能把 Manning 公式单独当成非恒定水流求解器',
    '两种绝对化表述',
    'mannings_n',
    'roughness',
    'depth_exp',
    'depth_exp=5/3',
    'OverlandFlow',
    'OverlandFlowBates',
    'KinwaveImplicitOverlandFlow',
  ]) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  const ero = read('STAGE30_EROSION_MODELS.md');
  for (const tok of ['经典关系（恒定均匀明渠流）', '阻力闭合', '不能单独用于非恒定水流计算', '避免两种绝对化表述']) {
    if (!ero.includes(tok)) issues.push(`EROSION_MODELS 缺 ${tok}`);
  }
  const tools = read('STAGE30_TOOLS_RESEARCH.md');
  for (const tok of ['阻力闭合', 'mannings_n', 'roughness', 'depth_exp', '不能视为同一物理模型']) {
    if (!tools.includes(tok)) issues.push(`TOOLS 缺 ${tok}`);
  }
  const assess = read('STAGE30_TECHNICAL_ASSESSMENT.md');
  for (const tok of ['阻力闭合', '不能把 Manning 公式单独当成非恒定求解器', '只能用于恒定均匀流', '可直接求解所有非恒定水流']) {
    if (!assess.includes(tok)) issues.push(`ASSESSMENT 缺 ${tok}`);
  }
  const report = read('STAGE30_REPORT.md');
  for (const tok of ['经典代数式', '阻力闭合', '不能单独当非恒定求解器', '不得说', '只能用于恒定均匀流', '可直接求解所有非恒定水流']) {
    if (!report.includes(tok)) issues.push(`REPORT 缺 ${tok}`);
  }
  // 两种绝对化表述只能出现在否定/禁止语境中
  const absolute = [/只能用于恒定均匀流/g, /可直接求解所有非恒定水流/g, /可以直接求解所有非恒定水流/g];
  for (const rel of ['STAGE30_RUNOFF_RESEARCH.md', 'STAGE30_EROSION_MODELS.md', 'STAGE30_TECHNICAL_ASSESSMENT.md', 'STAGE30_REPORT.md', 'README.md']) {
    const t = read(rel);
    for (const re of absolute) {
      let m;
      while ((m = re.exec(t)) !== null) {
        const win = t.slice(Math.max(0, m.index - 40), m.index);
        if (!/不得|不能|不准确|错误|避免|两种|禁止/.test(win)) {
          issues.push(`${rel}: 绝对化表述未加否定 "${m[0]}"`);
        }
      }
    }
  }
  return issues.length ? issues.join('; ') : true;
});

check('D-20', 'TASK-10 边界通量方向：G_in 仅外部地下水进入土壤控制体的输入（含毛管上升）、D 仅离开土壤控制体的输出（含土壤水向地下水补给），公式与数值例子不变', () => {
  const issues = [];
  const run = read('STAGE30_RUNOFF_RESEARCH.md');
  for (const tok of [
    '外部地下水进入土壤控制体的输入通量',
    '离开土壤控制体的输出通量',
    '方向约定（TASK-10 校准，禁止歧义）',
    '土壤水向地下水补给是土壤水离开土壤控制体的输出，计入 \\(D\\)，不是 \\(G_{\\mathrm{in}}\\)',
    '毛管上升是从控制体外进入土壤控制体的输入，计入 \\(G_{\\mathrm{in}}\\)，不是 \\(D\\)',
    '土壤水向地下水补给',
    '毛管上升',
    '不再使用方向不明确的"地下水补给"作为 \\(G_{\\mathrm{in}}\\) 的独立解释',
  ]) {
    if (!run.includes(tok)) issues.push(`RUNOFF 缺 ${tok}`);
  }
  // 原有三套控制体公式不变
  for (const tok of [
    'P = I + ET_{\\mathrm{surface}} + R_s + \\frac{dS_{\\mathrm{surface}}}{dt}',
    'I = ET_{\\mathrm{soil}} + D + \\frac{dS_{\\mathrm{soil}}}{dt}',
    'I + G_{\\mathrm{in}} = ET_{\\mathrm{soil}} + D + \\frac{dS_{\\mathrm{soil}}}{dt}',
    'P = ET_{\\mathrm{total}} + R_s + D + \\frac{d(S_{\\mathrm{surface}} + S_{\\mathrm{soil}})}{dt}',
    'P + R_{\\mathrm{in,surface}} + G_{\\mathrm{in}} = ET_{\\mathrm{total}} + R_s + D + \\frac{d(S_{\\mathrm{surface}} + S_{\\mathrm{soil}})}{dt}',
  ]) {
    if (!run.includes(tok)) issues.push(`RUNOFF 控制体公式被改动或缺失 ${tok}`);
  }
  // 原有数值例子不变
  for (const tok of ['8 + 2 + 5 + 5 = 20', '3 + 2 + 3 = 8', '5 + 5 + 2 + 8 = 20', '\\neq P = 20']) {
    if (!run.includes(tok)) issues.push(`RUNOFF 数值例子被改动或缺失 ${tok}`);
  }
  // 跨文档方向术语一致
  const cross = {
    'STAGE30_REPORT.md': ['外部地下水进入土壤控制体', '土壤水向地下水补给', '计入 \\(D\\)，不是 \\(G_{\\mathrm{in}}\\)'],
    'STAGE30_TECHNICAL_ASSESSMENT.md': ['外部地下水进入土壤控制体', '土壤水向地下水补给', '计入 \\(D\\)，不是 \\(G_{\\mathrm{in}}\\)'],
    'README.md': ['外部地下水进入土壤控制体', '土壤水向地下水补给', '土壤水向地下水补给计入 \\(D\\)、不是 \\(G_{\\mathrm{in}}\\)'],
    'STAGE30_REFERENCES.md': ['外部地下水进入土壤控制体的输入', '土壤水向地下水补给计入 \\(D\\)'],
    'evidence/EVIDENCE_INDEX.md': ['TASK-10', '外部地下水进入土壤控制体的输入'],
  };
  for (const [rel, toks] of Object.entries(cross)) {
    const t = read(rel);
    for (const tok of toks) if (!t.includes(tok)) issues.push(`${rel} 缺 ${tok}`);
  }
  // 禁止方向歧义：G_in 不得被写成"地下水补给"式输入（除非在明确否定语境）
  for (const rel of ['STAGE30_RUNOFF_RESEARCH.md', 'STAGE30_REPORT.md', 'STAGE30_TECHNICAL_ASSESSMENT.md', 'README.md', 'STAGE30_REFERENCES.md', 'evidence/EVIDENCE_INDEX.md']) {
    const t = read(rel);
    for (const line of t.split('\n')) {
      if (!/G_\{\\mathrm\{in\}\}/.test(line) && !/G_in/.test(line)) continue;
      if (/地下水补给/.test(line) && !/不是|不得|不再使用|计入 \\(D\\)|计入 D|输出|独立解释/.test(line)) {
        issues.push(`${rel}: 在 G_in 语境下仍用方向不明确的"地下水补给": ${line.slice(0, 80)}`);
      }
    }
  }
  return issues.length ? issues.join('; ') : true;
});
const passed = checks.filter((c) => c.passed).length;

// TASK-11：区分"被实际检查的内容提交"与"随后只记录本 JSON 的证据提交"。
// - checked_content_head = 运行本检查时的 HEAD，即被实际检查的内容提交（文档 + 本脚本在该提交下执行）；
// - checked_content_head_is_verified = 运行时被检查文件相对该提交无未提交修改（工作区干净），
//   表示这 20 项检查确实针对该内容提交的源文档与脚本执行；
// - 本 JSON 随后单独提交为证据提交，该提交只更新本文件，不改变被检查的源文档与脚本；
//   因此分支最新 HEAD 与本文件中的 checked_content_head 不同属正常，
//   不在本文件内自引用自身所在提交，也不为追求"与最新 HEAD 字符串相同"而制造循环提交。
const checkedFilesForVerification = [
  'README.md',
  'STAGE30_RUNOFF_RESEARCH.md',
  'STAGE30_RIVER_GEOMORPHOLOGY.md',
  'STAGE30_EROSION_MODELS.md',
  'STAGE30_TOOLS_RESEARCH.md',
  'STAGE30_3D_VISUALIZATION_DESIGN.md',
  'STAGE30_TECHNICAL_ASSESSMENT.md',
  'STAGE30_REFERENCES.md',
  'STAGE30_REPORT.md',
  'STAGE30_GAP.md',
  'evidence/EVIDENCE_INDEX.md',
  'tests/check_stage30_docs.mjs',
];
const checkedDirty = git(['status', '--porcelain', '--', ...checkedFilesForVerification.map((f) => `experiments/TerrainFoundation05/${f}`)]).trim();
const contentHeadVerified = /^[0-9a-f]{40}$/.test(actualHead) && !checkedDirty.startsWith('__ERROR__') && checkedDirty.length === 0;
const validationRecordNote =
  `本记录由 tests/check_stage30_docs.mjs 在内容提交 ${actualHead}（分支 ${actualBranch}）上运行生成：` +
  'checked_content_head 为被实际检查的内容提交（源文档与该测试脚本均在该提交下执行），' +
  `checked_content_head_is_verified=${contentHeadVerified} 表示运行时被检查文件相对该提交无未提交修改（${contentHeadVerified ? '工作区干净，检查对象与该内容提交一致' : '存在未提交修改或无法核验，检查对象不等同于该提交'}）。` +
  '本 JSON 随后作为证据单独提交：该证据提交只更新 validation/stage30_docs_check.json，不改变被检查的源文档与测试脚本，' +
  '因此分支最新 HEAD 与本文件中的 checked_content_head 不同属正常，本文件不自引用自身所在提交，也不为追求与最新 HEAD 字符串相同而制造循环提交。' +
  '自动检查不能替代人工公式审核/科学审核，不代表物理验证。';

const result = {
  stage: 'Stage 30 / ERO-02',
  task: '文档、引用结构、GAP 与保护一致性检查',
  checked_at_utc: new Date().toISOString(),
  checked_content_head: actualHead,
  checked_content_head_is_verified: contentHeadVerified,
  checked_branch: actualBranch,
  baseline: BASELINE,
  scope: 'docs-reference-gap-protection-structure-and-key-scientific-expressions-only-not-physics-validation',
  truthfulness_level: 'R0_RESEARCH',
  validation_record_note: validationRecordNote,
  scope_note: '本检查仅验证文档/引用/索引/GAP/保护结构与声明完整性，以及关键科学表述一致性（Manning n 量纲 s·m⁻¹ᐟ³、水量平衡控制体拆分与入渗抵消/速率与累计形式、G_in（外部地下水进入土壤控制体的输入）/D（离开土壤控制体的输出）方向术语、Stream Power 三定义及单位、Manning 经典关系与阻力闭合区分、OverlandFlow 研究章节、FastScape 许可分层、CAESAR-Lisflood DOI、公式与变量单位表）；不代表物理验证，不证明算法数值正确、水文/侵蚀/泥沙模型已实现或已校准，不能替代人工公式审核/科学审核。Stage 30 为研究阶段，无算法代码、无侵蚀求解器、无三维资产。',
  total: checks.length,
  passed,
  failed: checks.length - passed,
  ok: passed === checks.length,
  checks,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + '\n');
console.log(`Stage 30 docs check: ${passed}/${checks.length} PASS -> ${path.relative(REPO, OUT)}`);
for (const c of checks) {
  if (!c.passed) console.error(`FAIL ${c.id}: ${c.detail}`);
}
process.exit(result.ok ? 0 : 1);
