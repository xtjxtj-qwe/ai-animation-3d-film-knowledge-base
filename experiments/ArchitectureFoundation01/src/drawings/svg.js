/* ArchitectureFoundation01 / deterministic SVG serializer for drawing documents.
 * No timestamps, no random ids, fixed decimals => byte-identical output per run.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const STYLES = {
    axis: { stroke: '#6b7c8c', 'stroke-width': 1, 'stroke-dasharray': '260 70 24 70' },
    'cut-structural': { fill: '#3d444c', stroke: '#14181c', 'stroke-width': 1.4 },
    'cut-concrete': { fill: '#d8cfc0', stroke: '#4a4034', 'stroke-width': 1.2 },
    'cut-nonstructural': { fill: '#a8c8d8', stroke: '#38566a', 'stroke-width': 1.2 },
    hidden: { fill: 'none', stroke: '#8b98a4', 'stroke-width': 1, 'stroke-dasharray': '20 14' },
    outline: { fill: 'none', stroke: '#2b343b', 'stroke-width': 1.6 },
    ground: { fill: 'none', stroke: '#1f2a33', 'stroke-width': 4 },
    soil: { fill: '#f2ece1', stroke: 'none' },
    dim: { stroke: '#4c5a66', 'stroke-width': 1 },
    bubble: { fill: '#ffffff', stroke: '#2b343b', 'stroke-width': 1.4 }
  };

  const esc = s => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const f = (v) => (Math.round(v * 100) / 100).toString();

  function serialize(doc, opts) {
    opts = Object.assign({ target_width_px: 1700, margin_mm: 1200 }, opts || {});
    const ext = doc.extents || { min: [0, 0], max: [1000, 1000] };
    const w = ext.max[0] - ext.min[0] + 2 * opts.margin_mm;
    const h = ext.max[1] - ext.min[1] + 2 * opts.margin_mm;
    const k = opts.target_width_px / w;
    const px = v => f(v * k);
    const X = x => px(x - ext.min[0] + opts.margin_mm);
    const Y = y => px(ext.max[1] + opts.margin_mm - y); // flip: drawing y up -> svg y down

    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * k)}" height="${Math.round(h * k)}" viewBox="0 0 ${Math.round(w * k)} ${Math.round(h * k)}">`);
    out.push(`<title>${esc(doc.title || doc.view)}</title>`);
    out.push(`<desc>${esc((doc.meta_note || '') + ' derived from ArchitectureFoundation01 parametric model')}</desc>`);
    out.push('<defs>');
    out.push('<pattern id="hatch45" width="90" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
      '<line x1="0" y1="0" x2="0" y2="90" stroke="#c9bda9" stroke-width="8"/></pattern>');
    out.push('</defs>');
    out.push(`<rect x="0" y="0" width="${Math.round(w * k)}" height="${Math.round(h * k)}" fill="#ffffff"/>`);

    const attr = (style, extra) => {
      const st = STYLES[style] || {};
      const parts = [];
      for (const key of Object.keys(st)) parts.push(`${key}="${st[key]}"`);
      if (extra) for (const key of Object.keys(extra)) parts.push(`${key}="${extra[key]}"`);
      return parts.join(' ');
    };

    for (const e of doc.entities) {
      const cid = e.component_id ? { 'data-cid': e.component_id } : null;
      if (e.kind === 'line') {
        out.push(`<line x1="${X(e.x1)}" y1="${Y(e.y1)}" x2="${X(e.x2)}" y2="${Y(e.y2)}" ${attr(e.style, cid)}/>`);
      } else if (e.kind === 'rect') {
        const x = X(e.x), y = Y(e.y + e.h), ww = px(e.w), hh = px(e.h);
        if (e.style === 'soil') {
          out.push(`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="url(#hatch45)" stroke="none"/>`);
        } else {
          out.push(`<rect x="${x}" y="${y}" width="${ww}" height="${hh}" ${attr(e.style, cid)}/>`);
        }
      } else if (e.kind === 'circle') {
        out.push(`<circle cx="${X(e.cx)}" cy="${Y(e.cy)}" r="${px(e.r)}" ${attr('bubble')}/>`);
        out.push(`<text x="${X(e.cx)}" y="${Y(e.cy)}" font-size="${px(e.r * 1.15)}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, Microsoft YaHei, sans-serif" fill="#1f2a33">${esc(e.text)}</text>`);
      } else if (e.kind === 'text') {
        const size = px(e.size || 320);
        const weight = e.style === 'title' ? ' font-weight="700"' : '';
        const fill = e.style === 'title' ? '#101820' : '#3a4a58';
        out.push(`<text x="${X(e.x)}" y="${Y(e.y)}" font-size="${size}"${weight} fill="${fill}" font-family="Segoe UI, Microsoft YaHei, sans-serif">${esc(e.text)}</text>`);
      } else if (e.kind === 'dim') {
        const isH = e.orientation === 'h';
        out.push(`<line x1="${X(e.x1)}" y1="${Y(e.y1)}" x2="${X(e.x2)}" y2="${Y(e.y2)}" ${attr('dim')}/>`);
        const tick = 70;
        if (isH) {
          out.push(`<line x1="${X(e.x1)}" y1="${Y(e.y1 - tick)}" x2="${X(e.x1)}" y2="${Y(e.y1 + tick)}" ${attr('dim')}/>`);
          out.push(`<line x1="${X(e.x2)}" y1="${Y(e.y2 - tick)}" x2="${X(e.x2)}" y2="${Y(e.y2 + tick)}" ${attr('dim')}/>`);
          out.push(`<text x="${X((e.x1 + e.x2) / 2)}" y="${Y(e.y1) - 6}" font-size="${px(300)}" text-anchor="middle" fill="#33424f" font-family="Segoe UI, Microsoft YaHei, sans-serif">${esc(e.text)}</text>`);
        } else {
          out.push(`<line x1="${X(e.x1 - tick)}" y1="${Y(e.y1)}" x2="${X(e.x1 + tick)}" y2="${Y(e.y1)}" ${attr('dim')}/>`);
          out.push(`<line x1="${X(e.x2 - tick)}" y1="${Y(e.y2)}" x2="${X(e.x2 + tick)}" y2="${Y(e.y2)}" ${attr('dim')}/>`);
          out.push(`<text x="${X(e.x1) - 6}" y="${Y((e.y1 + e.y2) / 2)}" font-size="${px(300)}" text-anchor="end" fill="#33424f" font-family="Segoe UI, Microsoft YaHei, sans-serif">${esc(e.text)}</text>`);
        }
      } else if (e.kind === 'polyline') {
        const pts = e.points.map(pt => `${X(pt[0])},${Y(pt[1])}`).join(' ');
        out.push(`<polyline points="${pts}" fill="none" stroke="#2b343b" stroke-width="1.4"/>`);
      }
    }

    out.push(`<rect x="0.5" y="0.5" width="${Math.round(w * k) - 1}" height="${Math.round(h * k) - 1}" fill="none" stroke="#c9d2d9" stroke-width="1"/>`);
    out.push('</svg>');
    return out.join('\n');
  }

  const svg = { serialize, STYLES };
  ARCHKB.svg = svg;
  if (typeof module !== 'undefined' && module.exports) module.exports = svg;
})(typeof globalThis !== 'undefined' ? globalThis : this);