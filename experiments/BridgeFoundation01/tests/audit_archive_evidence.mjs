import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const ROOT = path.resolve(EXP, '..', '..');
const TASK = 'BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01';
const AUDIT_SHA = '2d8627e6811d767c7e34b79c6b4943497395980a';
const MAIN_SHA = '2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f';
const RUN_ID_ENV = process.env.STAGE23_ARCHIVE_RUN_ID || '';
const checks = [];
const failures = [];
const chk = (id, ok, detail) => {
  checks.push({ id, status: ok ? 'PASS' : 'FAIL', detail });
  if (!ok) failures.push(`${id}: ${detail}`);
};
const existsFile = relPath => {
  const full = path.join(ROOT, relPath);
  return fs.existsSync(full) && fs.statSync(full).isFile();
};
const readJson = relPath => JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
const sha256File = relPath => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, relPath))).digest('hex');

const PATHS = {
  dp: 'experiments/BridgeFoundation01/validation/document_path_report.json',
  rm: 'experiments/BridgeFoundation01/validation/render_manifest.json',
  ar: 'experiments/BridgeFoundation01/validation/archive_consistency_report.json',
  dpLog: 'experiments/BridgeFoundation01/logs/document_path_check.log',
  rmLog: 'experiments/BridgeFoundation01/logs/render_manifest.log',
  arLog: 'experiments/BridgeFoundation01/logs/archive_consistency.log',
};
for (const [k, relPath] of Object.entries(PATHS)) {
  if (!existsFile(relPath)) {
    console.error(`FINAL AUDIT FAIL: missing ${k} (${relPath})`);
    process.exit(1);
  }
}
const dp = readJson(PATHS.dp);
const rm = readJson(PATHS.rm);
const ar = readJson(PATHS.ar);
const dpSha = sha256File(PATHS.dp);
const rmSha = sha256File(PATHS.rm);
const arSha = sha256File(PATHS.ar);
const dpLogSha = sha256File(PATHS.dpLog);
const rmLogSha = sha256File(PATHS.rmLog);
const arLogSha = sha256File(PATHS.arLog);

const logInfo = (relPath, report, marker, runId) => {
  const text = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const lines = text.split(/\r?\n/);
  const headers = lines.filter(l => /^\[[^\]]+\] run=\S+ /.test(l));
  const first = lines[0] || '';
  const ok = headers.length === 1 && !!runId && first.startsWith(`[${report?.generated_at}] run=${runId} `) && first.includes(marker);
  return { path: relPath, sha256: sha256File(relPath), header_count: headers.length, first_line: first, ok };
};
const runId = dp.run_id || '';
const runIdsSame = !!runId && rm.run_id === runId && ar.run_id === runId && (!RUN_ID_ENV || RUN_ID_ENV === runId);
chk('E01', runIdsSame, `dp=${dp.run_id} rm=${rm.run_id} ar=${ar.run_id} env=${RUN_ID_ENV || '(unset)'}`);

const t1 = Date.parse(dp.generated_at);
const t2 = Date.parse(rm.generated_at);
const t3 = Date.parse(ar.generated_at);
const orderOk = Number.isFinite(t1) && Number.isFinite(t2) && Number.isFinite(t3) && t1 < t2 && t2 < t3;
chk('E02', orderOk, `document_path=${dp.generated_at} render_manifest=${rm.generated_at} archive_consistency=${ar.generated_at}`);

const dpLog = logInfo(PATHS.dpLog, dp, 'DOCUMENT PATH CHECK', runId);
const rmLog = logInfo(PATHS.rmLog, rm, 'render manifest:', runId);
const arLog = logInfo(PATHS.arLog, ar, 'archive consistency:', runId);
chk('E03', dpLog.ok && rmLog.ok && arLog.ok, `dpFresh=${dpLog.ok}/${dpLog.header_count} rmFresh=${rmLog.ok}/${rmLog.header_count} arFresh=${arLog.ok}/${arLog.header_count}`);

const dpResults = Array.isArray(dp.results) ? dp.results : [];
const dpResultPass = dpResults.filter(r => r.status === 'PASS').length;
const dpResultFail = dpResults.filter(r => r.status === 'FAIL').length;
const dpSelfOk = dp.self_tests && dp.self_tests.total > 0 && dp.self_tests.passed === dp.self_tests.total && dp.self_tests.failed === 0;
const dpOk = dp.ok === true && dp.totals?.failed === 0 && dp.totals?.passed === dp.totals?.references_checked && dpResults.length === dp.totals?.references_checked && dpResultPass === dp.totals?.passed && dpResultFail === 0 && dpSelfOk && dp.markdown_files_scanned > 0 && dp.run_id === runId;
chk('E04', dpOk, `ok=${dp.ok} files=${dp.markdown_files_scanned} total=${dp.totals?.references_checked} PASS=${dp.totals?.passed} FAIL=${dp.totals?.failed} resultPASS=${dpResultPass} resultFAIL=${dpResultFail} self=${dp.self_tests?.passed}/${dp.self_tests?.total} failed=${dp.self_tests?.failed}`);

const rmEntries = Array.isArray(rm.entries) ? rm.entries : [];
const rmPaths = rmEntries.map(e => e.path);
const rmUnique = new Set(rmPaths).size === rmEntries.length;
const rmAllExist = rmEntries.length > 0 && rmEntries.every(e => existsFile(path.join('experiments/BridgeFoundation01', e.path)));
const rmAllHash = rmEntries.length > 0 && rmEntries.every(e => {
  const relPath = path.join('experiments/BridgeFoundation01', e.path);
  const full = path.join(ROOT, relPath);
  return existsFile(relPath) && sha256File(relPath) === e.sha256 && fs.statSync(full).size === e.bytes;
});
const rmEntryDp = rmEntries.find(e => e.path === 'validation/document_path_report.json');
const rmInput = rm.inputs?.document_path_report;
const rmInputOk = !!rmInput && rmInput.path === PATHS.dp && rmInput.generated_at === dp.generated_at && rmInput.run_id === runId && rmInput.sha256 === dpSha && rmInput.ok === true && rmInput.failed === 0 && rmInput.references_checked === dp.totals?.references_checked && rmInput.passed === dp.totals?.passed && rmInput.self_tests_passed === dp.self_tests?.passed && rmInput.self_tests_total === dp.self_tests?.total;
const rmDpEntryOk = !!rmEntryDp && rmEntryDp.sha256 === dpSha && rmEntryDp.bytes === fs.statSync(path.join(ROOT, PATHS.dp)).size;
const selfPaths = ['validation/render_manifest.json', 'validation/archive_consistency_report.json', 'logs/archive_consistency.log'];
const rmSelfExcluded = Array.isArray(rm.excluded_self_evidence) && selfPaths.every(p => rm.excluded_self_evidence.includes(p)) && selfPaths.every(p => !rmPaths.includes(p));
const rmBindingPolicyOk = Array.isArray(rm.binding_policy?.excluded_self_evidence) && selfPaths.every(p => rm.binding_policy.excluded_self_evidence.some(x => x.path === p)) && rm.binding_policy.excluded_self_evidence.every(x => !rmPaths.includes(x.path));
const rmOk = rm.allOk === true && rm.totals?.failed === 0 && rm.totals?.passed === rm.totals?.checks && Array.isArray(rm.checks) && rm.checks.length === rm.totals?.checks && rm.checks.every(c => c.status === 'PASS') && rm.totals?.files === rmEntries.length && rmUnique && rmAllExist && rmAllHash && rm.run_id === runId && rmInputOk && rmDpEntryOk && rmSelfExcluded && rmBindingPolicyOk;
chk('E05', rmOk, `allOk=${rm.allOk} files=${rm.totals?.files} entries=${rmEntries.length} checks=${rm.totals?.passed}/${rm.totals?.checks} unique=${rmUnique} exists=${rmAllExist} rehash=${rmAllHash} inputOk=${rmInputOk} dpEntryOk=${rmDpEntryOk} selfExcluded=${rmSelfExcluded} policy=${rmBindingPolicyOk}`);

