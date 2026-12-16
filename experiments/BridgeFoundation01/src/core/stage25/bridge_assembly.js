/* BRDG-10 桥梁构件连接与空间装配（Stage 25 桥梁专用模块 BRDG-M10）。
 * 复用 GEN-ASM-01 通用装配系统；本模块负责桥梁语义：桩基-承台-墩柱-盖梁-支座-纵梁-横隔板-桥面板-桥面附属设施的
 * 父子层级、连接类型、连接约束、装配顺序与拆解顺序。
 * 坐标：mm，X 顺桥向，Y 横桥向，Z 向上，桥面铺装顶面 = 0。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B25 = (global.BRIDGEPARAMS25 = global.BRIDGEPARAMS25 || {});
  const Lib = isNode ? require('./component_library25.js') : B25.library;
  const Deck = isNode ? require('./bridge_deck.js') : B25.bridge.bridge_deck;
  const Asm = isNode ? require('./generic/assembly_system.js') : B25.generic.assembly_system;
  const TOL = 0.5;

  function validate(p) {
    const dv = Deck.validateDeck(p);
    const errors = dv.errors.slice();
    const n = (k) => { if (!Number.isFinite(Number(p[k]))) errors.push('param_invalid:' + k); };
    ['bearing_height_mm', 'abutment_thickness_mm', 'abutment_cap_depth_mm', 'abutment_base_level_mm', 'pier_column_count', 'pier_column_size_x_mm',
      'pier_column_size_y_mm', 'pier_cap_depth_mm', 'pier_cap_width_mm', 'pile_cap_top_level_mm', 'pile_cap_thickness_mm', 'pile_diameter_mm',
      'pile_length_mm', 'pile_spacing_mm'].forEach(n);
    if (!errors.length) {
      const layout = Deck.computeDeckLayout(p);
      const zBearingTop = layout.z.girder_bottom, zBearingBottom = zBearingTop - p.bearing_height_mm;
      const zPierCapBottom = zBearingBottom - p.pier_cap_depth_mm;
      if (!(zPierCapBottom > p.pile_cap_top_level_mm + 50)) errors.push('pier_column_height_invalid');
      const zAbutCapBottom = zBearingBottom - p.abutment_cap_depth_mm;
      if (!(zAbutCapBottom > p.abutment_base_level_mm + 50)) errors.push('abutment_height_invalid');
      if (!(p.pier_column_count >= 1 && p.pier_column_count <= 4)) errors.push('pier_column_count_invalid');
      if (!Array.isArray(p.pile_grid) || p.pile_grid.length !== 2 || p.pile_grid[0] < 1 || p.pile_grid[1] < 1) errors.push('pile_grid_invalid');
    }
    return { ok: errors.length === 0, errors };
  }

  /* 桥梁下部结构 + 支座 + 上部结构（桥面板/纵梁/横隔板）。返回结构布局信息。 */
  function buildBridgeStructure(out, p, opts) {
    opts = opts || {};
    const prefix = opts.prefix || out.sceneId;
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-10 桥梁结构参数无效: ' + v.errors.join('; '));
    const layout = Deck.computeDeckLayout(p);
    const z = layout.z, L = layout.total, half = layout.half;
    const zBearingTop = z.girder_bottom, bh = Number(p.bearing_height_mm), zBearingBottom = zBearingTop - bh;
    const zPierCapTop = zBearingBottom, zPierCapBottom = zPierCapTop - p.pier_cap_depth_mm;
    const zPileCapTop = Number(p.pile_cap_top_level_mm), zPileCapBottom = zPileCapTop - p.pile_cap_thickness_mm;
    const zPileBottom = zPileCapBottom - p.pile_length_mm;
    const zAbutCapTop = zBearingBottom, zAbutCapBottom = zAbutCapTop - p.abutment_cap_depth_mm;
    const zAbutBottom = Number(p.abutment_base_level_mm);
    const piers = layout.supports.slice(1, -1).map((x, i) => ({ index: i + 1, x_mm: x, tag: `P${i + 1}` }));
    const abutments = [{ index: 0, x_mm: layout.supports[0], tag: 'AL' }, { index: 1, x_mm: layout.supports[layout.supports.length - 1], tag: 'AR' }];
    const info = {
      prefix, layout, z: Object.assign({}, z, { bearing_top: zBearingTop, bearing_bottom: zBearingBottom, pier_cap_top: zPierCapTop, pier_cap_bottom: zPierCapBottom, pile_cap_top: zPileCapTop, pile_cap_bottom: zPileCapBottom, pile_bottom: zPileBottom, abutment_cap_top: zAbutCapTop, abutment_cap_bottom: zAbutCapBottom, abutment_bottom: zAbutBottom }),
      piers, abutments, supports: layout.supports,
      ids: { pile_caps: [], piles: [], columns: [], pier_caps: [], abutments: [], abutment_caps: [], bearings: [], girders: [], diaphragms: [], slabs: [] }
    };

    /* 桥墩 */
    const gx = p.pile_grid[0], gy = p.pile_grid[1], sp = Number(p.pile_spacing_mm), pd = Number(p.pile_diameter_mm);
    const pileCapX = (gx - 1) * sp + pd + 1200, pileCapY = (gy - 1) * sp + pd + 1200;
    piers.forEach((pier) => {
      const pcId = `${prefix}-${pier.tag}-PILECAP`;
      Lib.box(out, { id: pcId, type: 'pile_cap', zone: out.sceneId, min_mm: [pier.x_mm - pileCapX / 2, -pileCapY / 2, zPileCapBottom], max_mm: [pier.x_mm + pileCapX / 2, pileCapY / 2, zPileCapTop], attrs: { pier_tag: pier.tag, pile_grid: [gx, gy] } });
      info.ids.pile_caps.push(pcId);
      for (let ix = 0; ix < gx; ix++) for (let iy = 0; iy < gy; iy++) {
        const x = pier.x_mm + (ix - (gx - 1) / 2) * sp, y = (iy - (gy - 1) / 2) * sp;
        const id = `${prefix}-${pier.tag}-PILE-${ix + 1}${iy + 1}`;
        Lib.box(out, { id, type: 'pile', zone: out.sceneId, min_mm: [x - pd / 2, y - pd / 2, zPileBottom], max_mm: [x + pd / 2, y + pd / 2, zPileCapTop], attrs: { pier_tag: pier.tag, grid_index: [ix + 1, iy + 1], diameter_mm: pd } });
        info.ids.piles.push(id);
      }
      const pc = Math.floor(p.pier_column_count), colY = [];
      for (let i = 0; i < pc; i++) colY.push(pc === 1 ? 0 : (-0.18 + 0.36 * i / (pc - 1)) * p.deck_width_mm);
      colY.forEach((yc, i) => {
        const id = `${prefix}-${pier.tag}-COL-${String(i + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'pier_column', zone: out.sceneId, min_mm: [pier.x_mm - p.pier_column_size_x_mm / 2, yc - p.pier_column_size_y_mm / 2, zPileCapTop], max_mm: [pier.x_mm + p.pier_column_size_x_mm / 2, yc + p.pier_column_size_y_mm / 2, zPierCapBottom], attrs: { pier_tag: pier.tag, column_index: i + 1, height_mm: zPierCapBottom - zPileCapTop } });
        info.ids.columns.push(id);
      });
      const capId = `${prefix}-${pier.tag}-CAP`;
      const capLen = Number(p.pier_cap_length_mm || p.deck_width_mm);
      if (capLen < p.deck_width_mm * 0.5) throw new Error('pier_cap_length_mm 过小: ' + pier.tag);
      Lib.box(out, { id: capId, type: 'pier_cap', zone: out.sceneId, min_mm: [pier.x_mm - p.pier_cap_width_mm / 2, -capLen / 2, zPierCapBottom], max_mm: [pier.x_mm + p.pier_cap_width_mm / 2, capLen / 2, zPierCapTop], attrs: { pier_tag: pier.tag, supports_columns: pc } });
      info.ids.pier_caps.push(capId);
    });

    /* 桥台 */
    abutments.forEach((ab) => {
      const abId = `${prefix}-${ab.tag}-ABUTMENT`;
      Lib.box(out, { id: abId, type: 'abutment', zone: out.sceneId, min_mm: [ab.x_mm - p.abutment_thickness_mm / 2, -half, zAbutBottom], max_mm: [ab.x_mm + p.abutment_thickness_mm / 2, half, zAbutCapBottom], attrs: { abutment_tag: ab.tag } });
      info.ids.abutments.push(abId);
      const capId = `${prefix}-${ab.tag}-ABUT-CAP`;
      Lib.box(out, { id: capId, type: 'abutment_cap', zone: out.sceneId, min_mm: [ab.x_mm - p.abutment_thickness_mm / 2, -half, zAbutCapBottom], max_mm: [ab.x_mm + p.abutment_thickness_mm / 2, half, zAbutCapTop], attrs: { abutment_tag: ab.tag } });
      info.ids.abutment_caps.push(capId);
    });

    /* 支座：每个支承线 × 每片纵梁 */
    const bs = p.bearing_size_mm || [520, 620, bh];
    const supportList = [{ x: layout.supports[0], tag: abutments[0].tag, kind: 'abutment' }].concat(piers.map(pi => ({ x: pi.x_mm, tag: pi.tag, kind: 'pier' })), [{ x: layout.supports[layout.supports.length - 1], tag: abutments[1].tag, kind: 'abutment' }]);
    supportList.forEach((sup) => {
      layout.girderCenters.forEach((yc, gi) => {
        const id = `${prefix}-BEARING-${sup.tag}-${String(gi + 1).padStart(2, '0')}`;
        Lib.box(out, { id, type: 'bearing_elastomeric', zone: out.sceneId, min_mm: [sup.x - bs[0] / 2, yc - bs[1] / 2, zBearingBottom], max_mm: [sup.x + bs[0] / 2, yc + bs[1] / 2, zBearingTop], attrs: { support_tag: sup.tag, support_kind: sup.kind, girder_index: gi + 1, bearing_height_mm: bh } });
        info.ids.bearings.push(id);
      });
    });

    /* 上部结构：桥面板 + 纵梁 + 横隔板（复用 BRDG-09 桥面结构层生成器） */
    const ds = Deck.buildDeckStructure(out, p, { prefix });
    info.ids.slabs = ds.slab; info.ids.girders = ds.girder; info.ids.diaphragms = ds.diaphragm;

    /* 支承/连接关系（Stage 24 关系语义：support from=被支承构件 → to=支承构件；connect 同级连接） */
    info.ids.piles.forEach((pid) => {
      const pier = info.piers.find(pi => pid.includes(`-${pi.tag}-`));
      const pcap = info.ids.pile_caps[info.piers.indexOf(pier)];
      Lib.addRelation(out, 'support', pid, pcap, 'surface', '桩基顶面与承台底面接触（教学）');
    });
    info.piers.forEach((pier, i) => {
      const pcap = info.ids.pile_caps[i], cap = info.ids.pier_caps[i];
      info.ids.columns.forEach((cid) => {
        if (!cid.includes(`-${pier.tag}-`)) return;
        Lib.addRelation(out, 'support', cid, pcap, 'fixed', '墩柱与承台固结（教学）');
      });
      const cols = info.ids.columns.filter(cid => cid.includes(`-${pier.tag}-`));
      if (cols.length) {
        Lib.addRelation(out, 'support', cap, cols[0], 'surface', '盖梁支承于墩柱（教学）');
        for (let k = 1; k < cols.length; k++) Lib.addRelation(out, 'connect', cap, cols[k], 'surface', '盖梁与第二墩柱面接触（教学）');
      }
      layout.girderCenters.forEach((yc, gi) => {
        const bid = `${prefix}-BEARING-${pier.tag}-${String(gi + 1).padStart(2, '0')}`;
        Lib.addRelation(out, 'support', bid, cap, 'bearing', '支座置于盖梁顶面（教学）');
      });
    });
    info.abutments.forEach((ab, i) => {
      const abId = info.ids.abutments[i], capId = info.ids.abutment_caps[i];
      Lib.addRelation(out, 'support', capId, abId, 'fixed', '台帽置于桥台台身（教学）');
      layout.girderCenters.forEach((yc, gi) => {
        const bid = `${prefix}-BEARING-${ab.tag}-${String(gi + 1).padStart(2, '0')}`;
        Lib.addRelation(out, 'support', bid, capId, 'bearing', '支座置于台帽顶面（教学）');
      });
    });
    /* 纵梁支承于两端支座 */
    info.ids.girders.forEach((gid) => {
      const m = gid.match(/^(.+)-GIRDER-S(\d+)-(\d+)$/);
      if (!m) return;
      const si = Number(m[2]), gi = Number(m[3]);
      const leftTag = si === 1 ? abutments[0].tag : piers[si - 2].tag;
      const rightTag = si === layout.spans.length ? abutments[1].tag : piers[si - 1].tag;
      Lib.addRelation(out, 'support', gid, `${prefix}-BEARING-${leftTag}-${String(gi).padStart(2, '0')}`, 'seat', '纵梁左端支承于支座（教学）');
      Lib.addRelation(out, 'support', gid, `${prefix}-BEARING-${rightTag}-${String(gi).padStart(2, '0')}`, 'seat', '纵梁右端支承于支座（教学）');
    });
    return info;
  }

  /* 由已生成的构件几何推导统一装配关系体系（唯一标识/父子层级/坐标/端点/约束/顺序/状态）。 */
  function buildAssemblySystem(out, p, info, opts) {
    opts = opts || {};
    const prefix = info.prefix;
    const comps = out.components.slice();
    const byId = new Map(comps.map(c => [c.id, c]));
    const layerRank = { foundation: 0, substructure: 1, bearing: 3, girder: 4, diaphragm: 5, deck_slab: 6, pavement: 7, waterproof: 7, barrier: 7, sidewalk: 7, curb: 7, joint: 7, marking: 7, drain: 7, walkway: 7, conduit: 7, lighting: 7, sign: 7, approach: 7 };
    const rankOf = (c) => {
      if (c.id.includes('-PILECAP')) return 1;
      if (c.type === 'pile') return 0;
      if (c.type === 'abutment') return 2;
      if (c.type === 'pier_column') return 2;
      if (c.type === 'abutment_cap') return 3;
      if (c.type === 'pier_cap') return 3;
      if (c.type === 'bearing_elastomeric') return 4;
      return layerRank[c.layer] != null ? layerRank[c.layer] : 7;
    };
    const nodeById = new Map();
    const nodes = comps.map(c => {
      const n = { node_id: c.id, parent_id: null, world_position_mm: c.center.slice(), local_position_mm: c.center.slice(), explode_vector_mm: (Lib.LAYER_EXPLODE[c.layer] || [0, 0, 0]).slice(), layer: c.layer, type: c.type, order_rank: rankOf(c) };
      nodeById.set(c.id, n);
      return n;
    });
    const connections = [];
    let connSeq = 0;
    const addConn = (fromId, toId, type, fromPoint, toPoint, constraint) => {
      connSeq++;
      connections.push({ connection_id: `ASM-CONN-${String(connSeq).padStart(3, '0')}`, from_node: fromId, to_node: toId, connection_type: type, from_point_mm: fromPoint.slice(), to_point_mm: toPoint.slice(), constraint: constraint });
    };
    const closestByType = (c, type, pred) => {
      let best = null, bd = Infinity;
      for (const o of comps) {
        if (o.type !== type || o.id === c.id) continue;
        if (pred && !pred(o, c)) continue;
        const d = Math.hypot(o.center[0] - c.center[0], o.center[1] - c.center[1], o.center[2] - c.center[2]);
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    };
    const slabCandidates = comps.filter(c => c.type === 'deck_slab_panel');
    const slabFor = (c) => {
      let best = null, bd = Infinity;
      for (const s of slabCandidates) {
        if (c.center[0] < s.bbox.min[0] - 1 || c.center[0] > s.bbox.max[0] + 1) continue;
        const d = Math.abs(s.center[1] - c.center[1]) + Math.abs(s.center[2] - c.center[2]) * 0.01;
        if (d < bd) { bd = d; best = s; }
      }
      return best || slabCandidates[0];
    };
    for (const c of comps) {
      const n = nodeById.get(c.id);
      let parent = null;
      if (c.type === 'pile') parent = null; /* 桩基为装配顺序根节点（先于承台，与承台以支承关系连接） */
      else if (c.type === 'pier_column') parent = closestByType(c, 'pile_cap', (o, cc) => Math.abs(o.center[0] - cc.center[0]) < 1) || closestByType(c, 'pile_cap');
      else if (c.type === 'pier_cap') parent = closestByType(c, 'pier_column', (o, cc) => Math.abs(o.center[0] - cc.center[0]) < 1 && o.center[1] < 0) || closestByType(c, 'pier_column');
      else if (c.type === 'abutment_cap') parent = closestByType(c, 'abutment', (o, cc) => Math.abs(o.center[0] - cc.center[0]) < 1);
      else if (c.type === 'bearing_elastomeric') {
        const isAbut = Math.abs(c.center[0] - info.layout.supports[0]) < 1 || Math.abs(c.center[0] - info.layout.supports[info.layout.supports.length - 1]) < 1;
        parent = isAbut ? closestByType(c, 'abutment_cap', (o, cc) => Math.abs(o.center[0] - cc.center[0]) < 1) : closestByType(c, 'pier_cap', (o, cc) => Math.abs(o.center[0] - cc.center[0]) < 1);
      } else if (c.type === 'deck_girder') {
        parent = closestByType(c, 'bearing_elastomeric', (o, cc) => Math.abs(o.center[1] - cc.center[1]) < 5 && Math.abs(o.center[0] - cc.bbox.min[0]) < 5) || closestByType(c, 'bearing_elastomeric', (o, cc) => Math.abs(o.center[1] - cc.center[1]) < 5);
      } else if (c.type === 'deck_diaphragm') {
        parent = closestByType(c, 'deck_girder', (o, cc) => cc.center[0] >= o.bbox.min[0] - 1 && cc.center[0] <= o.bbox.max[0] + 1);
      } else if (c.type === 'deck_slab_panel' || c.type === 'pavement_layer' || c.type === 'waterproof_layer' || c.type === 'barrier' || c.type === 'barrier_post' || c.type === 'barrier_rail' || c.type === 'sidewalk' || c.type === 'curb' || c.type === 'lane_marking' || c.type === 'expansion_joint' || c.type === 'drainage_inlet' || c.type === 'drainage_pipe' || c.type === 'light_pole' || c.type === 'light_fixture' || c.type === 'traffic_sign_post' || c.type === 'traffic_sign_plate' || c.type === 'inspection_walkway' || c.type === 'cable_conduit' || c.type === 'conduit_junction') {
        if (c.type === 'deck_slab_panel') { parent = closestByType(c, 'deck_girder', (o, cc) => cc.center[0] >= o.bbox.min[0] - 1 && cc.center[0] <= o.bbox.max[0] + 1); }
        else { parent = slabFor(c); }
      }
      if (parent && parent.id !== c.id) {
        n.parent_id = parent.id;
        addConn(parent.id, c.id, 'parent_child', parent.center, c.center, { kind: 'parent_child', local_offset_mm: [c.center[0] - parent.center[0], c.center[1] - parent.center[1], c.center[2] - parent.center[2]], tolerance_mm: TOL });
      }
    }
    /* 关键连接约束：支座-纵梁对位、桥面板-纵梁面接触、盖梁-第二墩柱、支座-盖梁/台帽接触 */
    const girderIds = info.ids.girders;
    for (const gid of girderIds) {
      const g = byId.get(gid);
      for (const sup of [{ x: info.layout.supports[0], tag: info.abutments[0].tag }, ...info.piers.map(pi => ({ x: pi.x_mm, tag: pi.tag })), { x: info.layout.supports[info.layout.supports.length - 1], tag: info.abutments[1].tag }]) {
        const near = (Math.abs(g.bbox.min[0] - sup.x) < 1 || Math.abs(g.bbox.max[0] - sup.x) < 1);
        if (!near) continue;
        const bearing = comps.find(c => c.type === 'bearing_elastomeric' && Math.abs(c.center[0] - sup.x) < 1 && Math.abs(c.center[1] - g.center[1]) < 2);
        if (!bearing) continue;
        const pnt = [sup.x, g.center[1], g.bbox.min[2]];
        addConn(gid, bearing.id, 'bearing_seat', pnt, [sup.x, bearing.center[1], bearing.bbox.max[2]], { kind: 'coincident', tolerance_mm: TOL });
      }
    }
    for (const sid of info.ids.slabs) {
      const s = byId.get(sid);
      for (const gid of girderIds) {
        const g = byId.get(gid);
        if (s.bbox.max[0] < g.bbox.min[0] - 1 || s.bbox.min[0] > g.bbox.max[0] + 1) continue;
        const pnt = [s.center[0], g.center[1], s.bbox.min[2]];
        addConn(sid, gid, 'surface_contact', pnt, [s.center[0], g.center[1], g.bbox.max[2]], { kind: 'coincident', tolerance_mm: TOL });
      }
    }
    for (const pier of info.piers) {
      const cols = info.ids.columns.filter(cid => cid.includes(`-${pier.tag}-`));
      if (cols.length > 1) {
        const cap = info.ids.pier_caps[info.piers.indexOf(pier)];
        for (let k = 1; k < cols.length; k++) {
          const c = byId.get(cols[k]), cp = byId.get(cap);
          addConn(cp.id, c.id, 'surface_contact', [cp.center[0], c.center[1], cp.bbox.min[2]], [c.center[0], c.center[1], c.bbox.max[2]], { kind: 'coincident', tolerance_mm: TOL });
        }
      }
    }
    const pierCapIds = info.ids.pier_caps;
    for (const capId of pierCapIds) {
      const cp = byId.get(capId);
      for (const c of comps) {
        if (c.type !== 'bearing_elastomeric' || Math.abs(c.center[0] - cp.center[0]) > 1) continue;
        addConn(c.id, capId, 'surface_contact', [c.center[0], c.center[1], c.bbox.min[2]], [c.center[0], c.center[1], cp.bbox.max[2]], { kind: 'coincident', tolerance_mm: TOL });
      }
    }
    for (const capId of info.ids.abutment_caps) {
      const cp = byId.get(capId);
      for (const c of comps) {
        if (c.type !== 'bearing_elastomeric' || Math.abs(c.center[0] - cp.center[0]) > 1) continue;
        addConn(c.id, capId, 'surface_contact', [c.center[0], c.center[1], c.bbox.min[2]], [c.center[0], c.center[1], cp.bbox.max[2]], { kind: 'coincident', tolerance_mm: TOL });
      }
    }
    /* 装配顺序：按（layer_rank, 父链深度, z, x, y, id）确定性排序，父先子后 */
    const depthOf = (n) => { let d = 0, cur = n; while (cur && cur.parent_id && nodeById.has(cur.parent_id)) { cur = nodeById.get(cur.parent_id); d++; } return d; };
    const nodesSorted = nodes.slice().sort((a, b) => (a.order_rank - b.order_rank) || (depthOf(a) - depthOf(b)) || (a.world_position_mm[2] - b.world_position_mm[2]) || (a.world_position_mm[0] - b.world_position_mm[0]) || (a.world_position_mm[1] - b.world_position_mm[1]) || (a.node_id < b.node_id ? -1 : 1));
    const assembly_order = nodesSorted.map(n => n.node_id);
    const disassembly_order = assembly_order.slice().reverse();
    const asm = Asm.createAssembly({
      assembly_id: `${prefix}-ASSEMBLY-SYSTEM`, name: '两跨简支梁桥装配关系体系', kind: 'bridge',
      nodes, connections, assembly_order, disassembly_order,
      directions: ['assemble', 'disassemble'],
      state_model: { states: ['separated', 'assembling', 'assembled', 'disassembling'], default_state: 'assembled', sequence_parameter: 'progress ∈ [0,1]' },
      note: '座标/连接关系为教学逻辑关系，不等同于工程连接设计；节点与构件一一对应。'
    });
    Asm.deriveLocalPositions(asm);
    return asm;
  }

  function buildAssemblyDemo(out, p, info, asm) {
    const prefix = info.prefix;
    const firstGirder = info.ids.girders[0];
    const firstBearing = asm.connections.find(c => c.from_node === firstGirder && c.connection_type === 'bearing_seat');
    const firstSlab = info.ids.slabs[0];
    const critical_joints = [
      { joint_id: `${prefix}-J01`, name: '梁体-支座对位节点', components: [firstGirder, firstBearing ? firstBearing.to_node : info.ids.bearings[0]], focus_center_mm: firstBearing ? firstBearing.to_point_mm.slice() : [0, 0, 0], radius_mm: 2600 },
      { joint_id: `${prefix}-J02`, name: '支座-盖梁/台帽接触节点', components: [info.ids.bearings[0], info.ids.abutment_caps[0]], focus_center_mm: info.ids.bearings.length ? out.components.find(c => c.id === info.ids.bearings[0]).center.slice() : [0, 0, 0], radius_mm: 2200 },
      { joint_id: `${prefix}-J03`, name: '桥面板-纵梁叠合节点', components: [firstSlab, firstGirder], focus_center_mm: out.components.find(c => c.id === firstSlab).center.slice(), radius_mm: 3200 }
    ];
    return {
      demo_id: `${prefix}-ASSEMBLY-DEMO`,
      supported_directions: ['assemble', 'disassemble'],
      assembly_state: 'assembled',
      sequence_steps: [
        { step: 1, mode: 'exploded', direction: 'assemble', progress: 0, label: '构件分离状态' },
        { step: 2, mode: 'sequence', direction: 'assemble', progress: 0.25, label: '基础/桥墩装配' },
        { step: 3, mode: 'sequence', direction: 'assemble', progress: 0.5, label: '支座与梁体装配' },
        { step: 4, mode: 'sequence', direction: 'assemble', progress: 0.75, label: '桥面板与附属设施组合' },
        { step: 5, mode: 'assembled', direction: 'assemble', progress: 1, label: '装配完成状态' },
        { step: 6, mode: 'sequence', direction: 'disassemble', progress: 0.5, label: '拆解方向演示（支持两种方向）' }
      ],
      critical_joints,
      note: '装配/拆解为程序化状态演示；连接约束仅验证空间对位关系。'
    };
  }

  function buildAssemblyModel(out, p) {
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-10 参数无效: ' + v.errors.join('; '));
    const prefix = p.__prefix || out.sceneId;
    const info = buildBridgeStructure(out, p, { prefix });
    const acc = Deck.buildDeckAccessories(out, p, { prefix });
    info.ids.accessories = acc;
    const asm = buildAssemblySystem(out, p, info, {});
    const av = Asm.validateAssembly(asm, out.components);
    if (!av.ok) throw new Error('装配体系校验失败: ' + av.errors.slice(0, 8).join('; '));
    const demo = buildAssemblyDemo(out, p, info, asm);
    out.assembly_system = asm;
    out.assembly_demo = demo;
    out.assembly_info = { prefix, z: info.z, supports: info.supports, piers: info.piers, abutments: info.abutments, ids: { foundations: { pile_caps: info.ids.pile_caps, piles: info.ids.piles }, substructure: { columns: info.ids.columns, pier_caps: info.ids.pier_caps, abutments: info.ids.abutments, abutment_caps: info.ids.abutment_caps }, bearings: info.ids.bearings, superstructure: { girders: info.ids.girders, diaphragms: info.ids.diaphragms, slabs: info.ids.slabs }, accessories: acc } };
    return info;
  }

  const api = { validate, buildBridgeStructure, buildAssemblySystem, buildAssemblyDemo, buildAssemblyModel };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.bridge = Object.assign(global.BRIDGEPARAMS25.bridge || {}, { bridge_assembly: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);