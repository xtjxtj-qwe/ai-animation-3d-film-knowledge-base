// ARCH-19 正式归档状态独立审计（ARCH-19-ARCHIVE-FIX-01）
// 仅检查正式归档状态与归档文档一致性；不替代模型/负向/Node/技术最终审计。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '..', '..');
const ARCHIVE_SHA = 'f89887dd3e7973a8674c49ab800c38f3645eaab0';
const TECH_BASELINE = 'a92d8893b7ba2d1ecc5dbd768df8201934851aab';
const EXPECTED_STATUS = '正式通过 / 已归档';
const EXPECTED_AUTH = 'STRUCTURE_VALIDATED';
const files = {
  report: 'experiments/ArchitectureFoundation07/STAGE22_REPORT.md',
  readme: 'experiments/ArchitectureFoundation07/README.md',
  index: '00_Overview/INDEX.md',
  roadmap: '00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md',
  changelog: '00_Overview/CHANGELOG.md',
  gaps: '00_Overview/GAPS.md',
  legacyReport: 'experiments/ArchitectureFoundation07/validation/document_consistency_report.json',
  config: 'experiments/ArchitectureFoundation07/config/floor_system.js'
};
const readRepo = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const linesOf = text => text.split(/\r?\n/);
const git = (...args) => spawnSync('git', ['-C', REPO, ...args], { encoding: 'utf8' });
const results = [];
function add(id, name, filesUsed, expected, actual, ok) {
  results.push({ id, name, files: filesUsed, expected, actual, status: ok ? 'PASS' : 'FAIL', ok: !!ok });
}

const reportText = readRepo(files.report);
const readmeText = readRepo(files.readme);
const indexText = readRepo(files.index);
const roadmapText = readRepo(files.roadmap);
const changelogText = readRepo(files.changelog);
const gapsText = readRepo(files.gaps);
const legacyReport = JSON.parse(readRepo(files.legacyReport));
const Config = require(path.join(REPO, files.config));

const headRev = git('rev-parse', 'HEAD').stdout.trim();
const branch = git('branch', '--show-current').stdout.trim();
const archiveType = git('cat-file', '-t', ARCHIVE_SHA).stdout.trim();
const archiveMsg = git('show', '-s', '--format=%s', ARCHIVE_SHA).stdout.trim();
const archiveParent = git('rev-parse', `${ARCHIVE_SHA}^`).stdout.trim();
const archiveAncestor = git('merge-base', '--is-ancestor', ARCHIVE_SHA, 'HEAD').status === 0;

function declaredStatuses(text) {
  const out = [];
  for (const line of linesOf(text)) {
    const re = /阶段状态(?:：|\s*为\s*)\*\*([^*]+?)\*\*/g;
    let m;
    while ((m = re.exec(line))) out.push({ line: line.trim().slice(0, 180), value: m[1].trim() });
  }
  return out;
}

// AC01 STAGE22_REPORT 当前状态
try {
  const decls = declaredStatuses(reportText);
  const top = linesOf(reportText).slice(0, 8).join('\n');
  const m = top.match(/阶段状态：\*\*([^*]+)\*\*/);
  const actualStatus = m ? m[1].trim() : '(未找到)';
  const badDecls = decls.filter(d => d.value !== EXPECTED_STATUS);
  add('AC01', 'STAGE22_REPORT.md 当前状态为正式通过 / 已归档', [files.report], EXPECTED_STATUS,
    `top=${actualStatus}; declarations=${decls.length}; mismatches=${badDecls.length}`, actualStatus === EXPECTED_STATUS && badDecls.length === 0);
} catch (e) { add('AC01', 'STAGE22_REPORT.md 当前状态', [files.report], EXPECTED_STATUS, String(e), false); }

// AC02 README 当前状态
try {
  const decls = declaredStatuses(readmeText);
  const top = linesOf(readmeText).slice(0, 8).join('\n');
  const m = top.match(/阶段状态：\*\*([^*]+)\*\*/);
  const actualStatus = m ? m[1].trim() : '(未找到)';
  const badDecls = decls.filter(d => d.value !== EXPECTED_STATUS);
  add('AC02', 'README.md 当前状态为正式通过 / 已归档', [files.readme], EXPECTED_STATUS,
    `top=${actualStatus}; declarations=${decls.length}; mismatches=${badDecls.length}`, actualStatus === EXPECTED_STATUS && badDecls.length === 0);
} catch (e) { add('AC02', 'README.md 当前状态', [files.readme], EXPECTED_STATUS, String(e), false); }

