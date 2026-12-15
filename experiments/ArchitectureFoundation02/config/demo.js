/* ArchitectureFoundation02 / demo parameters (六层教学建筑).
 *
 * All dimensions are millimetres, +Z up, origin at axis 1 / axis A.
 * Every number here is a TEACHING assumption, not a code value — see
 * knowledge/ARCH05_STRUCTURE_SYSTEMS.md §6 and GAP-109.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const demo = {
    meta: {
      name: 'SIX-STOREY-STRUCTURAL-SYSTEMS-DEMO',
      revision: 'A0-R1',
      units: 'mm',
      purpose: 'Stage 17: 结构体系 / 梁柱框架 / 剪力墙核心筒 / 竖向连续性 / 竖向交通'
    },

    /* 轴网：x 3 跨（19800），y 3 跨（18600）。中间跨加大以容纳核心筒。 */
    grid: {
      x_spans_mm: [6000, 7800, 6000],
      y_spans_mm: [6000, 6600, 6000],
      x_labels: ['1', '2', '3', '4'],
      y_labels: ['A', 'B', 'C', 'D']
    },

    storeys: 6,
    storey_height_mm: 3900,
    slab_mm: 120,

    column: { x: 600, y: 600 },
    beam_primary: { width: 300, height: 600 },
    beam_secondary: { width: 250, height: 500 },

    foundation: { size: 1600, depth: 1500, top_z: 0 },

    envelope: { thickness: 250, offset: 300 },   // 外墙带贴在柱外侧
    partition: { thickness: 100 },

    /* 剪力墙墙肢：平面内两块，贯通全部楼层 */
    shear_walls: [
      { id: 'SW-A', x0: 2900, x1: 3100, y0: 300, y1: 5700 },
      { id: 'SW-B', x0: 16700, x1: 16900, y0: 12900, y1: 18300 }
    ],

    /* 核心筒：位于中间分格 B2，筒壁 200，四面围合，南面开楼梯门、东面开电梯门 */
    core: {
      bay: 'B2',
      x0: 6600, x1: 13200, y0: 6600, y1: 12000,
      wall: 200,
      door_stair: { from: 7000, to: 8200, height: 2200 },
      door_lift: { from: 10100, to: 11300, height: 2200 }
    },

    /* 双跑楼梯：26 级 × 150 = 3900；每跑 12 级踏步（13 级踢面）；踏步 280；平台 1200 */
    stair: {
      riser: 150,
      tread: 280,
      flight_width: 1200,
      landing: 1200,
      gap: 150,
      well: { x0: 6800, x1: 12560, y0: 6800, y1: 9350 },
      flights: { x0: 8000, x1: 11360, gap_y0: 8000, gap_y1: 8150 }
    },

    /* 电梯：一部，井道净空 2000×1800，壁厚 200，门洞 1200 高 2200，轿厢 1800×1600×2300 */
    lift: {
      void: { x0: 7000, x1: 9000, y0: 9800, y1: 11600 },
      wall: 200,
      door: { from: 10100, to: 11300, height: 2200 },
      car: { x: 1800, y: 1600, h: 2300, clearance: 100, level: 'F3' }
    },

    /* 分格用途：核心筒占 B2；A1/C3 放剪力墙，因此这两格不放次梁 */
    bays: {
      core: 'B2',
      shear: ['A1', 'C3'],
      secondary: ['A2', 'A3', 'B1', 'B3', 'C1', 'C2']
    },

    levels: {
      ground: 'F1',
      slabs: ['F2', 'F3', 'F4', 'F5', 'F6', 'RF']
    }
  };

  ARCHKB.demoParams = demo;
  if (typeof module !== 'undefined' && module.exports) module.exports = demo;
})(typeof globalThis !== 'undefined' ? globalThis : this);