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
  'scripts/version_policy.py', 'scripts/version_policy.mjs',
  'scripts/test_version_policy.py', 'scripts/test_version_policy.mjs',
];
const missing = REQUIRED.filter((f) => !fs.existsSync(path.join(TASK, f)));
add('A1', 'Stage A required files present', missing.length ? 'FAIL' : 'PASS',
  missing.length ? 'missing: ' + missing.join(', ') : `${REQUIRED.length}/${REQUIRED.length}`);

const model = read('bearing_housing.sculta') || '';
const check = read('scripts/check_geometry.mjs') || '';
const ps1 = read('run_local.ps1') || '';
const ev = read('scripts/validate_evidence.mjs') || '';
const blenderPy = read('scripts/import_blender.py') || '';
const threeJs = read('scripts/parse_threejs.mjs') || '';
const vPolicyPy = read('scripts/version_policy.py') || '';
const vPolicyJs = read('scripts/version_policy.mjs') || '';
const testPy = read('scripts/test_version_policy.py') || '';
const testJs = read('scripts/test_version_policy.mjs') || '';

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
for (const f of ['scripts/check_geometry.mjs', 'scripts/parse_threejs.mjs', 'scripts/validate_evidence.mjs', 'scripts/static_check.mjs', 'scripts/version_policy.mjs', 'scripts/test_version_policy.mjs', 'scripts/synthetic_test.mjs']) {
  try { execFileSync(process.execPath, ['--check', path.join(TASK, f)], { stdio: 'pipe' }); syntax.push(`${f}:OK`); }
  catch { syntax.push(`${f}:FAIL`); }
}
for (const f of ['scripts/import_blender.py', 'scripts/version_policy.py', 'scripts/test_version_policy.py']) {
  try { execFileSync('python', ['-m', 'py_compile', path.join(TASK, f)], { stdio: 'pipe' }); syntax.push(`${f}:OK`); }
  catch { syntax.push(`${f}:FAIL`); }
}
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
    // Synthetic test sandbox holds a GLB byte stub only; exclude it so a
    // concurrent synthetic run cannot produce a false A14 failure.
    if (e.isDirectory() && r === '.synthetic-test') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, r);
    else if (e.name.toLowerCase().endsWith('.glb')) glbs.push(r);
  }
})(TASK);
add('A14', 'no formal GLB produced in Stage A (excludes synthetic sandbox)', glbs.length === 0 ? 'PASS' : 'FAIL', glbs.length ? glbs.join(', ') : 'none');

// FIX-01-C: regression checks for the two audit findings.
// A15: non-empty required-evidence check present in the validator.
const emptyCheck = /b\s*===\s*0\s*&&\s*!EMPTY_OK\.has\(rel\)/.test(ev)
  && /empty required evidence/.test(ev)
  && /const EMPTY_OK\s*=\s*new Set\(\['evidence\/raw\/sculta\/stderr\.txt'\]\)/.test(ev);
add('A15', 'validator enforces non-empty required evidence', emptyCheck ? 'PASS' : 'FAIL',
  'empty_guard for bytes===0 outside stderr allowlist');

// A16: stderr is the sole allowed-empty file and is still recorded PRESENT/bytes.
const stderrOnly = (ev.match(/EMPTY_OK\s*=\s*new Set\(\[([^\]]*)\]\)/) || [])[1] || '';
const stderrEmptyOk = /stderr\.txt/.test(stderrOnly) && (stderrOnly.match(/'/g) || []).length === 2
  && /empty_allowed:\s*EMPTY_OK\.has\(rel\)/.test(ev) && /empty:\s*files\.filter/.test(ev);
add('A16', 'stderr sole allowed-empty file, recorded PRESENT bytes=0', stderrEmptyOk ? 'PASS' : 'FAIL',
  `allowlist=[${stderrOnly.trim()}]`);

// FIX-02-C: real import + call relationship, not mere string presence.
// A17: Blender script imports version_policy.py AND calls its function; mismatch
//      aborts BEFORE import with FAIL + non-zero exit.
const blImport = /from version_policy import[^\n]*blender_version_matches/.test(blenderPy);
const blCall = /result\['version_ok'\]\s*=\s*blender_version_matches\(bpy\.app\.version_string\)/.test(blenderPy);
const blGuard = /if not result\['version_ok'\]/.test(blenderPy)
  && /result\['status'\]\s*=\s*'FAIL'/.test(blenderPy)
  && /exit_code\s*=\s*4/.test(blenderPy)
  && /if not result\['version_ok'\][\s\S]*?else:\s*\n\s*exit_code\s*=\s*do_import\(\)/.test(blenderPy);
const blNoLocal = !/def version_matches/.test(blenderPy); // no inline re-implementation
const blVer = blImport && blCall && blGuard && blNoLocal;
add('A17', 'Blender imports+calls policy; mismatch aborts before import', blVer ? 'PASS' : 'FAIL',
  `import=${blImport} call=${blCall} guard=${blGuard} no_local=${blNoLocal}`);

// A18: Three.js script imports version_policy.mjs AND calls its function; mismatch
//      aborts BEFORE parse with FAIL + non-zero exit.
const thImport = /import\s*\{[^}]*threeVersionMatches[^}]*\}\s*from\s*'\.\/version_policy\.mjs'/.test(threeJs);
const thCall = /result\.version_ok\s*=\s*threeVersionMatches\(threePkg\.version\)/.test(threeJs);
const thGuard = /if \(!result\.version_ok\)/.test(threeJs)
  && /result\.status\s*=\s*'FAIL'/.test(threeJs)
  && /exitCode\s*=\s*2/.test(threeJs)
  && /THREE_VERSION_MISMATCH/.test(threeJs);
