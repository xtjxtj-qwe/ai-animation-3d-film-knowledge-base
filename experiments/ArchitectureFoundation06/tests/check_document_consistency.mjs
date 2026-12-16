// ARCH-18 文档层一致性检查（归档口径）：八课 + 5 知识 + GAP-123～148 + 归档状态 + ARCH-01～17 保护 + 真实性等级。
// ARCH-18-ARCHIVE-01：阶段状态正式变为“正式通过 / 已归档”，DC04/DC06 同步为归档断言；其余检查保持并强化。
// 产出 validation/document_consistency_report.json 与 logs/document_consistency.log。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '..', '..');
const BASELINE = '9ccf9913a5dfb7392163021ae8d7b98aa0426702';
const readExp = f => fs.readFileSync(path.join(EXP, f), 'utf8');
const readRepo = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const existsExp = f => fs.existsSync(path.join(EXP, f));
const results = [];
const check = (id, desc, ok, detail = '') => {
  results.push({ id, desc, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc}${detail ? ' — ' + detail : ''}`);
};

/* DC01 八课齐全 */
const lessonFiles = fs.existsSync(path.join(EXP, 'lessons'))
  ? fs.readdirSync(path.join(EXP, 'lessons')).filter(f => /^ARCH-18-\d{2}-.*\.md$/.test(f)).sort() : [];
const lessonBad = lessonFiles.filter(f => fs.statSync(path.join(EXP, 'lessons', f)).size < 500);
check('DC01', '八课 ARCH-18-01～08 全部存在且内容非空',
  lessonFiles.length === 8 && lessonBad.length === 0,
  `lessons=${lessonFiles.length} bad=${lessonBad.join(',') || 'none'}`);

/* DC02 术语表 + 五类知识文档 */
const glossary = existsExp('lessons/GLOSSARY.md') && fs.statSync(path.join(EXP, 'lessons', 'GLOSSARY.md')).size >= 300;
const knowledgeFiles = fs.existsSync(path.join(EXP, 'knowledge'))
  ? fs.readdirSync(path.join(EXP, 'knowledge')).filter(f => /^KNOWLEDGE_.*\.md$/.test(f)).sort() : [];
const knowledgeBad = knowledgeFiles.filter(f => fs.statSync(path.join(EXP, 'knowledge', f)).size < 500);
check('DC02', '术语表 + 5 类正式知识文档存在且内容非空',
  glossary && knowledgeFiles.length >= 5 && knowledgeBad.length === 0,
  `glossary=${glossary} knowledge=${knowledgeFiles.length} bad=${knowledgeBad.join(',') || 'none'}`);

/* DC03 GAP 提案存在，编号自 130 起且状态为 OPEN；ARCH-17 GAP-123～129 不动 */
const gapProposal = existsExp('knowledge/GAP_PROPOSAL.md') ? readExp('knowledge/GAP_PROPOSAL.md') : '';
const gapIds = [...new Set((gapProposal.match(/GAP-\d+/g) || []))].sort((a, b) =>
  Number(a.slice(4)) - Number(b.slice(4)));
// 提案正文会引用 GAP-123～129 作为“不得关闭”的保护对象；本阶段新编号只从 130 起统计。
const newGapIds = gapIds.filter(id => Number(id.slice(4)) >= 130);
const gapNumbers = newGapIds.map(x => Number(x.slice(4)));
const expectedNewGaps = Array.from({ length: 19 }, (_, i) => `GAP-${130 + i}`);
const gapSequential = gapNumbers.length === 19 && Math.min(...gapNumbers) === 130 &&
  Math.max(...gapNumbers) === 148 &&
  gapNumbers.every((n, i) => i === 0 || n === gapNumbers[i - 1] + 1);
const gapsText = readRepo('00_Overview/GAPS.md');
const isOpen = id => new RegExp(`\\|\\s*${id}\\s*\\|[^\\n]*\\|\\s*OPEN\\s*\\|`).test(gapsText);
const isRegistered = id => new RegExp(`\\|\\s*${id}\\s*\\|`).test(gapsText);
const gapOpenBad = expectedNewGaps.filter(id => !isOpen(id));
const unregistered = expectedNewGaps.filter(id => !isRegistered(id));
const registeredOpen = expectedNewGaps.filter(isOpen).length;
const oldProtected = [123, 124, 125, 126, 127, 128, 129];
const oldBad = oldProtected.filter(n => !isOpen(`GAP-${n}`));
check('DC03', 'GAP 提案编号 GAP-130～148 连续、全部登记 OPEN，ARCH-17 GAP-123～129 保持 OPEN',
  gapSequential && gapOpenBad.length === 0 && registeredOpen === 19 && oldBad.length === 0,
  `ids=${newGapIds.join(',')} OPEN=${registeredOpen}/19 状态异常=${gapOpenBad.join(',') || 'none'} 待登记=${unregistered.join(',') || 'none'} 旧GAP异常=${oldBad.join(',') || 'none'}`);

/* DC04 总览状态：ARCH-18 为正式通过 / 已归档（2026-12-16），ARCH-19 完整必修定义保留且仍未开始 */
const road = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
const line18 = road.split('\n').find(l => /^\|\s*ARCH-18\b/.test(l)) || '';
const line19 = road.split('\n').find(l => /^\|\s*ARCH-19\b/.test(l)) || '';
const arch18Archived = /^\|\s*ARCH-18\b/.test(line18) &&
  /正式通过\s*\/\s*已归档/.test(line18) && /2026-12-16/.test(line18) &&
  /ea393ed10b0dbe970797fbdfd03808f5c65f7442/.test(line18) &&
  /GAP-123～148[^\n]*OPEN/.test(line18) && /STRUCTURE_VALIDATED/.test(line18) &&
  /cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1/.test(line18);
const arch19Intact = /^\|\s*ARCH-19\b/.test(line19) && /楼盖体系与楼板类型/.test(line19) &&
  /单向板\/双向板判别/.test(line19) && /次梁与井字梁/.test(line19) && /无梁楼盖/.test(line19) &&
  /压型钢板组合楼板/.test(line19) && /板厚与跨度的量级关系/.test(line19) && /未开始/.test(line19);
check('DC04', '总览中 ARCH-18 为正式通过 / 已归档（含审核日期/技术审核 HEAD/GAP/真实性），ARCH-19 完整必修定义保留且仍未开始',
  arch18Archived && arch19Intact,
  `ARCH-18=${arch18Archived ? '已归档字段齐全' : '状态/证据字段异常'}；ARCH-19=${arch19Intact ? '完整定义/未开始' : '定义或状态异常'}`);

/* DC05 ARCH-01～17 保护：相对基线零变更，且 ARCH-17 状态仍为正式通过/已归档 */
let changedArch = '';
try {
  changedArch = execFileSync('git', ['diff', '--name-only', BASELINE, '--',
    'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02',
    'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04',
    'experiments/ArchitectureFoundation05'],
    { cwd: REPO, encoding: 'utf8' }).trim();
} catch (e) { changedArch = 'GIT_ERROR:' + String(e.message || e).slice(0, 100); }
const line17 = road.split('\n').find(l => /^\|\s*ARCH-17\b/.test(l)) || '';
const arch17Protected = changedArch === '' && /正式通过\s*\/\s*已归档/.test(line17);
check('DC05', 'ARCH-01～17 相对基线未修改且 ARCH-17 仍为正式通过/已归档', arch17Protected,
  `baseline=${BASELINE.slice(0, 7)} changed=${changedArch || 'none'} ARCH17状态=${/正式通过\s*\/\s*已归档/.test(line17)}`);

/* DC06 归档状态文档同步：README、STAGE18_REPORT、INDEX §42 当前状态一致为“正式通过 / 已归档”，
   归档记录字段齐全，历史待审核表述仅允许作为归档前历史出现；config 技术配置保持归档前冻结未改动。 */
const readmeText = readExp('README.md');
const stageText = readExp('STAGE18_REPORT.md');
const indexText = readRepo('00_Overview/INDEX.md');
const sec42 = indexText.slice(indexText.indexOf('## 42.'));
const archiveDocsOk =
  /阶段状态：\*\*正式通过 \/ 已归档\*\*/.test(readmeText) &&
  /阶段状态：\*\*正式通过 \/ 已归档\*\*/.test(stageText) &&
  /当前状态：\*\*正式通过 \/ 已归档\*\*/.test(sec42) &&
  /建筑基础体系[^\n]*已完成并归档 18 门[^\n]*未完成 1 门[^\n]*ARCH-19/.test(indexText);
const reportArchiveOk =
  /## 16\. ARCH-18-ARCHIVE-01 正式归档记录/.test(stageText) &&
  /正式审核通过日期[^\n]*2026-12-16/.test(stageText) &&
  /技术审核基线 HEAD[^\n]*ea393ed10b0dbe970797fbdfd03808f5c65f7442/.test(stageText) &&
  /64e9277d478a1a0cd9969d5d9283e571d2a59802/.test(stageText) &&
  /5312c5660e99a9365a25e7458a92286ac9a7736a/.test(stageText) &&
  /本次正式归档提交[^\n]*`(?:[0-9a-f]{40}|__ARCHIVE_COMMIT_SHA__)`/.test(stageText) &&
  /cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1/.test(stageText) &&
  /GAP-123～148 全部保持 OPEN/.test(stageText) &&
  /STRUCTURE_VALIDATED/.test(stageText);
const historicMark = /归档前|历史|原|曾|FIX-0|§15|§12|§16|此前|旧|对照|保留|当时/;
const currentPendingBad = [];
for (const [name, text] of [['README.md', readmeText], ['STAGE18_REPORT.md', stageText], ['INDEX.md §42', sec42]]) {
  for (const line of text.split('\n')) {
    if (/开发完成\s*\/\s*待独立审核/.test(line) && !historicMark.test(line)) {
      currentPendingBad.push(`${name}: ${line.trim().slice(0, 90)}`);
    }
  }
}
const cfg = require(path.join(EXP, 'config/basement.js'));
const cfgFrozenOk = cfg.meta.status === '开发完成 / 待独立审核' &&
  cfg.meta.grading_ceiling === 'STRUCTURE_VALIDATED' && cfg.meta.schema === 'arch18-full-v1';
check('DC06', '归档状态文档一致（正式通过/已归档）且归档记录字段齐全，历史表述已标注，技术配置冻结未改',
  archiveDocsOk && reportArchiveOk && currentPendingBad.length === 0 && cfgFrozenOk,
  `docs=${archiveDocsOk ? '四文档一致' : '状态不一致'} report§16=${reportArchiveOk ? '字段齐全' : '缺字段'} 未标注待审核行=${currentPendingBad.length ? currentPendingBad.slice(0, 3).join(' | ') : 'none'} config.status=${cfg.meta.status}（归档前冻结）`);

/* DC07 真实性等级：STRUCTURE_VALIDATED，未越级 */
const valDoc = existsExp('knowledge/KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md')
  ? readExp('knowledge/KNOWLEDGE_VALIDATION_AND_COMMON_ERRORS.md') : '';
const readme = existsExp('README.md') ? readExp('README.md') : '';
const gradeOk = cfg.meta.grading_ceiling === 'STRUCTURE_VALIDATED' &&
  cfg.meta.schema === 'arch18-full-v1' &&
  readme.includes('STRUCTURE_VALIDATED') &&
  valDoc.includes('STRUCTURE_VALIDATED') &&
  !/等级[：:]\s*(PHYSICS|ENGINEERING)_VALIDATED/.test(readme);
check('DC07', '真实性等级保持 STRUCTURE_VALIDATED，未越级', gradeOk,
  `grading=${cfg.meta.grading_ceiling} schema=${cfg.meta.schema}`);

/* DC08 教学边界声明完整 */
const assumptionsOk = cfg.assumptions && Object.keys(cfg.assumptions).length >= 4 &&
  /教学/.test(cfg.meta.assumptions_disclaimer || '') &&
  /STRUCTURE_VALIDATED/.test((cfg.assumptions.grading || ''));
check('DC08', '参数源含教学假设与真实性边界声明', Boolean(assumptionsOk),
  `assumptions=${Object.keys(cfg.assumptions || {}).length}`);

const ok = results.every(r => r.ok);
const out = {
  generated_by: 'tests/check_document_consistency.mjs',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18',
  authority: 'experiments/ArchitectureFoundation06/config/basement.js',
  ok, total: results.length, passed: results.filter(r => r.ok).length,
  gap_ids: gapIds, lesson_files: lessonFiles, knowledge_files: knowledgeFiles,
  results
};
fs.mkdirSync(path.join(EXP, 'validation'), { recursive: true });
fs.writeFileSync(path.join(EXP, 'validation', 'document_consistency_report.json'), JSON.stringify(out, null, 2) + '\n');
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP, 'logs', 'document_consistency.log'),
  `[${new Date().toISOString()}] ${out.passed}/${out.total} ok=${ok}\n`);
console.log(`DOCUMENT CONSISTENCY ${out.passed}/${out.total} ok=${ok}`);
process.exit(ok ? 0 : 1);
