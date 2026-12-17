// Stage 28 文档/范围/GAP/保护一致性检查（不是技术模拟测试）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const BASE = '4de651edad276a6929c2a1520d9ae227efaaef53';
const MAIN_SHA = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const BRANCH = 'learning/terrain-foundation-03';
const STATUS = '研究/课程设计完成（第一阶段），未编写核心代码，未正式归档，等待独立审核';
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = rel => fs.existsSync(path.join(ROOT, rel)) && fs.statSync(path.join(ROOT, rel)).isFile();
const git = args => { try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return 'git_error:' + e.message; } };
const checks = [];
const add = (id, desc, ok, detail) => checks.push({ id, desc, pass: !!ok, status: ok ? 'PASS' : 'FAIL', detail });
const R = rel => path.join('experiments/TerrainFoundation03', rel);
const T = {
  readme: read(R('README.md')),
  research: read(R('STAGE28_RESEARCH.md')),
  tools: read(R('STAGE28_TOOLS.md')),
  algo: read(R('STAGE28_ALGORITHMS.md')),
  refs: read(R('STAGE28_REFERENCES.md')),
  curr: read(R('STAGE28_CURRICULUM.md')),
  gap: read(R('GAPS/STAGE28_GAP.md')),
  gapRootDoc: read(R('STAGE28_GAP.md')),
  roadmap: read(R('STAGE28_ROADMAP.md')),
  total: read(R('TERRAIN_TOTAL_INDEX.md')),
  conv: read(R('CONVENTIONS.md')),
  evidence: read(R('evidence/EVIDENCE_INDEX.md')),
  rootReadme: read('README.md'),
  index: read('00_Overview/INDEX.md'),
  roadmapRoot: read('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md'),
  changelog: read('00_Overview/CHANGELOG.md'),
  gapsRoot: read('00_Overview/GAPS.md'),
};

// C-01 必需交付文件齐全
const required = ['README.md', 'CONVENTIONS.md', 'TERRAIN_TOTAL_INDEX.md', 'STAGE28_RESEARCH.md', 'STAGE28_TOOLS.md', 'STAGE28_ALGORITHMS.md', 'STAGE28_REFERENCES.md', 'STAGE28_CURRICULUM.md', 'STAGE28_GAP.md', 'STAGE28_ROADMAP.md', 'GAPS/STAGE28_GAP.md', 'evidence/EVIDENCE_INDEX.md', 'tests/check_stage28_docs.mjs'];
const missing = required.filter(f => !exists(R(f)));
add('C-01', 'Stage 28 必需研究/课程/索引/GAP/检查文件齐全', missing.length === 0, `required=${required.length} missing=${missing.join(',') || 'none'}`);

// C-02 阶段状态/分支/基线/真实性
const metaOk = T.readme.includes(STATUS) && T.conv.includes('研究/课程设计完成（第一阶段），未编写核心代码，未正式归档，等待独立审核') && T.readme.includes(BRANCH) && T.readme.includes(BASE) && T.readme.includes('R0_RESEARCH') && T.research.includes('R0_RESEARCH') && T.gap.includes('R0_RESEARCH');
add('C-02', '阶段状态为研究/课程设计完成（未写核心代码、未正式归档、等待独立审核），分支/基线/R0_RESEARCH 明确', metaOk, `status=${T.readme.includes(STATUS)} branch=${T.readme.includes(BRANCH)} base=${T.readme.includes(BASE)} r0=${T.research.includes('R0_RESEARCH') && T.gap.includes('R0_RESEARCH')}`);

// C-03 六大模块 A-F 要素
const moduleTerms = ['模块 A', '模块 B', '模块 C', '模块 D', '模块 E', '模块 F', '物理风化', '化学风化', '侵蚀', '搬运', '沉积', '物质守恒', '高度场', '降雨', '汇流', '下切', '侧向侵蚀', '冲积扇', '河漫滩', '三角洲', 'Hydraulic Erosion', '崩塌', '滑坡', '泥石流', '堆积体', '坡脚', '风蚀', '沙丘', '沙丘迁移', '冰川', '刨蚀', '磨蚀', '冰碛', '海岸', '岸线', '水流路径', '流速', '剖面', '摄影机'];
const missMod = moduleTerms.filter(t => !T.research.includes(t));
add('C-03', '研究总报告覆盖六大知识模块 A～F 及要求的关键概念/算法/三维表现要素', missMod.length === 0, `terms=${moduleTerms.length} missing=${missMod.join(',') || 'none'}`);

// C-04 工具数量与 10 项调查字段
const toolNames = ['Blender', 'Houdini HeightField', 'Gaea', 'World Machine', 'Landlab', 'Fastscape', 'Badlands', 'Three.js', 'BlenderGIS', 'WhiteboxTools', 'RichDEM', 'AeoLiS', 'iSOSIA', 'GOSPL'];
const missTools = toolNames.filter(t => !T.tools.includes(t));
const toolFields = ['官方网站 / GitHub', '开源与许可证', '最近维护', '核心算法/技术路线', '真实地形数据', '动态模拟', '导出', '集成', '学习库价值', '建议'];
const missToolFields = toolFields.filter(f => !T.tools.includes(f));
add('C-04', '工具调研覆盖 8 个必查方向 + 6 个补充项目，并包含官方/GitHub、许可证、维护、算法、DEM、动态、导出、Blender/Three/Remotion 集成、价值与建议字段', missTools.length === 0 && missToolFields.length === 0, `tools=${toolNames.length} missingTools=${missTools.join(',') || 'none'} missingFields=${missToolFields.join(',') || 'none'}`);

// C-05 关键许可证与链接核验记录
const licenseTerms = ['GPL', 'Houdini', '商业闭源', 'QuadSpinner', 'World Machine', 'MIT', 'BSD-3-Clause', 'GPL-3.0', 'LGPL-3.0', 'AeoLiS', 'iSOSIA', '2026-12-17', 'https://github.com/landlab/landlab', 'https://github.com/fastscape-lem/fastscape', 'https://github.com/badlands-model/badlands', 'https://github.com/mrdoob/three.js', 'https://www.sidefx.com/docs/houdini/heightfields/index.html', 'https://www.world-machine.com/', 'https://quadspinner.com/gaea', 'https://www.blender.org/'];
const missLic = licenseTerms.filter(t => !T.tools.includes(t) && !T.evidence.includes(t));
add('C-05', '工具许可证/官方链接/GitHub 链接与 2026-12-17 核验记录存在', missLic.length === 0, `missing=${missLic.join(',') || 'none'}`);

// C-06 七种算法 + 补充算法与统一字段
const algoNames = ['Hydraulic Erosion', 'Thermal Erosion', 'Stream Power Law', 'Sediment Transport', 'Aeolian Erosion', 'Slope Failure', 'Glacial Erosion'];
const missAlgo = algoNames.filter(a => !T.algo.includes(a));
const algoFields = ['物理原理', '数学模型', '输入参数', '输出结果', '适用范围', '计算成本', '主要缺陷', '动画表现能力', '与其他算法组合'];
const fieldCounts = Object.fromEntries(algoFields.map(f => [f, (T.algo.match(new RegExp(f, 'g')) || []).length]));
const fieldsEnough = algoFields.every(f => fieldCounts[f] >= 8);
const classification = ['物理过程模拟', '经验模型', '艺术化近似', 'Flow Routing', 'Coastal Shoreline', '不允许把视觉效果冒充真实模拟'];
const missClass = classification.filter(t => !T.algo.includes(t) && !T.research.includes(t) && !T.conv.includes(t));
add('C-06', '算法研究覆盖 7 种必需算法 + 2 个补充，逐项含物理原理/数学模型/输入/输出/适用范围/成本/缺陷/动画能力/组合，并区分物理/经验/艺术近似', missAlgo.length === 0 && fieldsEnough && missClass.length === 0, `missingAlgo=${missAlgo.join(',') || 'none'} fieldCounts=${JSON.stringify(fieldCounts)} missingClass=${missClass.join(',') || 'none'}`);