const thNoLocal = !/const versionMatches\s*=/.test(threeJs); // no inline re-implementation
const thVer = thImport && thCall && thGuard && thNoLocal;
add('A18', 'Three.js imports+calls policy; mismatch aborts before parse', thVer ? 'PASS' : 'FAIL',
  `import=${thImport} call=${thCall} guard=${thGuard} no_local=${thNoLocal}`);

// A19: validator imports the SAME policy module; no local version re-implementation.
const evImport = /import\s*\{[^}]*normalizeVersion[^}]*blenderVersionMatches[^}]*threeVersionMatches[^}]*\}\s*from\s*'\.\/version_policy\.mjs'/.test(ev);
const evCall = /blenderVersionMatches\(bl\?\.blender_version\)/.test(ev)
  && /threeVersionMatches\(three\?\.three_version\)/.test(ev)
  && /blenderVerOk\s*&&\s*threeVerOk/.test(ev);
const evNoLocal = !/const normVer\s*=/.test(ev) && !/const REQ_BLENDER\s*=/.test(ev);
const verRecheck = evImport && evCall && evNoLocal;
add('A19', 'validator uses same policy module (no local re-implementation)', verRecheck ? 'PASS' : 'FAIL',
  `import=${evImport} call=${evCall} no_local=${evNoLocal}`);

// A21: both unit tests import the production policy module (direct, no copy).
const testPyImports = /from version_policy import/.test(testPy)
  && /blender_version_matches/.test(testPy) && /three_version_matches/.test(testPy);
const testJsImports = /import\s*\{[^}]*blenderVersionMatches[^}]*threeVersionMatches[^}]*\}\s*from\s*'\.\/version_policy\.mjs'/.test(testJs);
const unitDirect = testPyImports && testJsImports;
add('A21', 'unit tests directly import production version policy', unitDirect ? 'PASS' : 'FAIL',
  `py=${testPyImports} js=${testJsImports}`);

// A22: policy modules define strict boundary rules matching the task table.
// Checked by distinctive tokens; exact behaviour is proven by the unit tests.
const pyStrict = /_STRICT_RE/.test(vPolicyPy) && /_BLENDER_RE/.test(vPolicyPy)
  && /REQUIRED_BLENDER\s*=\s*'4\.5\.10'/.test(vPolicyPy)
  && /REQUIRED_THREE\s*=\s*'0\.160\.0'/.test(vPolicyPy)
  && /not isinstance\(value, str\)/.test(vPolicyPy)
  && /allow_release_label/.test(vPolicyPy);
const jsStrict = /STRICT_RE/.test(vPolicyJs) && /BLENDER_RE/.test(vPolicyJs)
  && /REQUIRED_BLENDER\s*=\s*'4\.5\.10'/.test(vPolicyJs)
  && /REQUIRED_THREE\s*=\s*'0\.160\.0'/.test(vPolicyJs)
  && /typeof value !== 'string'/.test(vPolicyJs)
  && /allowReleaseLabel/.test(vPolicyJs);
add('A22', 'policy modules enforce strict triplet + LTS-label boundary', pyStrict && jsStrict ? 'PASS' : 'FAIL',
  `py_strict=${pyStrict} js_strict=${jsStrict}`);

// A20: original SHA256 / GLB header / input SHA / downstream checks intact.
const origIntact = /createHash\('sha256'\)/.test(ev) && /magic === 'glTF' && version === 2/.test(ev)
  && /inputHash\.ok/.test(ev) && /geometry !== 'PASS'/.test(ev)
  && /blender !== 'PASS'/.test(ev) && /threejs !== 'PASS'/.test(ev)
  && /webgl !== 'NOT_TESTED'/.test(ev);
