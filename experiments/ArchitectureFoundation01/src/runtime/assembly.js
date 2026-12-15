/* ArchitectureFoundation01 / assembly timeline (shared by Node tests and the browser scene).
 *
 * One deterministic function of (model, frame) -> component offsets. The scene never
 * integrates state: frame N is a pure function, so seeking and re-rendering are identical.
 *
 * explode offsets: component.explode_dir (unit axis vector) * |group vector axis|.
 * The same module produces the hash both in Node and in the browser (parity check).
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../core/units.js');

  const smoothstep = t => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
  };

  function phaseAt(p, frame) {
    const phases = p.animation.phases || [];
    for (const ph of phases) if (frame >= ph.from && frame < ph.to) return ph;
    return phases.length ? phases[phases.length - 1] : { name: 'assembled', from: 0, to: p.animation.total_frames };
  }

  function explodeAt(model, frame) {
    const p = model.params;
    const ph = phaseAt(p, frame);
    const span = Math.max(1e-6, ph.to - ph.from);
    const t = (frame - ph.from) / span;
    if (ph.name === 'explode') return { factor: smoothstep(t), phase: ph.name };
    if (ph.name === 'reassemble') return { factor: 1 - smoothstep(t), phase: ph.name };
    if (ph.name === 'exploded_hold') return { factor: 1, phase: ph.name };
    return { factor: 0, phase: ph.name };
  }

  function offsetFor(model, component, factor) {
    const anim = model.params.animation;
    const base = anim.explode_vectors_mm[component.group] || [0, 0, 0];
    const step = (anim.level_steps_mm && anim.level_steps_mm[component.group]) || [0, 0, 0];
    const idx = component.explode_index || 0;
    const d = component.explode_dir;
    const mag = [0, 1, 2].map(k => (Math.abs(base[k]) + idx * Math.abs(step[k])) * factor);
    return [
      units.round(d[0] * mag[0], 3),
      units.round(d[1] * mag[1], 3),
      units.round(d[2] * mag[2], 3)
    ];
  }

  /* Bounding box of the fully exploded state — used to fit the static overview camera. */
  function explodedEnvelope(model) {
    const corners = [];
    for (const c of model.components) {
      const o = offsetFor(model, c, 1);
      corners.push([c.bbox.min[0] + o[0], c.bbox.min[1] + o[1], c.bbox.min[2] + o[2]]);
      corners.push([c.bbox.max[0] + o[0], c.bbox.max[1] + o[1], c.bbox.max[2] + o[2]]);
    }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of corners) for (let k = 0; k < 3; k++) {
      if (p[k] < min[k]) min[k] = p[k];
      if (p[k] > max[k]) max[k] = p[k];
    }
    return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]], center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2] };
  }

  function frameState(model, frame) {
    const { factor, phase } = explodeAt(model, frame);
    const transforms = model.components.map(c => {
      const o = offsetFor(model, c, factor);
      return {
        id: c.id,
        pos_mm: [units.round(c.center[0] + o[0], 3), units.round(c.center[1] + o[1], 3), units.round(c.center[2] + o[2], 3)],
        off_mm: o
      };
    });
    return {
      frame,
      phase,
      explode: units.round(factor, 6),
      transforms,
      hash: units.hashOf({ factor: units.round(factor, 6), transforms })
    };
  }

  const assembly = { smoothstep, phaseAt, explodeAt, offsetFor, explodedEnvelope, frameState };
  ARCHKB.assembly = assembly;
  if (typeof module !== 'undefined' && module.exports) module.exports = assembly;
})(typeof globalThis !== 'undefined' ? globalThis : this);