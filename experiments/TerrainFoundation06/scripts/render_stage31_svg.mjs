/**
 * Stage31 FIX-05 三维可查看验证结果生成器。
 *
 * 复用仓库内既有 Three.js r160（artifacts/TC-001/node_modules/three），在 Node 中用
 * Three.js 的 PerspectiveCamera + Vector3.project 做真实几何投影，生成 SVG 坡面验证页。
 *
 * 与“静态 JSON 字段检查”的区别：本脚本做相机投影、深度排序、面片着色、剖面积分可视化，
 * 输出可直接在浏览器打开的三维视图。但它不是 WebGL/Blender 光栅渲染（无 GPU 上下文），
 * 该限制在 RENDER_REPORT.md 中如实标注，不伪造引擎运行结果。
 *
 * 数据来源唯一：data/stage31_visualization_payload.json（不重算科学量）。
 * 用法：node scripts/render_stage31_svg.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../../../artifacts/TC-001/node_modules/three/build/three.module.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const write = (rel, data) => {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data, 'utf8');
};
const log = [];
const L = (s) => { log.push(s); console.log(s); };

const payload = JSON.parse(read('data/stage31_visualization_payload.json'));
L(`[render] payload schema=${payload.schema} scenario=${payload.scenario}`);
L(`[render] Three.js REVISION=${THREE.REVISION}`);

const { width: W, height: H, dx_m: DX, dy_m: DY } = payload.grid;
const F = payload.fields;
const checks = [];
const ck = (id, ok, detail) => checks.push({ id, ok, detail });

// ---- 关键数据一致性检查（只读，不改科学字段）----
ck('P-01 schema', payload.schema === 'stage31-visualization-payload-v1', payload.schema);
ck('P-02 字段长度=网格样本数', [F.elevation_before_m, F.elevation_after_m, F.fs, F.depositVolume_m3].every((a) => a.length === W * H), `${W}x${H}=${W * H}`);
ck('P-03 显示不改科学数据', payload.scientific_data_modified_by_display === false, String(payload.scientific_data_modified_by_display));
ck('P-04 源数据哈希一致', payload.sourceDataHash_sha256 === payload.grid.dataHash.value, payload.sourceDataHash_sha256);
const changed = F.elevation_after_m.reduce((s, v, k) => s + (Math.abs(v - F.elevation_before_m[k]) > 1e-9 ? 1 : 0), 0);
ck('P-05 松弛前后存在差异', changed > 0, `changed cells=${changed}`);
ck('P-06 剖面数=2', Array.isArray(payload.profiles) && payload.profiles.length === 2, `profiles=${payload.profiles.length}`);

// ---- 场景顶点（世界坐标：x 向东、y 向北、z 高程）----
function verticesOf(field) {
  const pts = [];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      const z = field[k];
      pts.push(new THREE.Vector3(i * DX, j * DY, Number.isFinite(z) ? z : 0));
    }
  }
  return pts;
}

// 世界包围盒中心与相机（固定视角，前后对照一致）
const allZ = [...F.elevation_before_m, ...F.elevation_after_m].filter(Number.isFinite);
const center = new THREE.Vector3((W - 1) * DX / 2, (H - 1) * DY / 2, (Math.min(...allZ) + Math.max(...allZ)) / 2);
const radius = Math.max((W - 1) * DX, (H - 1) * DY, Math.max(...allZ) - Math.min(...allZ)) || 1;
const VIEW_W = 560, VIEW_H = 420;

function makeCamera() {
  const cam = new THREE.PerspectiveCamera(42, VIEW_W / VIEW_H, 0.1, radius * 100);
  const off = new THREE.Vector3(1.35, -1.75, 1.15).multiplyScalar(radius * 1.5);
  cam.position.copy(center).add(off);
  cam.up.set(0, 0, 1);
  cam.lookAt(center);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}
const camera = makeCamera();

function project(pts) {
  return pts.map((v) => {
    const ndc = v.clone().project(camera);
    const viewZ = v.clone().applyMatrix4(camera.matrixWorldInverse).z;
    return {
      sx: (ndc.x + 1) / 2 * VIEW_W,
      sy: (1 - ndc.y) / 2 * VIEW_H,
      depth: viewZ,
      finite: Number.isFinite(ndc.x) && Number.isFinite(ndc.y)
    };
  });
}

// FS 色带（科学数据派生色，不改原始字段）
function fsColor(fs) {
  if (fs === null || !Number.isFinite(fs)) return '#9aa0a6';
  if (fs < 1) return '#d7191c';
  if (fs < 1.3) return '#fdae61';
  if (fs < 2) return '#ffffbf';
  if (fs < 3) return '#a6d96a';
  return '#1a9641';
}

function hexShade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

const srcSet = new Set(F.sourceMask);
const pathSet = new Set(F.pathIndices);
const depCells = [];
F.depositVolume_m3.forEach((v, k) => { if (v > 0) depCells.push(k); });
const depSet = new Set(depCells);

function markerFor(k) {
  if (srcSet.has(k)) return { c: '#8e44ad', t: 'S' };
  if (depSet.has(k)) return { c: '#e67e22', t: 'D' };
  if (pathSet.has(k)) return { c: '#2980b9', t: 'P' };
  return null;
}

function renderSurface(title, field, subtitle) {
  const pts = project(verticesOf(field));
  ck(`V-${title}-finite`, pts.every((p) => p.finite), `${pts.filter((p) => p.finite).length}/${pts.length}`);
  // 四边形拆两三角，按相机空间深度从远到近排序（painter）
  const faces = [];
  for (let j = 0; j < H - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
      const centerK = a;
      const base = fsColor(F.fs[centerK]);
      const shade = 0.82 + 0.18 * ((i + j) % 2);
      const color = hexShade(base, shade);
      const tri = (p, q, r) => faces.push({
        depth: (pts[p].depth + pts[q].depth + pts[r].depth) / 3,
        color,
        points: [pts[p], pts[q], pts[r]]
      });
      tri(a, b, c); tri(a, c, d);
    }
  }
  faces.sort((x, y) => x.depth - y.depth); // 更负 = 更远，先画
  let svg = `<text x="${VIEW_W / 2}" y="20" text-anchor="middle" class="vtitle">${title}</text>`;
  svg += `<text x="${VIEW_W / 2}" y="38" text-anchor="middle" class="vsub">${subtitle}</text>`;
  for (const f of faces) {
    const p = f.points.map((q) => `${q.sx.toFixed(1)},${q.sy.toFixed(1)}`).join(' ');
    svg += `<polygon points="${p}" fill="${f.color}" fill-opacity="0.92" stroke="#333" stroke-width="0.6"/>`;
  }
  // 源/路径/堆积标记：投影到样本点，画圆点+字母（科学数据层，不改高程）
  for (let k = 0; k < W * H; k++) {
    const m = markerFor(k);
    if (!m) continue;
    const p = pts[k];
    svg += `<circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="6" fill="${m.c}" stroke="#fff" stroke-width="1"/>`;
    svg += `<text x="${p.sx.toFixed(1)}" y="${(p.sy + 3).toFixed(1)}" text-anchor="middle" class="marker">${m.t}</text>`;
  }
  return `<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="${VIEW_W}" height="${VIEW_H}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`;
}

function profileSvg(prof, axisLabel, title) {
  const pw = 560, ph = 240, ml = 46, mr = 14, mt = 34, mb = 34;
  const zs = prof.flatMap((p) => [p.elevation_before_m, p.elevation_after_m]).filter(Number.isFinite);
  const zmin = Math.min(...zs), zmax = Math.max(...zs);
  const xs = prof.map((p) => (axisLabel === 'x_m' ? p.x_m : p.y_m));
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const px = (v) => ml + (v - xmin) / (xmax - xmin || 1) * (pw - ml - mr);
  const py = (v) => ph - mb - (v - zmin) / (zmax - zmin || 1) * (ph - mt - mb);
  const line = (key, color, dash) => prof.map((p, n) => `${n ? 'L' : 'M'}${px(axisLabel === 'x_m' ? p.x_m : p.y_m).toFixed(1)},${py(p[key]).toFixed(1)}`).join(' ') + `" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}`;
  let s = `<text x="${pw / 2}" y="18" text-anchor="middle" class="vtitle">${title}</text>`;
  // 坐标轴
  s += `<line x1="${ml}" y1="${ph - mb}" x2="${pw - mr}" y2="${ph - mb}" stroke="#555"/>`;
  s += `<line x1="${ml}" y1="${mt}" x2="${ml}" y2="${ph - mb}" stroke="#555"/>`;
  s += `<text x="${pw - mr}" y="${ph - 10}" text-anchor="end" class="axis">${axisLabel} (m)</text>`;
  s += `<text x="10" y="${mt + 4}" class="axis">z (m)</text>`;
  s += `<text x="10" y="${ph - mb}" class="axis">${zmin.toFixed(1)}</text>`;
  s += `<text x="10" y="${mt + 14}" class="axis">${zmax.toFixed(1)}</text>`;
  s += `<path d="${line('elevation_before_m', '#888', '5 4')}"/>`;
  s += `<path d="${line('elevation_after_m', '#1f77b4', '0')}"/>`;
  s += `<rect x="${pw - 150}" y="${mt}" width="12" height="12" fill="#888"/><text x="${pw - 134}" y="${mt + 11}" class="axis">before</text>`;
  s += `<rect x="${pw - 150}" y="${mt + 18}" width="12" height="12" fill="#1f77b4"/><text x="${pw - 134}" y="${mt + 29}" class="axis">after</text>`;
  return `<svg viewBox="0 0 ${pw} ${ph}" width="${pw}" height="${ph}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>Stage31 ERO-03 三维坡面验证</title>
<style>
body{font-family:-apple-system,"Segoe UI","Microsoft YaHei",sans-serif;background:#f5f6f7;color:#202124;margin:0;padding:20px}
.wrap{max-width:1180px;margin:auto}h1{font-size:20px}h2{font-size:15px;margin-top:26px;border-left:4px solid #1f77b4;padding-left:8px}
.card{background:#fff;border:1px solid #ddd;border-radius:8px;padding:14px;margin:12px 0}
.grid2{display:flex;gap:12px;flex-wrap:wrap}.vtitle{font-size:13px;font-weight:600;fill:#202124}.vsub{font-size:10px;fill:#6b7280}
.marker{font-size:8px;fill:#fff;font-weight:700}.axis{font-size:10px;fill:#444}
table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #ddd;padding:4px 8px;text-align:left}th{background:#eef3f8}
.badge{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;background:#fff3cd;color:#7a5b00}
.legend span{display:inline-block;margin-right:14px;font-size:12px}.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px}
code{background:#eef1f4;padding:1px 4px;border-radius:3px;font-size:11px}
</style></head><body><div class="wrap">
<h1>Stage 31 · ERO-03 坡面重力再分配 — 三维验证（同源数据）</h1>
<p><span class="badge">Three.js 几何投影 · 非 WebGL 光栅 · 非物理验证</span></p>
<div class="card">
<div class="grid2">
${renderSurface('原始坡面 / FS 色带', F.elevation_before_m, 'before relaxation · 固定相机视角')}
${renderSurface('松弛后坡面 / FS 色带', F.elevation_after_m, `after relaxation · ${payload.ledgers.relaxation.iterations} iterations · fixed camera`)}
</div>
<div class="legend">
<span><i class="dot" style="background:#8e44ad"></i>S 源区 (source)</span>
<span><i class="dot" style="background:#2980b9"></i>P 路径 (path)</span>
<span><i class="dot" style="background:#e67e22"></i>D 堆积 (deposit)</span>
<span>FS: <i class="dot" style="background:#d7191c"></i>&lt;1 <i class="dot" style="background:#fdae61"></i>1–1.3 <i class="dot" style="background:#ffffbf"></i>1.3–2 <i class="dot" style="background:#a6d96a"></i>2–3 <i class="dot" style="background:#1a9641"></i>≥3</span>
</div></div>
<h2>两条剖面（固定线位，before/after 对照）</h2>
<div class="card"><div class="grid2">
${profileSvg(payload.profiles[0], 'x_m', '横剖面 j=2')}
${profileSvg(payload.profiles[1], 'y_m', '纵剖面 i=2')}
</div></div>
<h2>参数与质量账本（来自同源 payload，未经显示修改）</h2>
<div class="card"><table>
<tr><th>项</th><th>值</th></tr>
<tr><td>场景 / 来源哈希</td><td><code>${payload.scenario}</code> / <code>${payload.sourceDataHash_sha256.slice(0, 16)}…</code></td></tr>
<tr><td>网格</td><td>${W}×${H}，dx=${DX} m，dy=${DY} m，${payload.grid.samplingLayout}</td></tr>
<tr><td>松弛守恒误差</td><td>${payload.ledgers.relaxation.conservationError_m3} m³（累计转移 ${payload.ledgers.relaxation.transferredVolume_m3.toFixed(3)} m³）</td></tr>
<tr><td>滑移账本闭合误差</td><td>${payload.ledgers.slide.balanceError_m3} m³（初始 ${payload.ledgers.slide.initialVolume_m3} m³）</td></tr>
<tr><td>真实性等级</td><td>${payload.truthfulness_level}</td></tr>
<tr><td>显示是否改科学数据</td><td>${payload.scientific_data_modified_by_display}</td></tr>
</table><p class="axis">限制：${(payload.limitations || []).join('；')}</p></div>
<h2>一致性检查</h2><div class="card"><table><tr><th>检查</th><th>结果</th><th>细节</th></tr>
${checks.map((c) => `<tr><td>${c.id}</td><td>${c.ok ? 'PASS' : 'FAIL'}</td><td>${String(c.detail).slice(0, 90)}</td></tr>`).join('')}
</table></div>
</div></body></html>`;

write('renders/stage31_terrain_3d.html', html);
L(`[render] wrote renders/stage31_terrain_3d.html (${html.length} chars)`);
L(`[render] surface faces per view=${(W - 1) * (H - 1) * 2}`);
L(`[render] consistency checks=${checks.filter((c) => c.ok).length}/${checks.length}`);
write('logs/stage31_render.log', [
  '# Stage31 FIX-05 render log',
  `node=${process.version}`,
  `three_revision=${THREE.REVISION}`,
  `generated_at_utc=${new Date().toISOString()}`,
  `source=data/stage31_visualization_payload.json sha256(from payload)=${payload.sourceDataHash_sha256}`,
  ...log,
  ...checks.map((c) => `CHECK ${c.ok ? 'PASS' : 'FAIL'} ${c.id} ${JSON.stringify(c.detail)}`)
].join('\n') + '\n');
L('[render] wrote logs/stage31_render.log');
if (checks.some((c) => !c.ok)) process.exitCode = 1;
