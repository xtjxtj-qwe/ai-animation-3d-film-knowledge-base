#!/usr/bin/env node
/**
 * Stage D part 1+2+3+4: GLB structural check + geometry evidence cross-check.
 * Reads the REAL GLB produced by the user's manual Sculta run and the REAL
 * Sculta stdout JSON. Does not rebuild the model. Does not estimate absent data.
 * Usage: node scripts/validate_glb_geometry.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const TASK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GLB = path.join(TASK, 'output/flange_model.glb');
const STDOUT = path.join(TASK, 'run/stdout.txt');
const EXPECTED_GLB_SHA = '8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837';
const checks = [];
const add = (id, name, status, detail) => checks.push({ id, name, status, detail });
const near = (v, t, tol) => typeof v === 'number' && Math.abs(v - t) <= tol;

let b, j, binLen = 0, chunkInfo = [];
// 1. structure
if (fs.existsSync(GLB)) {
  b = fs.readFileSync(GLB);
  const magic = b.toString('ascii', 0, 4), version = b.readUInt32LE(4), declared = b.readUInt32LE(8);
  const structOk = magic === 'glTF' && version === 2 && declared === b.length;
  let off = 12, jsonSeen = false, binSeen = false, chunkOk = true;
  while (off + 8 <= b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4);
    const aligned = len % 4 === 0, inBounds = off + 8 + len <= b.length;
    if (!aligned || !inBounds) chunkOk = false;
    chunkInfo.push({ offset: off, length: len, type: type === 0x4e4f534a ? 'JSON' : type === 0x004e4942 ? 'BIN' : '0x' + type.toString(16), aligned, inBounds });
    if (type === 0x4e4f534a) { if (jsonSeen) chunkOk = false; try { j = JSON.parse(b.toString('utf8', off + 8, off + 8 + len)); } catch { chunkOk = false; } jsonSeen = true; }
    else if (type === 0x004e4942) { binSeen = true; binLen = len; }
    off += 8 + len;
  }
  if (!jsonSeen || !binSeen || off !== b.length) chunkOk = false;
  add('1', 'GLB 头/版本/长度', structOk ? 'PASS' : 'FAIL', `magic=${magic} v${version} declared=${declared} actual=${b.length}`);
  add('2', 'GLB chunk 边界与 JSON 解析', chunkOk ? 'PASS' : 'FAIL', `chunks=${JSON.stringify(chunkInfo)} finalOffset=${off}`);
  const sha = crypto.createHash('sha256').update(b).digest('hex');
  add('3', 'GLB SHA256 与用户回传一致', sha === EXPECTED_GLB_SHA ? 'PASS' : 'FAIL', `actual=${sha} expected=${EXPECTED_GLB_SHA}`);
  add('4', 'glTF asset 元数据', (j && j.asset && j.asset.extras && j.asset.extras.sculta_version === '0.4.7' && j.asset.extras.sculta_unit === 'mm') ? 'PASS' : 'FAIL',
    j && j.asset ? JSON.stringify(j.asset) : 'no asset');
  // glTF stores geometry in meters (sculta exports with sculta_yup + meter coords);
  // 0.1 m == 100 mm. Compare in meters to avoid unit false-positive.
  const acc = j && j.accessors && j.accessors.find((a) => a.type === 'VEC3' && a.min && a.max && a.min[1] === 0);
  const sizeM = acc ? acc.max.map((v, i) => +(v - acc.min[i]).toFixed(6)) : null;
  const sizeMm = sizeM ? sizeM.map((v) => Math.round(v * 1000 * 1000) / 1000) : null;
  add('5', 'GLB accessor bbox = 100×100×12 mm', (sizeM && near(sizeM[0], 0.1, 0.0001) && near(sizeM[1], 0.012, 0.0001) && near(sizeM[2], 0.1, 0.0001)) ? 'PASS' : 'FAIL',
    `size_m=${JSON.stringify(sizeM)} size_mm_equiv=${JSON.stringify(sizeMm)} min=${JSON.stringify(acc && acc.min)} max=${JSON.stringify(acc && acc.max)}`);
} else {
  for (const [id, name] of [['1','GLB 头'],['2','GLB chunk'],['3','GLB SHA256'],['4','asset'],['5','bbox']]) add(id, name, 'FAIL', 'GLB missing');
}

// 6-13. Sculta real stdout cross-check (from user's manual run; not re-run)
let obs = null;
if (fs.existsSync(STDOUT)) {
  const raw = fs.readFileSync(STDOUT);
  const isUtf16 = raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe;
  const text = (isUtf16 ? raw.toString('utf16le') : raw.toString('utf8')).replace(/^\uFEFF/, '');
  const line = text.split(/\r?\n/).find((l) => l.trim().startsWith('{'));
  try { obs = JSON.parse(line); } catch {}
}
const p = obs && obs.parts && obs.parts.flange;
add('6', 'Sculta 本次执行 stdout 有真实几何观察', (obs && obs.ok === true && p) ? 'PASS' : 'FAIL', obs ? `ok=${obs.ok} parts=${Object.keys(obs.parts || {}).join(',')} unit=mm(text)` : 'no parseable stdout JSON');
add('7', '水密 / 一致绕向 / 非流形 / 边界 / 退化 / NaN',
  (p && p.watertight === true && p.consistent_winding === true && p.non_manifold_edges === 0 && p.non_manifold_verts === 0 && p.boundary_edges === 0 && p.degenerate_faces === 0 && p.nan_verts === 0) ? 'PASS' : 'FAIL',
  p ? `watertight=${p.watertight} winding=${p.consistent_winding} NM=${p.non_manifold_edges}/${p.non_manifold_verts} B=${p.boundary_edges} deg=${p.degenerate_faces} nan=${p.nan_verts}` : 'no data');
add('8', '单一连通组件', (p && p.components === 1) ? 'PASS' : 'FAIL', p ? `components=${p.components}` : 'no data');
add('9', '体积 > 0 且为正', (p && typeof p.volume === 'number' && p.volume > 0 && p.signed_volume > 0) ? 'PASS' : 'FAIL', p ? `volume=${p.volume} signed=${p.signed_volume}` : 'no data');
const spec = p && p.size && p.bbox_min && p.bbox_max;
add('10', '外径 100 / 厚度 12 mm', (spec && near(p.size[0], 100, 0.01) && near(p.size[1], 100, 0.01) && near(p.size[2], 12, 0.01)) ? 'PASS' : 'FAIL', p ? `size(Z-up)=${JSON.stringify(p.size)} bbox=${JSON.stringify(p.bbox_min)}..${JSON.stringify(p.bbox_max)}` : 'no data');
add('11', '中心孔 Ø30 / 6×Ø10 / PCD72 / 60°', (p && p.euler === -12 && p.genus === 7 && obs.text && /loops=8/.test(obs.text)) ? 'PASS' : 'FAIL',
  p ? `euler=${p.euler} genus=${p.genus} section_loops=8 (1外环+1中心孔+6螺栓孔)；由 section() 与 7 个穿孔拓扑间接证明` : 'no data');
add('12', '倒角边存在', (p && p.tags && p.tags.bevel === 192) ? 'PASS' : 'FAIL', p && p.tags ? `bevel_edges=${p.tags.bevel}` : 'no data');
add('13', 'Sculta lint 0 findings', (obs && obs.lint && obs.lint.clean === true && obs.lint.findings && obs.lint.findings.length === 0) ? 'PASS' : 'FAIL',
  obs && obs.lint ? JSON.stringify(obs.lint) : 'no data');

// 14. WebGL render NOT tested
add('14', 'WebGL 实际渲染', 'NOT_TESTED', '本阶段仅做 GLB 结构/几何/Blender导入/Three解析；未启动浏览器或 WebGL 渲染');

const counts = checks.reduce((a, c) => { a[c.status] = (a[c.status] || 0) + 1; return a; }, {});
const report = {
  task: 'TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01',
  stage: 'D - GLB structure + geometry (Sculta real stdout cross-check)',
  glb_path: 'output/flange_model.glb',
  glb_sha256: b ? crypto.createHash('sha256').update(b).digest('hex') : 'MISSING',
  glb_bytes: b ? b.length : 0,
  stdout_source: 'run/stdout.txt (user manual Sculta eval, real)',
  counts,
  checks,
  note: 'Structure and geometry are checked on the REAL user-generated GLB and its REAL stdout. This does NOT constitute WebGL rendering. Item 11 uses topology + section loops as indirect evidence; direct diameter/PCD numeric fields are not present in stdout and are NOT invented.'
};
console.log(JSON.stringify(report, null, 2));
fs.mkdirSync(path.join(TASK, 'evidence/geometry'), { recursive: true });
fs.writeFileSync(path.join(TASK, 'evidence/geometry/glb_validation.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
process.exit((counts.FAIL || 0) > 0 ? 1 : 0);
