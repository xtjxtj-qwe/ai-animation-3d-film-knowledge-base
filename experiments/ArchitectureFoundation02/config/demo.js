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
      /* 走道楼面伸入筒壁/井壁的深度：用于形成真实 z 向接触（不是规范值）。
         楼面分界由电梯井东壁外皮（lift.void.x1 + lift.wall）推导，不写死坐标。 */
      walk: { embed: 100 },
      door_stair: { from: 7000, to: 8200, height: 2200 },
      door_lift: { from: 10100, to: 11300, height: 2200 }
    },

    /* 双跑楼梯：26 级 × 150 = 3900；每跑 12 级踏面（13 个竖向高差）；踏步 280；平台 1200
     *
     * 构造类型（STAGE17-FIX2 定案）：**梁式楼梯（锯齿形梯梁 / 钢梁式踏步板）**
     *   一级踏步 = 踏面板（tread × 梯段宽 × tread_thickness，顶面 = 该级标高）
     *            + 踢面板（riser_thickness 宽 × 净宽 × (riser − tread_thickness) 高，夹在两梁之间）
     *   梯段支承 = 两侧各一根锯齿形梯梁（stringer），逐级一段、段间以竖直接缝面接触，
     *              梁顶与该级踏面底齐平（踏步板搁在两根梁上，两侧各 150 宽接触面），
     *              梁高 stringer.depth 必须大于踢面高，否则相邻段在接缝处不会重叠。
     *   平台板厚 = 踢面高，平台边缘因此自身构成该跑的最后一个踢面（第 13 级高差）。
     *   梯段下端抵在下平台的竖向侧面（梁端搭接），上端经末级踏步与到达平台相接（见 E7）。
     *   锯齿形是对斜梁的阶梯近似：真实连续斜面需要非轴对齐几何，记为 GAP-116。
     *
     * 段间连接（STAGE17-FIX3）：**分段式 + 内侧拼接板（splice plate）**
     *   连续锯齿梁体（方案 A）需要一个非轴对齐的单一实体，本内核构件只能是轴对齐盒子，
     *   因此改走方案 B：每侧 12 段梯梁 + 11 块拼接板。拼接板位于梯梁内侧腹板面，
     *   跨接缝各伸 length/2（默认 100），竖向覆盖两段在接缝处的重叠高度（depth − riser = 150），
     *   与两侧梁段都是零体积的面接触（不靠穿插冒充连接）。
     *   这是教学级表达：板厚 12、无螺栓/焊缝细节、不做承载力验算，不得当作工程节点设计。 */
    stair: {
      riser: 150,
      tread: 280,
      flight_width: 1200,
      landing: 1200,
      gap: 150,
      tread_thickness: 60,
      riser_thickness: 30,
      landing_thickness: 150,
      stringer: { width: 150, depth: 300, splice: { thickness: 12, length: 200 } },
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