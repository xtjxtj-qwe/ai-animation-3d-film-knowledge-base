/* ArchitectureFoundation01 / units, tolerance, stable hashing.
 *
 * Cross-domain note (see 00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md §1):
 *   data layer   : millimetres, +Z up, right-handed
 *   scene layer  : metres (Three.js) — conversion happens ONLY at src/scenes/*
 *   drawings     : millimetres in model space, scaled to SVG px
 * Never mix the two inside one function.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const TOL_MM = 0.5; // geometric tolerance for "faces touch" / dimension equality

  const units = {
    TOL_MM,
    MM_PER_M: 1000,
    toM: mm => mm / 1000,
    toMm: m => m * 1000,
    round: (v, nd = 6) => {
      const f = Math.pow(10, nd);
      return Math.round(v * f) / f;
    },
    isClose: (a, b, tol = TOL_MM) => Math.abs(a - b) <= tol,
    vecClose: (a, b, tol = TOL_MM) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol),
    formatMm: mm => String(Math.round(mm * 1000) / 1000),

    /* Deterministic string: sorted keys, numbers rounded, undefined dropped. */
    stableStringify(value, nd = 6) {
      const walk = v => {
        if (v === null || v === undefined) return null;
        if (typeof v === 'number') return Number.isFinite(v) ? units.round(v, nd) : null;
        if (typeof v !== 'object') return v;
        if (Array.isArray(v)) return v.map(walk);
        const out = {};
        for (const k of Object.keys(v).sort()) {
          if (v[k] === undefined) continue;
          out[k] = walk(v[k]);
        }
        return out;
      };
      return JSON.stringify(walk(value));
    },

    /* FNV-1a 32-bit — used for frame/state hashes (same function in Node and browser). */
    hashString(str) {
      let h = 0x811c9dc5;
      for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
      return h.toString(16).padStart(8, '0');
    },

    hashOf(obj) {
      return units.hashString(units.stableStringify(obj));
    }
  };

  ARCHKB.units = units;
  if (typeof module !== 'undefined' && module.exports) module.exports = units;
})(typeof globalThis !== 'undefined' ? globalThis : this);