// C-07 课程体系 ERO-01～07 每门 10 项要素
const courseLabels = ['学习目标', '基础理论', '核心算法', '成熟工具及参考项目', '实践内容', 'Blender 实现方向', 'Three.js 实现方向', '真实性要求', '自动化测试方向', '常见错误与 GAP'];
let courseOk = true; const courseDetail = {};
for (let i = 1; i <= 7; i++) {
  const id = `ERO-0${i}`;
  const start = T.curr.indexOf(`### ${id}`);
  const next = i < 7 ? T.curr.indexOf(`### ERO-0${i + 1}`) : T.curr.indexOf('## 4. 课程依赖');
  if (start < 0 || next < 0) { courseOk = false; courseDetail[id] = 'missing'; continue; }
  const seg = T.curr.slice(start, next);
  const miss = courseLabels.filter(l => !seg.includes(l));
  if (miss.length) { courseOk = false; courseDetail[id] = 'missing:' + miss.join(','); } else courseDetail[id] = 'ok';
}
const layerOk = ['L1', 'L2', 'L3', 'L4', 'L5', 'Stage 29', 'Stage 35', '28-R1', '28-R2'].every(t => T.curr.includes(t));
add('C-07', '课程体系包含 ERO-01～07 七门课程，每门具备 10 项必需要素，覆盖五层能力与 Stage 28-R 子阶段/后续 Stage 29～35 映射', courseOk && layerOk, `courses=${JSON.stringify(courseDetail)} layers=${layerOk}`);

// C-08 GAP-191～200 新增并 OPEN
const parseGaps = t => { const m = {}; for (const line of t.split(/\r?\n/)) { const x = line.match(/^\|\s*(GAP-\d+)\s*\|/); if (!x) continue; const cells = line.split('|').map(s => s.trim()); m[x[1]] = cells[6] || ''; } return m; };
const gapExp = parseGaps(T.gap), gapRoot = parseGaps(T.gapsRoot);
const newGaps = Array.from({ length: 10 }, (_, i) => `GAP-${191 + i}`);
const gapBad = newGaps.filter(id => gapExp[id] !== 'OPEN' || gapRoot[id] !== 'OPEN' || T.gapRootDoc !== T.gap);
add('C-08', '新增 GAP-191～200 在 STAGE28_GAP.md（根/镜像一致）与根 GAPS.md 均记录且全部 OPEN', gapBad.length === 0, `gaps=${newGaps.length} bad=${gapBad.join(',') || 'none'} mirrorEqual=${T.gapRootDoc === T.gap}`);

// C-09 历史 GAP 保护
const hist = ['GAP-163', 'GAP-177', 'GAP-181', ...Array.from({ length: 9 }, (_, i) => `GAP-${182 + i}`)];
const histBad = hist.filter(id => gapRoot[id] !== 'OPEN');
add('C-09', '历史 GAP-163/177/181 与 Stage 26/27 GAP-182～190 保持 OPEN，未因 Stage 28 关闭', histBad.length === 0, `checked=${hist.length} bad=${histBad.join(',') || 'none'}`);

// C-10 根文档与索引关联
const rootTargets = [
  ['README.md', 'rootReadme', ['Stage 28', 'TerrainFoundation03', 'STAGE28_RESEARCH.md', 'STAGE28_TOOLS.md', 'STAGE28_ALGORITHMS.md', 'STAGE28_CURRICULUM.md', 'GAPS/STAGE28_GAP.md']],
  ['INDEX.md', 'index', ['## 48.', 'Stage 28', 'TerrainFoundation03', 'STAGE28_TOOLS.md', 'STAGE28_CURRICULUM.md', 'GAP-191～200', 'GEOMETRY_VALIDATED']],
  ['CHANGELOG.md', 'changelog', ['V2.6', 'Stage 28', 'TERRAIN-FOUNDATION-03', 'STAGE28_RESEARCH.md']],
  ['ROADMAP', 'roadmapRoot', ['V2.6', 'Stage 28', 'TERRAIN-FOUNDATION-03', 'Stage 29～35']],
  ['GAPS.md', 'gapsRoot', ['Stage 28', 'R0_RESEARCH', 'GAP-191', 'GAP-200', 'STAGE28_GAP.md']],
  ['TERRAIN_TOTAL_INDEX', 'total', ['Stage 26', 'Stage 27', 'Stage 28', 'STAGE28_RESEARCH.md', '机械', '桥梁', 'GEN-ROAD', 'ERO-07']],
];
const rootMiss = rootTargets.filter(([, k, arr]) => arr.some(t => !T[k].includes(t))).map(([n]) => n);
add('C-10', '根 README/INDEX §48/CHANGELOG/ROADMAP/GAPS 与地形总索引均建立 Stage 28 关联并保留 Stage 26/27/机械/桥梁关系', rootMiss.length === 0, `checked=${rootTargets.length} missing=${rootMiss.join(',') || 'none'}`);

