'use strict';
/* Shared Node test helpers (model cloning / mutation / result writing). */
const fs = require('node:fs');
const path = require('node:path');
const EXP_DIR = path.resolve(__dirname, '..');
const P = require(path.join(EXP_DIR, 'config', 'foundation.js'));
const M = require(path.join(EXP_DIR, 'src', 'core', 'model.js'));
const C = require(path.join(EXP_DIR, 'src', 'validation', 'checks.js'));
const SIM = require(path.join(EXP_DIR, 'src', 'core', 'simulation.js'));

function cloneModel(m) {
  const raw = JSON.parse(JSON.stringify({
    scenario: m.scenario, components: m.components, relations: m.relations, spaces: m.spaces, soil: m.soil, summary: m.summary, hash: m.hash, hashFull: m.hashFull
  }));
  raw.meta = m.meta; raw.params = P; raw.scenarioLabel = m.scenarioLabel; raw.timeline = P.timeline;
  raw.byId = new Map(raw.components.map(c => [c.id, c]));
  raw.relationsOf = kind => raw.relations.filter(r => r.kind === kind);
  raw.hashPayload = M.fullHashPayload(raw);
  raw.hash = M.hashGeometryOf(raw);
  raw.hashFull = M.hashFullOf(raw);
  return raw;
}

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
  c.size = [c.bbox.max[0] - c.bbox.min[0], c.bbox.max[1] - c.bbox.min[1], c.bbox.max[2] - c.bbox.min[2]];
  c.center = [(c.bbox.min[0] + c.bbox.max[0]) / 2, (c.bbox.min[1] + c.bbox.max[1]) / 2, (c.bbox.min[2] + c.bbox.max[2]) / 2];
  c.z_range = [c.bbox.min[2], c.bbox.max[2]];
  c.volume_mm3 = c.size[0] * c.size[1] * c.size[2];
}
function shift(c, dx, dy, dz) {
  c.bbox.min[0] += dx; c.bbox.max[0] += dx; c.bbox.min[1] += dy; c.bbox.max[1] += dy; c.bbox.min[2] += dz; c.bbox.max[2] += dz;
  syncBox(c);
}
function removeRel(m, kind, pred) {
  const before = m.relations.length;
  m.relations = m.relations.filter(r => !(r.kind === kind && (!pred || pred(r))));
  return before - m.relations.length;
}
function writeJson(name, data) {
  fs.writeFileSync(path.join(EXP_DIR, 'validation', name), JSON.stringify(data, null, 2) + '\n');
}
function runOnly(m, checkId) {
  const r = C.run(m);
  return r.results.find(x => x.id === checkId) || { ok: false, errors: ['check not found'], name: '' };
}
module.exports = { EXP_DIR, P, M, C, SIM, cloneModel, mutate, hashModel, syncBox, shift, removeRel, writeJson, runOnly };