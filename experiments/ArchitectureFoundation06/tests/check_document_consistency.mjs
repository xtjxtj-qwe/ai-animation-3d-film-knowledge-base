// ARCH-18 文档层一致性检查：八课 + 5 知识 + GAP + 总览状态 + ARCH-17 保护 + 真实性等级。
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
const gapSequential = gapNumbers.length >= 9 && Math.min(...gapNumbers) === 130 &&
  gapNumbers.every((n, i) => i === 0 || n === gapNumbers[i - 1] + 1);
const gapsText = readRepo('00_Overview/GAPS.md');
const isOpen = id => new RegExp(`\\|\\s*${id}\\s*\\|[^\\n]*\\|\\s*OPEN\\s*\\|`).test(gapsText);
const isRegistered = id => new RegExp(`\\|\\s*${id}\\s*\\|`).test(gapsText);
const gapOpenBad = newGapIds.filter(id => isRegistered(id) && !isOpen(id));
const unregistered = newGapIds.filter(id => !isRegistered(id));
const registeredOpen = newGapIds.filter(isOpen).length;
const oldProtected = [123, 124, 125, 126, 127, 128, 129];
const oldBad = oldProtected.filter(n => !isOpen(`GAP-${n}`));
check('DC03', 'GAP 提案编号自 130 连续、已登记项均 OPEN，ARCH-17 GAP-123～129 保持 OPEN',
  gapSequential && gapOpenBad.length === 0 && registeredOpen >= 9 && oldBad.length === 0,
  `ids=${newGapIds.join(',')} OPEN=${registeredOpen} 状态异常=${gapOpenBad.join(',') || 'none'} 待登记=${unregistered.join(',') || 'none'} 旧GAP异常=${oldBad.join(',') || 'none'}`);

/* DC04 总览状态：ARCH-18 为开发完成 / 待独立审核，且未声称正式通过/归档 */
const road = readRepo('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
const line18 = road.split('\n').find(l => /^\|\s*ARCH-18\b/.test(l)) || '';
// “由原“未开始”转入”仅为归档前历史说明；当前状态由“开发完成 / 待独立审核”与图标 🔄 表示。
const statusOk = /^\|\s*ARCH-18\b/.test(line18) && /开发完成\s*\/\s*待独立审核/.test(line18) &&
  !/⏳\s*未开始/.test(line18) && !/正式通过\s*\/\s*已归档/.test(line18);
check('DC04', '总览中 ARCH-18 状态为“开发完成 / 待独立审核”，未越级', statusOk,
  statusOk ? 'ARCH-18 行状态正确' : (line18.slice(0, 160) || '缺 ARCH-18 定义行'));

/* DC05 ARCH-17 保护：历史归档代码未改动，且其状态仍为正式通过/已归档 */
let changedArch = '';
try {
  changedArch = execFileSync('git', ['diff', '--name-only', '--',
    'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02',
    'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04',
    'experiments/ArchitectureFoundation05'],
    { cwd: REPO, encoding: 'utf8' }).trim();
} catch (e) { changedArch = 'GIT_ERROR:' + String(e.message || e).slice(0, 100); }
const line17 = road.split('\n').find(l => /^\|\s*ARCH-17\b/.test(l)) || '';
const arch17Protected = changedArch === '' && /正式通过\s*\/\s*已归档/.test(line17);
check('DC05', 'ARCH-01～17 历史归档未修改且 ARCH-17 仍为正式通过/已归档', arch17Protected,
  `changed=${changedArch || 'none'} ARCH17状态=${/正式通过\s*\/\s*已归档/.test(line17)}`);

/* DC06 当前状态禁止出现“正式通过/已归档”（历史标注与否定表述除外） */
const statusDocs = ['README.md', 'CONVENTIONS.md'];
const stageReport = path.join(EXP, 'STAGE18_REPORT.md');
if (fs.existsSync(stageReport)) statusDocs.push('STAGE18_REPORT.md');
const forbidden = /正式通过|已归档/;
const historic = /历史|旧|曾|修正前|对照|ARCH-17|未|不|非|禁|保留|迁移/;
const statusBad = [];
for (const f of statusDocs) {
  for (const line of readExp(f).split('\n')) {
    if (forbidden.test(line) && !historic.test(line)) statusBad.push(`${f}: ${line.trim().slice(0, 90)}`);
  }
}
const cfg = require(path.join(EXP, 'config/basement.js'));
const cfgStatusOk = cfg.meta.status === '开发完成 / 待独立审核';
check('DC06', '本阶段状态为“开发完成 / 待独立审核”，无“正式通过/已归档”当前声明',
  cfgStatusOk && statusBad.length === 0,
  `config.status=${cfg.meta.status} 违规行=${statusBad.length ? statusBad.slice(0, 3).join(' | ') : 'none'}`);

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
