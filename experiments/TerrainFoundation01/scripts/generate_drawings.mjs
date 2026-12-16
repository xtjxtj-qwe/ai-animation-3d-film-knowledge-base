// 生成 TERR-01/02/03 的 SVG 工程示意图（等高线、坡度/坡向、地貌剖面、LOD 线框对比）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
require('../config/terrain_params.js');
const P = require('../config/terrain_params.js');
const T = require('../src/core/teaching_data.js');
const G = require('../src/core/elevation_grid.js');
const A = require('../src/core/terrain_analysis.js');
const L = require('../src/core/landforms.js');
const M = require('../src/core/terrain_mesh.js');
const DIR = path.join(EXP_DIR, 'drawings'); fs.mkdirSync(DIR, { recursive: true });
const FONT = 'font-family="Microsoft YaHei, Segoe UI, sans-serif"';
const FOOT = '<text x="24" y="690" font-size="11" fill="#5b6b7f" ' + FONT + '>教学示意图 · 合成数据（非真实测绘/DEM） · 真实性等级 GEOMETRY_VALIDATED · Stage 26 TerrainFoundation01</text>';

const clean = G.cleanGrid(T.generateTeachingGrid()).grid;
const raw = T.generateTeachingGrid();
const W = clean.width, H = clean.height, c = clean.cell_size_m;
const st = G.stats(clean);
function gridToSvg(g) { return { g, st: G.stats(g) }; }
function colormapElevation(t) { // 低→高：绿→黄→棕→白灰
  const stops = [[0, [84, 130, 94]], [0.35, [150, 165, 100]], [0.6, [180, 150, 105]], [0.8, [160, 130, 110]], [1, [236, 236, 236]]];
  t = Math.max(0, Math.min(1, t));
  for (let i = 0; i < stops.length - 1; i++) { const [t0, c0] = stops[i], [t1, c1] = stops[i + 1]; if (t <= t1) { const k = (t - t0) / (t1 - t0); return 'rgb(' + c0.map((v, k2) => Math.round(v + (c1[k2] - v) * k)).join(',') + ')'; } }
  return 'rgb(236,236,236)';
}