const arChecks = Array.isArray(ar.checks) ? ar.checks : [];
const expectedIds = Array.from({ length: 24 }, (_, i) => `A${String(i + 1).padStart(2, '0')}`);
const arAllLegacyOk = expectedIds.every(id => { const c = arChecks.find(x => x.id === id); return c && c.status === 'PASS'; });
const arAllPass = arChecks.length === 24 && arAllLegacyOk && ar.ok === true && ar.totals?.failed === 0 && ar.totals?.passed === ar.totals?.tests && ar.totals?.tests === 24 && ar.run_id === runId;
const arLineageOk = ar.lineage?.document_path_report?.sha256 === dpSha && ar.lineage?.document_path_report?.generated_at === dp.generated_at && ar.lineage?.document_path_report?.run_id === runId && ar.lineage?.render_manifest?.sha256 === rmSha && ar.lineage?.render_manifest?.generated_at === rm.generated_at && ar.lineage?.render_manifest?.run_id === runId;
const a20Actual = arChecks.find(x => x.id === 'A20')?.actual || '';
const a18Actual = arChecks.find(x => x.id === 'A18')?.actual || '';
const arCountOk = ar.render_manifest_files === rm.totals?.files && ar.render_manifest_files === rmEntries.length && ar.render_manifest_checks?.allOk === true && ar.render_manifest_checks?.passed === rm.totals?.passed && ar.render_manifest_checks?.checks === rm.totals?.checks && ar.render_manifest_checks?.files === rm.totals?.files && ar.render_manifest_checks?.entries === rmEntries.length && a20Actual.includes(`files=${rm.totals?.files}`) && a20Actual.includes(`entries=${rmEntries.length}`) && a18Actual.includes(`total=${dp.totals?.references_checked}`) && a18Actual.includes(`PASS=${dp.totals?.passed}`) && a18Actual.includes(`FAIL=${dp.totals?.failed}`);
const arOk = arAllPass && arLineageOk && arCountOk;
chk('E06', arOk, `legacy24Pass=${arAllLegacyOk} totals=${ar.totals?.passed}/${ar.totals?.tests} lineage=${arLineageOk} manifestFiles=${rm.totals?.files} archiveFilesRead=${ar.render_manifest_files} countOk=${arCountOk}`);

const ec = ar.evidence_classification || {};
const ecNew = Array.isArray(ec.newly_generated_this_run) ? ec.newly_generated_this_run : [];
const ecReused = Array.isArray(ec.reused_from_audit) ? ec.reused_from_audit : [];
const ecSelf = Array.isArray(ec.self_referential_excluded_from_manifest) ? ec.self_referential_excluded_from_manifest : [];
const classificationOk = ecNew.length === 3 && ecNew.includes(PATHS.dp) && ecNew.includes(PATHS.rm) && ecNew.includes(PATHS.ar) && ecReused.length === 12 && ecSelf.length === 3 && selfPaths.every(p => ecSelf.includes(p)) && ec.historical_technical_results_rerun === false;
chk('E07', classificationOk, `new=${ecNew.length} reused=${ecReused.length} selfExcluded=${ecSelf.length} historicalRerun=${ec.historical_technical_results_rerun}`);

const protectedDirs = [
  'experiments/BridgeFoundation01/src',
  'experiments/BridgeFoundation01/config',
  'experiments/BridgeFoundation01/assets',
  'experiments/BridgeFoundation01/drawings',
  'experiments/BridgeFoundation01/renders',
  'experiments/BridgeFoundation01/lessons',
  'experiments/BridgeFoundation01/knowledge',
];
const protectedValidation = [
  'experiments/BridgeFoundation01/validation/model_structure_checks.json',
  'experiments/BridgeFoundation01/validation/node_test_results.json',
  'experiments/BridgeFoundation01/validation/negative_test_results.json',
  'experiments/BridgeFoundation01/validation/variant_test_results.json',
  'experiments/BridgeFoundation01/validation/hash_test_results.json',
  'experiments/BridgeFoundation01/validation/svg_parameter_report.json',
  'experiments/BridgeFoundation01/validation/blender_geometry_report.json',
  'experiments/BridgeFoundation01/validation/browser_qa_report.json',
  'experiments/BridgeFoundation01/validation/video_render_report.json',
  'experiments/BridgeFoundation01/validation/video_frame_object_evidence.json',
  'experiments/BridgeFoundation01/validation/scene_screenshots.json',
  'experiments/BridgeFoundation01/validation/document_consistency_report.json',
  'experiments/BridgeFoundation01/logs/document_consistency.log',
];
let protectedDiff = '';
try {
  protectedDiff = execFileSync('git', ['diff', '--name-only', AUDIT_SHA, '--', ...protectedDirs, ...protectedValidation], { cwd: ROOT, encoding: 'utf8' }).trim();
} catch (e) {
  protectedDiff = 'git_error:' + e.message;
}
chk('E08', protectedDiff === '', protectedDiff || 'protected diff empty');

