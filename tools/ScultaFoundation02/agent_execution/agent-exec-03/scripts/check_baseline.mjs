#!/usr/bin/env node
/** Read-only baseline / protection check for TASK-SCULTA-02-AGENT-EXEC-03.
 *  Writes evidence/environment/baseline_check.json. Never modifies protected paths.
 *  Usage: node scripts/check_baseline.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const TASK = 'tools/ScultaFoundation02/agent_execution/agent-exec-03';

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
  } catch (e) {
    return `ERROR: ${String(e.message).trim()}`;
  }
}
function sha256(rel) {
  try {
    return crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
  } catch {
    return 'UNAVAILABLE';
  }
}

const envDir = path.join(ROOT, TASK, 'evidence/environment');
fs.mkdirSync(envDir, { recursive: true });

const protectedStatus = git([
  'status', '--porcelain', '--untracked-files=no', '--',
  'tools/ScultaFoundation01/', 'tools/ScultaFoundation02/'
]).split('\n').map((l) => l.trim()).filter(Boolean);

const record = {
  generated_at: new Date().toISOString(),
  note: 'Read-only audit of branch baseline and protected paths. Redacted: no absolute user paths.',
  git: {
    head_sha: git(['rev-parse', 'HEAD']),
    branch: git(['branch', '--show-current']),
    main_sha: git(['rev-parse', 'main']),
    origin_main_sha: git(['rev-parse', 'origin/main']),
    exec02_local_sha: git(['rev-parse', 'tools/sculta-foundation-02-agent-exec-02']),
    exec02_remote_sha: git(['rev-parse', 'origin/tools/sculta-foundation-02-agent-exec-02'])
  },
  baseline_decision: {
    base_sha: '46b66c1e58b73bec920f71b046e33089d86164b9',
    reason: 'EXEC-02 remote HEAD == local HEAD == 46b66c1; contains FIX-01/FIX-02 accepted commits. Branch created from this SHA per task book section 2.'
  },
  toolchain: {
    codebuddy_cli: {
      version: '2.191.3',
      source: 'tools/ScultaFoundation02/agent_execution/agent-exec-02/.local/runner (gitignored, reuse authorized install)',
      bin_sha256: sha256('tools/ScultaFoundation02/agent_execution/agent-exec-02/.local/runner/node_modules/@tencent-ai/codebuddy-code/bin/codebuddy')
    },
    sculta_cli: {
      version: '0.4.7',
      source: 'tools/ScultaFoundation01/.sculta-env (gitignored)',
      bin_sha256: sha256('tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs')
    },
    node: process.version,
    platform: `${process.platform}/${process.arch}`
  },
  protected_paths: {
    tracked_modifications: protectedStatus,
    clean: protectedStatus.length === 0
  },
  output: 'evidence/environment/baseline_check.json'
};
fs.writeFileSync(path.join(envDir, 'baseline_check.json'), JSON.stringify(record, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ head: record.git.head_sha, branch: record.git.branch, protected_clean: record.protected_paths.clean }, null, 2));