// AC03 报告与 README 历史状态文字仅作为历史记录
try {
  const both = [['STAGE22_REPORT.md', reportText], ['README.md', readmeText]];
  const bad = [];
  for (const [name, text] of both) {
    if (!text.includes('归档前历史状态记录（仅历史记录，非当前状态）')) bad.push(`${name}:missing-history-label`);
    if (!text.includes('归档前状态：**开发完成 / 待独立审核**')) bad.push(`${name}:missing-prearchive-status`);
    if (text.includes('当前状态：**开发完成 / 待独立审核**')) bad.push(`${name}:current-pending-phrase`);
    for (const line of linesOf(text)) {
      if (!line.includes('待独立审核')) continue;
      if (!(line.includes('归档前') && (line.includes('历史记录') || line.includes('仅历史')))) bad.push(`${name}:unmarked-pending:${line.trim().slice(0, 80)}`);
    }
  }
  add('AC03', '归档前状态文字清晰标注为历史记录，不作为当前状态', [files.report, files.readme],
    '归档前状态：**开发完成 / 待独立审核**；所有待独立审核文字均带历史标注', bad.length ? bad.join('; ') : 'history labels + prearchive wording OK', bad.length === 0);
} catch (e) { add('AC03', '历史状态文字歧义', [files.report, files.readme], 'history only', String(e), false); }

// AC04 INDEX 当前 ARCH-19 状态
try {
  const idxLines = linesOf(indexText);
  const versionLine = idxLines.find(l => l.startsWith('- 版本：')) || '';
  const mVer = versionLine.match(/\*\*ARCH-19 楼盖体系与楼板类型 ([^*]+?)\*\*/);
  const branchLine = idxLines.find(l => l.includes('当前索引维护分支') && l.includes('learning/architecture-foundation-07')) || '';
  const mBranch = branchLine.match(/\*\*ARCH-19 楼盖体系与楼板类型 ([^*，]+?)(?:，|\*\*)/);
  const sec43Line = idxLines.find(l => l.includes('learning/architecture-foundation-07') && l.includes('实验目录 `experiments/ArchitectureFoundation07/`') && l.includes('阶段状态：')) || '';
  const m43 = sec43Line.match(/阶段状态：\*\*([^*]+)\*\*/);
  const vals = [mVer && mVer[1].trim(), mBranch && mBranch[1].trim(), m43 && m43[1].trim()];
  const ok = vals.every(v => v === EXPECTED_STATUS);
  add('AC04', 'INDEX.md 当前 ARCH-19 状态为正式通过 / 已归档', [files.index], EXPECTED_STATUS,
    `version=${vals[0] || '(未找到)'}; branch=${vals[1] || '(未找到)'}; section43=${vals[2] || '(未找到)'}`, ok);
} catch (e) { add('AC04', 'INDEX ARCH-19 状态', [files.index], EXPECTED_STATUS, String(e), false); }

// AC05 INDEX 当前建筑基础体系统计 19 已归档 / 0 待审核
let indexStats = { archived: null, pending: null, notStarted: null };
try {
  const versionLine = linesOf(indexText).find(l => l.startsWith('- 版本：')) || '';
  const m = versionLine.match(/建筑基础体系\s*(\d+)\s*门中已归档\s*(\d+)\s*门、开发完成\/待独立审核\s*(\d+)\s*门、独立未开始\s*(\d+)\s*门/);
  indexStats = m ? { total: Number(m[1]), archived: Number(m[2]), pending: Number(m[3]), notStarted: Number(m[4]) } : indexStats;
  const ok = indexStats.total === 19 && indexStats.archived === 19 && indexStats.pending === 0 && indexStats.notStarted === 0;
  add('AC05', 'INDEX.md 当前建筑基础体系统计为 19 门已归档、0 门待审核', [files.index],
    'total=19 archived=19 pending=0 notStarted=0',
    `total=${indexStats.total ?? '未找到'} archived=${indexStats.archived ?? '未找到'} pending=${indexStats.pending ?? '未找到'} notStarted=${indexStats.notStarted ?? '未找到'}`, ok);
} catch (e) { add('AC05', 'INDEX 进度统计', [files.index], '19 已归档 / 0 待审核', String(e), false); }

