/* STAGE19-DOC-FINAL：文档一致性轻量检查。
 * 权威源：validation/performance_results.json + 最终验证 JSON；不复刻性能数据。
 * 输出 validation/doc_consistency_results.json。只读文档与 JSON，不修改任何产物。 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(HERE, '..');
const ROOT = path.resolve(EXP, '../..');
const V = f => path.join(EXP, 'validation', f);
const read = p => fs.readFileSync(p, 'utf8');
const json = p => JSON.parse(read(p));

const perf = json(V('performance_results.json'));
const ROWS = [[12, 'mesh'], [12, 'instanced'], [100, 'mesh'], [100, 'instanced'], [500, 'mesh'], [500, 'instanced']];
const byKey = new Map(perf.results.map(r => [r.count + '/' + r.mode, r]));
const avgSeq = ks => ks.map(k => byKey.get(k).avg_frame_ms).join('/');
const finalMeshAvg = avgSeq(ROWS.filter(([, m]) => m === 'mesh').map(([n]) => n + '/mesh'));
const finalInstAvg = avgSeq(ROWS.filter(([, m]) => m === 'instanced').map(([n]) => n + '/instanced'));
const STALE = ['0.350', '0.275', '0.525', '1.942', '0.267'];
/* 精确数值边界：避免把 0.2679（机械工程参数）误判为旧性能值 0.267 */
const staleHit = (line, s) => new RegExp('(^|[^0-9])' + s.replace('.', '\\.') + '(?![0-9])').test(line);

const DOCS = {
  report: 'STAGE19_REPORT.md',
  readme: 'README.md',
  arch15: 'knowledge/ARCH15_URBAN_BLOCK_SCALE.md',
  arch16: 'knowledge/ARCH16_PROCEDURAL_GENERATION_CAMERA.md',
  index: '../../00_Overview/INDEX.md',
  roadmap: '../../00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md',
  changelog: '../../00_Overview/CHANGELOG.md'
};
const text = {};
for (const [k, rel] of Object.entries(DOCS)) text[k] = read(path.join(EXP, rel));

const results = [];
function check(id, name, fn) {
  let pass = false, detail = '';
  try { detail = fn() || ''; pass = true; }
  catch (err) { detail = 'FAIL: ' + (err && err.message); }
  results.push({ id, name, pass, detail: String(detail) });
  console.log((pass ? 'PASS ' : 'FAIL ') + id + ' ' + name + (detail ? ' — ' + detail : ''));
}
function assert(c, m) { if (!c) throw new Error(m); }

/* 表格型文档：逐字段与 JSON 对照（不是只搜关键词） */
function parsePerfTable(s) {
  const lines = s.split(/\r?\n/);
  const i = lines.findIndex(l => /^\|\s*实例数\s*\|/.test(l));
  assert(i >= 0, '未找到性能表头');
  const rows = [];
  for (let j = i + 2; j < lines.length && rows.length < 6; j++) {
    const l = lines[j];
    if (!/^\|/.test(l)) break;
    const c = l.split('|').slice(1, -1).map(x => x.trim());
    if (c.length !== 10) break;
    rows.push(c);
  }
  assert(rows.length === 6, `性能表只有 ${rows.length} 行`);
  return rows;
}
function verifyTable(docKey) {
  const rows = parsePerfTable(text[docKey]);
  ROWS.forEach(([n, mode], i) => {
    const r = byKey.get(n + '/' + mode);
    const c = rows[i];
    const modeLabel = mode === 'mesh' ? 'Mesh' : 'InstancedMesh';
    assert(Number(c[0]) === n && c[1] === modeLabel, `${docKey} 第 ${i + 1} 行身份错：${c[0]}/${c[1]}`);
    assert(Number(c[2]) === r.reps, `${docKey} reps ${c[2]} ≠ ${r.reps}`);
    assert(Number(c[3]) === r.avg_frame_ms, `${docKey} avg ${c[3]} ≠ ${r.avg_frame_ms}`);
    assert(Number(c[4]) === r.p50_ms, `${docKey} p50 ${c[4]} ≠ ${r.p50_ms}`);
    assert(Number(c[5]) === r.p95_ms, `${docKey} p95 ${c[5]} ≠ ${r.p95_ms}`);
    assert(Number(c[6]) === r.draw_calls, `${docKey} draw_calls ${c[6]} ≠ ${r.draw_calls}`);
    assert(Number(c[7]) === r.geometries && Number(c[8]) === r.textures, `${docKey} 资源计数错`);
    assert(c[9] === String(r.gpu_memory_bytes), `${docKey} gpu ${c[9]} ≠ null`);
  });
  return `${docKey} 6 行 × 10 字段逐项一致`;
}

