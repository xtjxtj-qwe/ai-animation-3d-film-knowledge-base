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

check('D-04', '参考文献编号完整定义且均被正文引用（R-30-01..17 / O-30-01..09 / S-30-01..02）', () => {
  const refs = read('STAGE30_REFERENCES.md');
  const issues = [];
  for (let i = 1; i <= 17; i++) {
    const id = `R-30-${String(i).padStart(2, '0')}`;
    if (!refs.includes(id)) issues.push(`refs 缺 ${id}`);
  }
  for (let i = 1; i <= 9; i++) {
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
    ...Array.from({ length: 17 }, (_, i) => `R-30-${String(i + 1).padStart(2, '0')}`),
    ...Array.from({ length: 9 }, (_, i) => `O-30-${String(i + 1).padStart(2, '0')}`),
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

const passed = checks.filter((c) => c.passed).length;
const result = {
  stage: 'Stage 30 / ERO-02',
  task: '文档、引用结构、GAP 与保护一致性检查',
  checked_at_utc: new Date().toISOString(),
  checked_head: actualHead,
  checked_head_is_actual_head: true,
  checked_branch: actualBranch,
  baseline: BASELINE,
  scope: 'docs-reference-gap-protection-structure-only-not-physics-validation',
  truthfulness_level: 'R0_RESEARCH',
  scope_note: '本检查仅验证文档/引用/索引/GAP/保护结构与声明完整性；不代表物理验证，不证明算法数值正确、水文/侵蚀/泥沙模型已实现或已校准。Stage 30 为研究阶段，无算法代码、无侵蚀求解器、无三维资产。',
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
