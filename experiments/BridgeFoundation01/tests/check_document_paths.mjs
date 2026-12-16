import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const REPO = path.resolve(EXP, '../..');
const RUN_ID = process.env.STAGE23_ARCHIVE_RUN_ID || '';
const GENERATED_AT = new Date().toISOString();
const SKIP_DIR = new Set(['node_modules', '.git', '.obsidian', 'video_frames']);
const FILE_EXT_RE = /\.(md|markdown|js|mjs|cjs|json|svg|png|jpg|jpeg|mp4|html|py|tsx|ts|css|blend|txt|log|ya?ml)$/i;
const KNOWN_DIRS = new Set(['src', 'config', 'knowledge', 'lessons', 'tests', 'validation', 'drawings', 'renders', 'assets', 'logs', 'experiments', '00_Overview']);

function walk(dir, pred, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, pred, acc);
    else if (pred(p)) acc.push(p);
  }
  return acc;
}
function lineOf(text, idx) { return text.slice(0, idx).split('\n').length; }
function stripFrag(ref) { return ref.split('#')[0].split('?')[0]; }
function cleanToken(tok) {
  return tok.replace(/^[("'`【（]+/, '').replace(/[)"'`,;:：。，、；\]]+$/, '').trim();
}
function expandBraces(ref) {
  const m = ref.match(/\{([^{}]+)\}/);
  if (!m) return [ref];
  const parts = m[1].split(',').map(s => s.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) out.push(...expandBraces(ref.slice(0, m.index) + part + ref.slice(m.index + m[0].length)));
  return out;
}
function globToRegex(pattern) { return new RegExp('^' + pattern.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'); }
function resolveBaseCandidates(ref, mdFile) {
  const mdDir = path.dirname(mdFile);
  const list = [path.resolve(mdDir, ref), path.resolve(EXP, ref), path.resolve(REPO, ref), path.resolve(REPO, 'experiments', ref)];
  return [...new Set(list)];
}
const extraRoots = [EXP, path.join(REPO, '00_Overview'), path.join(REPO, 'experiments', 'ArchitectureFoundation01')].filter(fs.existsSync);
const basenameIndex = new Map();
for (const root of extraRoots) {
  for (const f of walk(root, () => true)) {
    const b = path.basename(f);
    if (!basenameIndex.has(b)) basenameIndex.set(b, []);
    basenameIndex.get(b).push(f);
  }
}

function checkRef(rawRef, mdFile, kind) {
  let ref = rawRef.trim();
  if (ref.startsWith('<') && ref.endsWith('>')) ref = ref.slice(1, -1);
  ref = stripFrag(ref);
  if (!ref) return { skipped: true, reason: 'anchor-only' };
  if (/^(https?:|mailto:|tel:|data:|javascript:)/i.test(ref)) return { skipped: true, external: true };
  if (/[<>]|^[a-z]+:\/\//i.test(ref)) return { skipped: true, reason: 'placeholder-or-url' };
  ref = ref.replace(/\\/g, '/');
  const expanded = expandBraces(ref);
  const outcomes = [];
  for (const one of expanded) {
    const hasGlob = one.includes('*');
    const hasSlash = one.includes('/');
    const hasExt = FILE_EXT_RE.test(one);
    const expectsDir = one.endsWith('/');
    if (hasGlob) {
      const globRe = globToRegex(path.basename(one));
      let matches = [];
      if (!hasSlash) {
        for (const root of extraRoots) {
          for (const f of walk(root, () => true)) if (globRe.test(path.basename(f))) matches.push(f);
        }
      } else {
        for (const cand of resolveBaseCandidates(one, mdFile)) {
          const dir = path.dirname(cand);
          if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
          for (const name of fs.readdirSync(dir)) if (globRe.test(name) && fs.statSync(path.join(dir, name)).isFile()) matches.push(path.join(dir, name));
        }
      }
      matches = [...new Set(matches)];
      if (matches.length) outcomes.push({ ok: true, resolved_to: path.relative(REPO, matches[0]).replace(/\\/g, '/'), matches: matches.length });
      else outcomes.push({ ok: false, error: 'glob 无匹配文件' });
    } else if (!hasSlash) {
      const cands = resolveBaseCandidates(one, mdFile);
      const direct = cands.find(c => fs.existsSync(c));
      if (direct) {
        const st = fs.statSync(direct);
        if (hasExt && !st.isFile()) outcomes.push({ ok: false, error: '目录被误写成文件名: ' + path.relative(REPO, direct) });
        else outcomes.push({ ok: true, resolved_to: path.relative(REPO, direct).replace(/\\/g, '/') });
      } else {
        const hits = (basenameIndex.get(one) || []).filter(f => fs.statSync(f).isFile());
        if (hits.length) outcomes.push({ ok: true, resolved_to: path.relative(REPO, hits[0]).replace(/\\/g, '/'), note: 'basename index' });
        else outcomes.push({ ok: false, error: '引用的文件不存在' });
      }
    } else {
      const cands = resolveBaseCandidates(one, mdFile);
      let found = null, directoryAtFile = null, fileAtDir = null;
      for (const c of cands) {
        if (!fs.existsSync(c)) continue;
        const st = fs.statSync(c);
        if (hasExt && !expectsDir) {
          if (st.isFile()) { found = c; break; }
          if (st.isDirectory()) directoryAtFile = c;
        } else if (expectsDir) {
          if (st.isDirectory()) { found = c; break; }
          if (st.isFile()) fileAtDir = c;
        } else {
          found = c; break;
        }
      }
      if (found) outcomes.push({ ok: true, resolved_to: path.relative(REPO, found).replace(/\\/g, '/') });
      else if (directoryAtFile) outcomes.push({ ok: false, error: '目录被误写成文件名: ' + path.relative(REPO, directoryAtFile).replace(/\\/g, '/') });
      else if (fileAtDir) outcomes.push({ ok: false, error: '文件被误写成目录路径: ' + path.relative(REPO, fileAtDir).replace(/\\/g, '/') });
      else outcomes.push({ ok: false, error: '相对路径不存在' });
    }
  }
  const bad = outcomes.find(o => !o.ok);
  if (bad) return { ok: false, error: bad.error };
  return { ok: true, resolved_to: outcomes[0].resolved_to };
}

// 检查器自检：确保缺失文件、目录误写、外部 URL 排除确实生效
const selfMd = path.join(EXP, 'README.md');
const selfCases = [
  ['valid knowledge path', 'knowledge/08_parameters_sources_and_assumptions.md', r => r.ok === true],
  ['deleted/wrong knowledge path fails', 'knowledge/07_parameters_and_sources.md', r => r.ok === false],
  ['nonexistent relative path fails', 'theory/does_not_exist.md', r => r.ok === false],
  ['valid drawing path', 'drawings/type_beam.svg', r => r.ok === true],
  ['directory path valid', 'src/core', r => r.ok === true],
  ['file with trailing slash fails', 'knowledge/08_parameters_sources_and_assumptions.md/', r => r.ok === false],
  ['external URL skipped', 'https://example.com/not-local.md', r => r.skipped === true && r.external === true]
];
const selfTests = selfCases.map(([name, ref, pred]) => ({ name, ref, pass: !!pred(checkRef(ref, selfMd, 'self-test')) }));
const mdFiles = walk(EXP, f => f.endsWith('.md')).sort();
const results = [];
let skippedExternal = 0, skippedOther = 0;
for (const md of mdFiles) {
  const text = fs.readFileSync(md, 'utf8');
  const relMd = path.relative(EXP, md).replace(/\\/g, '/');
  const seenLineRefs = new Set();
  const pushCheck = (ref, line, kind) => {
    const key = line + '|' + ref + '|' + kind;
    if (seenLineRefs.has(key)) return;
    seenLineRefs.add(key);
    const r = checkRef(ref, md, kind);
    if (r.skipped) { if (r.external) skippedExternal++; else skippedOther++; return; }
    results.push({ file: relMd, line, kind, ref, status: r.ok ? 'PASS' : 'FAIL', resolved_to: r.resolved_to || '', error: r.error || '' });
  };
  const linkRe = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  for (const m of text.matchAll(linkRe)) pushCheck(m[1], lineOf(text, m.index), 'markdown-link');
  const codeRe = /`([^`\n]+)`/g;
  for (const m of text.matchAll(codeRe)) {
    const line = lineOf(text, m.index);
    for (const raw of m[1].split(/\s+/)) {
      const tok = cleanToken(raw);
      if (!tok || tok.length > 220) continue;
      if (/^(https?:|mailto:|--)/i.test(tok)) continue;
      if (/[<>]|[\u4e00-\u9fff]/.test(tok)) continue;
      const hasSlash = tok.includes('/');
      const hasExt = FILE_EXT_RE.test(tok) || /\.[A-Za-z0-9*]+$/.test(tok) && /[*]/.test(tok);
      const hasGlob = tok.includes('*');
      const firstSeg = tok.replace(/^\.\//, '').split('/')[0];
      const pathLike = hasExt || (hasSlash && (tok.endsWith('/') || KNOWN_DIRS.has(firstSeg) || tok.startsWith('experiments/')));
      if (!pathLike) continue;
      if (/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(tok) && !hasExt) continue;
      pushCheck(tok, line, 'inline-code-path');
    }
  }
}
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL').length;
const report = {
  generated_by: 'tests/check_document_paths.mjs',
  generated_at: GENERATED_AT,
  run_id: RUN_ID || null,
  archive_verification_task: 'BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01',
  step: 1,
  stage: 23,
  task: 'BRDG-STAGE23-REVIEW-FIX-01',
  scope: 'experiments/BridgeFoundation01/**/*.md',
  policy: '检查 Markdown 链接与反引号代码中的本地路径引用；外部 URL（http/https/mailto/tel/data/javascript）不纳入本地检查；相对路径不存在、引用已删除文件或把目录名误写成文件名均记为 FAIL。',
  markdown_files_scanned: mdFiles.length,
  totals: { references_checked: results.length, passed, failed, skipped_external: skippedExternal, skipped_non_path: skippedOther },
  self_tests: { total: selfTests.length, passed: selfTests.filter(x => x.pass).length, failed: selfTests.filter(x => !x.pass).length, cases: selfTests },
  ok: failed === 0 && selfTests.every(x => x.pass),
  results
};
fs.writeFileSync(path.join(EXP, 'validation', 'document_path_report.json'), JSON.stringify(report, null, 2) + '\n');
const pathLogText = `[${report.generated_at}] run=${RUN_ID || 'UNSET'} DOCUMENT PATH CHECK files=${mdFiles.length} total=${results.length} PASS=${passed} FAIL=${failed} skipped_external=${skippedExternal}\n` + results.map(r => `${r.status} ${r.file}:${r.line} [${r.kind}] ${r.ref}${r.status === 'FAIL' ? ' :: ' + r.error : ''}`).join('\n') + '\n';
const pathLogFile = path.join(EXP, 'logs', 'document_path_check.log');
if (process.env.STAGE23_ARCHIVE_FRESH_LOG === '1') fs.writeFileSync(pathLogFile, pathLogText);
else fs.appendFileSync(pathLogFile, pathLogText);
console.log(`DOCUMENT PATH CHECK total=${results.length} PASS=${passed} FAIL=${failed} skipped_external=${skippedExternal} files=${mdFiles.length} self=${selfTests.filter(x => x.pass).length}/${selfTests.length}`); if (!report.ok) { for (const x of selfTests.filter(x => !x.pass)) console.log("SELF-TEST FAIL", x.name); process.exitCode = 1; }
if (failed) { for (const r of results.filter(x => x.status === 'FAIL')) console.log('FAIL', `${r.file}:${r.line}`, r.ref, '::', r.error); process.exitCode = 1; }