check('D01', '表格文档逐字段核对 JSON：报告', () => verifyTable('report'));
check('D02', '表格文档逐字段核对 JSON：ARCH15', () => verifyTable('arch15'));

check('D03', '6 份最终文档使用同一组 6 个 avg 数值', () => {
  /* 表格型由 D01/D02 逐字段核对；单行型必须出现完整斜杠序列 */
  for (const k of ['readme', 'arch16', 'index', 'roadmap']) {
    assert(text[k].includes(finalMeshAvg), `${k} 缺 Mesh avg ${finalMeshAvg}`);
    assert(text[k].includes(finalInstAvg), `${k} 缺 Instanced avg ${finalInstAvg}`);
  }
  const allAvgInOrder = ROWS.map(([n, m]) => byKey.get(n + '/' + m).avg_frame_ms).join('/');
  for (const k of ['report', 'arch15']) {
    const rows = parsePerfTable(text[k]);
    assert(rows.map(r => r[3]).join('/') === allAvgInOrder, `${k} 表格 avg 顺序与 JSON 不符`);
  }
  return `Mesh ${finalMeshAvg} / Instanced ${finalInstAvg} ms`;
});

check('D04', '最终文档性能语境无旧 avg 残留（历史须标注）', () => {
  const hits = [];
  for (const k of ['report', 'readme', 'arch15', 'arch16', 'index', 'roadmap']) {
    text[k].split(/\r?\n/).forEach((line, i) => {
      const perfLine = /性能|avg|B23|^\|\s*(12|100|500)\s*\|/.test(line);
      if (!perfLine) return;
      for (const s of STALE) if (staleHit(line, s)) hits.push(`${k}:${i + 1}`);
    });
  }
  assert(hits.length === 0, `未标注旧值残留 ${hits.join(',')}`);
  return '最终文档零残留';
});

check('D05', 'CHANGELOG 中旧值仅作为“历史测试数据”出现', () => {
  const lines = text.changelog.split(/\r?\n/).filter(l => STALE.some(s => staleHit(l, s)));
  assert(lines.length > 0, '历史标注缺失（旧值被直接删除）');
  for (const l of lines) assert(l.includes('历史测试数据'), `旧值未标注：${l.slice(0, 80)}`);
  return `${lines.length} 行旧值均标注为历史`;
});

check('D06', '验证 JSON 统计与最终口径一致', () => {
  const mc = json(V('model_checks.json'));
  const nt = json(V('node_test_results.json')).summary;
  const fx = json(V('fix_test_results.json')).summary;
  const hs = json(V('hash_test_results.json')).summary;
  const br = json(V('browser_test_results.json')).summary;
  const mn = json(V('manifest_negative_results.json'));
  assert(mc.model.components === 506 && mc.model.relations === 320, '构件/关系非 506/320');
  assert(mc.model.hash === 'e92ecf33' && mc.model.hash_full === '915f7ac2', '双 hash 不符');
  assert(mc.summary.total === 37 && mc.summary.passed === 37, '结构检查非 37/37');
  assert(nt.total === 37 && nt.passed === 37, 'Node 非 37/37');
  assert(fx.total === 22 && fx.passed === 22, 'FIX 非 22/22');
  assert(hs.total === 5 && hs.passed === 5, 'hash 专项非 5/5');
  assert(br.total === 23 && br.passed === 23, 'Browser 非 23/23');
  assert(mn.cases.length === 4 && mn.positive_exit === 0 && mn.ok === true, '清单 4 负向 + 1 正向未全通过');
  return '506/320 · 结构37 · Node37 · FIX22 · hash5 · Browser23 · 清单4负+1正 全部一致';
});

check('D07', '统计口径写入报告/INDEX/ROADMAP', () => {
  for (const k of ['report', 'index', 'roadmap']) {
    for (const token of ['506', '320', '37/37', '22/22', '5/5', '23/23', 'e92ecf33', '915f7ac2']) {
      assert(text[k].includes(token), `${k} 缺 ${token}`);
    }
  }
  for (const k of ['report', 'index', 'roadmap']) {
    assert(text[k].includes('STRUCTURE_VALIDATED'), `${k} 缺等级声明`);
  }
  return '三份文档统计与等级一致';
});

check('D08', 'GAP-114～122 全部 OPEN', () => {
  const lines = textFromGaps().split(/\r?\n/).filter(l => /^\|\s*GAP-(11[4-9]|12[0-2])\s*\|/.test(l));
  assert(lines.length === 9, `找到 ${lines.length} 项，期望 9`);
  for (const l of lines) assert(/\|\s*OPEN\s*\|/.test(l), `非 OPEN：${l.slice(0, 30)}`);
  return '9/9 OPEN';
});
function textFromGaps() { return read(path.join(ROOT, '00_Overview', 'GAPS.md')); }

