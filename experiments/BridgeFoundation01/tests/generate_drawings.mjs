import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const P = require('../config/bridge_params.js');
const dump = JSON.parse(fs.readFileSync(path.join(EXP, 'assets', 'model_dump.json'), 'utf8'));
const COLORS = {
  deck_slab: '#b8c7d6', girder_web: '#d18a2e', girder_flange: '#e3ac4a', box_top: '#c7d6e4', box_bottom: '#8e9fb2', box_web: '#2f6ea8',
  diaphragm: '#6f90aa', hollow_slab: '#9fc194', wet_joint: '#918f82', arch_rib_segment: '#d18a2e', spandrel_fill: '#b08968',
  spandrel_column: '#e3ac4a', spandrel_arch_segment: '#d99a45', transverse_brace: '#7f9bb5', bearing: '#e0503c', abutment: '#7d8a99',
  pier: '#66798d', pier_cap: '#7f93a8', foundation: '#566674', barrier: '#c9b18c', sidewalk: '#a6b4bf', median: '#88a06b', lane: '#4c6378', approach_road: '#5f7385', riverbed_terrain: '#3a4a58'
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function rotatedCorners(c, mode) {
  if (mode !== 'elevation' || c.geometry_kind !== 'arch_segment') {
    const b = c.bbox;
    if (mode === 'plan') return [[b.min[0], b.min[1]], [b.max[0], b.min[1]], [b.max[0], b.max[1]], [b.min[0], b.max[1]]];
    return [[b.min[0], b.min[2]], [b.max[0], b.min[2]], [b.max[0], b.max[2]], [b.min[0], b.max[2]]];
  }
  const ry = c.rotation_rad[1] || 0, cos = Math.cos(ry), sin = Math.sin(ry), sx = c.size[0] / 2, sz = c.size[2] / 2;
  const pts = [];
  for (const [lx, lz] of [[-sx, -sz], [sx, -sz], [sx, sz], [-sx, sz]]) {
    pts.push([c.center[0] + lx * cos + lz * sin, c.center[2] - lx * sin + lz * cos]);
  }
  return pts;
}

function drawModel(sceneId, mode, file, title, note) {
  const sc = dump.scenes[sceneId], p = sc.params, m = sc.meta;
  let comps = sc.components.slice();
  if (mode === 'section') {
    const sliceX = sceneId === 'C' ? p.spans_mm[0] * 0.45 + p.layout.abutment_thickness_mm : p.layout.total_bridge_length_mm * 0.35;
    comps = comps.filter(c => c.type !== 'riverbed_terrain' && c.bbox.min[0] - 0.5 <= sliceX && c.bbox.max[0] + 0.5 >= sliceX);
  }
  let xmin = Infinity, xmax = -Infinity, vmin = Infinity, vmax = -Infinity;
  for (const c of comps) {
    const pts = rotatedCorners(c, mode);
    for (const [u, v] of pts) { xmin = Math.min(xmin, u); xmax = Math.max(xmax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); }
  }
  if (!(xmax > xmin) || !(vmax > vmin)) throw new Error('empty drawing ' + sceneId + mode);
  const W = 1400, H = 900, padL = 90, padR = 330, padT = 140, padB = 110;
  const availW = W - padL - padR, availH = H - padT - padB;
  const scale = Math.min(availW / (xmax - xmin), availH / (vmax - vmin));
  const ox = padL + (availW - (xmax - xmin) * scale) / 2, oy = padT + (availH - (vmax - vmin) * scale) / 2;
  const sx = u => ox + (u - xmin) * scale, sy = v => oy + (vmax - v) * scale;
  const sorted = comps.slice().sort((a, b) => (a.category === 'non_structural' ? 1 : 0) - (b.category === 'non_structural' ? 1 : 0) || a.bbox.min[2] - b.bbox.min[2] || a.center[0] - b.center[0]);
  let shapes = '';
  for (const c of sorted) {
    if (c.type === 'riverbed_terrain') continue;
    const pts = rotatedCorners(c, mode).map(([u, v]) => `${sx(u).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
    const op = c.category === 'non_structural' ? 0.42 : (c.type === 'deck_slab' ? 0.68 : 0.9);
    shapes += `<polygon points="${pts}" fill="${COLORS[c.type] || '#999'}" fill-opacity="${op}" stroke="#111a22" stroke-width="0.9"><title>${esc(c.id)} · ${esc(c.type)} · ${c.category}</title></polygon>`;
  }
  let grid = '';
  const step = 2000;
  for (let g = Math.ceil(xmin / step) * step; g <= xmax; g += step) grid += `<line x1="${sx(g).toFixed(1)}" y1="${padT}" x2="${sx(g).toFixed(1)}" y2="${H - padB}" stroke="#33475b" stroke-opacity="0.35" stroke-dasharray="3 5"/><text x="${sx(g).toFixed(1)}" y="${H - padB + 18}" font-size="10" fill="#8fa6bb" text-anchor="middle">${g}</text>`;
  for (let g = Math.ceil(vmin / step) * step; g <= vmax; g += step) grid += `<line x1="${padL}" y1="${sy(g).toFixed(1)}" x2="${W - padR}" y2="${sy(g).toFixed(1)}" stroke="#33475b" stroke-opacity="0.35" stroke-dasharray="3 5"/><text x="${padL - 8}" y="${(sy(g) + 3).toFixed(1)}" font-size="10" fill="#8fa6bb" text-anchor="end">${g}</text>`;
  const types = [...new Set(comps.map(c => c.type))].filter(t => t !== 'riverbed_terrain');
  let legend = '';
  types.slice(0, 23).forEach((t, i) => {
    const yy = padT + 20 + i * 24;
    legend += `<rect x="${W - padR + 20}" y="${yy - 12}" width="14" height="14" fill="${COLORS[t] || '#999'}" stroke="#111a22"/><text x="${W - padR + 42}" y="${yy}" font-size="12.5" fill="#e8eef4">${esc(t)} × ${comps.filter(c => c.type === t).length}</text>`;
  });
  const axisLabel = mode === 'plan' ? '平面图 X-Y（mm）' : mode === 'elevation' ? '立面图 X-Z（mm）' : '横断面 Y-Z（mm，切片附近投影）';
  const paramLine = `跨径布局 [${p.spans_mm.join(', ')}] mm · 桥长 ${p.layout.total_bridge_length_mm} mm · 桥宽 ${p.layout.deck_width_mm} mm · 桥面标高 ${p.layout.deck_level_mm} mm · 梁底 ${p.layout.deck_soffit_level_mm} mm · 河床 ${p.layout.riverbed_level_mm} mm`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" data-scene="${sceneId}" data-mode="${mode}" data-hash="${sc.hash}">
<rect width="100%" height="100%" fill="#0f141a"/>
<text x="40" y="42" font-size="24" font-weight="700" fill="#eef3f8" font-family="Microsoft YaHei, sans-serif">${esc(title)}</text>
<text x="40" y="68" font-size="12.5" fill="#9fb6ca" font-family="Microsoft YaHei, sans-serif">BRIDGE-FOUNDATION-01 · Stage 23 · ${esc(sceneId)} ${esc(sc.name)} · ${axisLabel} · hash ${esc(sc.hash)} · 数据层 mm / +Z 向上</text>
<text x="40" y="92" font-size="12" fill="#9fb6ca" font-family="Microsoft YaHei, sans-serif">${esc(paramLine)}</text>
<text x="40" y="114" font-size="11.5" fill="#ffcf7a" font-family="Microsoft YaHei, sans-serif">${esc(note)} · 教学假设参数；非规范/施工图，不做承载力验算</text>
${grid}${shapes}${legend}
<text x="40" y="${H - 22}" font-size="11.5" fill="#8fa6bb" font-family="Microsoft YaHei, sans-serif">scene_id=${sceneId}; variant=${m.variant}; hash_full=${esc(sc.hash_full)}; source=assets/model_dump.json; truthfulness=${m.truthfulness_level}</text>
</svg>\n`;
  fs.writeFileSync(path.join(EXP, 'drawings', file), svg);
}

function typeDiagram(type, file) {
  const info = P.bridgeTypes[type];
  const W = 1400, H = 900;
  let g = '';
  const txt = (x, y, s, size = 16, fill = '#e8eef4', anchor = 'start', weight = 400) => { const out = `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}" font-family="Microsoft YaHei, sans-serif">${esc(s)}</text>`; g += out; return out; };
  const ln = (x1, y1, x2, y2, col = '#9fb6ca', w = 5, dash = '') => { g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${w}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linecap="round"/>`; };
  const rect = (x, y, w, h, col, op = 0.9) => { g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" fill-opacity="${op}" stroke="#111a22" stroke-width="1"/>`; };
  const deck = (x, y, w = 900) => { rect(x, y, w, 18, '#b8c7d6'); ln(x, y + 9, x + w, y + 9, '#eef3f8', 2); };
  const abut = () => { rect(210, 430, 95, 200, '#7d8a99'); rect(950, 430, 95, 200, '#7d8a99'); };
  if (type === 'beam') {
    abut(); deck(230, 360, 800);
    rect(310, 392, 620, 34, '#d18a2e'); rect(290, 426, 42, 18, '#e0503c'); rect(890, 426, 42, 18, '#e0503c');
    txt(700, 300, '梁桥：主梁 + 支座 + 桥台/桥墩', 22, '#eef3f8', 'middle', 700);
    txt(700, 335, '传力路径（教学）：桥面 → 主梁 → 支座 → 桥台/桥墩', 15, '#9fb6ca', 'middle');
    txt(700, 405, '主梁（梁体）', 16, '#1b2633', 'middle', 700); txt(311, 465, '支座', 14, '#ffb38a'); txt(891, 465, '支座', 14, '#ffb38a');
  } else if (type === 'arch') {
    abut(); deck(230, 300, 800);
    g += `<path d="M 300 470 Q 365 155 700 145 Q 1035 155 1100 470" fill="none" stroke="#d18a2e" stroke-width="26" stroke-linecap="round"/>`;
    for (const x of [370, 460, 560, 700, 840, 940, 1030]) ln(x, 300, x, x === 700 ? 160 : 260 + Math.abs(x - 700) * 0.35, '#e3ac4a', 8);
    txt(700, 95, '拱桥：主拱圈 + 拱上构件 + 拱脚/基础', 22, '#eef3f8', 'middle', 700);
    txt(700, 525, '传力路径（教学）：桥面 → 拱上立柱/填充 → 主拱圈 → 拱脚 → 桥台/基础（推力定性）', 15, '#9fb6ca', 'middle');
    txt(300, 505, '左拱脚', 14, '#ffb38a'); txt(1100, 505, '右拱脚', 14, '#ffb38a', 'end');
  } else if (type === 'rigid_frame') {
    deck(230, 330, 800);
    rect(300, 365, 34, 250, '#66798d'); rect(1070, 365, 34, 250, '#66798d');
    rect(250, 615, 140, 55, '#566674'); rect(1005, 615, 140, 55, '#566674');
    txt(700, 250, '刚构桥：主梁与桥墩刚性连接', 22, '#eef3f8', 'middle', 700);
    txt(700, 540, '主梁—墩身刚接，无支座铰接释放（教学示意）', 15, '#9fb6ca', 'middle');
  } else if (type === 'cable_stayed') {
    deck(210, 430, 920); abut();
    rect(675, 150, 50, 300, '#7d8a99'); rect(650, 135, 100, 22, '#9fb6ca');
    for (let i = 1; i <= 5; i++) { ln(675, 210 + i * 34, 675 - i * 78, 430, '#e3ac4a', 4); ln(725, 210 + i * 34, 725 + i * 78, 430, '#e3ac4a', 4); }
    txt(700, 95, '斜拉桥：索塔 + 斜拉索 + 主梁', 22, '#eef3f8', 'middle', 700);
    txt(700, 550, '传力路径（教学）：桥面 → 斜拉索 → 索塔 → 塔墩/基础', 15, '#9fb6ca', 'middle');
  } else if (type === 'suspension') {
    abut(); deck(220, 440, 900);
    rect(400, 180, 34, 280, '#7d8a99'); rect(966, 180, 34, 280, '#7d8a99');
    g += `<path d="M 230 430 Q 400 205 417 195 Q 700 355 983 195 Q 1000 205 1170 430" fill="none" stroke="#e3ac4a" stroke-width="10"/>`;
    for (let x = 470; x <= 940; x += 52) { const t = (x - 417) / (983 - 417), yc = 195 + 4 * 160 * t * (1 - t) * 0.95; ln(x, yc, x, 440, '#cfd9e2', 2.5); }
    txt(700, 105, '悬索桥：主缆 + 吊索 + 索塔 + 锚碇 + 加劲梁', 22, '#eef3f8', 'middle', 700);
    txt(700, 565, '传力路径（教学）：桥面/加劲梁 → 吊索 → 主缆 → 索塔/锚碇', 15, '#9fb6ca', 'middle');
    txt(220, 470, '锚碇', 14, '#ffb38a'); txt(1180, 470, '锚碇', 14, '#ffb38a', 'end');
  } else {
    abut(); deck(230, 390, 800);
    g += `<path d="M 300 470 Q 420 220 700 210 Q 980 220 1100 470" fill="none" stroke="#d18a2e" stroke-width="16"/>`;
    rect(290, 420, 680, 22, '#2f6ea8');
    for (let i = 1; i <= 4; i++) { ln(320 + i * 130, 420, 360 + i * 130, 300, '#e0503c', 4); }
    txt(700, 150, '组合体系桥：两种及以上主体系共同工作', 22, '#eef3f8', 'middle', 700);
    txt(700, 555, '示例：拱-梁组合 / 斜拉-梁组合 / 刚构-梁组合；不得只凭单一外观命名', 15, '#9fb6ca', 'middle');
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" data-bridge-type="${type}">
<rect width="100%" height="100%" fill="#0f141a"/>
${g}
<rect x="40" y="640" width="1320" height="200" rx="12" fill="#121b24" stroke="#2a4157"/>
${txt(70, 680, `BRDG-01 桥型基础结构示意 · ${info.label} · type=${type}`, 20, '#fff', 'start', 700)}
${txt(70, 718, `主要特征：${info.main_features.join(' / ')}`, 16, '#c7d6e3')}
${txt(70, 752, `典型类型（定性范围）：${info.archetypes.join('、')}`, 16, '#c7d6e3')}
${txt(70, 786, `传力路径（教学定性）：${info.deck_load_path}`, 16, '#c7d6e3')}
${txt(70, 820, '仅作桥型识别与组成学习，不构成工程选型、承载力或规范符合性结论。', 14, '#ffcf7a')}
${txt(40, 875, 'BRIDGE-FOUNDATION-01 · Stage 23 · BRDG-01 桥梁类型与基本组成 · 教学示意图', 12, '#8fa6bb')}
</svg>\n`;
  fs.writeFileSync(path.join(EXP, 'drawings', file), svg);
}

const modelDrawings = [];
for (const s of ['S', 'C', 'H', 'A', 'P']) {
  const sc = dump.scenes[s];
  for (const [mode, label] of [['plan', '平面图'], ['elevation', '立面图'], ['section', '横断面图']]) {
    const file = `${s}_${mode}.svg`;
    const title = `${s} ${sc.name} · ${label}`;
    const note = s === 'S' ? 'T 梁/支座/桥台关系' : s === 'C' ? '连续箱梁/中墩/支座关系' : s === 'H' ? '空心板单元/湿接缝/孔洞记录' : s === 'A' ? '圆弧拱轴/实腹填充/拱脚' : '抛物线拱轴/拱上立柱/腹拱';
    drawModel(s, mode, file, title, note);
    modelDrawings.push(file);
  }
}
const typeDrawings = [];
for (const type of Object.keys(P.bridgeTypes)) {
  const file = `type_${type}.svg`;
  typeDiagram(type, file);
  typeDrawings.push(file);
}
fs.appendFileSync(path.join(EXP, 'logs', 'generate_drawings.log'), `[${new Date().toISOString()}] drawings=${modelDrawings.length + typeDrawings.length} model=${modelDrawings.length} types=${typeDrawings.length} ok=true\n`);
console.log(`DRAWINGS total=${modelDrawings.length + typeDrawings.length} model=${modelDrawings.length} type=${typeDrawings.length}`);