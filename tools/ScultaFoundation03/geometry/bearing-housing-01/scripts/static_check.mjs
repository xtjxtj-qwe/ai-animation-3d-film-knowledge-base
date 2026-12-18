#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02 - Stage A static checks only.
// Reads text and runs syntax parsers. NEVER executes Sculta/Blender/Three.js,
// NEVER generates or inspects a formal GLB, NEVER consumes model tokens.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.existsSync(path.join(TASK, rel)) ? fs.readFileSync(path.join(TASK, rel), 'utf8') : null;
const results = [];
const add = (id, name, status, detail) => results.push({ id, name, status, detail });

// 1. required files
const REQUIRED = [
  'bearing_housing.sculta', 'MODEL_SPEC.md', 'VALIDATION_PLAN.md', 'TASK_REPORT.md',
  'EVIDENCE_INDEX.md', 'run_local.ps1', '.gitignore',
  'scripts/check_geometry.mjs', 'scripts/import_blender.py',
  'scripts/parse_threejs.mjs', 'scripts/validate_evidence.mjs',
];
const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(TASK, f)));
add('A1', 'Stage A required files present', missing.length ? 'FAIL' : 'PASS',
  missing.length ? 'missing: ' + missing.join(', ') : `${REQUIRED.length}/${REQUIRED.length}`);

const model = read('bearing_housing.sculta') || '';
const check = read('scripts/check_geometry.mjs') || '';
const ps1 = read('run_local.ps1') || '';
const ev = read('scripts/validate_evidence.mjs') || '';

// 2. model parameters
const specPairs = [
  ['base_l = 120', /base_l\s*=\s*120/],
  ['base_w = 50', /base_w\s*=\s*50/],
  ['base_t = 12', /base_t\s*=\s*12/],
  ['body_od = 70', /body_od\s*=\s*70/],
  ['body_w = 50', /body_w\s*=\s*50/],
  ['body_z = 48', /body_z\s*=\s*48/],
  ['bore_d = 30', /bore_d\s*=\s*30/],
  ['foot_d = 10', /foot_d\s*=\s*10/],
  ['foot_x = 45', /foot_x\s*=\s*45/],
  ['foot_y = 15', /foot_y\s*=\s*15/],
  ['chamfer = 2', /chamfer\s*=\s*2/],
  ['units mm', /units\("mm"\)/],
];
const badSpec = specPairs.filter(([, re]) => !re.test(model)).map(([n]) => n);
add('A2', 'model parameters match task spec', badSpec.length ? 'FAIL' : 'PASS',
  badSpec.length ? 'missing: ' + badSpec.join(', ') : `${specPairs.length}/${specPairs.length}`);

// 3. four mounting holes at (+/-45, +/-15)
const coordTuples = [
  /\(\s*foot_x\s*,\s*foot_y\s*,\s*0\s*\)/,
  /\(\s*foot_x\s*,\s*-foot_y\s*,\s*0\s*\)/,
  /\(\s*-foot_x\s*,\s*foot_y\s*,\s*0\s*\)/,
  /\(\s*-foot_x\s*,\s*-foot_y\s*,\s*0\s*\)/,
];
const badHoles = coordTuples.filter((re) => !re.test(model)).length;
add('A3', 'four mounting holes at +/-45,+/-15', badHoles ? 'FAIL' : 'PASS', `missing tuples=${badHoles}`);

// 4. bearing bore along Y
const boreOk = /cyl\(bore_d\s*\/\s*2,\s*body_w\s*\+\s*10,\s*segs=96,\s*axis=y,\s*at=\(0,\s*0,\s*body_z\)\)/.test(model)
  && /\|\s*cut\(_bore\)/.test(model);
add('A4', 'bearing bore is a real Y-axis through cut', boreOk ? 'PASS' : 'FAIL', 'axis=y cutter + cut(_bore)');