add('A20', 'original SHA/GLB/input/downstream checks not weakened', origIntact ? 'PASS' : 'FAIL',
  `sha=${/createHash\('sha256'\)/.test(ev)} glb=${/magic === 'glTF'/.test(ev)} input=${/inputHash\.ok/.test(ev)}`);

// FIX-03-D: strict whole-input match + ASCII digits + expanded tests.
// Work on comment-stripped code so descriptive comments cannot trigger checks.
const pyCode = vPolicyPy.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n');
const jsCode = vPolicyJs.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');

// A23: Python policy uses re.fullmatch() (whole string), never re.match()+'$'.
const pyFull = /re\.fullmatch\(pattern, value\)/.test(pyCode)
  && !/re\.match\(/.test(pyCode)
  && !/re\.compile\(/.test(pyCode)
  && /_TRIPLET = r'\(\[0-9\]/.test(pyCode);
add('A23', 'Python policy uses re.fullmatch whole-string (no re.match/$)', pyFull ? 'PASS' : 'FAIL',
  `fullmatch=${/re\.fullmatch\(pattern, value\)/.test(pyCode)} no_match=${!/re\.match\(/.test(pyCode)}`);

// A24: JS policy guarantees whole-input consumption (m[0] === value) rather
// than relying on '$' anchors; patterns are unanchored bodies.
const jsFull = /fullConsume\(value, re\)/.test(jsCode)
  && /m\[0\] === value/.test(jsCode)
  && /m\.index === 0/.test(jsCode)
  && /const STRICT_RE = \/\(\[0-9\]/.test(jsCode)
  && !/\$\//.test(jsCode);
add('A24', 'JS policy enforces full-input consume (no $ anchor)', jsFull ? 'PASS' : 'FAIL',
  `consume=${/m\[0\] === value/.test(jsCode)} no_dollar=${!/\$\//.test(jsCode)}`);

// A25: both policies restrict digits to ASCII [0-9], no '\\d' anywhere in code.
const pyAscii = /\[0-9\]/.test(pyCode) && !/\\d/.test(pyCode);
const jsAscii = /\[0-9\]/.test(jsCode) && !/\\d/.test(jsCode);
add('A25', 'both policies use ASCII [0-9] only (no \\d)', pyAscii && jsAscii ? 'PASS' : 'FAIL',
  `py=${pyAscii} js=${jsAscii}`);

// FIX-04-A/B/C: A26 locks the unit-test inventory EXACTLY.
// Asserts the TEST INVENTORY only (count, id uniqueness/continuity, per-case
// input + expected). It never re-implements version behaviour - that is proven
// by running the tests themselves. Any missing/duplicate/extra ID, or any
// boundary case with expected != false, makes this check FAIL.
function parseCases(src, isPy) {
  const out = [];
  const re = isPy
    ? /^\s*\('(P\d+)',\s*'([^']*)',\s*(.+?),\s*(True|False)\),?\s*(?:#.*)?$/
    : /^\s*\['(J\d+)',\s*'([^']*)',\s*(.+?),\s*(true|false)\],?\s*(?:\/\/.*)?$/;
  for (const line of src.split('\n')) {
    const m = line.match(re);
    if (m) out.push({ id: m[1], tool: m[2], raw: m[3].trim(), expected: isPy ? m[4] === 'True' : m[4] === 'true' });
  }
  return out;
}
// Original FIX-02 16: [n, tool, pythonRawToken, jsRawToken, expected].
const origSpec = [
  [1, 'blender', "'4.5.10'", "'4.5.10'", true],
  [2, 'blender', "'4.5.10 LTS'", "'4.5.10 LTS'", true],
  [3, 'blender', "'4.5.11'", "'4.5.11'", false],
  [4, 'blender', "'4.6.0'", "'4.6.0'", false],
  [5, 'blender', "'4.5.10.1'", "'4.5.10.1'", false],
  [6, 'blender', "'4.5.10unexpected'", "'4.5.10unexpected'", false],
  [7, 'blender', "''", "''", false],
  [8, 'blender', 'None', 'null', false],
  [9, 'blender', '4510', '4510', false],
  [10, 'three', "'0.160.0'", "'0.160.0'", true],
  [11, 'three', "'0.161.0'", "'0.161.0'", false],
  [12, 'three', "'0.160.0.1'", "'0.160.0.1'", false],
  [13, 'three', "'0.160.0unexpected'", "'0.160.0unexpected'", false],
  [14, 'three', "''", "''", false],
  [15, 'three', 'None', 'null', false],
  [16, 'three', '1600', '1600', false],
];
// FIX-03 added 14 boundary cases: every input must carry expected=false.
const boundarySpec = [
  [17, 'blender', "'4.5.10\\n'"],
  [18, 'blender', "'4.5.10\\r\\n'"],
  [19, 'blender', "'4.5.10 LTS\\n'"],
  [20, 'blender', "'4.5.10 '"],
  [21, 'blender', "' 4.5.10'"],
  [22, 'blender', "'4.5.10\\tLTS'"],
  [23, 'three', "'0.160.0\\n'"],
  [24, 'three', "'0.160.0\\r\\n'"],
  [25, 'three', "'0.160.0 '"],
  [26, 'three', "' 0.160.0'"],
  [27, 'blender', "'４.５.１０'"],
  [28, 'blender', "'٤.٥.١٠'"],
  [29, 'three', "'０.１６０.０'"],
  [30, 'three', "'٠.١٦٠.٠'"],
];
function inventoryCheck(cases, prefix, isPy) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const ids = cases.map((c) => c.id);
  const exactly30 = cases.length === 30;
  const unique = new Set(ids).size === ids.length;
  const continuous = Array.from({ length: 30 }, (_, i) => prefix + (i + 1)).every((id) => byId.has(id));
  const origOk = origSpec.every(([n, tool, pyTok, jsTok, exp]) => {
    const c = byId.get(prefix + n);
    return !!c && c.tool === tool && c.expected === exp && c.raw === (isPy ? pyTok : jsTok);
  });
  const boundOk = boundarySpec.every(([n, tool, tok]) => {
    const c = byId.get(prefix + n);
    return !!c && c.tool === tool && c.expected === false && c.raw === tok;
  });
  return { exactly30, unique, continuous, origOk, boundOk,
    ok: exactly30 && unique && continuous && origOk && boundOk };
}
const pyInv = inventoryCheck(parseCases(testPy, true), 'P', true);
const jsInv = inventoryCheck(parseCases(testJs, false), 'J', false);
const testsLocked = pyInv.ok && jsInv.ok;
add('A26', 'unit tests exactly 30 unique continuous P1-P30/J1-J30, orig16 + 14 boundary expected=false', testsLocked ? 'PASS' : 'FAIL',
  `py(exact=${pyInv.exactly30},uniq=${pyInv.unique},seq=${pyInv.continuous},orig=${pyInv.origOk},bound=${pyInv.boundOk}) js(exact=${jsInv.exactly30},uniq=${jsInv.unique},seq=${jsInv.continuous},orig=${jsInv.origOk},bound=${jsInv.boundOk})`);