/* 1) 等高线图 */
function makeContourSvg(g) {
  const gs = G.stats(g); const con = A.contourSegments(g, P.teaching.contour_interval_m);
  const x0 = 70, y0 = 70, S = 520 / ((W - 1) * c);
  const px = x => (x0 + x * S).toFixed(1), py = y => (y0 + (H - 1) * c * S - y * S).toFixed(1);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="700" viewBox="0 0 820 700"><rect width="820" height="700" fill="#f7f9fc"/>`;
  s += `<text x="24" y="34" font-size="20" font-weight="700" fill="#1d2b3a" ${FONT}>TERR-01 教学地形等高线（合成样例）</text>`;
  s += `<text x="24" y="54" font-size="12" fill="#4b5d73" ${FONT}>网格 33×33 / 30 m · 等高距 ${P.teaching.contour_interval_m} m · 高程 ${gs.min_m.toFixed(1)}–${gs.max_m.toFixed(1)} m · 等高线 ${con.segments.length} 段 / ${con.levels.length} 级</text>`;
  // 高程分层设色（cell 中心）
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const z = (g.data[j * W + i] + g.data[j * W + i + 1] + g.data[(j + 1) * W + i] + g.data[(j + 1) * W + i + 1]) / 4;
    const t = (z - gs.min_m) / (gs.max_m - gs.min_m || 1);
    s += `<rect x="${(x0 + i * c * S).toFixed(1)}" y="${(y0 + (H - 2 - j) * c * S).toFixed(1)}" width="${(c * S + 0.4).toFixed(1)}" height="${(c * S + 0.4).toFixed(1)}" fill="${colormapElevation(t)}" opacity="0.82"/>`;
  }
  for (const seg of con.segments) {
    const major = Math.abs(seg.level % (P.teaching.contour_interval_m * 2)) < 1e-6;
    s += `<line x1="${px(seg.a[0])}" y1="${py(seg.a[1])}" x2="${px(seg.b[0])}" y2="${py(seg.b[1])}" stroke="${major ? '#5a3210' : '#8a5a2b'}" stroke-width="${major ? 1.5 : 0.8}" opacity="0.9"/>`;
  }
  // 北箭头与比例尺
  s += `<g transform="translate(730,80)"><path d="M0,-24 L8,8 L0,2 L-8,8 Z" fill="#1d2b3a"/><text x="-4" y="24" font-size="12" ${FONT}>N</text></g>`;
  s += `<g transform="translate(70,612)"><line x1="0" y1="0" x2="${300 * S}" y2="0" stroke="#1d2b3a" stroke-width="2"/><line x1="0" y1="-5" x2="0" y2="5" stroke="#1d2b3a" stroke-width="2"/><line x1="${300 * S}" y1="-5" x2="${300 * S}" y2="5" stroke="#1d2b3a" stroke-width="2"/><text x="0" y="18" font-size="11" ${FONT}>0</text><text x="${300 * S - 16}" y="18" font-size="11" ${FONT}>300 m</text></g>`;
  s += `<text x="620" y="150" font-size="12" fill="#4b5d73" ${FONT}>高程分层设色</text>`;
  const con2 = gs.min_m;
  const legend = [[0, '低'], [0.5, '中'], [1, '高']];
  legend.forEach((l, k) => { s += `<rect x="620" y="${165 + k * 24}" width="18" height="14" fill="${colormapElevation(l[0])}" stroke="#6b7c8d"/><text x="646" y="${177 + k * 24}" font-size="11" ${FONT}>${l[1]}</text>`; });
  s += `<text x="620" y="270" font-size="12" fill="#8a5a2b" ${FONT}>━ 首曲线 (${P.teaching.contour_interval_m} m)</text><text x="620" y="290" font-size="12" fill="#5a3210" ${FONT}>━ 计曲线 (${P.teaching.contour_interval_m * 2} m)</text>`;
  s += FOOT + `</svg>`; return s;
}

/* 2) 坡度/坡向图 */
function makeSlopeAspectSvg(g) {
  const sa = A.slopeAspectGrid(g);
  const x0 = 70, y0 = 70, S = 520 / ((W - 1) * c);
  const colors = { N: '#d1495b', NE: '#edae49', E: '#e9d758', SE: '#66a182', S: '#2e86ab', SW: '#5d6ab8', W: '#9b59b6', NW: '#c26a9a', flat: '#cfd6de' };
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="700" viewBox="0 0 820 700"><rect width="820" height="700" fill="#f7f9fc"/>`;
  s += `<text x="24" y="34" font-size="20" font-weight="700" fill="#1d2b3a" ${FONT}>TERR-01 坡度与坡向（坡向=下坡方向方位角）</text>`;
  s += `<text x="24" y="54" font-size="12" fill="#4b5d73" ${FONT}>Horn 3×3 差分 · 平均坡度 ${sa.stats.mean_slope_deg.toFixed(1)}° · 最大 ${sa.stats.max_slope_deg.toFixed(1)}° · 陡坡(≥25°)占比 ${(sa.stats.steep_fraction * 100).toFixed(1)}% · 平地(＜3°)占比 ${(sa.stats.flat_fraction * 100).toFixed(1)}%</text>`;
  const cellPx = c * S;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, cls = sa.compass[k];
    const op = 0.35 + 0.65 * Math.min(1, sa.slope_deg[k] / 35);
    s += `<rect x="${(x0 + i * cellPx).toFixed(1)}" y="${(y0 + (H - 1 - j) * cellPx).toFixed(1)}" width="${(cellPx + 0.5).toFixed(1)}" height="${(cellPx + 0.5).toFixed(1)}" fill="${colors[cls]}" opacity="${op.toFixed(2)}"/>`;
  }
  let ly = 80; s += `<text x="620" y="${ly}" font-size="13" font-weight="600" ${FONT}>坡向图例</text>`;
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'flat'].forEach((cl, k) => { s += `<rect x="620" y="${ly + 14 + k * 22}" width="16" height="13" fill="${colors[cl]}"/><text x="644" y="${ly + 25 + k * 22}" font-size="11" ${FONT}>${cl}${cl === 'flat' ? '（平地）' : ' ' + ({ N: '0°', NE: '45°', E: '90°', SE: '135°', S: '180°', SW: '225°', W: '270°', NW: '315°' })[cl]}</text>`; });
  s += `<text x="620" y="320" font-size="11" fill="#4b5d73" ${FONT}>透明度越高 → 坡度越陡</text>`;
  // 坡向箭头指示（中心 7x7 抽样）
  for (let j = 2; j < H - 1; j += 5) for (let i = 2; i < W - 1; i += 5) {
    const k = j * W + i, a = sa.aspect_deg[k]; if (a == null) continue;
    const cx = x0 + (i + 0.5) * cellPx, cy = y0 + (H - 1 - j - 0.5) * cellPx; const rad = a * Math.PI / 180;
    const dx = Math.sin(rad) * 12, dy = -Math.cos(rad) * 12;
    s += `<line x1="${cx.toFixed(1)}" y1="${cy.toFixed(1)}" x2="${(cx + dx).toFixed(1)}" y2="${(cy + dy).toFixed(1)}" stroke="#101820" stroke-width="1.3"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="1.6" fill="#101820"/>`;
  }
  s += FOOT + `</svg>`; return s;
}

