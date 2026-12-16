/* BRDG-07 桥墩、桥台、支座与基础装配（Stage 24）。
 * 包含柱式桥墩+盖梁、实体式桥台+台帽/台身/翼墙/背墙、扩大基础、承台+参数化群桩、
 * 板式橡胶支座与盆式支座教学外形、完整梁体-支座-盖梁-墩身-承台-桩基装配。
 * 固定/活动支座仅作教学概念标注，不是真实支座力学模拟；不做地基承载力/沉降/冲刷验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const Lib = isNode ? require('./component_library.js') : B24.library;

  function effectiveParams(p) {
    const spans = (p.spans_mm || []).map(Number);
    const abutT = Number(p.abutment_thickness_mm);
    const totalSpan = spans.reduce((a, b) => a + b, 0);
    const L = totalSpan + 2 * abutT;
    const deckTop = Number(p.deck_level_mm || 0);
    const surfaceT = Number(p.surface_thickness_mm);
    const deckTopStruct = deckTop - surfaceT;
    const slabBot = deckTopStruct - Number(p.deck_thickness_mm);
    const girderBottom = slabBot - Number(p.main_girder_depth_mm);
    const bearingH = Number(p.bearing_height_mm);
    const seatTop = girderBottom - bearingH;
    const pierCapTop = seatTop;
    const pierCapBottom = pierCapTop - Number(p.pier_cap_depth_mm);
    const pileCapTop = Number(p.pile_cap_top_level_mm);
    const pileCapBottom = pileCapTop - Number(p.pile_cap_depth_mm);
    const pileTip = pileCapBottom - Number(p.pile_length_mm);
    const abutBase = Number(p.abutment_base_level_mm);
    const abutCapBottom = seatTop - Number(p.abutment_cap_depth_mm);
    const pierXs = [];
    let acc = abutT;
    for (let i = 0; i < spans.length - 1; i++) { acc += spans[i]; pierXs.push(acc); }
    return Object.assign({}, p, {
      effective_spans_mm: spans, effective_total_span_mm: totalSpan, effective_deck_length_mm: L,
      effective_deck_top_struct_mm: deckTopStruct, effective_slab_bottom_mm: slabBot,
      effective_girder_bottom_mm: girderBottom, effective_seat_top_mm: seatTop,
      effective_pier_cap_top_mm: pierCapTop, effective_pier_cap_bottom_mm: pierCapBottom,
      effective_pile_cap_top_mm: pileCapTop, effective_pile_cap_bottom_mm: pileCapBottom,
      effective_pile_tip_mm: pileTip, effective_abutment_base_mm: abutBase,
      effective_abutment_cap_bottom_mm: abutCapBottom, effective_pier_xs_mm: pierXs
    });
  }

  function validate(p) {
    const errors = [];
    const num = (v, name, min, max) => { const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) errors.push(`${name} 超出教学范围 [${min}, ${max}]: ${v}`); return n; };
    const spans = p.spans_mm || [];
    if (!Array.isArray(spans) || spans.length < 2 || spans.length > 3) errors.push('spans_mm 必须为 2~3 跨的数组（至少 1 个中间桥墩）');
    else spans.forEach((s, i) => { const n = Number(s); if (!Number.isFinite(n) || n < 6000 || n > 40000) errors.push(`spans_mm[${i}] 必须在 6000~40000 之间`); });
    const W = num(p.deck_width_mm, 'deck_width_mm', 8000, 24000);
    const abutT = num(p.abutment_thickness_mm, 'abutment_thickness_mm', 600, 4000);
    num(p.main_girder_depth_mm, 'main_girder_depth_mm', 300, 5000);
    num(p.girder_width_margin_mm, 'girder_width_margin_mm', 0, W / 2 - 1000);
    const bearings = p.bearing_height_mm; num(bearings, 'bearing_height_mm', 60, 500);
    const b1 = p.bearing_elastomeric_size_mm, b2 = p.bearing_pot_size_mm;
    if (!Array.isArray(b1) || b1.length !== 3 || b1.some(v => !(Number(v) > 0))) errors.push('bearing_elastomeric_size_mm 必须为 3 个正数');
    if (!Array.isArray(b2) || b2.length !== 3 || b2.some(v => !(Number(v) > 0))) errors.push('bearing_pot_size_mm 必须为 3 个正数');
    if (Array.isArray(b1) && b1.length === 3 && Math.abs(Number(b1[2]) - Number(bearings)) > 0.5) errors.push('板式橡胶支座高度需等于 bearing_height_mm');
    if (Array.isArray(b2) && b2.length === 3 && Math.abs(Number(b2[2]) - Number(bearings)) > 0.5) errors.push('盆式支座高度需等于 bearing_height_mm');
    num(p.pier_cap_length_mm, 'pier_cap_length_mm', 800, 10000);
    num(p.pier_cap_depth_mm, 'pier_cap_depth_mm', 300, 5000);
    num(p.pier_cap_width_ratio, 'pier_cap_width_ratio', 0.3, 1.0);
    const cc = Number(p.pier_column_count); if (!Number.isInteger(cc) || cc < 1 || cc > 3) errors.push('pier_column_count 必须为 1~3 的整数');
    num(p.pier_column_size_x_mm, 'pier_column_size_x_mm', 300, 6000);
    num(p.pier_column_size_y_mm, 'pier_column_size_y_mm', 300, 6000);
    num(p.pier_column_y_ratio, 'pier_column_y_ratio', 0.05, 0.42);
    const pileCapTop = num(p.pile_cap_top_level_mm, 'pile_cap_top_level_mm', -50000, -500);
    num(p.pile_cap_depth_mm, 'pile_cap_depth_mm', 400, 6000);
    const pd = num(p.pile_diameter_mm, 'pile_diameter_mm', 300, 2500);
    num(p.pile_length_mm, 'pile_length_mm', 1000, 40000);
    const nx = Number(p.pile_grid_x), ny = Number(p.pile_grid_y);
    if (!Number.isInteger(nx) || nx < 1 || nx > 6) errors.push('pile_grid_x 必须为 1~6 的整数');
    if (!Number.isInteger(ny) || ny < 1 || ny > 6) errors.push('pile_grid_y 必须为 1~6 的整数');
    const spx = num(p.pile_spacing_x_mm, 'pile_spacing_x_mm', 900, 6000);
    const spy = num(p.pile_spacing_y_mm, 'pile_spacing_y_mm', 900, 6000);
    if (spx < pd + 300 || spy < pd + 300) errors.push('群桩间距必须大于桩径 + 300 mm');
    num(p.pile_cap_edge_mm, 'pile_cap_edge_mm', 100, 3000);
    const seatTop = Number(p.deck_level_mm || 0) - Number(p.surface_thickness_mm) - Number(p.deck_thickness_mm) - Number(p.main_girder_depth_mm) - Number(p.bearing_height_mm);
    const pierCapBottom = seatTop - Number(p.pier_cap_depth_mm);
    const pileCapBottom = pileCapTop - Number(p.pile_cap_depth_mm);
    if (!(pierCapBottom > pileCapTop + 300)) errors.push('桥墩墩身高度不足：盖梁底必须高于承台顶至少 300 mm');
    if (!(Number(p.abutment_base_level_mm) < Number(p.abutment_base_level_mm) + 1)) errors.push('abutment_base_level_mm 无效');
    const abutBase = num(p.abutment_base_level_mm, 'abutment_base_level_mm', -50000, -500);
    const abutCapBottom = seatTop - Number(p.abutment_cap_depth_mm);
    if (!(abutBase < abutCapBottom - 300)) errors.push('桥台台身高度不足：台身底必须低于台帽底至少 300 mm');
    if (!(abutBase > pileCapTop)) errors.push('桥台扩大基础底标高需高于承台顶（教学场景避免重叠）');
    num(p.abutment_cap_depth_mm, 'abutment_cap_depth_mm', 300, 4000);
    num(p.spread_footing_depth_mm, 'spread_footing_depth_mm', 300, 5000);
    num(p.spread_footing_margin_mm, 'spread_footing_margin_mm', 100, 5000);
    num(p.wing_wall_thickness_mm, 'wing_wall_thickness_mm', 150, 1500);
    num(p.wing_wall_height_mm, 'wing_wall_height_mm', 800, 8000);
    num(p.wing_wall_length_mm, 'wing_wall_length_mm', 800, 12000);
    num(p.backwall_thickness_mm, 'backwall_thickness_mm', 150, 1500);
    num(p.backwall_height_mm, 'backwall_height_mm', 300, 5000);
    num(p.approach_length_mm, 'approach_length_mm', 1000, 15000);
    num(p.approach_thickness_mm, 'approach_thickness_mm', 100, 2000);
    num(p.ground_stratum_thickness_mm, 'ground_stratum_thickness_mm', 200, 8000);
    if (!Number.isFinite(abutT) || !Array.isArray(b1) || !Array.isArray(b2)) return { ok: false, errors };
    /* 支座与学生检查：支承面宽度足够 */
    const capYWidth = W * Number(p.pier_cap_width_ratio);
    const bearingY = W * 0.30;
    const bW = Math.max(Number(b1[1] || 0), Number(b2[1] || 0));
    if (!(bearingY + bW / 2 <= capYWidth / 2 + 0.5)) errors.push('支座横向位置超出盖梁/台帽宽度');
    return { ok: errors.length === 0, errors };
  }

  function build(out, pRaw) {
    const p = effectiveParams(pRaw);
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-07 下部结构参数无效: ' + v.errors.join('; '));
    const W = Number(p.deck_width_mm), spans = p.effective_spans_mm, L = p.effective_deck_length_mm;
    const deckTop = Number(p.deck_level_mm || 0), surfaceT = Number(p.surface_thickness_mm);
    const deckTopStruct = p.effective_deck_top_struct_mm, slabBot = p.effective_slab_bottom_mm;
    const girderBottom = p.effective_girder_bottom_mm, seatTop = p.effective_seat_top_mm;
    const pierCapTop = p.effective_pier_cap_top_mm, pierCapBottom = p.effective_pier_cap_bottom_mm;
    const pileCapTop = p.effective_pile_cap_top_mm, pileCapBottom = p.effective_pile_cap_bottom_mm;
    const pileTip = p.effective_pile_tip_mm;
    const abutBase = p.effective_abutment_base_mm, abutCapBottom = p.effective_abutment_cap_bottom_mm;
    const pierXs = p.effective_pier_xs_mm;
    const abutT = Number(p.abutment_thickness_mm);
    const margin = Number(p.girder_width_margin_mm);
    const bearingH = Number(p.bearing_height_mm);
    const bearingY = W * 0.30;
    const prefix = out.meta.short_id || out.sceneId;
    const zone = prefix;

    /* 主梁、桥面板、桥面铺装、护栏 */
    const girderId = `${prefix}-MAIN-GIRDER-01`;
    Lib.box(out, {
      id: girderId, type: 'continuous_girder', zone,
      min_mm: [0, -W / 2 + margin, girderBottom], max_mm: [L, W / 2 - margin, slabBot],
      attrs: {
        section_family: 'box_girder_teaching', longitudinal_role: 'continuous_main_girder',
        spans_mm: spans.slice(), deck_length_mm: L, deck_width_mm: W, depth_mm: slabBot - girderBottom,
        support_stations_x_mm: [abutT / 2, ...pierXs, L - abutT / 2]
      }
    });
    const slabId = `${prefix}-DECK-SLAB-01`;
    Lib.box(out, {
      id: slabId, type: 'deck_slab', zone,
      min_mm: [0, -W / 2, slabBot], max_mm: [L, W / 2, deckTopStruct],
      attrs: { role: 'deck_slab', thickness_mm: deckTopStruct - slabBot, deck_length_mm: L, deck_width_mm: W }
    });
    Lib.addRelation(out, 'support', slabId, girderId, 'surface', '桥面板由主梁支承');
    const sw = Number(p.sidewalk_width_mm), barrierW = Number(p.barrier_width_mm), barrierH = Number(p.barrier_height_mm);
    Lib.box(out, {
      id: `${prefix}-LANE-SURFACE-01`, type: 'lane', category: 'non_structural', zone,
      min_mm: [0, -W / 2 + sw, deckTopStruct], max_mm: [L, W / 2 - sw, deckTop],
      attrs: { visual_only: true, note: '桥面铺装占位，非结构' }
    });
    for (const s of [-1, 1]) {
      Lib.box(out, {
        id: `${prefix}-BARRIER-${s < 0 ? 'LEFT-01' : 'RIGHT-02'}`, type: 'barrier', category: 'non_structural', zone,
        min_mm: [0, s < 0 ? -W / 2 : W / 2 - barrierW, deckTopStruct],
        max_mm: [L, s < 0 ? -W / 2 + barrierW : W / 2, deckTopStruct + barrierH],
        attrs: { visual_only: true, note: '护栏非结构占位' }
      });
    }

    const bearingIds = [], fixedBearingIds = [], movableBearingIds = [];
    const bearingElastomeric = p.bearing_elastomeric_size_mm.map(Number);
    const bearingPot = p.bearing_pot_size_mm.map(Number);

    function addBearing(id, type, x, y, size, restraint, seatId, note) {
      const bk = { id, type, zone, category: 'structural', layer: 'bearing' };
      Lib.box(out, Object.assign(bk, {
        center_mm: [x, y, seatTop + bearingH / 2], size_mm: [size[0], size[1], size[2]],
        attrs: {
          bearing_type: type === 'bearing_elastomeric' ? 'elastomeric_laminate_teaching' : 'pot_bearing_teaching',
          restraint_mode: restraint, teaching_concept_only: true, mechanical_simulation: false,
          seat_id: seatId, supports_element_id: girderId,
          bearing_top_z_mm: seatTop + bearingH, bearing_bottom_z_mm: seatTop,
          note: note || '支座仅验证外观/位置/接触关系，不代表真实约束刚度、转角、位移或承载力'
        }
      }));
      bearingIds.push(id);
      if (restraint === 'fixed') fixedBearingIds.push(id); else movableBearingIds.push(id);
      Lib.addRelation(out, 'support', girderId, id, 'bearing', '主梁由支座支承');
      Lib.addRelation(out, 'support', id, seatId, 'seat', '支座安放于盖梁/台帽支承面');
      return id;
    }

    function addPilesAndCap(pierId, pierX, capYSize, colOuterY, columnIds) {
      const capId = `${pierId}-PILE-CAP`;
      const nx = Number(p.pile_grid_x), ny = Number(p.pile_grid_y);
      const spx = Number(p.pile_spacing_x_mm), spy = Number(p.pile_spacing_y_mm);
      const pd = Number(p.pile_diameter_mm), edge = Number(p.pile_cap_edge_mm);
      const gridSizeX = (nx - 1) * spx + pd + 2 * edge;
      const gridSizeY = (ny - 1) * spy + pd + 2 * edge;
      const capSizeX = Math.max(gridSizeX, Number(p.pier_column_size_x_mm) + 2 * edge);
      const capSizeY = Math.max(gridSizeY, 2 * colOuterY + 2 * edge);
      Lib.box(out, {
        id: capId, type: 'pile_cap', zone,
        min_mm: [pierX - capSizeX / 2, -capSizeY / 2, pileCapBottom], max_mm: [pierX + capSizeX / 2, capSizeY / 2, pileCapTop],
        attrs: {
          pier_id: pierId, pile_grid: [nx, ny], pile_count: nx * ny, pile_spacing_x_mm: spx, pile_spacing_y_mm: spy,
          cap_size_x_mm: capSizeX, cap_size_y_mm: capSizeY, grid_size_x_mm: gridSizeX, grid_size_y_mm: gridSizeY,
          cap_top_z_mm: pileCapTop, cap_bottom_z_mm: pileCapBottom
        }
      });
      const pileIds = [], pilePositions = [];
      let pn = 0;
      for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
        const px = pierX + (ix - (nx - 1) / 2) * spx, py = (iy - (ny - 1) / 2) * spy;
        pn++;
        const pid = `${pierId}-PILE-${String(pn).padStart(2, '0')}`;
        Lib.box(out, {
          id: pid, type: 'pile', zone,
          min_mm: [px - pd / 2, py - pd / 2, pileTip], max_mm: [px + pd / 2, py + pd / 2, pileCapBottom],
          attrs: {
            pier_id: pierId, pile_index: pn, pile_grid_index: [ix, iy], pile_grid: [nx, ny],
            pile_diameter_mm: pd, pile_length_mm: Number(p.pile_length_mm), spacing_x_mm: spx, spacing_y_mm: spy
          }
        });
        pileIds.push(pid); pilePositions.push([px, py]);
        Lib.addRelation(out, 'support', capId, pid, 'fixed', '承台由群桩支承（教学示意）');
      }
      const groundId = `${pierId}-GROUND-STRATUM`;
      const strThick = Number(p.ground_stratum_thickness_mm);
      Lib.box(out, {
        id: groundId, type: 'ground_stratum', category: 'non_structural', zone,
        min_mm: [pierX - capSizeX / 2 - 1200, -capSizeY / 2 - 1200, pileTip - strThick],
        max_mm: [pierX + capSizeX / 2 + 1200, capSizeY / 2 + 1200, pileTip],
        attrs: { visual_only: true, note: '持力层占位，非结构、非地质/承载力模型' }
      });
      for (const pid of pileIds) Lib.addRelation(out, 'connect', pid, groundId, 'stratum_interface', '桩端与地层占位交界示意（非承载力验算）');
      for (const cid of columnIds) {
        Lib.addRelation(out, 'support', cid, capId, 'surface', '墩柱由承台支承');
      }
      return { capId, pileIds, pilePositions, groundId, capSize: [capSizeX, capSizeY] };
    }

    /* 中间桥墩：柱式桥墩 + 盖梁 + 承台 + 群桩 + 盆式支座 */
    const pierInfo = [];
    pierXs.forEach((px, pi) => {
      const pTag = String(pi + 1).padStart(2, '0');
      const pierId = `${prefix}-PIER-${pTag}`;
      const capId = `${pierId}-CAP`;
      const capLength = Number(p.pier_cap_length_mm), capDepth = Number(p.pier_cap_depth_mm);
      const capWidth = W * Number(p.pier_cap_width_ratio);
      Lib.box(out, {
        id: capId, type: 'pier_cap', zone,
        min_mm: [px - capLength / 2, -capWidth / 2, pierCapBottom], max_mm: [px + capLength / 2, capWidth / 2, pierCapTop],
        attrs: {
          pier_id: pierId, cap_length_mm: capLength, cap_width_mm: capWidth, cap_depth_mm: capDepth,
          cap_top_z_mm: pierCapTop, cap_bottom_z_mm: pierCapBottom, pier_type: 'column_pier_with_cap_beam'
        }
      });
      const cc = Number(p.pier_column_count), colSX = Number(p.pier_column_size_x_mm), colSY = Number(p.pier_column_size_y_mm);
      const yRatio = Number(p.pier_column_y_ratio);
      const yOffsets = cc === 1 ? [0] : cc === 2 ? [-W * yRatio, W * yRatio] : [-W * yRatio, 0, W * yRatio];
      const colOuterY = Math.max(...yOffsets.map(y => Math.abs(y))) + colSY / 2;
      const columnIds = [], columnPositions = [];
      yOffsets.forEach((y, ci) => {
        const cid = `${pierId}-COLUMN-${String(ci + 1).padStart(2, '0')}`;
        Lib.box(out, {
          id: cid, type: 'pier_column', zone,
          min_mm: [px - colSX / 2, y - colSY / 2, pileCapTop], max_mm: [px + colSX / 2, y + colSY / 2, pierCapBottom],
          attrs: {
            pier_id: pierId, column_index: ci + 1, column_count: cc,
            pier_type: 'column_pier', column_size_x_mm: colSX, column_size_y_mm: colSY,
            column_y_mm: y, column_base_z_mm: pileCapTop, column_top_z_mm: pierCapBottom
          }
        });
        columnIds.push(cid); columnPositions.push([px, y]);
        Lib.addRelation(out, 'support', capId, cid, 'surface', '盖梁由柱式桥墩墩身支承');
      });
      const pileInfo = addPilesAndCap(pierId, px, capWidth, colOuterY, columnIds);
      const thisBearings = [];
      for (const s of [-1, 1]) {
        const bid = `${pierId}-BEARING-${s < 0 ? 'L' : 'R'}`;
        addBearing(bid, 'bearing_pot', px, s * bearingY, bearingPot, 'movable', capId, '盆式支座教学模型； movable 仅概念标注');
        thisBearings.push(bid);
      }
      pierInfo.push({
        pier_id: pierId, x_mm: px, cap_id: capId, column_ids: columnIds, column_positions_mm: columnPositions,
        pile_cap_id: pileInfo.capId, pile_ids: pileInfo.pileIds, pile_positions_mm: pileInfo.pilePositions,
        pile_cap_size_mm: pileInfo.capSize, bearing_ids: thisBearings, ground_stratum_id: pileInfo.groundId
      });
      void zone;
    });

    /* 桥台：台身/台帽/背墙/翼墙/扩大基础/引道 + 板式橡胶支座 */
    const abutmentInfo = [];
    for (const side of ['LEFT', 'RIGHT']) {
      const isLeft = side === 'LEFT';
      const bodyId = `${prefix}-ABUT-${side}-BODY`;
      const capId = `${prefix}-ABUT-${side}-CAP`;
      const backId = `${prefix}-ABUT-${side}-BACKWALL`;
      const footId = `${prefix}-ABUT-${side}-FOOTING`;
      const approachId = `${prefix}-APPROACH-${side}-01`;
      const abutX0 = isLeft ? 0 : L - abutT;
      const abutX1 = isLeft ? abutT : L;
      const abutCx = (abutX0 + abutX1) / 2;
      const backT = Number(p.backwall_thickness_mm);
      const backX0 = isLeft ? -backT : L, backX1 = isLeft ? 0 : L + backT;
      const footMargin = Number(p.spread_footing_margin_mm), footDepth = Number(p.spread_footing_depth_mm);
      Lib.box(out, {
        id: bodyId, type: 'abutment', zone,
        min_mm: [abutX0, -W / 2, abutBase], max_mm: [abutX1, W / 2, abutCapBottom],
        attrs: {
          abutment_side: side, abutment_type: 'solid_abutment', body_height_mm: abutCapBottom - abutBase,
          body_base_z_mm: abutBase, body_top_z_mm: abutCapBottom
        }
      });
      Lib.box(out, {
        id: capId, type: 'pier_cap', zone,
        min_mm: [abutX0, -W / 2, abutCapBottom], max_mm: [abutX1, W / 2, seatTop],
        attrs: {
          abutment_side: side, role: 'abutment_cap', cap_depth_mm: seatTop - abutCapBottom,
          cap_top_z_mm: seatTop, cap_bottom_z_mm: abutCapBottom
        }
      });
      Lib.box(out, {
        id: backId, type: 'backwall', zone,
        min_mm: [backX0, -W / 2, abutCapBottom], max_mm: [backX1, W / 2, deckTop],
        attrs: {
          abutment_side: side, wall_role: 'backwall', thickness_mm: backT,
          height_mm: deckTop - abutCapBottom, note: '背墙位于桥台后缘，与引道/路堤衔接'
        }
      });
      Lib.box(out, {
        id: footId, type: 'spread_footing', zone,
        min_mm: [abutX0 - footMargin, -W / 2 - footMargin, abutBase - footDepth],
        max_mm: [abutX1 + footMargin, W / 2 + footMargin, abutBase],
        attrs: {
          abutment_side: side, foundation_type: 'spread_footing_teaching',
          size_x_mm: abutT + 2 * footMargin, size_y_mm: W + 2 * footMargin, depth_mm: footDepth,
          note: '扩大基础仅验证几何与层级，未验算地基承载力/沉降'
        }
      });
      Lib.addRelation(out, 'support', capId, bodyId, 'surface', '台帽由桥台台身支承');
      Lib.addRelation(out, 'support', bodyId, footId, 'surface', '桥台台身由扩大基础支承');
      Lib.addRelation(out, 'connect', backId, bodyId, 'fixed', '背墙与桥台台身连接');
      const approachX0 = isLeft ? -backT - Number(p.approach_length_mm) : L + backT;
      const approachX1 = isLeft ? -backT : L + backT + Number(p.approach_length_mm);
      Lib.box(out, {
        id: approachId, type: 'approach_road', category: 'non_structural', zone,
        min_mm: [approachX0, -W / 2, deckTop - Number(p.approach_thickness_mm)],
        max_mm: [approachX1, W / 2, deckTop],
        attrs: {
          visual_only: true, abutment_side: side, approach_length_mm: Number(p.approach_length_mm),
          interface_x_mm: isLeft ? -backT : L + backT, note: '桥头引道/路基占位，非结构'
        }
      });
      Lib.addRelation(out, 'connect', approachId, backId, 'approach_interface', '引道与桥台背墙衔接');
      const wingIds = [];
      const wingT = Number(p.wing_wall_thickness_mm), wingL = Number(p.wing_wall_length_mm);
      const wingH = Number(p.wing_wall_height_mm);
      for (const s of [-1, 1]) {
        const wid = `${prefix}-ABUT-${side}-WING-${s < 0 ? 'L' : 'R'}`;
        const wx0 = isLeft ? -backT - wingL : L + backT;
        const wx1 = isLeft ? -backT : L + backT + wingL;
        const yc = s * (W / 2 + wingT / 2);
        Lib.box(out, {
          id: wid, type: 'wing_wall', zone,
          min_mm: [wx0, yc - wingT / 2, deckTop - wingH], max_mm: [wx1, yc + wingT / 2, deckTop],
          attrs: {
            abutment_side: side, wing_side: s < 0 ? 'L' : 'R', thickness_mm: wingT,
            length_mm: wingL, height_mm: wingH, note: '翼墙沿引道边缘布置，与台身/背墙连接'
          }
        });
        Lib.addRelation(out, 'connect', wid, backId, 'fixed', '翼墙与桥台背墙连接');
        wingIds.push(wid);
      }
      for (const s of [-1, 1]) {
        const bid = `${prefix}-ABUT-${side}-BEARING-${s < 0 ? 'L' : 'R'}`;
        const restraint = isLeft ? 'fixed' : 'movable';
        addBearing(bid, 'bearing_elastomeric', abutCx, s * bearingY, bearingElastomeric, restraint, capId,
          `板式橡胶支座教学外形；${restraint} 仅作固定/活动概念标注`);
      }
      abutmentInfo.push({
        side, body_id: bodyId, cap_id: capId, backwall_id: backId, footing_id: footId,
        wing_wall_ids: wingIds, approach_id: approachId, x_range_mm: [abutX0, abutX1],
        approach_x_range_mm: [approachX0, approachX1], bearing_ids: bearingIds.filter(id => id.includes(`ABUT-${side}-BEARING`))
      });
    }

    const zonesObj = {
      id: `${prefix}-ZONE-MAIN`, kind: 'beam_bridge_substructure_assembly', course: 'BRDG-07',
      deck_length_mm: L, deck_width_mm: W, deck_level_mm: deckTop, deck_soffit_level_mm: deckTopStruct,
      spans_mm: spans.slice(), pier_count: pierXs.length, pier_x_mm: pierXs, abutment_thickness_mm: abutT,
      girder_id: girderId, deck_slab_id: slabId,
      girder_bottom_z_mm: girderBottom, seat_top_z_mm: seatTop, pier_cap_top_z_mm: pierCapTop,
      pier_cap_bottom_z_mm: pierCapBottom, abutment_base_z_mm: abutBase,
      pile_cap_top_z_mm: pileCapTop, pile_cap_bottom_z_mm: pileCapBottom, pile_tip_z_mm: pileTip,
      bearings: { total: bearingIds.length, ids: bearingIds, elastomeric_ids: bearingIds.filter(i => i.includes('ABUT')), pot_ids: bearingIds.filter(i => i.includes('PIER')), fixed_ids: fixedBearingIds, movable_ids: movableBearingIds, models: ['bearing_elastomeric', 'bearing_pot'], teaching_note: '固定/活动仅概念标注，不是真实支座力学模拟' },
      pier_info: pierInfo, abutment_info: abutmentInfo,
      pile_group_summary: pierInfo.map(pi => ({ pier_id: pi.pier_id, count: pi.pile_ids.length, grid: [Number(p.pile_grid_x), Number(p.pile_grid_y)], spacing_x_mm: Number(p.pile_spacing_x_mm), spacing_y_mm: Number(p.pile_spacing_y_mm) })),
      layers: ['deck', 'substructure', 'bearing', 'foundation', 'accessory'],
      explode_vectors_mm: Lib.LAYER_EXPLODE,
      decomposition_order: ['accessory', 'deck', 'bearing', 'substructure', 'foundation'],
      truthfulness_note: '连接层级与几何位置已验证；不代表支座力学、地基承载力、沉降、冲刷或抗震性能。'
    };
    out.zones.push(zonesObj);
    return { girderId, slabId, pierInfo, abutmentInfo, bearingIds };
  }

  const api = { validate, build, effectiveParams };
  if (B24.builders) B24.builders.substructure = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);