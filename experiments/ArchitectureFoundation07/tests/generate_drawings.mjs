import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const dump = JSON.parse(fs.readFileSync(path.join(EXP, 'assets', 'model_dump.json'), 'utf8'));
const COLORS = { column: '#7d8a99', main_beam: '#d18a2e', secondary_beam: '#e3ac4a', edge_beam: '#b36b2d', slab: '#b8c7d6', screed: '#d9d0b8', rib: '#d99a45', column_capital: '#8a6bb0', drop_panel: '#735592', steel_column: '#3c5a7a', steel_beam: '#2f6ea8', steel_deck: '#6f90aa', deck_rib: '#86a7bf', shear_stud: '#e0503c', concrete_topping: '#cfcfc8', precast_hollow_slab: '#9fc194', precast_composite_panel: '#8aa87f', topping_layer: '#c9c9bd', joint_fill: '#918f82', joint_sealant: '#3c3c3c', support_beam: '#c58a42', finish_layer: '#e3dfcf' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function drawScene(sceneId, mode, file, title, note) {
  const sc = dump.scenes[sceneId];
  const comps = sc.components.slice();
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity, zmin = Infinity, zmax = -Infinity;
  for (const c of comps) { xmin = Math.min(xmin, c.bbox.min[0]); xmax = Math.max(xmax, c.bbox.max[0]); ymin = Math.min(ymin, c.bbox.min[1]); ymax = Math.max(ymax, c.bbox.max[1]); zmin = Math.min(zmin, c.bbox.min[2]); zmax = Math.max(zmax, c.bbox.max[2]); }
  const W = 1400, H = 900, padL = 90, padR = 330, padT = 110, padB = 90;
  // plan: X→right, Y→up ; section: X→right, Z→up
  const uMin = mode === 'plan' ? xmin : xmin, uMax = mode === 'plan' ? xmax : xmax;
  const vMin = mode === 'plan' ? ymin : zmin, vMax = mode === 'plan' ? ymax : zmax;
  const availW = W - padL - padR, availH = H - padT - padB;
  const scale = Math.min(availW / (uMax - uMin || 1), availH / (vMax - vMin || 1));
  const ox = padL + (availW - (uMax - uMin) * scale) / 2, oy = padT + (availH - (vMax - vMin) * scale) / 2;
  const sx = u => ox + (u - uMin) * scale;
  const sy = v => oy + (vMax - v) * scale;
  let rects = '';
  const sorted = comps.slice().sort((a, b) => {
    if (mode === 'plan') return (a.category === 'non_structural' ? 1 : 0) - (b.category === 'non_structural' ? 1 : 0) || (a.bbox.min[2] - b.bbox.min[2]) || (a.bbox.max[2] - b.bbox.max[2]);
    return (a.center[1] - b.center[1]) || (a.bbox.min[2] - b.bbox.min[2]);
  });
  for (const c of sorted) {
    let u0 = c.bbox.min[0], u1 = c.bbox.max[0], v0, v1;
    if (mode === 'plan') { v0 = c.bbox.min[1]; v1 = c.bbox.max[1]; } else { v0 = c.bbox.min[2]; v1 = c.bbox.max[2]; }
    const x = sx(u0), y = sy(v1), w = Math.max(1.2, (u1 - u0) * scale), h = Math.max(1.2, (v1 - v0) * scale);
    const op = c.category === 'non_structural' ? 0.55 : (c.type === 'slab' || c.type === 'concrete_topping' || c.type === 'topping_layer' ? 0.64 : 0.9);
    rects += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${COLORS[c.type] || '#999'}" fill-opacity="${op}" stroke="#1b2633" stroke-width="${c.category === 'non_structural' ? 0.6 : 0.9}"><title>${esc(c.id)} · ${esc(c.type)} · ${c.category}</title></rect>`;
    if (mode === 'section' && (c.type === 'slab' || c.type === 'main_beam' || c.type === 'steel_beam' || c.type === 'precast_hollow_slab' || c.type === 'concrete_topping' || c.type === 'rib') && w > 48 && h > 6 && c.category === 'structural') {
      // 只给主要构件加少量标签，避免拥挤
    }
  }
  // 洞口 overlay
  if (mode === 'plan' && sc.openings) {
    for (const o of sc.openings) {
      if (o.type === 'void') continue;
      const x = sx(o.min[0]), y = sy(o.max[1]), w = (o.max[0] - o.min[0]) * scale, h = (o.max[1] - o.min[1]) * scale;
      rects += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#0f141a" fill-opacity="0.82" stroke="#ff7f50" stroke-dasharray="6 4" stroke-width="1.6"/><text x="${(x + w / 2).toFixed(1)}" y="${(y + h / 2 + 4).toFixed(1)}" font-size="12" fill="#ffb38a" text-anchor="middle">${esc(o.type === 'stair_opening' ? '楼梯洞口' : '管线洞口')}</text>`;
    }
  }
  // legend types present
  const types = [...new Set(comps.map(c => c.type))];
  let legend = '';
  types.forEach((t, i) => {
    const yy = padT + 22 + i * 24;
    legend += `<rect x="${W - padR + 20}" y="${yy - 12}" width="14" height="14" fill="${COLORS[t] || '#999'}" stroke="#1b2633"/><text x="${W - padR + 42}" y="${yy}" font-size="13" fill="#e8eef4">${esc(t)} × ${comps.filter(c => c.type === t).length}</text>`;
  });
  // scale bar & axes
  const maxDim = mode === 'plan' ? Math.max(uMax - uMin, vMax - vMin) : Math.max(uMax - uMin, vMax - vMin);
  let grid = '';
  for (let m = Math.ceil(uMin / 1000) * 1000; m <= uMax; m += 1000) grid += `<line x1="${sx(m).toFixed(1)}" y1="${padT}" x2="${sx(m).toFixed(1)}" y2="${H - padB}" stroke="#33475b" stroke-opacity="0.35" stroke-dasharray="3 5"/><text x="${sx(m).toFixed(1)}" y="${H - padB + 18}" font-size="10" fill="#8fa6bb" text-anchor="middle">${m}</text>`;
  for (let m = Math.ceil(vMin / 1000) * 1000; m <= vMax; m += 1000) grid += `<line x1="${padL}" y1="${sy(m).toFixed(1)}" x2="${W - padR}" y2="${sy(m).toFixed(1)}" stroke="#33475b" stroke-opacity="0.35" stroke-dasharray="3 5"/><text x="${padL - 8}" y="${(sy(m) + 3).toFixed(1)}" font-size="10" fill="#8fa6bb" text-anchor="end">${m}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="100%" height="100%" fill="#0f141a"/>
<text x="40" y="46" font-size="26" font-weight="700" fill="#eef3f8" font-family="Microsoft YaHei, sans-serif">${esc(title)}</text>
<text x="40" y="72" font-size="13" fill="#9fb6ca" font-family="Microsoft YaHei, sans-serif">ARCH-19 · ${esc(sceneId)} · ${mode === 'plan' ? '结构平面图（X-Y，平面 mm）' : '剖面图（X-Z，剖面 mm）'} · hash ${esc(sc.hash)} · Z 轴向上 · 数据层 mm</text>
${grid}${rects}${legend}
<text x="40" y="${H - 22}" font-size="12" fill="#8fa6bb" font-family="Microsoft YaHei, sans-serif">${esc(note)} · 教学假设参数，非规范/施工图，不做承载力与配筋设计</text>
</svg>\n`;
  fs.writeFileSync(path.join(EXP, 'drawings', file), svg);
}
const drawings = [
  ['A', 'plan', 'A_beam_slab_plan.svg', 'A 普通梁板式楼盖结构平面图', '主梁/次梁/边梁/柱/板格与楼梯洞口、管线洞口'],
  ['A', 'section', 'A_beam_slab_section.svg', 'A 普通梁板式楼盖剖面图', '梁板高度关系：板顶与梁顶齐平，板底高于梁底'],
  ['B', 'plan', 'B_one_two_way_plan.svg', 'B 单向板与双向板边界对照平面图', '5 组边界样本：两边支承/四边支承/三边支承'],
  ['C', 'plan', 'C_rib_waffle_plan.svg', 'C 单向肋梁/井字梁/密肋楼盖平面图', '三子体系肋距、肋高与边界梁对比'],
  ['D', 'section', 'D_flat_slab_section.svg', 'D 无梁楼盖剖面图', 'Flat Plate / 柱帽 / 局部加厚板与柱板直接连接'],
  ['E', 'section', 'E_composite_deck_section.svg', 'E 压型钢板组合楼板典型剖面图', '钢梁—压型钢板肋—栓钉—混凝土叠合层构造层次'],
  ['F', 'section', 'F_hollow_core_section.svg', 'F 预制空心板典型剖面图', '空心板孔洞 void 与两端支承梁关系'],
  ['F', 'section', 'F_precast_composite_section.svg', 'F 预制叠合板典型剖面图', '预制底板 + 板缝 + 现浇叠合层'],
  ['A', 'plan', 'floor_system_comparison.svg', '楼盖体系综合对照（A 平面，其余见独立图纸）', '六类独立场景：A/B/C/D/E/F，统一参数与哈希']
];
for (const [sid, mode, file, title, note] of drawings) drawScene(sid, mode, file, title, note);
fs.mkdirSync(path.join(EXP, 'logs'), { recursive: true });
fs.appendFileSync(path.join(EXP, 'logs', 'generate_drawings.log'), `[${new Date().toISOString()}] drawings=${drawings.length} ok=true\n`);
console.log('DRAWINGS ' + drawings.length);