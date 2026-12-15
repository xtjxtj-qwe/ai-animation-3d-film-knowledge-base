// ArchitectureFoundation01 / legacy-defect replay (STAGE16-FIX, negative control).
//
// The STAGE16 review found that the first architecture pass linked only two of a slab
// panel's four edges (72 of 144 relations) while the docs claimed four-sided support.
// That code path is gone, so this script rebuilds the defect from the current model
// (drop the Y_MAX / X_MAX relations) and runs the same C7 check against it.
//
// Expected output: C7 FAIL with 72 missing edges and 36 incomplete slabs.
// Exit code 0 means "the check correctly rejects the historical defect", not "the
// defect model is valid". This file exists so the failure is reproducible in the repo
// instead of only living in a chat transcript.
'use strict';
global.ARCHKB = {};
const path = require('path');
const EXP = path.resolve(__dirname, '..');
['../src/core/units.js', '../src/core/grid.js', '../src/core/params.js',
  '../src/components/members.js', '../src/core/model.js',
  '../src/validation/geometry.js', '../src/validation/slab_support.js', '../src/validation/checks.js']
  .forEach(p => require(p));
const K = global.ARCHKB;

const model = K.model.build(require('../config/building_default.js'));
const keep = new Set();
for (const slab of model.componentsByType('slab')) {
  keep.add(`REL-SLB-${slab.level}-${slab.bay}-Y_MIN`);
  keep.add(`REL-SLB-${slab.level}-${slab.bay}-X_MIN`);
}
const legacy = Object.assign({}, model, {
  relations: model.relations.filter(r => r.kind !== 'slab_on_beam' || keep.has(r.id))
});

const v = K.slabSupport.validate(legacy, 'legacy-2-edge ');
const c7 = K.checks.run(legacy).checks.find(c => c.id === 'C7-SLAB-EDGE-SUPPORT');

console.log(`replay: 旧缺陷模型（每板 2 条边梁）关系 ${legacy.relations.length} 条，其中边梁 ${legacy.relations.filter(r => r.kind === 'slab_on_beam').length} 条`);
console.log(`C7-SLAB-EDGE-SUPPORT: ${c7.pass ? 'PASS' : 'FAIL'} :: ${c7.detail}`);
console.log(`summary: 期望边 ${v.analysis.summary.edges_expected} / 实得 ${v.analysis.summary.edges_found}；完整板 ${v.analysis.summary.complete_slabs}/${v.analysis.summary.slabs}；问题 ${v.analysis.problems.length} 条`);
const ok = !c7.pass && v.analysis.summary.edges_found === 72 && v.analysis.summary.complete_slabs === 0;
console.log(ok
  ? 'NEGATIVE-CONTROL OK：C7 能识别"每板仅两侧支承"的真实缺陷（缺 72 条边）'
  : 'NEGATIVE-CONTROL BROKEN：检查未能拒绝旧缺陷模型');
process.exitCode = ok ? 0 : 1;