// AC06 ROADMAP ARCH-19 与 Stage 22 当前状态
let roadmapStats = { archived: null, pending: null };
try {
  const rows = linesOf(roadmapText);
  const archRow = rows.find(l => l.startsWith('| ARCH-19 |')) || '';
  const stageRow = rows.find(l => l.startsWith('| Stage 22 | ARCH-19 |')) || '';
  const archCells = archRow.split('|').map(s => s.trim());
  const stageCells = stageRow.split('|').map(s => s.trim());
  const archStatus = archCells[6] || '';
  const stageStatus = stageCells[4] || '';
  const okArch = archStatus.startsWith('✅ **正式通过 / 已归档**') && !archStatus.startsWith('⏳');
  const okStage = stageStatus.startsWith('**正式通过 / 已归档**') && !stageStatus.includes('未正式审核');
  add('AC06', 'ROADMAP 中 ARCH-19 与 Stage 22 当前状态为正式通过 / 已归档', [files.roadmap],
    'ARCH-19=✅ **正式通过 / 已归档**; Stage 22=**正式通过 / 已归档**',
    `ARCH-19=${archStatus.slice(0, 38) || '(未找到)'}; Stage22=${stageStatus.slice(0, 38) || '(未找到)'}`, okArch && okStage);
} catch (e) { add('AC06', 'ROADMAP 当前状态', [files.roadmap], EXPECTED_STATUS, String(e), false); }

// AC07 ROADMAP 进度统计与 INDEX 一致
try {
  const archRow = linesOf(roadmapText).find(l => l.startsWith('| ARCH | 19（16 原定 + 3 追加）')) || '';
  const cells = archRow.split('|').map(s => s.trim());
  const archivedCell = cells[3] || '';
  const notStartedCell = cells[5] || '';
  const archivedPart = archivedCell.split('归档前历史口径')[0];
  const ma = archivedPart.match(/^(\d+)\s*已归档/);
  const mp = archivedPart.match(/待独立审核\s*(\d+)\s*门/);
  roadmapStats = { archived: ma ? Number(ma[1]) : null, pending: mp ? Number(mp[1]) : 0 };
  const notStartedOk = notStartedCell.startsWith('0 独立未开始');
  const ok = roadmapStats.archived === indexStats.archived && roadmapStats.pending === indexStats.pending && notStartedOk;
  add('AC07', 'ROADMAP 建筑基础体系进度统计与 INDEX 一致', [files.roadmap, files.index],
    `INDEX archived=${indexStats.archived} pending=${indexStats.pending}; ROADMAP -> archived=${indexStats.archived} pending=${indexStats.pending} notStarted=0`,
    `ROADMAP archived=${roadmapStats.archived ?? '未找到'} pending=${roadmapStats.pending ?? '未找到'} notStartedCell=${notStartedCell.slice(0, 24)}`, ok);
} catch (e) { add('AC07', 'ROADMAP 进度统计一致性', [files.roadmap, files.index], '与 INDEX 一致', String(e), false); }

// AC08 CHANGELOG 正式归档提交 SHA 与实际提交一致
let changelogSha = null;
try {
  const blocks = changelogText.split(/\n---\n/);
  const archiveBlock = blocks.find(b => b.includes('ARCH-19-ARCHIVE-01') && b.includes('正式归档提交')) || '';
  const m = archiveBlock.match(/正式归档提交[^\n]{0,160}?([0-9a-f]{40})/);
  changelogSha = m ? m[1] : null;
  const ok = changelogSha === ARCHIVE_SHA && archiveType === 'commit' && archiveMsg.includes('ARCH-19-ARCHIVE-01') &&
    archiveParent === TECH_BASELINE && archiveAncestor;
  add('AC08', 'CHANGELOG 正式归档提交 SHA 与实际提交一致', [files.changelog],
    `${ARCHIVE_SHA} (git commit, parent=${TECH_BASELINE}, ancestor of HEAD)`,
    `changelog=${changelogSha || '未找到'}; type=${archiveType}; parent=${archiveParent}; ancestor=${archiveAncestor}; msg=${archiveMsg}`, ok);
} catch (e) { add('AC08', 'CHANGELOG 归档提交 SHA', [files.changelog], ARCHIVE_SHA, String(e), false); }