// C-11 本阶段边界/禁止事项与非目标
const boundaryTerms = ['植被', '道路', '隧道', '不写核心代码', '不修改 `main`', '不启动 Stage 29', '不正式归档', 'R0_RESEARCH', 'GEOMETRY_VALIDATED', 'PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED', '质量守恒', '不得提升'];
const missBound = boundaryTerms.filter(t => !T.readme.includes(t) && !T.conv.includes(t) && !T.research.includes(t) && !T.roadmap.includes(t) && !T.gap.includes(t));
add('C-11', '阶段文档明确禁止写引擎/Demo、禁止混入植被/道路/隧道工程、不修改 main/前置归档、不启动后续阶段，且保留真实性与质量守恒边界', missBound.length === 0, `missing=${missBound.join(',') || 'none'}`);

// C-12 未提前实现核心代码/资产：TerrainFoundation03 仅允许文档/测试/validation/evidence/logs，且无 src/assets/renders/scripts
const dirs = fs.readdirSync(EXP, { withFileTypes: true });
const topDirs = dirs.filter(d => d.isDirectory()).map(d => d.name).sort();
const forbiddenDirs = ['src', 'assets', 'renders', 'scripts', 'config', 'data'].filter(d => topDirs.includes(d));
const allowedTopDirs = ['GAPS', 'evidence', 'logs', 'tests', 'validation'];
const unexpectedDirs = topDirs.filter(d => !allowedTopDirs.includes(d));
add('C-12', 'Stage 28 仅文档/索引/检查证据，无核心代码/模型/资产目录（不写引擎、不做 Demo）', forbiddenDirs.length === 0 && unexpectedDirs.length === 0, `topDirs=${topDirs.join(',')} forbidden=${forbiddenDirs.join(',') || 'none'} unexpected=${unexpectedDirs.join(',') || 'none'}`);

// C-13 保护：分支/main/基线/Stage 23～27 目录零修改
const branchNow = git(['branch', '--show-current']);
const mainNow = git(['rev-parse', 'main']);
const mainOrigin = git(['rev-parse', 'origin/main']);
const anc = git(['merge-base', '--is-ancestor', BASE, 'HEAD']);
const protectedDirs = ['experiments/TerrainFoundation01', 'experiments/TerrainFoundation02', 'experiments/BridgeFoundation01', 'experiments/ArchitectureFoundation01', 'experiments/ArchitectureFoundation02', 'experiments/ArchitectureFoundation03', 'experiments/ArchitectureFoundation04', 'experiments/ArchitectureFoundation05', 'experiments/ArchitectureFoundation06', 'experiments/ArchitectureFoundation07'];
const dirty = git(['diff', '--name-only', BASE, '--', ...protectedDirs]);
const protectOk = branchNow === BRANCH && mainNow === MAIN_SHA && mainOrigin === MAIN_SHA && anc === '' && dirty === '';
add('C-13', '分支为 learning/terrain-foundation-03，main/origin-main 未修改，Stage 23～27 归档目录相对基线零修改', protectOk, `branch=${branchNow} main=${mainNow} originMain=${mainOrigin} baseAncestor=${anc === ''} dirtyPrior=${dirty || 'empty'}`);