// A27: both unit tests still import production policy and define no local copy.
const pyNoLocalTest = !/def blender_version_matches/.test(testPy) && !/def three_version_matches/.test(testPy);
const jsNoLocalTest = !/function blenderVersionMatches/.test(testJs) && !/function threeVersionMatches/.test(testJs);
add('A27', 'unit tests import production policy; no local version logic', (testPyImports && testJsImports && pyNoLocalTest && jsNoLocalTest) ? 'PASS' : 'FAIL',
  `py_import=${testPyImports} js_import=${testJsImports} py_no_local=${pyNoLocalTest} js_no_local=${jsNoLocalTest}`);

// A28: production scripts still call the shared policy functions.
add('A28', 'production scripts still call shared policy functions', (blCall && thCall && evCall) ? 'PASS' : 'FAIL',
  `blender=${blCall} three=${thCall} validator=${evCall}`);

// A29: version mismatch still aborts before Blender import / Three.js parse.
add('A29', 'version mismatch aborts before import/parse', (blGuard && thGuard) ? 'PASS' : 'FAIL',
  `blender_guard=${blGuard} three_guard=${thGuard}`);

// A30: no inline version logic reintroduced; validator fix marker updated.
const noInline = blNoLocal && thNoLocal && evNoLocal
  && !/\bREQUIRED_VERSION\s*=\s*'4/.test(blenderPy)
  && /fix: 'FIX-03'/.test(ev) && !/fix: 'FIX-01'/.test(ev);
add('A30', 'no reverted inline version logic; validator fix=FIX-03', noInline ? 'PASS' : 'FAIL',
  `bl=${blNoLocal} th=${thNoLocal} ev=${evNoLocal} fix03=${/fix: 'FIX-03'/.test(ev)}`);

const counts = results.reduce((a, r) => { a[r.status] = (a[r.status] || 0) + 1; return a; }, {});
const overall = counts.FAIL ? 'FAIL' : 'PASS';
console.log(JSON.stringify({ task: 'TASK-SCULTA-03-GEOMETRY-02', mode: 'stage-a-static-only', counts, checks: results, overall }, null, 2));
process.exit(overall === 'PASS' ? 0 : 1);