/* 3) 9 种地貌剖面图 */
function makeLandformsSvg(items) {
  const panels = items.map(({ def, grid, metrics }) => ({ def, grid, metrics: metrics || L.landformMetrics(grid) }));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="920" viewBox="0 0 1200 920"><rect width="1200" height="920" fill="#f7f9fc"/>`;
  s += `<text x="24" y="36" font-size="22" font-weight="700" fill="#1d2b3a" ${FONT}>TERR-02 地貌教学模型剖面（9 种代表性自然地貌）</text>`;
  s += `<text x="24" y="58" font-size="12" fill="#4b5d73" ${FONT}>每幅：中心行横剖面（东西向，m）· 参数化形态近似 · 真实高差与关键指标用于形态检查 · 非真实 DEM</text>`;
  const pw = 380, ph = 250, gx = 20, gy = 76;
  panels.forEach((item, idx) => {
    const col = idx % 3, row = Math.floor(idx / 3), px = gx + col * (pw + 12), py = gy + row * (ph + 12);
    const { def, grid, metrics } = item; const vals = grid.data; const mn = Math.min(...vals), mx = Math.max(...vals);
    const prof = A.profileRow(grid, Math.floor(grid.height / 2));
    s += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8" fill="#ffffff" stroke="#c9d3df"/>`;
    s += `<text x="${px + 12}" y="${py + 22}" font-size="14" font-weight="700" fill="#1d2b3a" ${FONT}>${def.zh}（${def.en}）</text>`;
    const x0 = px + 26, y0 = py + 34, gw = pw - 46, gh = 128;
    s += `<line x1="${x0}" y1="${y0 + gh}" x2="${x0 + gw}" y2="${y0 + gh}" stroke="#8a99aa"/>`;
    let pts = [];
    prof.forEach((p, i) => { const xx = x0 + gw * p.x_m / ((grid.width - 1) * grid.cell_size_m); const yy = y0 + gh - gh * (p.z_m - mn) / (mx - mn || 1); pts.push(xx.toFixed(1) + ',' + yy.toFixed(1)); });
    s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${def.color || '#5d7b8a'}" stroke-width="2"/>`;
    s += `<polygon points="${x0},${y0 + gh} ${pts.join(' ')} ${x0 + gw},${y0 + gh}" fill="${def.color || '#5d7b8a'}" opacity="0.18"/>`;
    s += `<text x="${x0}" y="${y0 - 3}" font-size="10" fill="#5b6b7f" ${FONT}>顶部 ${mx.toFixed(0)} m</text><text x="${x0 + gw - 58}" y="${y0 + gh + 14}" font-size="10" fill="#5b6b7f" ${FONT}>960 m</text>`;
    s += `<text x="${px + 12}" y="${py + 190}" font-size="10.5" fill="#33475b" ${FONT}>高差 ${metrics.relief_m.toFixed(0)} m · 平均坡度 ${metrics.mean_slope_deg.toFixed(1)}° · 陡坡 ${(metrics.steep_fraction * 100).toFixed(0)}% · 峰数 ${metrics.peak_count}</text>`;
    s += `<text x="${px + 12}" y="${py + 207}" font-size="10.5" fill="#33475b" ${FONT}>平坦占比 ${(metrics.flat_fraction * 100).toFixed(0)}% · 中心-均值 ${metrics.center_mean_minus_mean_m.toFixed(0)} m · 边缘-中心 ${metrics.edge_mean_minus_center_m.toFixed(0)} m</text>`;
    s += `<text x="${px + 12}" y="${py + 224}" font-size="10" fill="#5b6b7f" ${FONT}>关键形态：${L.FEATURE_RULES[def.id].label}</text>`;
    s += `<text x="${px + 12}" y="${py + 240}" font-size="9.5" fill="#8a5a2b" ${FONT}>机制：${def.mechanism.slice(0, 22)}…（详见文档）</text>`;
  });
  s += `<text x="24" y="902" font-size="11" fill="#5b6b7f" ${FONT}>教学剖面示意图 · 合成参数化模型（非真实测绘/非地质模型） · 真实性等级 GEOMETRY_VALIDATED · Stage 26 TerrainFoundation01</text>`;
  s += `</svg>`; return s;
}

