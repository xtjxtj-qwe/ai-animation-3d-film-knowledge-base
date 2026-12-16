/* ARCH-19 楼盖体系与楼板类型 —— 统一参数化模型（数据层：mm，右手系，+Z 向上）。
 * 纯函数、确定性（无 Date、无随机）；只从 config/floor_system.js 取参数。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : ARCHKB.units;
  const P = isNode ? require('../../config/floor_system.js') : ARCHKB.floorParams;
  const TOL = U.TOL_MM;

  function compute(system, variant) {
    if (!P.variants[variant]) throw new Error('未知参数变体: ' + variant);
    return P.variants[variant].scenes[system];
  }

  function makeCtx(sceneId, variant) {
    const params = compute(sceneId, variant);
    const out = {
      meta: Object.assign({}, P.meta, { scene: sceneId, variant, variant_label: P.variants[variant].label,
        generated_by: 'src/core/model19.js', schema_version: 1 }),
      sceneId, variant, params,
      components: [], relations: [], openings: [], zones: []
    };
    return out;
  }

  function box(out, id, type, category, group, system, zone, min, max, attrs) {
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    if (size.some(v => !(v > 0))) throw new Error('invalid box ' + id);
    const c = {
      id, type, category, group, system, zone: zone || system || 'default',
      bbox: { min: min.slice(), max: max.slice() }, size,
      center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      z_range: [min[2], max[2]],
      attrs: Object.assign({ teaching_assumption: true, structural: category === 'structural' }, attrs || {})
    };
    out.components.push(c);
    return c;
  }

  function rel(out, kind, from, to, note) {
    const id = `R_${String(out.relations.length + 1).padStart(3, '0')}`;
    out.relations.push({ id, kind, from, to, tolerance_mm: TOL, note: note || '' });
  }

  function findComp(out, id) { return out.components.find(c => c.id === id); }
  function addOpening(out, o) { out.openings.push(Object.assign({ tolerance_mm: TOL }, o)); }

  /* ============ A 普通梁板式楼盖 ============ */
  function buildA(out, p) {
    const totalX = p.bayX * p.nBayX, totalY = p.bayY * p.nBayY;
    const colTop = -p.mainH;
    const colBot = colTop - 2800;
    const xCols = [], yCols = [];
    for (let i = 0; i <= p.nBayX; i++) xCols.push(i * p.bayX);
    for (let j = 0; j <= p.nBayY; j++) yCols.push(j * p.bayY);
    let n = 0;
    for (const y of yCols) for (const x of xCols) {
      box(out, `A_COL_${++n}`, 'column', 'structural', 'column', 'beam_slab', 'A', [x - p.colW / 2, y - p.colW / 2, colBot], [x + p.colW / 2, y + p.colW / 2, colTop], { material: 'reinforced_concrete_teaching', grid_x: x, grid_y: y });
    }
    out.zones.push({ id: 'A_MAIN', kind: 'beam_slab', totalX, totalY, xCols, yCols });

    // 主梁：沿 X 在每一条 y 柱列上，由柱支承
    const mainIds = [];
    yCols.forEach((y, j) => {
      const id = `A_MAIN_BEAM_${j + 1}`;
      box(out, id, 'main_beam', 'structural', 'beam', 'beam_slab', 'A', [0, y - p.mainB / 2, -p.mainH], [totalX, y + p.mainB / 2, 0], { axis: 'X', span: totalX, depth: p.mainH });
      mainIds.push(id);
    });
    // 边梁：沿 Y 在两端 x 柱列上，由柱支承
    const edgeIds = [];
    [0, totalX].forEach((x, k) => {
      const id = `A_EDGE_BEAM_${k + 1}`;
      box(out, id, 'edge_beam', 'structural', 'beam', 'beam_slab', 'A', [x - p.edgeB / 2, 0, -p.edgeH], [x + p.edgeB / 2, totalY, 0], { axis: 'Y', span: totalY, depth: p.edgeH });
      edgeIds.push(id);
    });
    // 次梁：沿 Y 放置在主梁之间，避开柱列
    const secIds = [];
    const nSec = Math.max(0, Math.floor(totalX / p.secSpacing) - 1);
    for (let i = 0; i < nSec; i++) {
      const x = p.secSpacing * (i + 1);
      if (xCols.some(cx => Math.abs(cx - x) < p.colW)) continue;
      if (x <= p.colW || x >= totalX - p.colW) continue;
      const id = `A_SEC_BEAM_${secIds.length + 1}`;
      box(out, id, 'secondary_beam', 'structural', 'beam', 'beam_slab', 'A', [x - p.secB / 2, 0, -p.secH], [x + p.secB / 2, totalY, 0], { axis: 'Y', span: totalY, depth: p.secH });
      secIds.push(id);
    }
    // 楼板 + 建筑面层（非结构）
    box(out, 'A_SLAB', 'slab', 'structural', 'slab', 'beam_slab', 'A', [0, 0, -p.slabT], [totalX, totalY, 0], { slab_system: 'one_way_or_two_way_beam_slab', thickness: p.slabT, supported_by: 'beams' });
    box(out, 'A_SCREED', 'screed', 'non_structural', 'finish', 'beam_slab', 'A', [0, 0, 0], [totalX, totalY, 30], { visual_only: true, material: 'cement_screed_teaching', note: '仅建筑面层，不参与结构传力' });

    // 洞口（楼板开洞语义；检查洞口在板内、避让梁柱、面积占比）
    addOpening(out, { id: 'A_OPEN_STAIR', type: 'stair_opening', host: 'A_SLAB', shape: 'rect', min: [0.30 * totalX, 0.30 * totalY, -p.slabT], max: [0.45 * totalX, 0.65 * totalY, 0], through: true, note: '楼梯洞口教学示例' });
    addOpening(out, { id: 'A_OPEN_PIPE', type: 'pipe_opening', host: 'A_SLAB', shape: 'rect', min: [totalX - 1700, totalY * 0.35, -p.slabT], max: [totalX - 1100, totalY * 0.35 + 600, 0], through: true, note: '管线洞口教学示例' });
    for (const o of out.openings) rel(out, 'opening_in', o.id, o.host, '洞口位于楼板内');

    // 关系：板 -> 梁；次梁 -> 主梁；主梁/边梁 -> 柱
    for (const id of mainIds.concat(secIds, edgeIds)) rel(out, 'support', 'A_SLAB', id, '楼板由梁格支承');
    for (const sid of secIds) for (const mid of mainIds) rel(out, 'support', sid, mid, '次梁将荷载传给主梁');
    for (const mid of mainIds) {
      const j = Number(mid.split('_').pop()) - 1;
      const y = yCols[j];
      for (const x of xCols) {
        const col = out.components.find(c => c.type === 'column' && Math.abs(c.center[0] - x) < 1 && Math.abs(c.center[1] - y) < 1);
        if (col) rel(out, 'support', mid, col.id, '主梁由柱支承');
      }
    }
    for (const eid of edgeIds) {
      const k = Number(eid.split('_').pop()) - 1;
      const x = [0, totalX][k];
      for (const y of yCols) {
        const col = out.components.find(c => c.type === 'column' && Math.abs(c.center[0] - x) < 1 && Math.abs(c.center[1] - y) < 1);
        if (col) rel(out, 'support', eid, col.id, '边梁由柱支承');
      }
    }
    for (let i = 1; i < secIds.length; i++) rel(out, 'adjacent', secIds[i - 1], secIds[i], '相邻次梁平行布置');
    rel(out, 'assembly', 'A_SCREED', 'A_SLAB', '建筑面层铺设于结构板上');
  }

  /* ============ B 单向板 / 双向板对比 ============ */
  function buildB(out, p) {
    let cursorX = 0;
    const gapX = 1200;
    for (const panel of p.panels) {
      const pid = panel.id;
      const x0 = cursorX, y0 = 0, x1 = x0 + panel.lx, y1 = panel.ly;
      const top = 0, bot = -p.slabT;
      const zone = `B_${pid}`;
      out.zones.push({ id: zone, kind: 'panel', panel_id: pid, lx: panel.lx, ly: panel.ly, support_edges: panel.support_edges.slice(), continuity: panel.continuity.slice(), expected: panel.expected, ratio: Math.max(panel.lx, panel.ly) / Math.min(panel.lx, panel.ly) });
      box(out, `B_${pid}_SLAB`, 'slab', 'structural', 'slab', 'slab_compare', zone, [x0, y0, bot], [x1, y1, top], { slab_system: 'panel', lx: panel.lx, ly: panel.ly, thickness: p.slabT, support_edges: panel.support_edges.slice(), continuity: panel.continuity.slice(), expected_class: panel.expected, ratio_long_short: Math.round((Math.max(panel.lx, panel.ly) / Math.min(panel.lx, panel.ly)) * 1000) / 1000 });
      // 支承边梁与角柱
      const edgeBeams = [];
      const corners = new Map();
      const addCorner = (x, y, key) => { if (!corners.has(key)) corners.set(key, [x, y]); };
      if (panel.support_edges.includes('S')) { const id = `B_${pid}_BEAM_S`; box(out, id, 'edge_beam', 'structural', 'beam', 'slab_compare', zone, [x0 - p.beamB / 2, y0 - p.beamB / 2, -p.beamH], [x1 + p.beamB / 2, y0 + p.beamB / 2, 0], { axis: 'X', support_edge: 'S' }); edgeBeams.push(id); addCorner(x0, y0, 'SW'); addCorner(x1, y0, 'SE'); }
      if (panel.support_edges.includes('N')) { const id = `B_${pid}_BEAM_N`; box(out, id, 'edge_beam', 'structural', 'beam', 'slab_compare', zone, [x0 - p.beamB / 2, y1 - p.beamB / 2, -p.beamH], [x1 + p.beamB / 2, y1 + p.beamB / 2, 0], { axis: 'X', support_edge: 'N' }); edgeBeams.push(id); addCorner(x0, y1, 'NW'); addCorner(x1, y1, 'NE'); }
      if (panel.support_edges.includes('W')) { const id = `B_${pid}_BEAM_W`; box(out, id, 'edge_beam', 'structural', 'beam', 'slab_compare', zone, [x0 - p.beamB / 2, y0, -p.beamH], [x0 + p.beamB / 2, y1, 0], { axis: 'Y', support_edge: 'W' }); edgeBeams.push(id); addCorner(x0, y0, 'SW'); addCorner(x0, y1, 'NW'); }
      if (panel.support_edges.includes('E')) { const id = `B_${pid}_BEAM_E`; box(out, id, 'edge_beam', 'structural', 'beam', 'slab_compare', zone, [x1 - p.beamB / 2, y0, -p.beamH], [x1 + p.beamB / 2, y1, 0], { axis: 'Y', support_edge: 'E' }); edgeBeams.push(id); addCorner(x1, y0, 'SE'); addCorner(x1, y1, 'NE'); }
      const cornerIds = [];
      let ci = 0;
      for (const [key, [cx, cy]] of corners.entries()) {
        const cid = `B_${pid}_COL_${++ci}`;
        box(out, cid, 'column', 'structural', 'column', 'slab_compare', zone, [cx - p.colW / 2, cy - p.colW / 2, -p.beamH - 2600], [cx + p.colW / 2, cy + p.colW / 2, -p.beamH], { corner: key });
        cornerIds.push([cid, cx, cy]);
      }
      for (const bid of edgeBeams) rel(out, 'support', `B_${pid}_SLAB`, bid, '板由支承边梁支承');
      for (const bid of edgeBeams) {
        const b = findComp(out, bid);
        const ids = [];
        for (const [cid, cx, cy] of cornerIds) {
          const onX = b.attrs.axis === 'X' ? Math.abs(cy - (b.bbox.min[1] + b.size[1] / 2)) < 1 && (Math.abs(cx - x0) < 1 || Math.abs(cx - x1) < 1)
            : Math.abs(cx - (b.bbox.min[0] + b.size[0] / 2)) < 1 && (Math.abs(cy - y0) < 1 || Math.abs(cy - y1) < 1);
          if (onX) ids.push(cid);
        }
        for (const cid of ids) rel(out, 'support', bid, cid, '边梁由角柱支承');
      }
      for (let i = 1; i < edgeBeams.length; i++) rel(out, 'adjacent', edgeBeams[i - 1], edgeBeams[i], '相邻支承边梁');
      cursorX = x1 + gapX;
    }
  }

  /* ============ C 肋梁 / 井字梁 / 密肋楼盖 ============ */
  function buildRibbedZone(out, p, zoneKey, label, cfg, ox, oy) {
    const T = p.slabT;
    const x0 = ox, y0 = oy, x1 = ox + cfg.spanX, y1 = oy + cfg.spanY;
    const zone = `C_${zoneKey}`;
    out.zones.push({ id: zone, kind: label, ox, oy, spanX: cfg.spanX, spanY: cfg.spanY, ribSpacing: cfg.ribSpacing, ribB: cfg.ribB, ribH: cfg.ribH, ribsAlong: cfg.ribsAlong || 'both' });
    // 边梁
    const border = [];
    const sides = [
      ['S', [x0 - p.borderB / 2, y0 - p.borderB / 2, -p.borderH], [x1 + p.borderB / 2, y0 + p.borderB / 2, 0], 'X'],
      ['N', [x0 - p.borderB / 2, y1 - p.borderB / 2, -p.borderH], [x1 + p.borderB / 2, y1 + p.borderB / 2, 0], 'X'],
      ['W', [x0 - p.borderB / 2, y0, -p.borderH], [x0 + p.borderB / 2, y1, 0], 'Y'],
      ['E', [x1 - p.borderB / 2, y0, -p.borderH], [x1 + p.borderB / 2, y1, 0], 'Y']
    ];
    for (const [s, mn, mx, axis] of sides) {
      const id = `C_${zoneKey}_BORDER_${s}`;
      box(out, id, 'edge_beam', 'structural', 'beam', 'ribbed', zone, mn, mx, { axis, role: 'boundary_beam' });
      border.push(id);
    }
    // 角柱
    const colIds = [];
    [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([cx, cy], i) => {
      const id = `C_${zoneKey}_COL_${i + 1}`;
      box(out, id, 'column', 'structural', 'column', 'ribbed', zone, [cx - p.colW / 2, cy - p.colW / 2, -p.borderH - 2600], [cx + p.colW / 2, cy + p.colW / 2, -p.borderH], { corner: i });
      colIds.push([id, cx, cy]);
    });
    // 面板（翼缘/顶板）
    const panelId = `C_${zoneKey}_PANEL`;
    box(out, panelId, 'slab', 'structural', 'slab', 'ribbed', zone, [x0, y0, -T], [x1, y1, 0], { slab_system: label, flange_thickness: T, thickness: T, note: '肋间面板/翼缘' });
    // 肋梁
    const ribIds = [];
    const addRib = (dir, pos, idx) => {
      const id = `C_${zoneKey}_RIB_${dir}_${idx}`;
      if (dir === 'Y') box(out, id, 'rib', 'structural', 'rib', 'ribbed', zone, [pos - cfg.ribB / 2, y0, -cfg.ribH], [pos + cfg.ribB / 2, y1, -T], { axis: 'Y', rib_spacing: cfg.ribSpacing, rib_depth_total: cfg.ribH });
      else box(out, id, 'rib', 'structural', 'rib', 'ribbed', zone, [x0, pos - cfg.ribB / 2, -cfg.ribH], [x1, pos + cfg.ribB / 2, -T], { axis: 'X', rib_spacing: cfg.ribSpacing, rib_depth_total: cfg.ribH });
      ribIds.push(id);
    };
    const along = cfg.ribsAlong || 'both';
    let rn = 0;
    if (along === 'Y' || along === 'both') {
      const n = Math.floor(cfg.spanX / cfg.ribSpacing) - 1;
      for (let i = 1; i <= n; i++) addRib('Y', x0 + i * cfg.ribSpacing, ++rn);
    }
    if (along === 'X' || along === 'both') {
      const n = Math.floor(cfg.spanY / cfg.ribSpacing) - 1;
      for (let i = 1; i <= n; i++) addRib('X', y0 + i * cfg.ribSpacing, ++rn);
    }
    out.zones[out.zones.length - 1].rib_count = ribIds.length;
    for (const rid of ribIds) {
      rel(out, 'support', panelId, rid, '面板与肋整体连接（翼缘—肋）');
      rel(out, 'assembly', rid, panelId, '肋与面板整体浇筑概念');
    }
    for (const rid of ribIds) {
      // 肋两端由对应方向边梁支承
      const r = findComp(out, rid);
      const supports = r.attrs.axis === 'Y' ? [`C_${zoneKey}_BORDER_S`, `C_${zoneKey}_BORDER_N`] : [`C_${zoneKey}_BORDER_W`, `C_${zoneKey}_BORDER_E`];
      for (const b of supports) rel(out, 'support', rid, b, '肋梁端部支承于边界梁');
    }
    rel(out, 'support', panelId, `C_${zoneKey}_BORDER_S`, '面板边界支承');
    rel(out, 'support', panelId, `C_${zoneKey}_BORDER_N`, '面板边界支承');
    rel(out, 'support', panelId, `C_${zoneKey}_BORDER_W`, '面板边界支承');
    rel(out, 'support', panelId, `C_${zoneKey}_BORDER_E`, '面板边界支承');
    for (const [cid, cx, cy] of colIds) {
      for (const b of border) {
        const bc = findComp(out, b);
        const w = bc.bbox.max[0] - bc.bbox.min[0], d = bc.bbox.max[1] - bc.bbox.min[1];
        if ((cx >= bc.bbox.min[0] - TOL && cx <= bc.bbox.max[0] + TOL && cy >= bc.bbox.min[1] - TOL && cy <= bc.bbox.max[1] + TOL) ||
            (bc.attrs.axis === 'X' && Math.abs(cy - (bc.bbox.min[1] + d / 2)) < 1 && Math.abs(cx - x0) < 1) ||
            (bc.attrs.axis === 'X' && Math.abs(cy - (bc.bbox.min[1] + d / 2)) < 1 && Math.abs(cx - x1) < 1) ||
            (bc.attrs.axis === 'Y' && Math.abs(cx - (bc.bbox.min[0] + w / 2)) < 1 && Math.abs(cy - y0) < 1) ||
            (bc.attrs.axis === 'Y' && Math.abs(cx - (bc.bbox.min[0] + w / 2)) < 1 && Math.abs(cy - y1) < 1)) {
          if (!out.relations.some(r => r.kind === 'support' && r.from === b && r.to === cid)) rel(out, 'support', b, cid, '边界梁由角柱支承');
        }
      }
    }
    for (let i = 1; i < ribIds.length; i++) if (i % 3 === 0) rel(out, 'adjacent', ribIds[i - 1], ribIds[i], '相邻肋梁');
  }

  function buildC(out, p) {
    buildRibbedZone(out, p, 'ONE_WAY', 'one_way_rib', p.oneWay, 0, 0);
    buildRibbedZone(out, p, 'WAFFLE', 'waffle', p.waffle, p.oneWay.spanX + 1600, 0);
    buildRibbedZone(out, p, 'DENSE', 'dense_rib', p.dense, 0, Math.max(p.oneWay.spanY, p.waffle.spanY) + 1600);
  }

  /* ============ D 无梁楼盖 ============ */
  function buildFlatZone(out, p, zoneKey, subtype, ox, oy) {
    const totalX = p.bayX * p.nBayX, totalY = p.bayY * p.nBayY;
    const x0 = ox, y0 = oy, x1 = ox + totalX, y1 = oy + totalY;
    const T = p.slabT, top = 0;
    const zone = `D_${zoneKey}`;
    out.zones.push({ id: zone, kind: subtype, ox, oy, bayX: p.bayX, bayY: p.bayY, nBayX: p.nBayX, nBayY: p.nBayY, slabT: T, dropT: p.dropT, dropSize: p.dropSize, capitalW: p.capitalW, capitalH: p.capitalH });
    box(out, `D_${zoneKey}_SLAB`, 'slab', 'structural', 'slab', 'flat_slab', zone, [x0, y0, top - T], [x1, y1, top], { slab_system: subtype, thickness: T, no_beams: true });
    if (subtype === 'flat_plate') {
      box(out, `D_${zoneKey}_FINISH`, 'finish_layer', 'non_structural', 'finish', 'flat_slab', zone, [x0, y0, top], [x1, y1, top + 25], { visual_only: true, note: '非结构面层' });
      rel(out, 'assembly', `D_${zoneKey}_FINISH`, `D_${zoneKey}_SLAB`, '面层铺于平板上');
    }
    const xs = [], ys = [];
    for (let i = 0; i <= p.nBayX; i++) xs.push(ox + i * p.bayX);
    for (let j = 0; j <= p.nBayY; j++) ys.push(oy + j * p.bayY);
    let n = 0;
    for (const y of ys) for (const x of xs) {
      n++;
      const interior = x > x0 && x < x1 && y > y0 && y < y1;
      const edgeMid = ((x === x0 || x === x1) && y > y0 && y < y1) || ((y === y0 || y === y1) && x > x0 && x < x1);
      const hasCapital = subtype === 'flat_slab_capital' && (interior || edgeMid);
      const hasDrop = subtype === 'flat_slab_drop' && interior;
      let colTop;
      if (hasCapital) colTop = top - T - p.capitalH;
      else if (hasDrop) colTop = top - T - p.dropT;
      else colTop = top - T;
      const colId = `D_${zoneKey}_COL_${n}`;
      box(out, colId, 'column', 'structural', 'column', 'flat_slab', zone, [x - p.colW / 2, y - p.colW / 2, top - T - 3200], [x + p.colW / 2, y + p.colW / 2, colTop], { grid_x: x, grid_y: y, interior });
      if (hasCapital) {
        const capId = `D_${zoneKey}_CAPITAL_${n}`;
        box(out, capId, 'column_capital', 'structural', 'column_head', 'flat_slab', zone, [x - p.capitalW / 2, y - p.capitalW / 2, top - T - p.capitalH], [x + p.capitalW / 2, y + p.capitalW / 2, top - T], { note: '柱帽（矩形教学近似，非锥台精确几何）', column: colId });
        rel(out, 'support', colId, capId, '柱顶支承柱帽');
        rel(out, 'support', capId, `D_${zoneKey}_SLAB`, '柱帽扩大支承面与楼板连接');
      }
      if (hasDrop) {
        const dropId = `D_${zoneKey}_DROP_${n}`;
        box(out, dropId, 'drop_panel', 'structural', 'column_head', 'flat_slab', zone, [x - p.dropSize / 2, y - p.dropSize / 2, top - T - p.dropT], [x + p.dropSize / 2, y + p.dropSize / 2, top], { note: '局部加厚板/柱托板（与板整体重叠表达）', column: colId });
        rel(out, 'support', colId, dropId, '柱顶支承局部加厚板');
        rel(out, 'support', dropId, `D_${zoneKey}_SLAB`, '局部加厚板与楼板整体连接');
      }
      if (!hasCapital && !hasDrop) rel(out, 'support', colId, `D_${zoneKey}_SLAB`, '柱与楼板直接连接（Flat Plate 概念）');
    }
  }

  function buildD(out, p) {
    const totalX = p.bayX * p.nBayX;
    buildFlatZone(out, p, 'PLATE', 'flat_plate', 0, 0);
    buildFlatZone(out, p, 'CAPITAL', 'flat_slab_capital', totalX + 2500, 0);
    buildFlatZone(out, p, 'DROP', 'flat_slab_drop', 0, p.bayY * p.nBayY + 2500);
  }

  /* ============ E 压型钢板组合楼板 ============ */
  function buildE(out, p) {
    const totalX = p.bayX * p.nBayX, totalY = p.bayY * p.nBayY;
    // 钢柱
    const colIds = [];
    let n = 0;
    for (const [x, y] of [[0, 0], [totalX, 0], [0, totalY], [totalX, totalY]]) {
      const id = `E_STEEL_COL_${++n}`;
      box(out, id, 'steel_column', 'structural', 'column', 'composite_deck', 'E', [x - p.steelColW / 2, y - p.steelColW / 2, -p.steelBeamH - 2800], [x + p.steelColW / 2, y + p.steelColW / 2, -p.steelBeamH], { material: 'steel_teaching', corner: n });
      colIds.push([id, x, y]);
    }
    // 钢梁：周边 4 根 + 中间次梁 1 根（沿 X）
    const beamIds = [];
    const addBeam = (id, axis, min, max) => { box(out, id, 'steel_beam', 'structural', 'beam', 'composite_deck', 'E', min, max, { axis, material: 'steel_teaching', span: axis === 'X' ? max[0] - min[0] : max[1] - min[1] }); beamIds.push(id); };
    addBeam('E_BEAM_S', 'X', [0 - p.steelBeamW / 2, -p.steelBeamW / 2, -p.steelBeamH], [totalX + p.steelBeamW / 2, p.steelBeamW / 2, 0]);
    addBeam('E_BEAM_N', 'X', [0 - p.steelBeamW / 2, totalY - p.steelBeamW / 2, -p.steelBeamH], [totalX + p.steelBeamW / 2, totalY + p.steelBeamW / 2, 0]);
    addBeam('E_BEAM_W', 'Y', [-p.steelBeamW / 2, 0, -p.steelBeamH], [p.steelBeamW / 2, totalY, 0]);
    addBeam('E_BEAM_E', 'Y', [totalX - p.steelBeamW / 2, 0, -p.steelBeamH], [totalX + p.steelBeamW / 2, totalY, 0]);
    addBeam('E_BEAM_MID', 'X', [0, totalY / 2 - p.steelBeamW / 2, -p.steelBeamH], [totalX, totalY / 2 + p.steelBeamW / 2, 0]);
    // 柱-梁、次梁-边梁支承
    for (const [cid, cx, cy] of colIds) {
      for (const bid of ['E_BEAM_S', 'E_BEAM_N', 'E_BEAM_W', 'E_BEAM_E']) {
        const b = findComp(out, bid);
        const midY = (b.bbox.min[1] + b.bbox.max[1]) / 2, midX = (b.bbox.min[0] + b.bbox.max[0]) / 2;
        if ((b.attrs.axis === 'X' && Math.abs(cy - midY) < 1 && Math.abs(cx - (cx < totalX / 2 ? 0 : totalX)) < 1) ||
            (b.attrs.axis === 'Y' && Math.abs(cx - midX) < 1 && Math.abs(cy - (cy < totalY / 2 ? 0 : totalY)) < 1)) {
          if (!out.relations.some(r => r.kind === 'support' && r.from === bid && r.to === cid)) rel(out, 'support', bid, cid, '钢梁由钢柱支承');
        }
      }
    }
    rel(out, 'support', 'E_BEAM_MID', 'E_BEAM_W', '中间次梁支承于边梁');
    rel(out, 'support', 'E_BEAM_MID', 'E_BEAM_E', '中间次梁支承于边梁');
    // 压型钢板底板 + 肋
    const deckBase = 'E_DECK_BASE';
    box(out, deckBase, 'steel_deck', 'structural', 'deck', 'composite_deck', 'E', [0, 0, 0], [totalX, totalY, p.deckT], { material: 'profiled_steel_sheet_teaching', rib_direction: 'Y', note: '压型钢板底板（薄板厚度为教学表达）' });
    const ribIds = [];
    const ribCount = Math.floor(totalX / p.deckRibSpacing);
    for (let i = 0; i < ribCount; i++) {
      const cx = (i + 0.5) * p.deckRibSpacing;
      const id = `E_DECK_RIB_${i + 1}`;
      box(out, id, 'deck_rib', 'structural', 'deck', 'composite_deck', 'E', [cx - 25, 0, p.deckT], [cx + 25, totalY, p.deckT + p.deckRibH], { direction: 'Y', rib_spacing: p.deckRibSpacing, note: '压型钢板波形肋教学简化' });
      ribIds.push(id);
      rel(out, 'assembly', id, deckBase, '波形肋与压型钢板底板一体');
    }
    for (const bid of beamIds) rel(out, 'support', deckBase, bid, '压型钢板支承于钢梁上翼缘');
    // 混凝土叠合层（叠合层底位于波峰顶面）
    const concreteId = 'E_CONCRETE';
    const concZ0 = p.deckT + p.deckRibH;
    box(out, concreteId, 'concrete_topping', 'structural', 'topping', 'composite_deck', 'E', [0, 0, concZ0], [totalX, totalY, concZ0 + p.concreteT], { material: 'concrete_teaching', thickness: p.concreteT, note: '混凝土叠合层，未做组合承载力验算' });
    rel(out, 'assembly', concreteId, deckBase, '混凝土叠合层与压型钢板组合');
    // 栓钉：焊于钢梁顶，伸入叠合层
    const studIds = [];
    for (const bid of ['E_BEAM_S', 'E_BEAM_MID', 'E_BEAM_N']) {
      const b = findComp(out, bid);
      const y = (b.bbox.min[1] + b.bbox.max[1]) / 2;
      for (let k = 0; k < p.studsPerBeam; k++) {
        const x = totalX * (k + 0.5) / p.studsPerBeam;
        const id = `E_STUD_${studIds.length + 1}`;
        box(out, id, 'shear_stud', 'structural', 'connector', 'composite_deck', 'E', [x - p.studDia / 2, y - p.studDia / 2, 0], [x + p.studDia / 2, y + p.studDia / 2, p.studH], { diameter: p.studDia, height: p.studH, beam: bid, note: '栓钉抗剪连接件教学简化，不计算承载力' });
        studIds.push(id);
        rel(out, 'support', id, bid, '栓钉焊接于钢梁顶面');
        rel(out, 'embedded_in', id, concreteId, '栓钉锚入混凝土叠合层');
      }
    }
    rel(out, 'adjacent', 'E_BEAM_S', 'E_BEAM_MID', '平行钢梁相邻');
    rel(out, 'adjacent', 'E_BEAM_MID', 'E_BEAM_N', '平行钢梁相邻');
  }

  /* ============ F 预制楼盖：空心板 + 叠合板 ============ */
  function buildF(out, p) {
    const T = p.hollowT;
    // --- Hollow core zone ---
    const hx0 = 0, hx1 = p.bayX;
    const hy0 = 0, hy1 = p.hollowCount * p.hollowWidth;
    const zZone = 'F_HOLLOW';
    out.zones.push({ id: zZone, kind: 'hollow_core', bayX: p.bayX, bayY: hy1, hollowCount: p.hollowCount, hollowWidth: p.hollowWidth, hollowT: T, voidPerPanel: p.hollowVoids });
    // 支承梁（沿 X）
    const hBeamW = 'F_HOLLOW_BEAM_W', hBeamE = 'F_HOLLOW_BEAM_E';
    box(out, hBeamW, 'support_beam', 'structural', 'beam', 'precast', zZone, [hx0 - p.supportB / 2, hy0, -p.supportH], [hx0 + p.supportB / 2, hy1, 0], { axis: 'Y', note: '预制板支承梁/墙（教学等效为梁，沿 Y 方向）' });
    box(out, hBeamE, 'support_beam', 'structural', 'beam', 'precast', zZone, [hx1 - p.supportB / 2, hy0, -p.supportH], [hx1 + p.supportB / 2, hy1, 0], { axis: 'Y', note: '预制板支承梁/墙（教学等效为梁，沿 Y 方向）' });
    const hCols = [];
    [[hx0, hy0], [hx1, hy0], [hx0, hy1], [hx1, hy1]].forEach(([cx, cy], i) => {
      const id = `F_HOLLOW_COL_${i + 1}`;
      box(out, id, 'column', 'structural', 'column', 'precast', zZone, [cx - 250, cy - 250, -p.supportH - 2600], [cx + 250, cy + 250, -p.supportH], {});
      hCols.push([id, cx, cy]);
    });
    rel(out, 'support', hBeamW, 'F_HOLLOW_COL_1', '支承梁由柱支承');
    rel(out, 'support', hBeamW, 'F_HOLLOW_COL_3', '支承梁由柱支承');
    rel(out, 'support', hBeamE, 'F_HOLLOW_COL_2', '支承梁由柱支承');
    rel(out, 'support', hBeamE, 'F_HOLLOW_COL_4', '支承梁由柱支承');
    const hSlabIds = [];
    for (let i = 0; i < p.hollowCount; i++) {
      const y0 = hy0 + i * p.hollowWidth + p.gap / 2;
      const y1 = hy0 + (i + 1) * p.hollowWidth - p.gap / 2;
      const id = `F_HOLLOW_SLAB_${i + 1}`;
      const cx = (hx0 + hx1) / 2;
      box(out, id, 'precast_hollow_slab', 'structural', 'precast_slab', 'precast', zZone, [hx0, y0, 0], [hx1, y1, T], { material: 'precast_concrete_teaching', width: y1 - y0, thickness: T, hollow_voids: p.hollowVoids, support_length: p.hollowSupportLen, span: p.bayX, note: '预应力混凝土空心板教学简化，孔洞用 void 元数据表达' });
      hSlabIds.push(id);
      // 孔洞（圆孔/椭圆孔以圆柱参数表示）沿 X 方向贯穿
      const innerW = (y1 - y0), marginY = innerW * 0.12;
      for (let v = 0; v < p.hollowVoids; v++) {
        const vy = y0 + marginY + (v + 0.5) * (innerW - 2 * marginY) / p.hollowVoids;
        const radius = Math.min((innerW - 2 * marginY) / p.hollowVoids * 0.32, T * 0.30);
        addOpening(out, { id: `F_HOLLOW_SLAB_${i + 1}_VOID_${v + 1}`, type: 'void', shape: 'cylinder', host: id, axis: 'X', center: [cx, vy, T / 2], radius, length: hx1 - hx0 - 240, note: '空心板孔洞（沿板跨 X 向贯穿）' });
      }
      rel(out, 'support', id, hBeamW, '空心板端部支承于西侧支承梁');
      rel(out, 'support', id, hBeamE, '空心板端部支承于东侧支承梁');
      if (i > 0) rel(out, 'adjacent', id, hSlabIds[i - 1], '相邻空心板板缝');
    }
    for (let i = 1; i < hSlabIds.length; i++) rel(out, 'adjacent', hSlabIds[i - 1], hSlabIds[i], '相邻空心板板缝');
    // 板缝密封（非结构）
    for (let i = 0; i < p.hollowCount - 1; i++) {
      const y = hy0 + (i + 1) * p.hollowWidth;
      const id = `F_HOLLOW_SEAL_${i + 1}`;
      box(out, id, 'joint_sealant', 'non_structural', 'joint', 'precast', zZone, [hx0, y - p.gap / 2, 0], [hx1, y + p.gap / 2, T + 5], { visual_only: true, note: '板缝密封层（非结构构造）' });
    }

    // --- Composite precast zone ---
    const cx0 = 0, cy0 = hy1 + p.supportB + 2600;
    const widthTotal = p.compositePanels * p.compositeWidth;
    const czZone = 'F_COMPOSITE';
    out.zones.push({ id: czZone, kind: 'precast_composite', bayX: p.bayX, bayY: widthTotal, panels: p.compositePanels, panelWidth: p.compositeWidth, precastT: p.precastT, toppingT: p.toppingT, jointWidth: p.jointWidth, jointCount: p.jointCount });
    // 支承梁沿 Y 在 x=0 和 x=bayX
    const cBeamW = 'F_COMP_BEAM_W', cBeamE = 'F_COMP_BEAM_E';
    box(out, cBeamW, 'support_beam', 'structural', 'beam', 'precast', czZone, [cx0 - p.supportB / 2, cy0, -p.supportH], [cx0 + p.supportB / 2, cy0 + widthTotal, 0], { axis: 'Y' });
    box(out, cBeamE, 'support_beam', 'structural', 'beam', 'precast', czZone, [p.bayX - p.supportB / 2, cy0, -p.supportH], [p.bayX + p.supportB / 2, cy0 + widthTotal, 0], { axis: 'Y' });
    [[cx0, cy0], [p.bayX, cy0], [cx0, cy0 + widthTotal], [p.bayX, cy0 + widthTotal]].forEach(([cx, cy], i) => {
      const id = `F_COMP_COL_${i + 1}`;
      box(out, id, 'column', 'structural', 'column', 'precast', czZone, [cx - 250, cy - 250, -p.supportH - 2600], [cx + 250, cy + 250, -p.supportH], {});
    });
    rel(out, 'support', cBeamW, 'F_COMP_COL_1', '支承梁由柱支承');
    rel(out, 'support', cBeamW, 'F_COMP_COL_3', '支承梁由柱支承');
    rel(out, 'support', cBeamE, 'F_COMP_COL_2', '支承梁由柱支承');
    rel(out, 'support', cBeamE, 'F_COMP_COL_4', '支承梁由柱支承');
    const panelIds = [];
    for (let j = 0; j < p.compositePanels; j++) {
      const py0 = cy0 + j * p.compositeWidth + p.jointWidth / 2;
      const py1 = cy0 + (j + 1) * p.compositeWidth - p.jointWidth / 2;
      const id = `F_COMP_PRECAST_${j + 1}`;
      box(out, id, 'precast_composite_panel', 'structural', 'precast_slab', 'precast', czZone, [cx0, py0, 0], [p.bayX, py1, p.precastT], { material: 'precast_concrete_teaching', thickness: p.precastT, width: py1 - py0, support_length: p.hollowSupportLen });
      panelIds.push(id);
      rel(out, 'support', id, cBeamW, '叠合板预制底板支承于西侧支承梁');
      rel(out, 'support', id, cBeamE, '叠合板预制底板支承于东侧支承梁');
      if (j > 0) rel(out, 'adjacent', panelIds[j - 1], id, '叠合板板缝相邻');
    }
    const jointIds = [];
    for (let j = 0; j < p.jointCount; j++) {
      const jy = cy0 + (j + 1) * p.compositeWidth;
      const id = `F_COMP_JOINT_${j + 1}`;
      box(out, id, 'joint_fill', 'structural', 'joint', 'precast', czZone, [cx0, jy - p.jointWidth / 2, 0], [p.bayX, jy + p.jointWidth / 2, p.precastT], { note: '板缝/拼缝后浇填充（与叠合层整体概念）' });
      jointIds.push(id);
    }
    const toppingId = 'F_COMP_TOPPING';
    box(out, toppingId, 'topping_layer', 'structural', 'topping', 'precast', czZone, [cx0, cy0, p.precastT], [p.bayX, cy0 + widthTotal, p.precastT + p.toppingT], { material: 'cast_in_place_topping_teaching', thickness: p.toppingT, note: '叠合层现浇混凝土（不做施工阶段验算）' });
    for (const pid of panelIds.concat(jointIds)) rel(out, 'assembly', toppingId, pid, '叠合层与预制底板/板缝整体叠合');
    for (const jid of jointIds) for (const pid of panelIds) rel(out, 'adjacent', jid, pid, '板缝与相邻预制底板拼接');
  }

  const builders = { A: buildA, B: buildB, C: buildC, D: buildD, E: buildE, F: buildF };

  function build(sceneId, variant) {
    if (!builders[sceneId]) throw new Error('未知场景: ' + sceneId);
    const out = makeCtx(sceneId, variant);
    builders[sceneId](out, out.params);
    // 规范化 ID 唯一性检查在此直接防御（详细统计由验证脚本输出）
    const ids = out.components.map(c => c.id);
    if (new Set(ids).size !== ids.length) throw new Error('构件 ID 重复 in ' + sceneId);
    const canonical = { meta: out.meta, components: out.components, relations: out.relations, openings: out.openings, zones: out.zones };
    out.hash = U.hashOf(canonical);
    out.hash_full = U.hashString(U.stableStringify(canonical, 4));
    return out;
  }

  function buildAll(variant) {
    const res = {};
    for (const s of Object.keys(builders)) res[s] = build(s, variant);
    return res;
  }

  const SCENES = ['A', 'B', 'C', 'D', 'E', 'F'];
  const SCENE_NAMES = { A: '普通梁板式楼盖', B: '单向板与双向板对比', C: '肋梁/井字梁/密肋楼盖', D: '无梁楼盖', E: '压型钢板组合楼盖', F: '预制楼盖（空心板/叠合板）' };

  const api = { build, buildAll, compute, SCENES, SCENE_NAMES };
  ARCHKB.model19 = api;
  if (isNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);