// C-14 真实性等级不提升：Stage 28 无技术验证冒充；Stage 26/27 保持 GEOMETRY_VALIDATED
const noFalseClaim = !/Stage 28[^\n]{0,80}(?:已实现|已验证|通过)\s*(?:真实)?(?:物理|工程)?\s*(?:侵蚀|模拟)/.test(T.readme) && !/PHYSICS_VALIDATED[^\n]{0,30}(?:已达成|已提升)/.test(T.readme);
const truthDocOk = T.gap.includes('不能因研究文档提到物理公式就宣称 `PHYSICS_VALIDATED` 或 `ENGINEERING_VALIDATED`') && T.readme.includes('不得从研究文档推导出“已实现真实模拟”');
add('C-14', '真实性边界明确：Stage 28 仅 R0_RESEARCH，不把研究/文档检查冒充技术验证；既有 Stage 26/27 仍 GEOMETRY_VALIDATED', truthDocOk && noFalseClaim, `truthDoc=${truthDocOk} noFalseClaim=${noFalseClaim}`);

// C-15 证据索引与检查文件、日志/JSON 规则
const evidenceOk = T.evidence.includes('validation/stage28_docs_check.json') && T.evidence.includes('tests/check_stage28_docs.mjs') && T.evidence.includes('2026-12-17') && T.evidence.includes('不冒充技术测试') && T.evidence.includes('logs/stage28_docs_check.log');
add('C-15', '证据索引记录文档、外部链接核验日期、检查脚本/JSON/日志与“不冒充技术测试”边界', evidenceOk, `evidenceOk=${evidenceOk}`);

// C-16 范围说明：工作目录记录（TerrainFoundation03，不覆盖 TerrainFoundation01）
const dirNote = T.readme.includes('TerrainFoundation01') && T.readme.includes('不修改 Stage 26/27') && T.total.includes('Stage 26/27 原有目录') && T.readme.includes('不修改 Stage 26/27');
add('C-16', '记录工作目录使用 TerrainFoundation03 的原因（任务书表格 TerrainFoundation01 为 Stage 26 归档目录，避免覆盖保护），Stage 26/27 只读', dirNote, `dirNote=${dirNote}`);

