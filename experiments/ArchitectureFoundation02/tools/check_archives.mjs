/* 归档保护检查：确认 Stage 13/14/15/16 目录与 main 分支未被本阶段改动。
 * 只读 git，不写任何文件；结果写入 logs/drawings.log（由 run_with_log 封装）。
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(EXP_DIR, '..', '..');
const PROTECTED = [
  'experiments/ArchitectureFoundation01',
  'experiments/ArchitectureFoundation01/drawings'
];

function git(args) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
}

let bad = 0;
const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
console.log(`branch: ${branch.out}`);
if (branch.out !== 'learning/architecture-foundation-02') {
  console.log(`WARN 当前分支 ${branch.out} 不是 learning/architecture-foundation-02`);
}

for (const dir of PROTECTED) {
  const st = git(['status', '--porcelain', '--', dir]);
  const dirty = st.out ? st.out.split('\n').filter(Boolean) : [];
  console.log(`archive ${dir}: ${dirty.length ? 'MODIFIED' : 'clean'}`);
  for (const d of dirty) console.log('  ' + d);
  if (dirty.length) bad++;
}

/* 图纸文件与 Stage 16 清单逐个 SHA256 比对（证明未被本阶段改动） */
const manifPath = path.join(EXP_DIR, '..', 'ArchitectureFoundation01', 'validation', 'drawing_model.json');
const manif = JSON.parse(fs.readFileSync(manifPath, 'utf8'));
const drawingsDir = path.join(EXP_DIR, '..', 'ArchitectureFoundation01', 'drawings');
const rows = [];
for (const sheet of manif.sheets) {
  const p = path.join(drawingsDir, sheet.file);
  if (!fs.existsSync(p)) { rows.push({ file: sheet.file, ok: false, why: '缺失' }); bad++; continue; }
  const buf = fs.readFileSync(p);
  const text = buf.toString('utf8');
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  const wellFormed = text.includes('<svg') && text.includes('</svg>');
  const same = sha === sheet.sha256 && buf.length === sheet.bytes;
  rows.push({ file: sheet.file, bytes: buf.length, sha16: sha.slice(0, 16), wellFormed, same });
  if (!wellFormed || !same) bad++;
  console.log(`drawing ${sheet.file}: ${buf.length} B sha256:${sha.slice(0, 16)} ${wellFormed ? 'svg-ok' : 'INVALID'} ${same ? 'unchanged' : 'CHANGED'}`);
}

const mainDiff = git(['rev-list', '--count', 'main..HEAD']);
console.log(`main..HEAD 提交数: ${mainDiff.out}（只记录，不据此判定）`);

console.log(`SUMMARY protected_violations=${bad} drawings=${manif.sheets.length}`);
process.exit(bad ? 1 : 0);