let mainNow = '', originMainNow = '';
try {
  mainNow = execFileSync('git', ['rev-parse', 'main'], { cwd: ROOT, encoding: 'utf8' }).trim();
  originMainNow = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: ROOT, encoding: 'utf8' }).trim();
} catch (e) {
  mainNow = 'git_error';
  originMainNow = 'git_error';
}
chk('E09', mainNow === MAIN_SHA && originMainNow === MAIN_SHA, `main=${mainNow} origin/main=${originMainNow}`);

const summary = {
  generated_by: 'tests/audit_archive_evidence.mjs',
  generated_at: new Date().toISOString(),
  task: TASK,
  read_only: true,
  ok: failures.length === 0,
  run_id: runId,
  checks,
  failures,
  order: {
    document_path_report_at: dp.generated_at,
    render_manifest_at: rm.generated_at,
    archive_consistency_report_at: ar.generated_at,
    strict_order: orderOk,
  },
  reports: {
    document_path_report: {
      path: PATHS.dp,
      generated_at: dp.generated_at,
      run_id: dp.run_id,
      sha256: dpSha,
      ok: dp.ok,
      markdown_files_scanned: dp.markdown_files_scanned,
      references_checked: dp.totals?.references_checked,
      passed: dp.totals?.passed,
      failed: dp.totals?.failed,
      self_tests_passed: dp.self_tests?.passed,
      self_tests_total: dp.self_tests?.total,
    },
    render_manifest: {
      path: PATHS.rm,
      generated_at: rm.generated_at,
      run_id: rm.run_id,
      sha256: rmSha,
      allOk: rm.allOk,
      files: rm.totals?.files,
      entries: rmEntries.length,
      checks_passed: rm.totals?.passed,
      checks_total: rm.totals?.checks,
    },
    archive_consistency_report: {
      path: PATHS.ar,
      generated_at: ar.generated_at,
      run_id: ar.run_id,
      sha256: arSha,
      ok: ar.ok,
      checks_passed: ar.totals?.passed,
      checks_total: ar.totals?.tests,
      render_manifest_files_read: ar.render_manifest_files,
    },
  },
  logs: {
    document_path_check: { path: PATHS.dpLog, sha256: dpLogSha, header_count: dpLog.header_count, fresh_single_run: dpLog.ok },
    render_manifest: { path: PATHS.rmLog, sha256: rmLogSha, header_count: rmLog.header_count, fresh_single_run: rmLog.ok },
    archive_consistency: { path: PATHS.arLog, sha256: arLogSha, header_count: arLog.header_count, fresh_single_run: arLog.ok },
  },
  manifest_files: rm.totals?.files ?? null,
  archive_report_manifest_files: ar.render_manifest_files ?? null,
  self_referential_in_manifest: false,
  protected_diff: protectedDiff || 'empty',
  main_sha: mainNow,
  origin_main_sha: originMainNow,
};
const status = summary.ok ? 'PASS' : 'FAIL';
console.log(`[${summary.generated_at}] run=${runId || 'UNSET'} FINAL ARCHIVE EVIDENCE AUDIT: ${status}`);
console.log(JSON.stringify(summary, null, 2));
if (failures.length) {
  console.error('FINAL AUDIT FAILURES:\n' + failures.join('\n'));
  process.exit(1);
}
process.exit(0);