// 5. two ribs, real solids, X symmetry
const ribOk = (model.match(/extrude2d\(/g) || []).length === 2
  && (model.match(/\|\s*rot\(90,\s*0,\s*0\)/g) || []).length === 2
  && /rib_r_pts\s*=\s*\[\(18,\s*10\),\s*\(48,\s*10\),\s*\(18,\s*50\)\]/.test(model)
  && /rib_l_pts\s*=\s*\[\(-48,\s*10\),\s*\(-18,\s*10\),\s*\(-18,\s*50\)\]/.test(model)
  && /add\(rib_r\)/.test(model) && /add\(rib_l\)/.test(model);
add('A5', 'two real symmetric rib solids', ribOk ? 'PASS' : 'FAIL', 'extrude2d x2 + rot(90,0,0) x2 + mirrored profiles');

// 6. continuous-solid design intent via volumetric overlaps
const chainOk = /housing\s*=\s*base[\s\S]*?\|\s*add\(support\)[\s\S]*?\|\s*add\(body\)[\s\S]*?\|\s*add\(rib_r\)[\s\S]*?\|\s*add\(rib_l\)[\s\S]*?\|\s*cut\(_bore\)/.test(model);
const overlapOk = /box\(50,\s*body_w,\s*22,\s*z0=10\)/.test(model)
  && /cyl\(body_od\s*\/\s*2,\s*body_w,\s*segs=96,\s*axis=y,\s*at=\(0,\s*0,\s*body_z\)\)/.test(model);
add('A6', 'single-solid design intent via overlapping booleans', chainOk && overlapOk ? 'PASS' : 'FAIL',
  `chain=${chainOk} overlaps=${overlapOk} (design intent only, not topology result)`);

// 7. native bevel labelled as chamfer, not fillet
const chamferOk = /bevel\(vertical,\s*chamfer,\s*segs=1\)/.test(model)
  && /native `bevel`/.test(read('MODEL_SPEC.md') || '')
  && /NOT a fillet/i.test(read('MODEL_SPEC.md') || '');
add('A7', 'chamfer is native bevel and not called fillet', chamferOk ? 'PASS' : 'FAIL', 'bevel(vertical,2) + explicit non-fillet wording');

// 8. measurement script does not read authored input
const noInputRead = !/bearing_housing\.sculta/.test(check) && !/readFileSync\([^)]*\.sculta/.test(check);
add('A8', 'geometry check never reads .sculta as measurement', noInputRead ? 'PASS' : 'FAIL', 'no .sculta reference in check_geometry.mjs');

// 9. independent GLB observation and honest missing-data status
const independent = /POSITION/.test(check) && /NORMAL/.test(check) && /stdout/.test(check) && /readObservation/.test(check);
const honest = /NOT_TESTED/.test(check) && /counts\.FAIL\s*>\s*0\s*\?\s*'FAIL'/.test(check)
  && /counts\.NOT_TESTED\s*>\s*0\s*\?\s*'NOT_TESTED'/.test(check);
add('A9', 'GLB-independent measurement + no automatic PASS', independent && honest ? 'PASS' : 'FAIL',
  `independent=${independent} honestStatus=${honest}`);

// 10. run_local propagates every step exit code
const exitGuards = (ps1.match(/if \(\$[^)]*Exit -ne 0\) \{ exit /g) || []).length;
const nonAscii = [...ps1].filter((c) => c.charCodeAt(0) > 127).length;
add('A10', 'run_local strict exit propagation + pure ASCII', exitGuards >= 5 && nonAscii === 0 ? 'PASS' : 'FAIL',
  `exit_guards=${exitGuards} non_ascii=${nonAscii}`);

// 11. evidence validator coverage
const evOk = /createHash\('sha256'\)/.test(ev) && /glTF/.test(ev) && /input_sha256/.test(ev)
  && /geometry_check/.test(ev) && /blender_import/.test(ev) && /threejs_parse/.test(ev)
  && /webgl_render/.test(ev) && /'NOT_TESTED'/.test(ev);
add('A11', 'evidence validator covers SHA/GLB header/input/downstream', evOk ? 'PASS' : 'FAIL', 'coverage flags');

// 12. syntax checks (no modeling execution)
const syntax = [];
for (const f of ['scripts/check_geometry.mjs', 'scripts/parse_threejs.mjs', 'scripts/validate_evidence.mjs', 'scripts/static_check.mjs']) {
  try { execFileSync(process.execPath, ['--check', path.join(TASK, f)], { stdio: 'pipe' }); syntax.push(`${f}:OK`); }
  catch { syntax.push(`${f}:FAIL`); }
}
try {
  execFileSync('python', ['-m', 'py_compile', path.join(TASK, 'scripts/import_blender.py')], { stdio: 'pipe' });
  syntax.push('scripts/import_blender.py:OK');
} catch { syntax.push('scripts/import_blender.py:FAIL'); }
const syntaxOk = syntax.every((s) => s.endsWith(':OK'));
add('A12', 'JS/Python syntax checks', syntaxOk ? 'PASS' : 'FAIL', syntax.join(' '));

// 13. PowerShell parser check
let psParse = 'FAIL';
try {
  const cmd = "$e=$null;$t=$null;[System.Management.Automation.Language.Parser]::ParseFile('" +
    path.join(TASK, 'run_local.ps1').replace(/'/g, "''") + "',[ref]$t,[ref]$e)|Out-Null;if($e.Count -eq 0){'OK'}else{'FAIL'}";
  const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8' });
  psParse = out.trim().endsWith('OK') ? 'OK' : 'FAIL';
} catch {}
add('A13', 'PowerShell parser check', psParse === 'OK' ? 'PASS' : 'FAIL', `parser=${psParse}`);

// 14. stage A produced no formal GLB
const glbs = [];
(function walk(d, rel = '') {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const r = rel ? rel + '/' + e.name : e.name;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, r);
    else if (e.name.toLowerCase().endsWith('.glb')) glbs.push(r);
  }
})(TASK);
add('A14', 'no formal GLB produced in Stage A', glbs.length === 0 ? 'PASS' : 'FAIL', glbs.length ? glbs.join(', ') : 'none');

const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const overall = counts.FAIL ? 'FAIL' : 'PASS';
console.log(JSON.stringify({ task: 'TASK-SCULTA-03-GEOMETRY-02', mode: 'stage-a-static-only', counts, checks: results, overall }, null, 2));
process.exit(overall === 'PASS' ? 0 : 1);
