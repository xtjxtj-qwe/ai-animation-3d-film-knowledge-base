/* ArchitectureFoundation01 / parameter variants.
 *
 * Purpose: prove the model is PARAMETRIC, not hard-coded. Node tests build these
 * variants and assert that counts, extents, member sizes and drawings all follow
 * the parameters. The Three.js scene always loads building_default.js.
 */
(function (global) {
  'use strict';

  const DEFAULT = global.ARCH_CONFIG_DEFAULT ||
    (typeof require === 'function' ? require('./building_default.js') : null);

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // Tile every bay of every storey with two zones, so programme validation passes
  // for any nx/ny without hand-writing zone lists.
  function tileProgram(nx, ny, levelNames) {
    const list = [];
    let n = 0;
    for (const level of levelNames) {
      const left = [], right = [];
      for (let j = 0; j < ny; j++) {
        const yLabel = String.fromCharCode(65 + j);
        for (let i = 1; i <= nx; i++) {
          (i <= Math.ceil(nx / 2) ? left : right).push(`${yLabel}${i}`);
        }
      }
      n += 1;
      list.push({ id: `Z${n}`, level, function: 'mixed_use', bays: left });
      if (right.length) {
        n += 1;
        list.push({ id: `Z${n}`, level, function: 'service', bays: right });
      }
    }
    return list;
  }

  function build(overrides) {
    const cfg = clone(DEFAULT);
    cfg.meta = Object.assign({}, cfg.meta, overrides.meta || {});
    Object.assign(cfg.grid, overrides.grid || {});
    Object.assign(cfg.stories, overrides.stories || {});
    if (overrides.structure) {
      cfg.structure = clone(cfg.structure);
      for (const k of Object.keys(overrides.structure)) {
        cfg.structure[k] = typeof overrides.structure[k] === 'object'
          ? Object.assign({}, cfg.structure[k], overrides.structure[k])
          : overrides.structure[k];
      }
    }
    Object.assign(cfg.envelope, overrides.envelope || {});
    const nx = cfg.grid.x_spans_mm.length;
    const ny = cfg.grid.y_spans_mm.length;
    const levelNames = cfg.stories.names.slice();
    cfg.program = overrides.program || tileProgram(nx, ny, levelNames);
    return cfg;
  }

  const variant_wide = build({
    meta: { name: 'ARCH-VARIANT-WIDE', revision: 'A04-R1-VB' },
    grid: { x_spans_mm: [7200, 7200, 6600], y_spans_mm: [7500, 7500] },
    stories: { heights_mm: [4200, 4200], names: ['F1', 'F2'], slabs_at: ['F2', 'ROOF'] },
    structure: {
      column: { width_mm: 600, depth_mm: 600 },
      beam: { width_mm: 350, depth_mm: 700 },
      slab: { thickness_mm: 130 },
      foundation: { pad_width_mm: 2000, pad_depth_mm: 2000, thickness_mm: 500, top_below_grade_mm: 1000 }
    },
    envelope: { exterior_wall_thickness_mm: 250 }
  });

  const variant_tall = build({
    meta: { name: 'ARCH-VARIANT-TALL', revision: 'A04-R1-VC' },
    grid: { x_spans_mm: [4800, 4800, 4800], y_spans_mm: [4800, 4800] },
    stories: {
      heights_mm: [3600, 3600, 3600, 3600, 3300],
      names: ['F1', 'F2', 'F3', 'F4', 'F5'],
      slabs_at: ['F2', 'F3', 'F4', 'F5', 'ROOF']
    },
    structure: {
      column: { width_mm: 450, depth_mm: 450 },
      beam: { width_mm: 250, depth_mm: 550 },
      slab: { thickness_mm: 110 },
      foundation: { pad_width_mm: 1600, pad_depth_mm: 1600, thickness_mm: 400, top_below_grade_mm: 800 }
    },
    envelope: { exterior_wall_thickness_mm: 180 }
  });

  const api = { variant_wide, variant_tall, tileProgram, clone };
  global.ARCH_CONFIG_VARIANTS = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);