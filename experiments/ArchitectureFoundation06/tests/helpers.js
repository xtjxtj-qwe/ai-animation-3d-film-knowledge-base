'use strict';
/* ARCH-18 测试公共工具：克隆/变异/哈希/关系操作/结果落盘。
 * 只读取本阶段 config / model18 / checks / simulation18；不修改核心文件。
 * checks.js 契约：run(model) -> { ok, total, passed, results:[{id,name,ok,errors}] }。
 */
const fs = require('node:fs');
const path = require('node:path');

const EXP_DIR = path.resolve(__dirname, '..');
const P = require(path.join(EXP_DIR, 'config', 'basement.js'));
const M = require(path.join(EXP_DIR, 'src', 'core', 'model18.js'));
const C = require(path.join(EXP_DIR, 'src', 'validation', 'checks.js'));
const SIM = require(path.join(EXP_DIR, 'src', 'core', 'simulation18.js'));

const SCENARIOS = M.SCENARIOS || [
  'FULL', 'SECTION', 'WP_A', 'WP_B', 'NODE_WALL_SLAB', 'NODE_JOINT',
  'NODE_PIPE', 'BACKFILL_BEFORE', 'BACKFILL_DURING', 'BACKFILL_AFTER'
];

// 检查项按 ID 前缀分组（数量由 checks.js 实际结果决定，不在测试脚本里凑数）。
const GROUP_DEFS = [
  { prefix: 'OV', label: '总体' },
  { prefix: 'ST', label: '结构' },
  { prefix: 'WP', label: '防水' },
  { prefix: 'NT', label: '节点' },
  { prefix: 'EX', label: '基坑水位' },
  { prefix: 'BF', label: '回填' },
  { prefix: 'SG', label: '施工阶段' },
  { prefix: 'HS', label: '哈希确定性' }
];

function groupOf(id) {
  const s = String(id || '').toUpperCase();
  const g = GROUP_DEFS.find(x => s.startsWith(x.prefix));
  return g ? g.prefix : 'OTHER';
}

/* 归一化 checks.js 三分类返回：PASS / FAIL / NOT_APPLICABLE。
 * total 只统计适用检查，NOT_APPLICABLE 不计入通过数。 */
function runResult(model) {
  const r = C.run(model) || {};
  const results = Array.isArray(r.results) ? r.results : [];
  const statusOf = x => x.status || (x.ok === true ? 'PASS' : 'FAIL');
  const passed = typeof r.passed === 'number'
    ? r.passed : results.filter(x => statusOf(x) === 'PASS').length;
  const failed = typeof r.failed === 'number'
    ? r.failed : results.filter(x => statusOf(x) === 'FAIL').length;
  const notApplicable = typeof r.not_applicable === 'number'
    ? r.not_applicable : results.filter(x => statusOf(x) === 'NOT_APPLICABLE').length;
  const total = typeof r.total === 'number' ? r.total : passed + failed;
  const byGroup = {};
  for (const x of results) {
    const g = groupOf(x.id);
    byGroup[g] = byGroup[g] || { passed: 0, failed: 0, not_applicable: 0, total: 0 };
    const st = statusOf(x);
    if (st === 'NOT_APPLICABLE') byGroup[g].not_applicable++;
    else { byGroup[g].total++; if (st === 'PASS') byGroup[g].passed++; else byGroup[g].failed++; }
  }
  return {
    ok: failed === 0 && total > 0,
    total, passed, failed, not_applicable: notApplicable, results, byGroup,
    raw_ok: r.ok === true
  };
}

/* 深拷贝模型的可变数据，保持 byId / relationsOf 等运行时 API。 */
function cloneModel(m) {
  const raw = JSON.parse(JSON.stringify({
    scenario: m.scenario,
    components: m.components,
    relations: m.relations,
    spaces: m.spaces,
    soil: m.soil,
    groundwater: m.groundwater,
    timeline: m.timeline,
    summary: m.summary
  }));
  raw.meta = m.meta;
  raw.params = P;
  raw.scenarioLabel = m.scenarioLabel;
  raw.byId = new Map(raw.components.map(c => [c.id, c]));
  raw.relationsOf = kind => raw.relations.filter(r => r.kind === kind);
  return hashModel(raw);
}

/* 重算确定性哈希：几何 hash 只看 id/type/bbox；全量 hash 含 attrs/关系。 */
function hashModel(raw) {
  raw.hashPayload = M.fullHashPayload(raw);
  raw.hash = M.hashGeometryOf(raw);
  raw.hashFull = M.hashFullOf(raw);
  return raw;
}

function mutate(build, scenario, fn) {
  const m = build({ scenario });
  const c = cloneModel(m);
  fn(c, P);
  return hashModel(c);
}

function syncBox(c) {
  if (!c.bbox || !c.bbox.min || !c.bbox.max) return c;
  c.size = [
    c.bbox.max[0] - c.bbox.min[0],
    c.bbox.max[1] - c.bbox.min[1],
    c.bbox.max[2] - c.bbox.min[2]
  ];
  c.center = [
    (c.bbox.min[0] + c.bbox.max[0]) / 2,
    (c.bbox.min[1] + c.bbox.max[1]) / 2,
    (c.bbox.min[2] + c.bbox.max[2]) / 2
  ];
  c.z_range = [c.bbox.min[2], c.bbox.max[2]];
  c.volume_mm3 = c.size[0] * c.size[1] * c.size[2];
  return c;
}

function shift(c, dx, dy, dz) {
  if (!c || !c.bbox) return c;
  c.bbox.min[0] += dx; c.bbox.max[0] += dx;
  c.bbox.min[1] += dy; c.bbox.max[1] += dy;
  c.bbox.min[2] += dz; c.bbox.max[2] += dz;
  return syncBox(c);
}

function removeRel(m, kind, pred) {
  const before = m.relations.length;
  m.relations = m.relations.filter(r => !(r.kind === kind && (!pred || pred(r))));
  return before - m.relations.length;
}
function addRel(m, id, kind, from, to, note) {
  m.relations.push({ id, kind, from, to, tolerance_mm: 2, note: note || '' });
  return m;
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(name, data) {
  ensureDir(path.join(EXP_DIR, 'validation'));
  const file = path.join(EXP_DIR, 'validation', name);
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  return file;
}

function writeLog(name, text) {
  ensureDir(path.join(EXP_DIR, 'logs'));
  const file = path.join(EXP_DIR, 'logs', name);
  fs.appendFileSync(file, String(text).replace(/\s+$/, '') + '\n');
  return file;
}

function runOnly(m, checkId) {
  const results = runResult(m).results;
  return results.find(x => x.id === checkId) ||
    { id: checkId, name: '', ok: false, errors: ['check not found'] };
}

module.exports = {
  EXP_DIR, P, M, C, SIM,
  SCENARIOS, GROUP_DEFS, groupOf, runResult,
  cloneModel, hashModel, mutate, syncBox, shift, removeRel, addRel,
  writeJson, writeLog, runOnly
};
