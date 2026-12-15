/* ArchitectureFoundation02 / 真实执行日志封装。
 *
 * 用法：node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js [args...]
 *      node tools/run_with_log.mjs --log=logs/ffmpeg.log --cmd="ffmpeg -version"
 *
 * 日志里记录：时间、工作目录、Node 版本、完整命令、原样 stdout/stderr、退出码。
 * 不做任何美化，失败照实写入（用户要求保留失败记录）。
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const EXP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = {};
const rest = [];
for (const a of argv) {
  const m = a.match(/^--(log|node|cmd|note)=([\s\S]*)$/);
  if (m) opt[m[1]] = m[2]; else rest.push(a);
}
if (!opt.log) { console.error('need --log=<path>'); process.exit(2); }

const logPath = path.isAbsolute(opt.log) ? opt.log : path.join(EXP_DIR, opt.log);
fs.mkdirSync(path.dirname(logPath), { recursive: true });

let command, args, display;
if (opt.node) {
  command = process.execPath;
  args = [opt.node, ...rest];
  display = ['node', opt.node, ...rest].join(' ');
} else if (opt.cmd) {
  command = process.env.ComSpec || 'cmd.exe';
  args = ['/c', opt.cmd];
  display = opt.cmd;
} else {
  console.error('need --node=<script> or --cmd=<command>');
  process.exit(2);
}

const started = new Date();
const header = [
  '='.repeat(78),
  `time      : ${started.toISOString()}  (local ${started.toString()})`,
  `host      : ${os.hostname()}  ${os.platform()} ${os.release()}`,
  `node      : ${process.version}`,
  `cwd       : ${EXP_DIR}`,
  `command   : ${display}`,
  ...(opt.note ? [`note      : ${opt.note}`] : []),
  '-'.repeat(78)
].join('\n');

const r = spawnSync(command, args, { cwd: EXP_DIR, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ended = new Date();
const body = [
  header,
  r.stdout || '',
  r.stderr ? '[stderr]\n' + r.stderr : '',
  '-'.repeat(78),
  `exit_code : ${r.status}`,
  `duration  : ${((ended - started) / 1000).toFixed(1)} s`,
  `finished  : ${ended.toISOString()}`,
  ''
].join('\n');

fs.appendFileSync(logPath, body, 'utf8');
process.stdout.write(r.stdout || '');
if (r.stderr) process.stderr.write(r.stderr);
console.log(`\n[log] ${path.relative(EXP_DIR, logPath)} exit=${r.status}`);
process.exit(r.status === null ? 1 : r.status);