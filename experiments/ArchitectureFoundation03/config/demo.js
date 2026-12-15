/* ArchitectureFoundation03 / Stage 18 demo parameters.
 *
 * 面层：建筑围护系统（ARCH-10 门窗与幕墙）、材料与表面（ARCH-11）、室内空间与内部构造（ARCH-12）。
 * 单位 mm，+Z 向上，原点在轴 1 / 轴 A。**所有数值都是教学假设**，不是规范值（GAP-109 延续）。
 *
 * 复用原则：主体结构（六层梁柱板、核心筒、楼梯、电梯）不在这里重建，
 * 由 `../ArchitectureFoundation02/src/core/model.js` 生成后作为基底（见 src/core/model.js）。
 * 本文件只描述 Stage 18 新增的围护、材料与室内参数。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const demo = {
    meta: {
      name: 'STAGE18-ENVELOPE-MATERIALS-INTERIOR',
      revision: 'A1-R0',
      units: 'mm',
      purpose: 'Stage 18: ARCH-10 门窗与幕墙 / ARCH-11 建筑材料与表面 / ARCH-12 室内空间与内部构造',
      base_experiment: 'ArchitectureFoundation02 (Stage 17, hash 7621a315)'
    },

    /* 基底：直接透传给 Stage 17 的模型构建器（空对象 = 用它的默认值） */
    base: {},

    /* ---------------- ARCH-10 A/B：南立面带洞口的参数化外墙 ---------------- */
    /* Stage 17 的南向外围护是整片实墙（WAL-ENV-S<n>-S）。Stage 18 用"带真洞口的墙段"
       替换 F1–F3 的南墙：墙段由洞口表推导为 pier / spandrel / lintel，
       洞口是真实空腔（不是贴片），因此 DW2/DW4 的负向测试才有几何意义。 */
    facade: {
      storeys: [1, 2, 3],
      replace_sides: ['S'],
      thickness: 250,
      /* 洞口尺寸为绝对 x 与相对本层楼面的 z；height 从 z_offset 起算 */
      schedules: {
        1: [
          { id: 'DOOR-MAIN', kind: 'door', type: 'double', x0: 17500, x1: 19300, z_offset: 0, height: 2400,
            swing: 'in', hinge: 'x0' },
          { id: 'WIN-1', kind: 'window', type: 'casement', x0: 6000, x1: 7600, z_offset: 900, height: 1500,
            hinge: 'x0' },
          { id: 'WIN-2', kind: 'window', type: 'sliding', x0: 11000, x1: 12600, z_offset: 900, height: 1500,
            travel: 520 }
        ],
        2: [
          { id: 'DOOR-2', kind: 'door', type: 'single', x0: 15000, x1: 15900, z_offset: 0, height: 2400,
            swing: 'in', hinge: 'x1' },
          { id: 'WIN-3', kind: 'window', type: 'awning', x0: 6000, x1: 7600, z_offset: 900, height: 1500,
            open_deg: 45 },
          { id: 'WIN-4', kind: 'window', type: 'casement', x0: 11000, x1: 12600, z_offset: 900, height: 1500,
            hinge: 'x1' }
        ],
        3: [
          { id: 'WIN-5', kind: 'window', type: 'casement', x0: 6000, x1: 7600, z_offset: 900, height: 1500,
            hinge: 'x0' },
          { id: 'WIN-6', kind: 'window', type: 'fixed', x0: 11000, x1: 14000, z_offset: 900, height: 1800 }
        ]
      },
      /* 门窗框与扇的教学尺寸 */
      door_frame: { jamb: 60, head: 60, depth: 100, leaf: 45, clear_gap: 3, handle: { l: 140, w: 22, h: 22 } },
      window_frame: { jamb: 60, head: 60, sill: 60, depth: 100, mullion: 60, sash: 50, glass: 20, sash_gap: 8 },
      /* 开启角度（运动学用） */
      motion: { door_deg: 90, casement_deg: 60, awning_deg: 45, slide_mm: 520 }
    },

    /* ---------------- ARCH-10 C：北立面幕墙 ---------------- */
    /* 幕墙替换 F2–F5 的北向外围护：立柱-横梁-玻璃面板 + 每层每柱一块连接件（与楼板边真实接触）。
       幕墙平面距结构边 100（横梁进深范围），连接件从楼板边伸到立柱背面。 */
    curtain: {
      storeys: [2, 3, 4, 5],
      x0: 0, x1: 19800,
      cols: 8,
      mullion: { width: 150, depth: 100 },      // 立柱截面（x × y）
      transom: { height: 120, depth: 80 },      // 横梁截面（z × y）
      panel: { thickness: 24 },
      joint: 12,                                 // 面板与立柱/横梁之间的胶缝
      sill: 900,                                 // 每层窗台横梁标高（相对楼面）
      bracket: { width: 150, depth: 100, height: 360 },   // 360 = 板带 120 + 上下各 120 搭接（保证 y/z 两个方向都有面积接触）
      /* 幕墙平面 y 位置：结构楼板边 = base.D；立柱占 [D+100, D+200]，连接件占 [D, D+100] */
      offset: 100
    },

    /* ---------------- ARCH-12：室内空间（F2 东南角一间会议室 + 走廊） ---------------- */
    interior: {
      storey: 2,
      partition: { thickness: 120, height_mode: 'to_ceiling' },
      /* 吊顶空腔 620 = 主梁高 600 + 20 净空；因此吊顶板顶面一定低于主梁底面，不会被梁穿 */
      ceiling: { void_mm: 620, panel_mm: 20 },
      floor: { buildup_mm: 80, layers: [
        { code: 'FINISH', name: '面层（地砖）', material: 'tile_ceramic', thickness: 20 },
        { code: 'LEVEL', name: '找平层', material: 'cement_mortar', thickness: 30 },
        { code: 'SUB', name: '垫层', material: 'concrete_lean', thickness: 30 }
      ] },
      /* 会议室：四道隔墙围合，东墙开门；走廊在东侧 */
      room: {
        id: 'ROOM-MEET', name: '会议室（F2）',
        x0: 14300, x1: 16650, y0: 900, y1: 4500
      },
      partition_walls: [
        { id: 'P-S', x0: 14180, x1: 16770, y0: 780, y1: 900 },
        { id: 'P-N', x0: 14180, x1: 16770, y0: 4500, y1: 4620 },
        { id: 'P-W', x0: 14180, x1: 14300, y0: 780, y1: 4620 },
        { id: 'P-E', x0: 16650, x1: 16770, y0: 780, y1: 4620,
          openings: [{ id: 'D-INT', kind: 'door', type: 'single', y0: 2000, y1: 2900, z_offset: 0, height: 2100, swing: 'out', hinge: 'y1' }] }
      ],
      /* 走廊定义为开放区（不封闭），门必须连通"房间 ↔ 走廊" */
      corridor: { id: 'CORRIDOR', name: '走廊（F2 东侧）', x0: 16770, x1: 19450, y0: 350, y1: 5650 },
      furniture: [
        { id: 'FURN-DESK', type: 'desk', x0: 14500, x1: 15900, y0: 1500, y1: 2200, h: 750,
          note: '会议桌 1400×700×750（人体尺度参照）' },
        { id: 'FURN-CAB', type: 'cabinet', x0: 14320, x1: 14770, y0: 3100, y1: 4000, h: 1800,
          note: '文件柜 450×900×1800，背靠西墙' },
        { id: 'FURN-CHAIR-1', type: 'chair', x0: 14820, x1: 15220, y0: 2450, y1: 2850, h: 450 },
        { id: 'FURN-CHAIR-2', type: 'chair', x0: 15280, x1: 15680, y0: 2450, y1: 2850, h: 450 }
      ]
    },

    /* ---------------- ARCH-11：材料层样板（建筑外独立展示） ---------------- */
    material_samples: {
      origin: { x: 21000, y: 0, z: 0 },
      assemblies: [
        { id: 'A-WALL', name: '外墙（砖砌体 + 保温 + 涂料）', axis: 'y', total: 250, layers: [
          { code: 'BASE', name: '砖砌体基层', material: 'brick_masonry', thickness: 200 },
          { code: 'INSUL', name: '岩棉保温层', material: 'mineral_wool', thickness: 38 },
          { code: 'FINISH', name: '外墙涂料饰面', material: 'paint_latex', thickness: 12 }
        ] },
        { id: 'A-FLOOR', name: '楼面（面层 + 找平 + 垫层）', axis: 'z', total: 80, direction: 'down', layers: [
          { code: 'FINISH', name: '地砖面层', material: 'tile_ceramic', thickness: 20 },
          { code: 'LEVEL', name: '水泥砂浆找平', material: 'cement_mortar', thickness: 30 },
          { code: 'SUB', name: '细石混凝土垫层', material: 'concrete_lean', thickness: 30 }
        ] },
        { id: 'A-CEIL', name: '吊顶（石膏板 + 岩棉）', axis: 'z', total: 50, direction: 'up', layers: [
          { code: 'PANEL', name: '石膏板', material: 'gypsum_board', thickness: 20 },
          { code: 'INSUL', name: '吸声岩棉', material: 'mineral_wool', thickness: 30 }
        ] }
      ]
    },

    /* 动画（8 s / 240 帧 @30fps）：物体运动 + 相机运动，镜头不冒充物体运动 */
    timeline: {
      fps: 30, frames: 240, seconds: 8,
      door_open: [10, 70],
      casement_open: [60, 110],
      awning_open: [100, 150],
      panel_explode: [140, 190],
      layer_explode: [180, 225]
    }
  };

  ARCHKB.demoParams03 = demo;
  if (typeof module !== 'undefined' && module.exports) module.exports = demo;
})(typeof globalThis !== 'undefined' ? globalThis : this);