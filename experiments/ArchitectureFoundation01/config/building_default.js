/* ArchitectureFoundation01 / A04 default building parameters.
 *
 * RULE: this file is the ONLY place where absolute dimensions live. All component
 * geometry is derived from these parameters by src/core/model.js etc. If you need a
 * different building, copy this file and change parameters — never edit scene code.
 *
 * Units: millimetres (mm). The Three.js scene converts to metres at its boundary only
 * (src/core/units.js). Elevation datum: F1 finished floor = 0 mm, +Z up.
 *
 * Teaching-grade, not engineering-grade: see knowledge/A01_BUILDING_SPACE_AND_SCALE.md
 * and validation/GAP list. No design-code values are claimed.
 */
(function (global) {
  'use strict';

  const CONFIG = {
    meta: {
      name: 'ARCH-FOUNDATION-A04-DEMO',
      revision: 'A04-R1',
      units: 'mm',
      purpose: 'A04 综合验证：三层框架建筑，用于空间/结构/图纸/装配关系验证（教学级）'
    },

    // Axis grid. Spans are BETWEEN adjacent axes, so n spans produce n+1 axes.
    // x = 开间方向（1..5）, y = 进深方向（A..D）.
    grid: {
      x_spans_mm: [6000, 6000, 5400, 5400],
      y_spans_mm: [6000, 3600, 6000],
      x_labels: null, // null => 1,2,3...
      y_labels: null  // null => A,B,C...
    },

    // Floor-to-floor heights. n heights => n storeys + roof level.
    stories: {
      heights_mm: [3900, 3900, 3600],
      names: ['F1', 'F2', 'F3'],
      roof_name: 'ROOF',
      // F1 is the grade level; a slab-on-grade is intentionally NOT modelled yet
      // (programme: 楼层/楼梯/屋顶 is a later architecture module). See GAP-101.
      slabs_at: ['F2', 'F3', 'ROOF']
    },

    structure: {
      system: 'frame', // only 'frame' is implemented in A01-A04
      column: { width_mm: 500, depth_mm: 500 },
      beam: { width_mm: 300, depth_mm: 600 },
      slab: { thickness_mm: 120 },
      foundation: {
        type: 'spread_pad',
        pad_width_mm: 1800,
        pad_depth_mm: 1800,
        thickness_mm: 450,
        top_below_grade_mm: 900
      }
    },

    envelope: {
      // Wall band sits OUTSIDE the column line, inner face flush with column face.
      exterior_wall_thickness_mm: 200,
      has_parapet: false,
      has_openings: false // doors/windows not modelled in A01-A04 (later module)
    },

    // Functional zoning by bay id `<yLabel><xIndex>` (e.g. B2 = 进深轴 B、开间第 2 格).
    // Every storey must tile all bays exactly once — enforced by params.validate().
    program: [
      { id: 'Z1', level: 'F1', function: 'lobby', bays: ['A1', 'A2', 'B1', 'B2'] },
      { id: 'Z2', level: 'F1', function: 'service', bays: ['C1', 'C2'] },
      { id: 'Z3', level: 'F1', function: 'retail', bays: ['A3', 'A4', 'B3', 'B4', 'C3', 'C4'] },
      { id: 'Z4', level: 'F2', function: 'open_office', bays: ['A1', 'A2', 'B1', 'B2', 'A3', 'B3'] },
      { id: 'Z5', level: 'F2', function: 'meeting', bays: ['A4', 'B4'] },
      { id: 'Z6', level: 'F2', function: 'core_service', bays: ['C1', 'C2', 'C3', 'C4'] },
      { id: 'Z7', level: 'F3', function: 'open_office', bays: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'] },
      { id: 'Z8', level: 'F3', function: 'meeting', bays: ['C1', 'C2'] },
      { id: 'Z9', level: 'F3', function: 'roof_terrace', bays: ['C3', 'C4'] }
    ],

    // Short structure-display clip: explode -> hold -> reassemble, static cameras.
    animation: {
      fps: 24,
      total_frames: 120,
      // explode offsets are per-group MAGNITUDES (mm) along each axis; the direction
      // comes from each component's unit explode_dir (walls = radial, others = vertical).
      // level_steps_mm adds a per-storey increment so each floor plate rises by its own
      // amount (classic layered explode) instead of all slabs moving together.
      explode_vectors_mm: {
        foundation: [0, 0, 2400],
        frame_columns: [0, 0, 0],
        frame_beams: [0, 0, 0],
        slabs: [0, 0, 0],
        envelope_walls: [2600, 2600, 0]
      },
      level_steps_mm: {
        foundation: [0, 0, 0],
        frame_columns: [0, 0, 0],
        frame_beams: [0, 0, 1000],
        slabs: [0, 0, 1500],
        envelope_walls: [0, 0, 300]
      },
      phases: [
        { name: 'assembled', from: 0, to: 12 },
        { name: 'explode', from: 12, to: 52 },
        { name: 'exploded_hold', from: 52, to: 72 },
        { name: 'reassemble', from: 72, to: 108 },
        { name: 'assembled_end', from: 108, to: 120 }
      ]
    },

    drawings: {
      plan_cut_above_floor_mm: 1200,
      section_axis: 'B',
      elevation_side: 'south'
    }
  };

  global.ARCH_CONFIG_DEFAULT = CONFIG;
  if (typeof module === 'object' && module.exports) module.exports = CONFIG;
})(typeof globalThis !== 'undefined' ? globalThis : this);