// AC09 五份归档文档 ARCH-19 正式归档提交 SHA 一致且等于指定 SHA
try {
  const indexLines = linesOf(indexText);
  const sec43Idx = indexLines.findIndex(l => l.startsWith('## 43.'));
  const indexScope = indexLines.slice(0, 12).concat(indexLines.slice(sec43Idx)).join('\n');
  const clArchiveBlock = changelogText.split(/\n---\n/).find(b => b.includes('ARCH-19-ARCHIVE-01') && b.includes('正式归档提交')) || '';
  const roadmapScope = linesOf(roadmapText).filter(l => l.includes('ARCH-19') && l.includes('正式归档提交')).join('\n');
  const docs = [['STAGE22_REPORT.md', reportText], ['README.md', readmeText], ['INDEX.md', indexScope], ['ROADMAP', roadmapScope], ['CHANGELOG.md', clArchiveBlock]];
  const bad = [];
  const summary = [];
  for (const [name, text] of docs) {
    const re = /正式归档提交[^\n]{0,160}?([0-9a-f]{40})/g;
    const found = [];
    let m;
    while ((m = re.exec(text))) found.push(m[1]);
    summary.push(`${name}:${found.length}`);
    if (!found.length) bad.push(`${name}:missing`);
    const wrong = found.filter(s => s !== ARCHIVE_SHA);
    if (wrong.length) bad.push(`${name}:wrong=${[...new Set(wrong)].join(',')}`);
  }
  add('AC09', '五份归档文档正式归档提交 SHA 一致且为 f89887d...', Object.values(files).slice(0, 5),
    `${ARCHIVE_SHA}; all 5 docs consistent`, bad.length ? bad.join('; ') : `all consistent (${summary.join(', ')})`, bad.length === 0);
} catch (e) { add('AC09', '五份文档归档 SHA 一致', Object.values(files).slice(0, 5), ARCHIVE_SHA, String(e), false); }

// AC10 无“ARCH-19 当前状态仍为待独立审核”矛盾记录
try {
  const bad = [];
  if (/当前状态[：:]\s*\*{0,2}开发完成\s*\/\s*待独立审核/.test(reportText + '\n' + readmeText)) bad.push('report/readme current pending');
  if (changelogSha !== ARCHIVE_SHA) bad.push('changelog archive sha');
  const clTop = changelogText.split(/\n---\n/).find(b => b.includes('ARCH-19-ARCHIVE-01')) || '';
  for (const line of linesOf(clTop)) {
    if (!line.includes('待独立审核')) continue;
    if (!(line.includes('归档前') || line.includes('历史状态') || line.includes('状态由'))) bad.push(`changelog current pending:${line.trim().slice(0, 60)}`);
  }
  const archRow = linesOf(roadmapText).find(l => l.startsWith('| ARCH-19 |')) || '';
  if (/⏳\s*\*\*开发完成 \/ 待独立审核/.test(archRow)) bad.push('roadmap ARCH-19 current pending');
  const stageRow = linesOf(roadmapText).find(l => l.startsWith('| Stage 22 | ARCH-19 |')) || '';
  if (/\| \*\*开发完成 \/ 待独立审核\*\*/.test(stageRow)) bad.push('roadmap Stage22 current pending');
  const idxVersion = linesOf(indexText).find(l => l.startsWith('- 版本：')) || '';
  if (/ARCH-19 楼盖体系与楼板类型 开发完成 \/ 待独立审核/.test(idxVersion)) bad.push('INDEX current pending');
  add('AC10', '当前状态声明中不存在 ARCH-19 仍为待独立审核的矛盾记录', [files.report, files.readme, files.index, files.roadmap, files.changelog],
    '当前声明均为正式通过 / 已归档；待独立审核仅存在于历史记录', bad.length ? bad.join('; ') : 'no contradictory current pending status', bad.length === 0);
} catch (e) { add('AC10', '无当前待审核矛盾记录', Object.values(files).slice(0, 5), 'no current pending', String(e), false); }

// AC11 GAP-123～148 全部 OPEN
try {
  const missing = [];
  for (let n = 123; n <= 148; n++) if (!new RegExp(`^\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`, 'm').test(gapsText)) missing.push(n);
  add('AC11', 'GAP-123～148 全部保持 OPEN', [files.gaps], '26/26 OPEN', `OPEN=${26 - missing.length}/26; missing=${missing.join(',') || 'none'}`, missing.length === 0);
} catch (e) { add('AC11', 'GAP-123～148 状态', [files.gaps], '26/26 OPEN', String(e), false); }

// AC12 GAP-149～156 全部 OPEN
try {
  const missing = [];
  for (let n = 149; n <= 156; n++) if (!new RegExp(`^\\| GAP-${n} \\|[^\\n]*\\| OPEN \\|`, 'm').test(gapsText)) missing.push(n);
  add('AC12', 'GAP-149～156 全部保持 OPEN', [files.gaps], '8/8 OPEN', `OPEN=${8 - missing.length}/8; missing=${missing.join(',') || 'none'}`, missing.length === 0);
} catch (e) { add('AC12', 'GAP-149～156 状态', [files.gaps], '8/8 OPEN', String(e), false); }

