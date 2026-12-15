// ArchitectureFoundation02 / 渲染清单：关键帧 + 体系图 + 样片，逐个 SHA256 与尺寸。
//
// STAGE17-FIX：清单必须携带真实模型身份（hash / 构件数 / 关系数），并与
// validation/model_checks.json 完全一致；缺失、为 0 或不一致时判定失败（退出码 1）。
// 用法：node tests/write_render_manifest.mjs [--keyframes=<path>] [--checks=<path>] [--out=<path>]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EXP_DIR } from './browser_harness.mjs';

function argOf(name, fallback) {
  const hit = process.argv.find(a => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}
const KF = argOf('keyframes', path.join(EXP_DIR, 'validation', 'keyframe_manifest.json'));
const CHK = argOf('checks', path.join(EXP_DIR, 'validation', 'model_checks.json'));
const OUT = argOf('out', path.join(EXP_DIR, 'validation', 'render_manifest.json'));

function entry(rel) {
  const abs = path.join(EXP_DIR, rel);
  if (!fs.existsSync(abs)) return { file: rel, missing: true };
  const buf = fs.readFileSync(abs);
  const png = rel.endsWith('.png');
  let dim = null;
  if (png) {
    // PNG IHDR: width/height at byte 16..24
    dim = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  return { file: rel, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'), ...(dim || {}) };
}

const errors = [];
const kf = JSON.parse(fs.readFileSync(KF, 'utf8'));
const enc = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'validation', 'render_encode.json'), 'utf8'));
const checks = JSON.parse(fs.readFileSync(CHK, 'utf8'));

/* ---- 模型元数据必须真实且与模型检查一致 ---- */
const md = kf.model;
const isHash = v => typeof v === 'string' && /^[0-9a-f]{8}$/.test(v);
if (!md || typeof md !== 'object') errors.push('关键帧清单缺少 model 元数据');
else {
  if (!isHash(md.hash)) errors.push(`model.hash 非法：${JSON.stringify(md.hash)}`);
  if (!(Number.isInteger(md.components) && md.components > 0)) errors.push(`model.components 非法：${JSON.stringify(md.components)}`);
  if (!(Number.isInteger(md.relations) && md.relations > 0)) errors.push(`model.relations 非法：${JSON.stringify(md.relations)}`);
  const cm = checks.model || {};
  if (isHash(md.hash) && md.hash !== cm.hash) errors.push(`model.hash ${md.hash} ≠ model_checks ${cm.hash}`);
  if (md.components !== cm.components) errors.push(`model.components ${md.components} ≠ model_checks ${cm.components}`);
  if (md.relations !== cm.relations) errors.push(`model.relations ${md.relations} ≠ model_checks ${cm.relations}`);
  if (checks.summary && checks.summary.ok !== true) errors.push('model_checks 本身未全部通过，渲染清单不能判 ok');
}

const keyframes = kf.keyframes.map(k => entry(k.file));
const systems = kf.systems.map(s2 => entry(s2.file));
const video = entry(enc.file);

for (const e of keyframes.concat(systems, [video])) if (e.missing) errors.push(e.file);
if (video.bytes !== enc.bytes) errors.push('样片字节数与编码记录不一致');
if (video.sha256 !== enc.sha256) errors.push('样片 SHA256 与编码记录不一致');
if (keyframes.length < 7) errors.push('关键帧少于 7 张');
if (systems.length !== 6) errors.push('体系图不是 6 张');

const payload = {
  generated_by: 'tests/write_render_manifest.mjs',
  model: md ? { hash: md.hash, components: md.components, relations: md.relations, checks: md.checks || null } : null,
  checks: checks.summary,
  keyframes, systems, video,
  errors,
  ok: errors.length === 0
};
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2) + '\n');
console.log(`MANIFEST keyframes=${keyframes.length} systems=${systems.length} video=${video.bytes}B model=${md && md.hash}/${md && md.components}/${md && md.relations} ok=${payload.ok}`);
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }