#!/usr/bin/env node
// TASK-DOUBAO-WORK-02 privacy redaction for committed evidence files.
// - Replaces local user profile and repository absolute paths with placeholders.
// - Redacts account/device IDs in auth status output.
// - Keeps only the task test session in the session list evidence.
// Raw unredacted files remain only in the ignored .local/ directory.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(taskRoot, '../..');
const userProfile = process.env.USERPROFILE || os.userInfo().homedir;
const taskSessionId = '38460946894407682';
const marker = 'REDACTED_FOR_PRIVACY';

function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
const replacements = [];
for (const [value, placeholder] of [
  [repoRoot, '<REPO_ROOT>'],
  [repoRoot.replace(/\\/g, '/'), '<REPO_ROOT>'],
  [repoRoot.replace(/\\/g, '\\\\'), '<REPO_ROOT>'],
  [userProfile, '<USER_PROFILE>'],
  [userProfile.replace(/\\/g, '/'), '<USER_PROFILE>'],
  [userProfile.replace(/\\/g, '\\\\'), '<USER_PROFILE>'],
]) {
  if (value) replacements.push([value, placeholder]);
}
replacements.sort((a, b) => b[0].length - a[0].length);

function replacePaths(text) {
  let out = text;
  for (const [value, placeholder] of replacements) {
    out = out.split(value).join(placeholder);
  }
  out = out.replace(/[A-Za-z]:\\Temp\\scoped_dir[^\r\n\s"']*qrcode\.png/gi, '<TEMP_QR_IMAGE_PATH>');
  out = out.replace(/[A-Za-z]:\/Temp\/scoped_dir[^\r\n\s"']*qrcode\.png/gi, '<TEMP_QR_IMAGE_PATH>');
  out = out.replace(/C:\\Users\\[^\\\s"']+/gi, '<USER_PROFILE>');
  out = out.replace(/C:\/Users\/[^/\s"']+/gi, '<USER_PROFILE>');
  // Catch path fragments left when a streaming chunk split a Windows repo path.
  out = out.replace(/mywork\\+AI\\+Project\\+AI代码动画与3D影视制作知识库/gi, '<REPO_ROOT>');
  out = out.replace(/mywork\/+AI\/+Project\/+AI代码动画与3D影视制作知识库/gi, '<REPO_ROOT>');
  return out;
}

function redactTextFile(rel, extra) {
  const full = path.join(taskRoot, rel);
  if (!fs.existsSync(full)) return;
  let txt = fs.readFileSync(full, 'utf8');
  txt = replacePaths(txt);
  if (extra) txt = extra(txt);
  if (/<USER_PROFILE>|<REPO_ROOT>|<TEMP_QR_IMAGE_PATH>/.test(txt) && !txt.includes(marker) && !full.endsWith('.jsonl')) {
    txt = `${txt}${txt.endsWith('\n') || !txt ? '' : '\n'}${marker}: local paths redacted; placeholders are not real execution paths.\n`;
  }
  fs.writeFileSync(full, txt, 'utf8');
  console.log(`REDACTED ${rel}`);
}

// Generic text/log evidence files: replace paths.
for (const rel of [
  'evidence/agent/flange_agent.stderr.log',
  'evidence/agent/blender_import.stdout.log',
  'evidence/agent/blender_import.stderr.log',
  'evidence/agent/three_gltf_check.stdout.log',
  'evidence/agent/three_gltf_check.stderr.log',
  'evidence/auth/login_qr_stdout.log',
  'evidence/auth/login_qr_stderr.log',
  'evidence/auth/auth_status_verify.stderr.txt',
  'evidence/usage/minimal_noninteractive.stderr.log',
  'evidence/usage/model_list.stderr.txt',
  'evidence/usage/session_list.stderr.log',
  'evidence/usage/session_export_38460946894407682.stderr.log',
]) {
  redactTextFile(rel);
}

// Auth status output: redact numeric user/device IDs and mark the file.
redactTextFile('evidence/auth/auth_status_verify.stdout.txt', (txt) => {
  let out = txt.replace(/用户 ID：\d+/g, '用户 ID：<REDACTED_USER_ID>');
  out = out.replace(/设备 ID：\d+/g, '设备 ID：<REDACTED_DEVICE_ID>');
  out = out.replace(/登录成功，账号已通过验证/g, '登录成功，账号已通过验证');
  if (!out.includes(marker)) out = `${out.trimEnd()}\n${marker}: account and device identifiers redacted; placeholders are not real identifiers.\n`;
  return out;
});
for (const rel of [
  'evidence/auth/auth_status_before_login.stdout.txt',
  'evidence/auth/auth_status_before_login.stderr.txt',
]) {
  redactTextFile(rel, (txt) => (txt.includes(marker) ? txt : `${txt}${txt.endsWith('\n') || !txt ? '' : '\n'}${marker}: paths redacted; placeholders are not real execution paths.\n`));
}

// Session list evidence: keep only this task's minimal test session entry.
const listPath = path.join(taskRoot, 'evidence/usage/session_list.stdout.json');
if (fs.existsSync(listPath)) {
  const raw = JSON.parse(fs.readFileSync(listPath, 'utf8'));
  const result = raw.result || {};
  const sessions = Array.isArray(result.sessions) ? result.sessions : [];
  const own = sessions.find((s) => s.session_id === taskSessionId) || null;
  const otherCount = sessions.filter((s) => s.session_id !== taskSessionId).length;
  const cleanedOwn = own ? { ...own, cwd: replacePaths(String(own.cwd || '')) } : null;
  raw.privacy_redaction = `${marker}: other account sessions and local absolute paths redacted; placeholders are not real execution paths.`;
  raw.result = {
    ...result,
    count: sessions.length,
    sessions: cleanedOwn ? [cleanedOwn] : [],
    redacted_other_sessions_count: otherCount,
  };
  fs.writeFileSync(listPath, JSON.stringify(raw) + '\n', 'utf8');
  console.log('REDACTED evidence/usage/session_list.stdout.json');
}

// Agent stream-jsonl: replace absolute paths while preserving valid JSONL structure.
function cleanValue(value) {
  if (typeof value === 'string') {
    return replacePaths(value).replace(/\b[A-Za-z]:\\+/g, '<REPO_ROOT>');
  }
  if (Array.isArray(value)) return value.map(cleanValue);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = cleanValue(v);
    return out;
  }
  return value;
}
const streamRel = 'evidence/agent/flange_agent.stream.jsonl';
const streamPath = path.join(taskRoot, streamRel);
if (fs.existsSync(streamPath)) {
  const lines = fs.readFileSync(streamPath, 'utf8').split(/\r?\n/).filter(Boolean);
  const outLines = [];
  for (const line of lines) {
    let obj;
    try { obj = JSON.parse(line); } catch { throw new Error('flange_agent.stream.jsonl contains non-JSON line'); }
    outLines.push(JSON.stringify(cleanValue(obj)));
  }
  fs.writeFileSync(streamPath, outLines.join('\n') + '\n', 'utf8');
  console.log(`REDACTED ${streamRel}`);
}

// Verify no targeted personal patterns remain in committed evidence text files.
function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}
const violations = [];
for (const full of walk(path.join(taskRoot, 'evidence'))) {
  if (!/\.(md|txt|log|json|jsonl|sculta)$/i.test(full)) continue;
  const s = fs.readFileSync(full, 'utf8');
  if (new RegExp(escapeRegExp(repoRoot)).test(s)) violations.push(`${path.relative(taskRoot, full)}:repo-root`);
  if (new RegExp(escapeRegExp(userProfile)).test(s)) violations.push(`${path.relative(taskRoot, full)}:user-profile`);
  if (/[A-Za-z]:\\Temp\\scoped_dir/i.test(s)) violations.push(`${path.relative(taskRoot, full)}:temp-qr-path`);
  if (/用户 ID：\d+/.test(s) || /设备 ID：\d+/.test(s)) violations.push(`${path.relative(taskRoot, full)}:account-id`);
}
if (violations.length) {
  console.error('PRIVACY_REMAINING=' + violations.join(', '));
  process.exit(1);
}
console.log('PRIVACY_SCAN=PASS');