// C-17 学术参考资料完整性与算法章节引用结构（TASK-03/TASK-05；不验证科学正确性）
const refTopics = ['Hydraulic Erosion', 'Stream Power Law', 'Meyer-Peter–Müller', 'Exner Equation', 'Bagnold Aeolian Transport', 'Infinite Slope Stability', "Glen's Flow Law / Shallow Ice Approximation", 'Coastal One-Line Model / CERC'];
const missRefTopics = refTopics.filter(t => !T.refs.includes(t));
const refBlocks = T.refs.split(/(?=^#### R-\d+ · )/m).filter(s => /^#### R-\d+ · /.test(s));
const refFields = ['名称', '作者', '年份', 'DOI / 链接', '支持的公式/方法', '适用范围与限制', '对应算法章节'];
const refProblems = [];
for (const b of refBlocks) {
  const id = (b.match(/^#### (R-\d+)/) || [])[1] || 'unknown';
  const miss = refFields.filter(f => !b.includes(f));
  if (miss.length) refProblems.push(`${id}:missing:${miss.join('|')}`);
  if (!b.includes('https://') && !b.includes('无 DOI')) refProblems.push(`${id}:no-doi-or-url`);
  if (!b.includes('STAGE28_ALGORITHMS.md')) refProblems.push(`${id}:no-algo-section-link`);
}
const refLinkOk = T.algo.includes('STAGE28_REFERENCES.md') && T.refs.includes('STAGE28_ALGORITHMS.md') && T.curr.includes('STAGE28_REFERENCES.md') && T.research.includes('STAGE28_REFERENCES.md');
const refOk = missRefTopics.length === 0 && refBlocks.length >= 16 && refProblems.length === 0 && refLinkOk;
add('C-17', 'STAGE28_REFERENCES.md 覆盖必需主题/条目字段（名称、作者、年份、DOI 或链接、支持公式、适用范围、算法章节）并与算法/课程/研究文档互链（仅引用结构，不验证科学正确性）', refOk, `topicsMissing=${missRefTopics.join(',') || 'none'} entries=${refBlocks.length} problems=${refProblems.join(',') || 'none'} linkOk=${refLinkOk}`);

// C-18 公式/术语/非等距面积修正结构（TASK-01/02/04；仍为文档结构检查而非物理验证）
const allDocs = [T.readme, T.research, T.tools, T.algo, T.refs, T.curr, T.gap, T.roadmap, T.total, T.conv, T.evidence, T.rootReadme, T.index, T.changelog, T.roadmapRoot, T.gapsRoot].join('\n');
const wrongArea = /52[,{]*589|52589/.test(allDocs);
const areaOk = T.research.includes('52{,}598.3443698') && T.research.includes('13{,}465{,}176.1586688') && T.algo.includes('52{,}598.3443698') && T.algo.includes('190.332348\\times276.35=52{,}598.3443698');
const formulaTerms = ['水连续', '悬移质泥沙质量', '床面 Exner', 'E_s', 'D_s', 'E_v', 'D_v', '固体颗粒体积通量', '无量纲', '有量纲', 'M_{\\mathrm{cap},p}', '\\rho_{\\text{bulk}}'];
const missFormula = formulaTerms.filter(t => !T.algo.includes(t));
const ellipsisInCapacity = /M_\{\\mathrm\{cap\},p\}[^\n]*\\text\{\\?\.\.\./.test(T.algo);
const termOk = T.algo.includes('坡面重力再分配与休止角松弛') && T.algo.includes('地貌学热侵蚀') && T.algo.includes('冻土') && T.algo.includes('Thermal Erosion / Thermal Relaxation');
const currOk = T.curr.includes('ERO-03 坡面重力再分配与休止角松弛') && T.research.includes('地貌学热侵蚀（thermal erosion）') && T.research.includes('图形学 Thermal Erosion / Thermal Relaxation');
const noOldCourseTitle = !T.curr.includes('ERO-03 重力侵蚀、热侵蚀') && !T.total.includes('重力侵蚀、热侵蚀、滑坡与泥石流');
const correctionOk = !wrongArea && areaOk && missFormula.length === 0 && !ellipsisInCapacity && termOk && currOk && noOldCourseTitle;
add('C-18', '完成 TASK-01/02/04 结构修正：水连续/泥沙质量分离、粒子容量无省略号、MPM 转换、Thermal Relaxation 术语区分、ERO-03 命名、非等距面积 52,598.3443698 m² 且无 52,589', correctionOk, `wrongArea=${wrongArea} areaOk=${areaOk} missingFormula=${missFormula.join(',') || 'none'} ellipsis=${ellipsisInCapacity} termOk=${termOk} currOk=${currOk} noOldTitle=${noOldCourseTitle}`);

const passed = checks.filter(c => c.pass).length, failed = checks.length - passed;
const report = {
  schema: 'terrain-stage28-docs-check-v2',
  stage: 28, branch: BRANCH, base_sha: BASE, checked_head: git(['rev-parse', 'HEAD']),
  status: STATUS, truthfulness: 'R0_RESEARCH', checked_at: new Date().toISOString(),
  check_type: 'DOCUMENT_AND_SCOPE_CONSISTENCY_ONLY_NOT_TECHNICAL_SIMULATION_TEST',
  note: '本检查仅验证文档/字段/引用结构/索引/GAP/范围/保护一致性，不等同于核心代码、Blender/Three.js 技术测试或物理验证；论文/DOI/章节引用检查不验证公式科学正确性。',
  totals: { checks: checks.length, passed, failed }, ok: failed === 0, checks
};
fs.writeFileSync(path.join(EXP, 'validation', 'stage28_docs_check.json'), JSON.stringify(report, null, 2) + '\n');
const log = [`[${report.checked_at}] Stage 28 docs/citation/scope consistency: ${passed}/${checks.length} PASS (failed=${failed}) branch=${BRANCH} base=${BASE} checked_head=${report.checked_head}`];
for (const c of checks) log.push(`[${c.status}] ${c.id} ${c.desc} | ${c.detail}`);
fs.writeFileSync(path.join(EXP, 'logs', 'stage28_docs_check.log'), log.join('\n') + '\n');
console.log(`Stage 28 docs/citation/scope consistency: ${passed}/${checks.length} PASS (failed=${failed}) checked_head=${report.checked_head}`);
for (const c of checks.filter(c => !c.pass)) console.log(`FAIL ${c.id} ${c.desc} :: ${c.detail}`);
process.exit(report.ok ? 0 : 1);