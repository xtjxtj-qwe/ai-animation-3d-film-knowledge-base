// Stage 24 SVG 图纸生成（与模型同一数据源 assets/stage24_model_dump.json）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP_DIR = path.resolve(__dirname, '..');
const dump = JSON.parse(fs.readFileSync(path.join(EXP_DIR, 'assets', 'stage24_model_dump.json'), 'utf8'));
const outDir = path.join(EXP_DIR, 'drawings', 'stage24');
fs.mkdirSync(outDir, { recursive: true });
const lines = [];
const log = s => { lines.push(s); console.log(s); };

const SVG_W = 1600, SVG_H = 1000, PLOT_L = 50, PLOT_T = 74, PLOT_W = 1500, PLOT_H = 760;
const DRAWINGS = [
  { scene: 'CS', mode: 'plan' }, { scene: 'CS', mode: 'elevation' }, { scene: 'CS', mode: 'section' }, { scene: 'CS', mode: 'decomposition' },
  { scene: 'CSH', mode: 'plan' }, { scene: 'CSH', mode: 'elevation' },
  { scene: 'SB', mode: 'plan' }, { scene: 'SB', mode: 'elevation' }, { scene: 'SB', mode: 'section' }, { scene: 'SB', mode: 'decomposition' },
  { scene: 'SUB', mode: 'plan' }, { scene: 'SUB', mode: 'elevation' }, { scene: 'SUB', mode: 'section' }, { scene: 'SUB', mode: 'decomposition' },
  { scene: 'LIB', mode: 'plan' }, { scene: 'LIB', mode: 'elevation' }, { scene: 'LIB', mode: 'section' }
];
const MODE_LABEL = { plan: '平面图（X-Y）', elevation: '立面图（X-Z）', section: '横断面投影（Y-Z）', decomposition: '结构分解图（X-Z，图层拆解偏移）' };

function cornersOf(c, exploded) {
  let corners = [];
  if (c.geometry_kind === 'oriented_segment') {
    const u = c.obb_basis.u, v = c.obb_basis.v, w = c.obb_basis.w, [sx, sy, sz] = c.size, ct = c.center;
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) {
      corners.push([0, 1, 2].map(i => ct[i] + u[i] * a * sx / 2 + v[i] * b * sy / 2 + w[i] * d * sz / 2));
    }
  } else {
    for (const x of [c.bbox.min[0], c.bbox.max[0]]) for (const y of [c.bbox.min[1], c.bbox.max[1]]) for (const z of [c.bbox.min[2], c.bbox.max[2]]) corners.push([x, y, z]);
  }
  if (exploded) {
    const off = (c.attrs && Array.isArray(c.attrs.decompose_offset_mm)) ? c.attrs.decompose_offset_mm : [0, 0, 0];
    corners = corners.map(p => [p[0] + off[0], p[1] + off[1], p[2] + off[2]]);
  }
  return corners;
}
function convexHull(pts) {
  const uniq = [];
  const seen = new Set();
  for (const p of pts) { const k = p[0].toFixed(3) + ',' + p[1].toFixed(3); if (!seen.has(k)) { seen.add(k); uniq.push(p); } }
  if (uniq.length <= 1) return uniq;
  uniq.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of uniq) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-9) lower.pop(); lower.push(p); }
  const upper = [];
  for (let i = uniq.length - 1; i >= 0; i--) { const p = uniq[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-9) upper.pop(); upper.push(p); }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}