// AC13 真实性等级仍为 STRUCTURE_VALIDATED
try {
  const docs = [['STAGE22_REPORT.md', reportText], ['README.md', readmeText], ['INDEX.md', indexText], ['ROADMAP', roadmapText], ['CHANGELOG.md', changelogText]];
  const bad = [];
  for (const [name, text] of docs) {
    if (!text.includes(EXPECTED_AUTH)) bad.push(`${name}:missing`);
    if (/真实性等级[：:\s*]+\*{0,2}(PHYSICS_VALIDATED|ENGINEERING_VALIDATED)/.test(text)) bad.push(`${name}:upgraded`);
  }
  const ceiling = Config && Config.meta && Config.meta.grading_ceiling;
  if (ceiling !== EXPECTED_AUTH) bad.push(`config ceiling=${ceiling}`);
  if (!Config || !Config.meta || Config.meta.teaching_only !== true) bad.push('config teaching_only!=true');
  add('AC13', '真实性等级保持 STRUCTURE_VALIDATED 且未提升', [files.report, files.readme, files.index, files.roadmap, files.changelog, files.config],
    `${EXPECTED_AUTH}; config ceiling=${EXPECTED_AUTH}; teaching_only=true`,
    `config ceiling=${ceiling}; docs_ok=${bad.length === 0}`, bad.length === 0);
} catch (e) { add('AC13', '真实性等级', [files.config], EXPECTED_AUTH, String(e), false); }

// AC14 旧 8/8 文档一致性报告已明确标注为归档前口径
try {
  const legacyPassed = legacyReport.passed === 8 && legacyReport.total === 8 && legacyReport.ok === true;
  const noteInReport = reportText.includes('仅作为归档前历史检查证据保留，不再作为归档后状态一致性的独立证据') &&
    reportText.includes('归档后正式归档状态一致性以独立归档状态审计 `validation/archive_consistency_report.json` 与 `logs/archive_consistency.log` 为准');
  add('AC14', '旧文档一致性报告 8/8 保留并明确标注为归档前检查口径', [files.legacyReport, files.report],
    'legacy report 8/8 preserved + pre-archive caliber note in STAGE22_REPORT.md',
    `legacy=${legacyReport.passed}/${legacyReport.total} ok=${legacyReport.ok} generated_at=${legacyReport.generated_at}; note=${noteInReport}`,
    legacyPassed && noteInReport);
} catch (e) { add('AC14', '旧报告口径标注', [files.legacyReport, files.report], 'pre-archive caliber marked', String(e), false); }

const passed = results.filter(r => r.ok).length;
const failed = results.length - passed;
const now = new Date().toISOString();
const legacyNote = `validation/document_consistency_report.json (${legacyReport.passed}/${legacyReport.total} ok=${legacyReport.ok}, generated_at=${legacyReport.generated_at}) 是 ARCH-19 正式归档前检查口径，仅作归档前历史技术证据保留，不是归档后状态一致性的独立证据；归档后状态一致性以本报告 validation/archive_consistency_report.json 与 logs/archive_consistency.log 为准。`;
const report = {
  stage: 'ARCH-19',
  check: 'ARCH-19-ARCHIVE-FIX-01',
  generated_by: 'validation/check_archive_consistency.mjs',
  generated_at: now,
  branch,
  head: headRev,
  archive_commit: ARCHIVE_SHA,
  technical_baseline: TECH_BASELINE,
  legacy_document_consistency_note: legacyNote,
  checks: results,
  passed,
  failed,
  total: results.length,
  ok: failed === 0
};
fs.writeFileSync(path.join(__dirname, 'archive_consistency_report.json'), JSON.stringify(report, null, 2) + '\n');
const logFile = path.join(EXP, 'logs', 'archive_consistency.log');
fs.mkdirSync(path.dirname(logFile), { recursive: true });
const logLines = results.map(r => `[${now}] ${r.status} ${r.id} ${r.name} :: expected=${r.expected} :: actual=${r.actual} :: files=${r.files.join(',')}`);
logLines.push(`[${now}] NOTE ${legacyNote}`);
logLines.push(`[${now}] ARCHIVE CONSISTENCY ${passed}/${results.length} ok=${report.ok}`);
fs.appendFileSync(logFile, logLines.join('\n') + '\n');
for (const r of results) console.log(`${r.status} ${r.id} ${r.name} :: ${r.actual}`);
console.log(`ARCHIVE CONSISTENCY ${passed}/${results.length} ok=${report.ok}`);
if (!report.ok) process.exitCode = 1;