check('D09', 'Stage19 仍为开发完成 / 待正式审核', () => {
  const sec = text.index.slice(text.index.indexOf('### 40.5'), text.index.indexOf('### 40.6'));
  assert(sec.includes('开发完成 / 待正式审核'), 'INDEX §40.5 状态不符');
  assert(!/Stage\s*19.*正式通过|Stage\s*19.*已归档/i.test(sec), 'INDEX §40.5 出现正式通过/已归档');
  assert(text.report.includes('开发完成 / 待正式审核'), '报告状态不符');
  const rm = textFromRoadmap();
  assert(/ARCH-17[\s\S]{0,80}未开始|⏳ 未开始/.test(rm), 'ARCH-17/18/19 未标注未启动');
  return 'INDEX §40.5 / 报告 / ROADMAP 口径一致';
});
function textFromRoadmap() { return read(path.join(ROOT, '00_Overview', 'MULTI_DOMAIN_3D_LEARNING_ROADMAP.md')); }

/* STAGE19-ROADMAP-FINAL：直接解析建筑阶段进度表 Stage 19 行，防止统计只出现在证据索引段而进度表滞后。 */
function roadmapStage19Row() {
  const rows = textFromRoadmap().split(/\r?\n/).filter(l => /^\|\s*Stage\s*19\s*\|/.test(l));
  assert(rows.length === 1, `进度表 Stage 19 行数 ${rows.length}，期望 1`);
  return rows[0];
}

check('D10', '路线图进度表 Stage19 行使用最终统计且无旧口径', () => {
  const row = roadmapStage19Row();
  const must = [
    'ARCH-13~16', '506 构件', '320 关系', 'e92ecf33', '915f7ac2',
    '结构检查 37/37', 'Node 37/37', 'FIX 专项 22/22', 'Hash 专项 5/5',
    'Browser 23/23', '渲染清单负向 5/5', '8 张关键帧', '6 张视图',
    '1280×720', '30fps', '240 帧', '8 s',
    'performance_results.json', 'STRUCTURE_VALIDATED', 'GAP-114～122', '待正式审核'
  ];
  for (const t of must) assert(row.includes(t), `Stage19 行缺 ${t}`);
  for (const s of ['32/32', '36/36', '16/16']) assert(!row.includes(s), `Stage19 行残留旧口径 ${s}`);
  assert(!/正式通过|已归档/.test(row), 'Stage19 行不得标记正式通过/已归档');
  assert(!/检查 32\/32/.test(row), 'Stage19 行残留“检查 32/32”');
  return `Stage19 行 ${must.length} 项最终字段齐全 · 旧口径 3 项零残留`;
});

check('D11', '路线图 V1.5 历史行保留旧数字并明确标注已被取代', () => {
  const lines = textFromRoadmap().split(/\r?\n/).filter(l => /^\|\s*2026-12-15\s*\|\s*V1\.5\s*\|/.test(l));
  assert(lines.length === 1, `V1.5 历史行数 ${lines.length}，期望 1`);
  const line = lines[0];
  for (const s of ['32/32', '36/36', '16/16']) assert(line.includes(s), `V1.5 历史数字 ${s} 被删除`);
  assert(line.includes('历史测试结果'), 'V1.5 行未标注“历史测试结果”');
  assert(line.includes('STAGE19-FIX') && line.includes('STAGE19-FINAL-FIX'), 'V1.5 行未写明取代来源');
  assert(line.includes('取代') && line.includes('不得视为当前最终数据'), 'V1.5 行未说明不得当最终数据');
  const row = roadmapStage19Row();
  assert(!row.includes('32/32') && !row.includes('36/36') && !row.includes('16/16'), '历史数字污染当前进度表');
  return 'V1.5 历史数据保留 + 取代说明完整 + 未污染当前行';
});

const passed = results.filter(r => r.pass).length;
const summary = {
  total: results.length, passed, failed: results.length - passed, ok: passed === results.length,
  source_json: 'validation/performance_results.json',
  final_avg_mesh_ms: finalMeshAvg, final_avg_instanced_ms: finalInstAvg
};
fs.writeFileSync(V('doc_consistency_results.json'), JSON.stringify({ summary, results }, null, 2) + '\n');
console.log('SUMMARY', JSON.stringify(summary));
process.exitCode = summary.ok ? 0 : 1;