/* 4) LOD 线框对比 */
function makeLodWireSvg(g) {
  const levels = [1, 2, 4];
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="520" viewBox="0 0 1200 520"><rect width="1200" height="520" fill="#f7f9fc"/>`;
  s += `<text x="24" y="34" font-size="20" font-weight="700" fill="#1d2b3a" ${FONT}>TERR-03 网格密度 / LOD 线框对比（同源 33×33 高程数据）</text>`;
  s += `<text x="24" y="54" font-size="12" fill="#4b5d73" ${FONT}>从左到右：LOD0（30 m，1089 顶点 / 2048 三角形）→ LOD1（60 m，289 / 512）→ LOD2（120 m，81 / 128）</text>`;
  levels.forEach((step, li) => {
    const m = M.buildRegularMesh(g, { step }); const nx = m.metadata.nx, ny = m.metadata.ny;
    const px = 40 + li * 390, py = 80, gw = 340, gh = 330; const mn = m.metadata.bounds.min[2], mx = m.metadata.bounds.max[2];
    const maxX = m.metadata.bounds.max[0], maxY = m.metadata.bounds.max[1];
    // 投影：x 向右，y 向上；z 用高度偏移模拟斜视
    const proj = (x, y, z) => { const u = x / maxX, v = y / maxY, h = (z - mn) / (mx - mn || 1); return [px + 24 + u * (gw - 48) + v * 28, py + gh - 30 - v * (gh - 80) - h * 60]; };
    s += `<text x="${px + 10}" y="${py - 8}" font-size="14" font-weight="700" ${FONT}>LOD${li} · step=${step} · ${nx}×${ny} 顶点</text>`;
    // 先画侧面填充（简化）：按行画多边形带
    for (let b = 0; b < ny - 1; b++) for (let a = 0; a < nx - 1; a++) {
      const idx = (b * nx + a) * 3; const P = (ii, jj) => { const k = ((jj) * nx + (ii)) * 3; return proj(m.positions[k], m.positions[k + 1], m.positions[k + 2]); };
      const p0 = P(a, b), p1 = P(a + 1, b), p2 = P(a + 1, b + 1), p3 = P(a, b + 1);
      const zc = (m.positions[((b * nx + a) * 3) + 2] - mn) / (mx - mn || 1);
      s += `<polygon points="${p0[0].toFixed(1)},${p0[1].toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)} ${p3[0].toFixed(1)},${p3[1].toFixed(1)}" fill="${colormapElevation(zc)}" fill-opacity="0.55" stroke="#2a3b4c" stroke-width="0.45"/>`;
    }
  });
  s += `<text x="24" y="492" font-size="11" fill="#5b6b7f" ${FONT}>教学线框示意图 · 合成数据 · LOD 通过降采样实现（非自适应四叉树） · 真实性等级 GEOMETRY_VALIDATED</text></svg>`;
  return s;
}

fs.writeFileSync(path.join(DIR, 'TERR-01_contours.svg'), makeContourSvg(clean));
fs.writeFileSync(path.join(DIR, 'TERR-01_slope_aspect.svg'), makeSlopeAspectSvg(clean));
fs.writeFileSync(path.join(DIR, 'TERR-02_landform_profiles.svg'), makeLandformsSvg(L.generateAll()));
fs.writeFileSync(path.join(DIR, 'TERR-03_lod_wireframes.svg'), makeLodWireSvg(clean));
console.log('drawings:', fs.readdirSync(DIR).filter(f => f.endsWith('.svg')).join(', '));