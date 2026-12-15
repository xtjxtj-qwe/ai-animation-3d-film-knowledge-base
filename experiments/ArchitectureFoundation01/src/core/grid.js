/* ArchitectureFoundation01 / axis grid (轴网).
 *
 * x spans = 开间 (bay widths along X), y spans = 进深 (bay depths along Y).
 * n spans -> n+1 axes. Axis labels: X = 1..n, Y = A..n (architecture convention).
 * All coordinates are mm, origin at axis 1 / axis A, +X right, +Y "north".
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || (typeof require === 'function' ? require('./units.js') : null);

  function defaultLabels(n, kind) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(kind === 'x' ? String(i + 1) : String.fromCharCode(65 + i));
    return out;
  }

  function buildAxis(spans, labels, kind) {
    const positions = [0];
    for (const s of spans) positions.push(positions[positions.length - 1] + s);
    return {
      kind,
      spans: spans.slice(),
      positions,
      labels: labels || defaultLabels(positions.length, kind),
      total_mm: positions[positions.length - 1]
    };
  }

  function build(gridParams) {
    const x = buildAxis(gridParams.x_spans_mm, gridParams.x_labels || null, 'x');
    const y = buildAxis(gridParams.y_spans_mm, gridParams.y_labels || null, 'y');

    const bays = [];
    for (let j = 0; j < y.spans.length; j++) {
      for (let i = 1; i <= x.spans.length; i++) {
        const x0 = x.positions[i - 1], x1 = x.positions[i];
        const y0 = y.positions[j], y1 = y.positions[j + 1];
        bays.push({
          id: `${y.labels[j]}${i}`,          // B2 = 进深轴 B 起、开间第 2 格
          i, j,
          x0, x1, y0, y1,
          width_mm: x1 - x0,
          depth_mm: y1 - y0,
          area_mm2: (x1 - x0) * (y1 - y0),
          x_from: x.labels[i - 1], x_to: x.labels[i],
          y_from: y.labels[j], y_to: y.labels[j + 1],
          center_mm: [(x0 + x1) / 2, (y0 + y1) / 2]
        });
      }
    }

    return {
      x, y,
      nx: x.spans.length,   // number of x bays
      ny: y.spans.length,   // number of y bays
      n_axes_x: x.positions.length,
      n_axes_y: y.positions.length,
      bays,
      width_mm: x.total_mm,
      depth_mm: y.total_mm,
      footprint_mm2: x.total_mm * y.total_mm,
      bay: id => bays.find(b => b.id === id) || null,
      axisX: label => x.labels.indexOf(label),
      axisY: label => y.labels.indexOf(label)
    };
  }

  const grid = { build, buildAxis, defaultLabels, units };
  ARCHKB.grid = grid;
  if (typeof module !== 'undefined' && module.exports) module.exports = grid;
})(typeof globalThis !== 'undefined' ? globalThis : this);