function project(c, mode, exploded) {
  const cs = cornersOf(c, exploded);
  const pts = cs.map(p => mode === 'plan' ? [p[0], p[1]] : mode === 'section' ? [p[1], p[2]] : [p[0], p[2]]);
  return convexHull(pts);
}
function fmtNum(v) { return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000); }
function paramPairs(model) {
  const p = model.params, id = model.sceneId, pairs = [];
  if (id === 'CS' || id === 'CSH') {
    pairs.push(['deck_length_mm', p.deck_length_mm], ['deck_width_mm', p.deck_width_mm], ['tower_count', p.tower_count], ['tower_distance_mm', p.tower_distance_mm], ['tower_height_mm', p.tower_height_mm], ['tower_shape', p.tower_shape], ['cable_planes', p.cable_planes], ['cables_per_side', p.cables_per_side], ['cable_arrangement', p.cable_arrangement]);
  } else if (id === 'SB') {
    pairs.push(['main_span_mm', p.main_span_mm], ['side_span_mm', p.side_span_mm], ['deck_width_mm', p.deck_width_mm], ['tower_height_mm', p.tower_height_mm], ['sag_ratio', p.sag_ratio], ['cable_planes', p.cable_planes], ['hanger_spacing_mm', p.hanger_spacing_mm], ['hanger_count', p.hanger_count == null ? 'auto' : p.hanger_count], ['main_cable_segments', p.main_cable_segments]);
  } else if (id === 'SUB') {
    pairs.push(['spans_mm', p.spans_mm.join('x')], ['deck_width_mm', p.deck_width_mm], ['pier_column_count', p.pier_column_count], ['pile_grid_x', p.pile_grid_x], ['pile_grid_y', p.pile_grid_y], ['pile_spacing_x_mm', p.pile_spacing_x_mm], ['pile_spacing_y_mm', p.pile_spacing_y_mm], ['bearing_height_mm', p.bearing_height_mm], ['abutment_thickness_mm', p.abutment_thickness_mm]);
  } else {
    pairs.push(['catalog_row_spacing_mm', p.catalog_row_spacing_mm], ['catalog_col_spacing_mm', p.catalog_col_spacing_mm], ['catalog_origin_mm', p.catalog_origin_mm.join(',')], ['component_count', model.components.length]);
  }
  return pairs.map(([k, v]) => `${k}=${fmtNum(Number(v)) === String(v) ? v : v}`);
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

const manifest = [];
for (const d of DRAWINGS) {
  const model = dump.scenes[d.scene];
  const exploded = d.mode === 'decomposition';
  const projected = model.components.map(c => ({ c, hull: project(c, d.mode, exploded) }));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const it of projected) for (const p of it.hull) { if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
  const spanX = Math.max(1e-6, maxX - minX), spanY = Math.max(1e-6, maxY - minY);
  const scale = Math.min(PLOT_W / spanX, PLOT_H / spanY);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const flipY = d.mode !== 'plan';
  const mapPt = p => {
    const x = PLOT_L + PLOT_W / 2 + (p[0] - cx) * scale;
    const y = flipY ? PLOT_T + PLOT_H / 2 - (p[1] - cy) * scale : PLOT_T + PLOT_H / 2 + (p[1] - cy) * scale;
    return [x, y];
  };
  const paramsText = paramPairs(model).join(' | ');
  const shapes = [];
  let polygonCount = 0, lineCount = 0, circleCount = 0;
  for (const { c, hull } of projected) {
    const pts = hull.map(mapPt);
    const color = (c.display && c.display.color) || '#9aa7b4';
    const op = c.category === 'non_structural' ? Math.min(0.42, (c.display && c.display.opacity) || 0.5) : 0.82;
    const common = `data-id="${esc(c.id)}" data-layer="${esc(c.layer)}" data-group="${esc(c.group)}"`;
    if (pts.length >= 3) {
      polygonCount++;
      shapes.push(`  <polygon ${common} points="${pts.map(p => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ')}" fill="${color}" fill-opacity="${op}" stroke="#172331" stroke-width="0.9" stroke-linejoin="round"/>`);
    } else if (pts.length === 2) {
      lineCount++;
      shapes.push(`  <line ${common} x1="${pts[0][0].toFixed(2)}" y1="${pts[0][1].toFixed(2)}" x2="${pts[1][0].toFixed(2)}" y2="${pts[1][1].toFixed(2)}" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`);
    } else {
      circleCount++;
      shapes.push(`  <circle ${common} cx="${pts[0][0].toFixed(2)}" cy="${pts[0][1].toFixed(2)}" r="2.5" fill="${color}"/>`);
    }
  }
  const layerCounts = {};
  for (const c of model.components) layerCounts[c.layer] = (layerCounts[c.layer] || 0) + 1;
  const legend = Object.entries(layerCounts).map(([k, v]) => `${k}=${v}`).join(' · ');
  const title = `Stage 24 · ${d.scene} ${model.meta.scene_name} · ${MODE_LABEL[d.mode]}`;
  const sub = `course=${model.meta.course} | variant=${model.variant} | hash=${model.hash} | components=${model.components.length} | shapes=${projected.length} | layers: ${legend}`;
  const disclaimer = '教学示意 · 真实性等级 STRUCTURE_VALIDATED · 仅验证几何/构件/端点与空间关系，未做索力、找形、支座力学、地基承载力、抗震/抗风/疲劳/稳定或规范验算';
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${SVG_W}" height="${SVG_H}" viewBox="0 0 ${SVG_W} ${SVG_H}" data-stage="24" data-scene="${d.scene}" data-mode="${d.mode}" data-variant="${model.variant}" data-hash="${model.hash}" data-component-count="${model.components.length}" data-polygon-count="${polygonCount}" data-line-count="${lineCount}" data-circle-count="${circleCount}">
  <title>${esc(title)}</title>
  <desc>${esc(disclaimer)}</desc>
  <metadata id="parameters">${esc(JSON.stringify({ scene: d.scene, mode: d.mode, variant: model.variant, hash: model.hash, params: model.params, component_count: model.components.length }))}</metadata>
  <rect x="0" y="0" width="${SVG_W}" height="${SVG_H}" fill="#f7f9fb"/>
  <rect x="${PLOT_L}" y="${PLOT_T}" width="${PLOT_W}" height="${PLOT_H}" fill="#ffffff" stroke="#d5dee7" stroke-width="1"/>
  <text x="${PLOT_L}" y="34" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="22" font-weight="600" fill="#132333">${esc(title)}</text>
  <text x="${PLOT_L}" y="58" font-family="Consolas, monospace" font-size="12" fill="#42566b">${esc(sub)}</text>
  <g id="model-shapes">
${shapes.join('\n')}
  </g>
  <text id="param-footer" x="${PLOT_L}" y="870" font-family="Consolas, monospace" font-size="12" fill="#1b2d3e">${esc(paramsText)}</text>
  <text x="${PLOT_L}" y="896" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="12" fill="#5b6f84">${esc(disclaimer)}</text>
  <text x="${PLOT_L}" y="920" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="11" fill="#6f8397">参数与模型同源：assets/stage24_model_dump.json ← src/core/stage24/model24.js；尺寸单位 mm，绘制坐标已做视图缩放。</text>
</svg>
`;
  const file = path.join(outDir, `${d.scene}_${d.mode}.svg`);
  fs.writeFileSync(file, svg);
  manifest.push({ scene: d.scene, mode: d.mode, variant: model.variant, hash: model.hash, file: path.relative(EXP_DIR, file).replace(/\\/g, '/'), bytes: fs.statSync(file).size, components: model.components.length, polygons: polygonCount, lines: lineCount, circles: circleCount, params_footer: paramsText });
  log(`${d.scene}/${d.mode}\tcomponents=${model.components.length}\tshapes=${projected.length}\tpolygons=${polygonCount}\tlines=${lineCount}\tcircles=${circleCount}\tbytes=${fs.statSync(file).size}`);
}
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stage24_svg_drawing_manifest.json'), JSON.stringify({ stage: 24, generated_at: new Date().toISOString(), count: manifest.length, drawings: manifest }, null, 2) + '\n');
log(`STAGE24_SVG_GENERATE drawings=${manifest.length}`);
fs.mkdirSync(path.join(EXP_DIR, 'logs'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'logs', 'stage24_generate_drawings.log'), lines.join('\n') + '\n');