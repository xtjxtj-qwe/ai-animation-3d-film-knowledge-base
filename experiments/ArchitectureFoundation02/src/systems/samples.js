/* ArchitectureFoundation02 / ARCH-05 结构体系示意样本（6 种）。
 *
 * 每个样本是一栋 2 层、3×2 分格的小型示意模型，只表达“该体系由哪些构件组成、
 * 荷载怎么走、空间有什么限制”，不做任何承载力判断。
 *
 * 统一返回结构：
 *   { id, name_cn, name_en, components[], counts, palette, facts: {load_path, space, members, limits} }
 * 组件字段与主模型一致（id/type/system/role/center/size/bbox/z_range），
 * 因此场景与检查可以复用同一套渲染/几何代码。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');

  const GRID = { x: [6000, 6000, 6000], y: [6000, 6000] };
  const STOREYS = 2;
  const H = 3600;
  const SLAB = 120;
  const COL = 500;
  const BW = 300, BH = 550;
  const WALL = 240;

  function xs() { const p = [0]; for (const s of GRID.x) p.push(p[p.length - 1] + s); return p; }
  function ys() { const p = [0]; for (const s of GRID.y) p.push(p[p.length - 1] + s); return p; }
  const X = xs(), Y = ys();
  const W = X[X.length - 1], D = Y[Y.length - 1];
  const LAB_X = ['1', '2', '3', '4'], LAB_Y = ['A', 'B', 'C'];
  const FLOORS = [H, 2 * H];              // 楼面标高：F2 / RF
  const STOREY_Z = [[0, H], [H, 2 * H]];

  function mk(id, type, system, role, x0, x1, y0, y1, z0, z1, extra) {
    const min = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const max = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    const c = {
      id, type, system, role, level: z0 >= 2 * H - 1 ? 'RF' : (z0 >= H - 1 ? 'F2' : 'F1'),
      center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      size, bbox: { min, max }, z_range: [min[2], max[2]], volume_mm3: size[0] * size[1] * size[2]
    };
    if (extra) Object.assign(c, extra);
    return c;
  }

  function slabs(system, opts) {
    const out = [];
    for (let f = 0; f < FLOORS.length; f++) {
      const z = FLOORS[f];
      const name = f === FLOORS.length - 1 ? 'RF' : 'F2';
      for (let j = 0; j < Y.length - 1; j++) {
        for (let i = 0; i < X.length - 1; i++) {
          if (opts && opts.skip && opts.skip(i, j)) continue;
          out.push(mk(`SLB-${name}-${LAB_Y[j]}${i + 1}`, 'slab', system, 'structural',
            X[i], X[i + 1], Y[j], Y[j + 1], z - SLAB, z, { level: name }));
        }
      }
    }
    return out;
  }

  function cols(system, sec) {
    const out = [];
    for (let s = 0; s < STOREYS; s++) {
      for (let j = 0; j < Y.length; j++) {
        for (let i = 0; i < X.length; i++) {
          out.push(mk(`COL-S${s + 1}-${LAB_X[i]}${LAB_Y[j]}`, 'column', system, 'structural',
            X[i] - sec / 2, X[i] + sec / 2, Y[j] - sec / 2, Y[j] + sec / 2,
            STOREY_Z[s][0], STOREY_Z[s][1] - SLAB, { storey: s + 1 }));
        }
      }
    }
    return out;
  }

  function beams(system, w, hgt) {
    const out = [];
    for (let f = 0; f < FLOORS.length; f++) {
      const z = FLOORS[f];
      const name = f === FLOORS.length - 1 ? 'RF' : 'F2';
      for (let j = 0; j < Y.length; j++) {
        for (let i = 0; i < X.length - 1; i++) {
          out.push(mk(`BMX-${name}-${LAB_Y[j]}-${i + 1}`, 'beam_x', system, 'structural',
            X[i] + COL / 2, X[i + 1] - COL / 2, Y[j] - w / 2, Y[j] + w / 2, z - SLAB - hgt, z - SLAB, { level: name }));
        }
      }
      for (let i = 0; i < X.length; i++) {
        for (let j = 0; j < Y.length - 1; j++) {
          out.push(mk(`BMY-${name}-${LAB_X[i]}-${j + 1}`, 'beam_y', system, 'structural',
            X[i] - w / 2, X[i] + w / 2, Y[j] + COL / 2, Y[j + 1] - COL / 2, z - SLAB - hgt, z - SLAB, { level: name }));
        }
      }
    }
    return out;
  }

  /* 沿轴线的墙：dir='x' 沿 X 轴（墙长在 x 方向），dir='y' 沿 Y 轴 */
  function axisWalls(system, t, sides, opts) {
    const out = [];
    const zTop = s => STOREY_Z[s][1] - SLAB;
    for (let s = 0; s < STOREYS; s++) {
      const z0 = STOREY_Z[s][0], z1 = zTop(s);
      for (const side of sides) {
        if (side === 'S') out.push(mk(`WAL-S${s + 1}-S`, 'wall_bearing', system, 'structural', 0, W, -t, 0, z0, z1, { side }));
        if (side === 'N') out.push(mk(`WAL-S${s + 1}-N`, 'wall_bearing', system, 'structural', 0, W, D, D + t, z0, z1, { side }));
        if (side === 'W') out.push(mk(`WAL-S${s + 1}-W`, 'wall_bearing', system, 'structural', -t, 0, 0, D, z0, z1, { side }));
        if (side === 'E') out.push(mk(`WAL-S${s + 1}-E`, 'wall_bearing', system, 'structural', W, W + t, 0, D, z0, z1, { side }));
      }
      if (opts && opts.midY) {
        for (const yy of opts.midY) {
          out.push(mk(`WAL-S${s + 1}-MY${yy}`, 'wall_shear', system, 'structural',
            X[0], X[X.length - 1], yy - t / 2, yy + t / 2, z0, z1, { note: '内部墙肢' }));
        }
      }
      if (opts && opts.midX) {
        for (const xx of opts.midX) {
          out.push(mk(`WAL-S${s + 1}-MX${xx}`, 'wall_shear', system, 'structural',
            xx - t / 2, xx + t / 2, Y[0], Y[Y.length - 1], z0, z1, { note: '内部墙肢' }));
        }
      }
    }
    return out;
  }

  function coreWalls(system, x0, x1, y0, y1, t) {
    const out = [];
    for (let s = 0; s < STOREYS; s++) {
      const z0 = STOREY_Z[s][0], z1 = STOREY_Z[s][1] - SLAB;
      out.push(mk(`CORE-S${s + 1}-W`, 'wall_core', system, 'structural', x0, x0 + t, y0, y1, z0, z1, { side: 'W' }));
      out.push(mk(`CORE-S${s + 1}-E`, 'wall_core', system, 'structural', x1 - t, x1, y0, y1, z0, z1, { side: 'E' }));
      out.push(mk(`CORE-S${s + 1}-S`, 'wall_core', system, 'structural', x0 + t, x1 - t, y0, y0 + t, z0, z1, { side: 'S' }));
      out.push(mk(`CORE-S${s + 1}-N`, 'wall_core', system, 'structural', x0 + t, x1 - t, y1 - t, y1, z0, z1, { side: 'N' }));
    }
    return out;
  }

  function counts(list) {
    const out = {};
    for (const c of list) out[c.type] = (out[c.type] || 0) + 1;
    return out;
  }

  const builders = {
    masonry: () => {
      const comps = axisWalls('masonry', WALL, ['S', 'N', 'W', 'E'], { midY: [9000] }).concat(slabs('masonry'));
      return { comps };
    },
    frame: () => {
      const comps = cols('frame', COL).concat(beams('frame', BW, BH)).concat(slabs('frame'));
      return { comps };
    },
    shear_wall: () => {
      const comps = axisWalls('shear_wall', 220, ['S', 'N', 'W', 'E'], { midY: [9000], midX: [6000, 12000] }).concat(slabs('shear_wall'));
      return { comps };
    },
    frame_shear: () => {
      const comps = cols('frame_shear', COL).concat(beams('frame_shear', BW, BH))
        .concat(axisWalls('frame_shear', 220, [], { midX: [6000, 12000] }))
        .concat(slabs('frame_shear'));
      return { comps };
    },
    frame_core: () => {
      const comps = cols('frame_core', COL).concat(beams('frame_core', BW, BH))
        .concat(coreWalls('frame_core', 6600, 11400, 6300, 11700, 200))
        .concat(slabs('frame_core', { skip: (i, j) => i === 1 && j === 1 }));
      return { comps };
    },
    steel_frame: () => {
      const comps = cols('steel_frame', 350).concat(beams('steel_frame', 250, 450)).concat(slabs('steel_frame'));
      return { comps };
    }
  };

  const CATALOG = [
    {
      id: 'masonry', name_cn: '砌体结构', name_en: 'Masonry bearing-wall',
      palette: { wall_bearing: 0xc98f5a, slab: 0xe8dcc8 },
      facts: {
        members: '承重墙 + 楼板（无梁柱）',
        load_path: '板 → 承重墙 → 基础；墙体既是围护也是承重',
        space: '横墙间距受限，开间小、层数低；开洞削弱墙体连续性',
        limits: '抗震与开洞限制强；本模型不表达圈梁/构造柱'
      }
    },
    {
      id: 'frame', name_cn: '框架结构', name_en: 'RC frame',
      palette: { column: 0x4a6fa5, beam_x: 0x6f96c9, beam_y: 0x6f96c9, slab: 0xa8c0dc },
      facts: {
        members: '柱 + 主次梁 + 楼板',
        load_path: '板 → 次梁 → 主梁 → 柱 → 基础',
        space: '柱网规则、可获得大空间；梁高占用净高',
        limits: '侧向刚度靠框架自身，层数高时侧移大'
      }
    },
    {
      id: 'shear_wall', name_cn: '剪力墙结构', name_en: 'RC shear wall',
      palette: { wall_bearing: 0x8f6fae, wall_shear: 0x8f6fae, slab: 0xd6c8e6 },
      facts: {
        members: '剪力墙（纵横墙肢）+ 楼板',
        load_path: '板 → 墙肢 → 基础；墙体同时承担竖向与水平作用',
        space: '墙肢密、房间被墙体限定，难以大空间',
        limits: '开洞位置影响墙肢刚度；本模型不做刚度计算'
      }
    },
    {
      id: 'frame_shear', name_cn: '框架-剪力墙结构', name_en: 'Frame–shear wall',
      palette: { column: 0x2f7f6f, beam_x: 0x4aa08c, beam_y: 0x4aa08c, wall_shear: 0x8f6fae, slab: 0xbfe0d6 },
      facts: {
        members: '框架（柱梁）+ 剪力墙墙肢 + 楼板',
        load_path: '竖向以框架为主，水平作用由剪力墙承担大部分',
        space: '框架部分给大空间，墙肢布置在需要刚度的位置',
        limits: '墙与框架的刚度分配未计算，仅表达组成'
      }
    },
    {
      id: 'frame_core', name_cn: '框架-核心筒结构', name_en: 'Frame–core',
      palette: { column: 0x3f5f8f, beam_x: 0x5f80b0, beam_y: 0x5f80b0, wall_core: 0x9c5f5f, slab: 0xc9d4e6 },
      facts: {
        members: '外围框架 + 中央核心筒（筒壁围合竖向交通）+ 楼板',
        load_path: '外框承担竖向荷载，核心筒承担主要水平作用',
        space: '周边可开敞办公，核心筒集中布置楼梯电梯与管井',
        limits: '筒壁开洞与连梁未按受力设计；本模型只表达空间关系'
      }
    },
    {
      id: 'steel_frame', name_cn: '钢框架结构', name_en: 'Steel frame',
      palette: { column: 0x555b63, beam_x: 0x7b838c, beam_y: 0x7b838c, slab: 0xb9c2cc },
      facts: {
        members: '钢柱 + 钢梁 + 组合楼板（本模型不建支撑与节点）',
        load_path: '板 → 钢梁 → 钢柱 → 基础；节点连接方式是关键',
        space: '构件截面小、跨度大、施工装配化',
        limits: '防火/防腐/节点构造均未表达，不能据此判断可行性'
      }
    }
  ];

  function build(id) {
    const meta = CATALOG.find(c => c.id === id);
    if (!meta) throw new Error('UNKNOWN_SYSTEM ' + id);
    if (!builders[id]) throw new Error('NO_BUILDER ' + id);
    const { comps } = builders[id]();
    const byId = new Map(comps.map(c => [c.id, c]));
    if (byId.size !== comps.length) throw new Error('DUPLICATE_COMPONENT_ID ' + id);
    const bbox = (() => {
      const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const c of comps) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], c.bbox.min[k]); max[k] = Math.max(max[k], c.bbox.max[k]); }
      return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
    })();
    return Object.assign({}, meta, {
      grid: { x: X.slice(), y: Y.slice(), width: W, depth: D },
      storeys: STOREYS, height: STOREYS * H,
      components: comps, byId, counts: counts(comps), bbox,
      hash: units.hashOf({ id, comps: comps.map(c => ({ id: c.id, c: c.center, s: c.size })) })
    });
  }

  function list() { return CATALOG.map(c => ({ id: c.id, name_cn: c.name_cn, name_en: c.name_en })); }

  /* 样本自检：体系标签合法、构件非空、承重体系与描述一致 */
  function validate(id) {
    const s = build(id);
    const errs = [];
    const types = s.counts;
    const has = t => !!types[t];
    if (!s.components.length) errs.push('无构件');
    for (const c of s.components) {
      if (c.role !== 'structural') errs.push(`${c.id} 样本内应为结构构件`);
      if (c.system !== id) errs.push(`${c.id} 体系标签 ${c.system} ≠ ${id}`);
    }
    if (id === 'masonry' && (has('column') || has('beam_x'))) errs.push('砌体样本不应有梁柱');
    if (id === 'frame' && (!has('column') || !has('beam_x') || has('wall_shear'))) errs.push('框架样本构件不全或混入剪力墙');
    if (id === 'shear_wall' && (!has('wall_shear') || has('beam_x'))) errs.push('剪力墙样本应有墙肢且无框架梁');
    if (id === 'frame_shear' && (!has('column') || !has('wall_shear'))) errs.push('框剪样本应有柱与墙肢');
    if (id === 'frame_core' && (!has('wall_core') || !has('column'))) errs.push('框筒样本应有核心筒与柱');
    if (id === 'steel_frame' && !has('column')) errs.push('钢框架样本缺柱');
    return { id, ok: errs.length === 0, errors: errs, counts: types, hash: s.hash, components: s.components.length };
  }

  const api = { CATALOG, build, list, validate, GRID, STOREYS };
  ARCHKB.systems02 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);