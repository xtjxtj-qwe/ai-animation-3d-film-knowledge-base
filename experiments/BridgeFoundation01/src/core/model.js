/* BRIDGE-FOUNDATION-01 / Stage 23 桥梁统一参数化模型（BRDG-01~04）。
 * 数据层：mm；右手系 +Z 向上；纵向 X、横向 Y、竖向 Z。
 * 纯函数、确定性（无 Date、无随机）；参数来自 config/bridge_params.js。
 * 几何范围：教学级构件与支承关系，不做承载力/规范/施工安全验证。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const P = isNode ? require('../../config/bridge_params.js') : BRIDGE;
  const Layout = isNode ? require('./layout.js') : BRIDGE.layout;
  const ArchAxis = isNode ? require('./arch_axis.js') : BRIDGE.archAxis;
  const Classifier = isNode ? require('./classifier.js') : BRIDGE.classifier;
  const TOL = U.TOL_MM;
  const SCENES = ['S', 'C', 'H', 'A', 'P'];
  const SCENE_NAMES = { S: '简支T梁桥', C: '连续箱梁桥', H: '空心板梁桥', A: '实腹式拱桥', P: '空腹式拱桥' };

  function compute(sceneId, variant, overrides) {
    const vname = variant || 'standard';
    if (!P.variants[vname]) throw new Error('未知参数变体: ' + vname);
    if (!P.scenes[sceneId]) throw new Error('未知桥梁场景: ' + sceneId);
    const sc = P.scenes[sceneId];
    const merged = Object.assign({}, P.common, sc, {
      deck_width_mm: P.variants[vname].deck_width_mm,
      lane_count: P.variants[vname].lane_count
    }, overrides || {});
    if (overrides && overrides.deck_width_mm != null) merged.deck_width_mm = Number(overrides.deck_width_mm);
    const layout = Layout.createLayout(merged);
    const params = Object.assign({}, merged, {
      layout,
      spans_mm: layout.spans_mm,
      deck_length_mm: layout.total_bridge_length_mm,
      deck_width_mm: layout.deck_width_mm,
      deck_level_mm: layout.deck_level_mm
    });
    if (merged.family === 'arch') {
      const span = layout.spans_mm[0];
      const rise = span * Number(merged.rise_ratio);
      const deckTop = layout.deck_level_mm - merged.surface_thickness_mm;
      const deckBottom = deckTop - merged.deck_thickness_mm;
      const crownCenterZ = deckBottom - merged.crown_clearance_mm - merged.arch_ring_thickness_mm / 2;
      const springingZ = crownCenterZ - rise;
      const axis = ArchAxis.generateArchAxis({ span_mm: span, rise_mm: rise, type: merged.arch_axis, samples: merged.arch_segments + 1 });
      params.arch_geometry = {
        axis_type: merged.arch_axis, span_mm: span, rise_mm: rise, rise_ratio: Number(merged.rise_ratio), rise_span_ratio: rise / span,
        crown_center_z_mm: crownCenterZ, springing_center_z_mm: springingZ,
        ring_thickness_mm: merged.arch_ring_thickness_mm, ring_width_mm: merged.arch_ring_width_mm,
        segments: merged.arch_segments, sample_points_rel: axis.points, axis_length_mm: axis.length_mm,
        parameter: axis.parameter, note: '拱轴线为几何生成结果；未做推力/内力/稳定验算'
      };
    }
    const typeMeta = P.bridgeTypes[merged.family] || P.bridgeTypes.beam;
    const componentPart = merged.family === 'arch' ? 'superstructure' : 'superstructure';
    const meta = {
      schema: P.meta.schema, schema_version: 1, stage: 23, course: merged.course,
      scene: sceneId, scene_name: sc.name, variant: vname, variant_label: P.variants[vname].label,
      bridge_type: merged.family, bridge_type_label: typeMeta.label, subtype: merged.subtype, structural_system: merged.structural_system,
      status: P.meta.status, units: P.meta.units, scene_units: P.meta.scene_units,
      coordinate_system: P.meta.coordinate_system, longitudinal_axis: 'X', transverse_axis: 'Y', vertical_axis: 'Z',
      deck_level_mm: layout.deck_level_mm, pier_stations: layout.pier_stations_mm,
      grading_ceiling: P.meta.grading_ceiling, truthfulness_level: P.meta.truthfulness_level,
      teaching_assumption: true, engineering_boundary: P.meta.engineering_boundary,
      generated_by: 'src/core/model.js', component_part_hint: componentPart
    };
    return { sceneId, variant: vname, scene: sc, params, layout, meta, overrides: overrides || null };
  }

  function makeOut(c) {
    return { meta: c.meta, sceneId: c.sceneId, variant: c.variant, params: c.params, components: [], relations: [], openings: [], zones: [] };
  }

  function box(out, id, type, category, group, zone, min, max, attrs) {
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    if (size.some(v => !(v > 0))) throw new Error('invalid box ' + id + ' ' + size.join(','));
    const c = {
      id, type, category, group: group || Classifier.classifyComponent(type), system: out.meta.bridge_type, zone: zone || out.sceneId,
      geometry_kind: 'box', bbox: { min: min.slice(), max: max.slice() }, size,
      center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2],
      z_range: [min[2], max[2]], rotation_rad: [0, 0, 0],
      attrs: Object.assign({ teaching_assumption: true, structural: category === 'structural' }, attrs || {})
    };
    out.components.push(c);
    return c;
  }

  function archBox(out, id, type, category, group, zone, center, size, ry, attrs) {
    if (size.some(v => !(v > 0))) throw new Error('invalid arch box ' + id);
    const cos = Math.cos(ry), sin = Math.sin(ry);
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * size[0] / 2, ly = sy * size[1] / 2, lz = sz * size[2] / 2;
      const wx = center[0] + lx * cos + lz * sin;
      const wy = center[1] + ly;
      const wz = center[2] - lx * sin + lz * cos;
      min = [Math.min(min[0], wx), Math.min(min[1], wy), Math.min(min[2], wz)];
      max = [Math.max(max[0], wx), Math.max(max[1], wy), Math.max(max[2], wz)];
    }
    const c = {
      id, type, category, group: group || Classifier.classifyComponent(type), system: out.meta.bridge_type, zone: zone || out.sceneId,
      geometry_kind: 'arch_segment', bbox: { min, max }, size: size.slice(), center: center.slice(),
      z_range: [min[2], max[2]], rotation_rad: [0, ry, 0],
      attrs: Object.assign({ teaching_assumption: true, structural: category === 'structural' }, attrs || {})
    };
    out.components.push(c);
    return c;
  }

  function addRel(out, type, from, to, contact, note) {
    const id = `REL-${String(out.relations.length + 1).padStart(3, '0')}`;
    out.relations.push({ id, type, from, to, contact: contact || 'surface', tolerance_mm: TOL, note: note || '' });
  }

  function addOpening(out, o) {
    out.openings.push(Object.assign({ tolerance_mm: TOL }, o));
  }

  function rampBox(out, id, type, category, group, zone, center, size, ry, attrs) {
    if (size.some(v => !(v > 0))) throw new Error('invalid ramp box ' + id);
    const cos = Math.cos(ry), sin = Math.sin(ry);
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = sx * size[0] / 2, ly = sy * size[1] / 2, lz = sz * size[2] / 2;
      const wx = center[0] + lx * cos + lz * sin;
      const wy = center[1] + ly;
      const wz = center[2] - lx * sin + lz * cos;
      min = [Math.min(min[0], wx), Math.min(min[1], wy), Math.min(min[2], wz)];
      max = [Math.max(max[0], wx), Math.max(max[1], wy), Math.max(max[2], wz)];
    }
    const c = {
      id, type, category, group: group || Classifier.classifyComponent(type), system: out.meta.bridge_type, zone: zone || out.sceneId,
      geometry_kind: 'ramp_slab', bbox: { min, max }, size: size.slice(), center: center.slice(),
      z_range: [min[2], max[2]], rotation_rad: [0, ry, 0],
      attrs: Object.assign({ teaching_assumption: true, structural: category === 'structural' }, attrs || {})
    };
    out.components.push(c);
    return c;
  }

  function addApproachRoad(out, layout, a, hb) {
    const ends = a.top_surface_ends_mm;
    const dz = ends && ends.length === 2 ? Number(ends[1].z) - Number(ends[0].z) : 0;
    if (!(Math.abs(dz) > 1e-9)) {
      return box(out, a.id, 'approach_road', 'non_structural', 'accessory', out.sceneId,
        [a.x_min, -hb, a.top_level_mm - a.thickness_mm], [a.x_max, hb, a.top_level_mm],
        { visual_only: true, material: 'road_pavement_teaching', grade_pct: layout.approach_grade_pct, note: '桥头引道占位；与桥面同高程' });
    }
    const p0 = ends[0], p1 = ends[1];
    const dx = Number(p1.x) - Number(p0.x);
    if (!(dx > 0)) throw new Error('invalid approach slope ends ' + a.id);
    const L = Math.hypot(dx, dz), thick = Number(a.thickness_mm) || 300;
    const ry = -Math.atan2(dz, dx);
    const nUpX = -dz / L, nUpZ = dx / L;
    const mx = (Number(p0.x) + Number(p1.x)) / 2, mz = (Number(p0.z) + Number(p1.z)) / 2;
    const center = [mx - nUpX * thick / 2, 0, mz - nUpZ * thick / 2];
    return rampBox(out, a.id, 'approach_road', 'non_structural', 'accessory', out.sceneId, center, [L, 2 * hb, thick], ry,
      { visual_only: true, material: 'road_pavement_teaching', grade_pct: a.grade_pct,
        connection_top_level_mm: a.connection_top_level_mm, far_top_level_mm: a.far_top_level_mm,
        top_surface_ends_mm: ends, slope_length_mm: L, grade_convention: layout.approach_grade_convention,
        note: '桥头引道占位；按配置纵坡生成坡面几何（教学几何表达，非道路纵断面设计）' });
  }

  function addSite(out, p, layout, abutmentRefs) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2;
    const river = layout.riverbed_level_mm, surfT = p.surface_thickness_mm;
    const terrainId = 'RIVERBED-TERRAIN-BASE';
    box(out, terrainId, 'riverbed_terrain', 'non_structural', 'accessory', out.sceneId,
      [-layout.approach_length_mm, -hb - 8000, river - 1000], [total + layout.approach_length_mm, hb + 8000, river],
      { visual_only: true, terrain_placeholder: true, material: 'riverbed_teaching_placeholder', note: '简化河床/地面占位，不是地质或冲刷模型' });
    for (const a of layout.approach_roads) addApproachRoad(out, layout, a, hb);
    const surfaceIds = [];
    const mkSurface = (id, type, seg) => {
      const h = seg.height;
      box(out, id, type, 'non_structural', 'accessory', out.sceneId,
        [0, seg.minY, -surfT], [total, seg.maxY, h - surfT],
        { visual_only: true, material: 'deck_surface_teaching', note: '桥面系/附属设施示意，不参与结构支承' });
      surfaceIds.push(id);
    };
    mkSurface('BARRIER-LEFT-01', 'barrier', layout.barriers[0]);
    mkSurface('SIDEWALK-LEFT-01', 'sidewalk', layout.sidewalks[0]);
    for (let i = 0; i < layout.lanes.length; i++) mkSurface(`SURFACE-LANE-${String(i + 1).padStart(2, '0')}`, 'lane', layout.lanes[i]);
    mkSurface('MEDIAN-CENTER-01', 'median', layout.median);
    mkSurface('SIDEWALK-RIGHT-02', 'sidewalk', layout.sidewalks[1]);
    mkSurface('BARRIER-RIGHT-02', 'barrier', layout.barriers[1]);
    for (const a of layout.approach_roads) {
      const abutId = a.side === 'left' ? abutmentRefs.left : abutmentRefs.right;
      if (abutId) addRel(out, 'connect', a.id, abutId, 'surface', '桥头引道与桥台空间衔接');
    }
    return { terrainId, surfaceIds };
  }

  function addAbutmentPair(out, p, layout, topZ, zone) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2, abutT = layout.abutment_thickness_mm;
    const river = layout.riverbed_level_mm, fDepth = p.foundation_depth_mm;
    const ids = { left: 'ABUTMENT-CONCRETE-LEFT-01', right: 'ABUTMENT-CONCRETE-RIGHT-02' };
    const found = { left: 'FOUNDATION-SPREAD-ABUT-LEFT-01', right: 'FOUNDATION-SPREAD-ABUT-RIGHT-02' };
    box(out, ids.left, 'abutment', 'structural', 'substructure', zone, [0, -hb, river], [abutT, hb, topZ], { material: 'reinforced_concrete_teaching', support_level: 'abutment' });
    box(out, ids.right, 'abutment', 'structural', 'substructure', zone, [total - abutT, -hb, river], [total, hb, topZ], { material: 'reinforced_concrete_teaching', support_level: 'abutment' });
    box(out, found.left, 'foundation', 'structural', 'substructure', zone, [0, -hb, river - fDepth], [abutT, hb, river], { material: 'reinforced_concrete_teaching', support_level: 'foundation' });
    box(out, found.right, 'foundation', 'structural', 'substructure', zone, [total - abutT, -hb, river - fDepth], [total, hb, river], { material: 'reinforced_concrete_teaching', support_level: 'foundation' });
    addRel(out, 'support', ids.left, found.left, 'fixed', '桥台由扩大基础支承（教学示意）');
    addRel(out, 'support', ids.right, found.right, 'fixed', '桥台由扩大基础支承（教学示意）');
    return { abutments: ids, foundations: found };
  }

  /* ===================== S 简支 T 梁桥 ===================== */
  function buildS(out, p, layout) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2, abutT = layout.abutment_thickness_mm;
    const span = layout.spans_mm[0];
    const deckTop = layout.deck_level_mm - p.surface_thickness_mm, deckBot = deckTop - p.deck_thickness_mm;
    const girderDepth = p.girder_depth_mm, flangeT = p.flange_thickness_mm, webW = p.web_width_mm, flangeW = p.flange_width_mm, bearingH = p.bearing_height_mm;
    const webBottom = deckBot - girderDepth, flangeBottom = deckBot - flangeT, bearingTop = webBottom, bearingBottom = bearingTop - bearingH, abutTop = bearingBottom;
    const abutInfo = addAbutmentPair(out, p, layout, abutTop, 'S');
    const site = addSite(out, p, layout, abutInfo.abutments);
    const deckId = 'DECK-SLAB-RC-01';
    const slab = box(out, deckId, 'deck_slab', 'structural', 'superstructure', 'S', [0, -hb, deckBot], [total, hb, deckTop], { deck_level_mm: layout.deck_level_mm, deck_thickness_mm: p.deck_thickness_mm, deck_length_mm: total, deck_width_mm: layout.deck_width_mm, span_panel_mm: span });
    addRel(out, 'support', deckId, abutInfo.abutments.left, 'surface', '桥面板端部由左桥台支承');
    addRel(out, 'support', deckId, abutInfo.abutments.right, 'surface', '桥面板端部由右桥台支承');
    const laneStart = layout.lanes[0].minY + flangeW / 2, laneEnd = layout.lanes[layout.lanes.length - 1].maxY - flangeW / 2;
    const n = p.girder_count, girderCenters = [];
    for (let i = 0; i < n; i++) girderCenters.push(laneStart + (laneEnd - laneStart) * (n === 1 ? 0.5 : i / (n - 1)));
    const webIds = [], flangeIds = [], bearingIds = [];
    for (let i = 0; i < n; i++) {
      const yc = girderCenters[i], k = String(i + 1).padStart(2, '0');
      const webId = `GIRDER-T-WEB-${k}`, flangeId = `GIRDER-T-FLANGE-${k}`;
      box(out, webId, 'girder_web', 'structural', 'superstructure', 'S', [abutT, yc - webW / 2, webBottom], [total - abutT, yc + webW / 2, flangeBottom],
        { section_family: 'T', depth_below_deck_mm: girderDepth, span_mm: span, web_width_mm: webW, axis: 'X' });
      box(out, flangeId, 'girder_flange', 'structural', 'superstructure', 'S', [abutT, yc - flangeW / 2, flangeBottom], [total - abutT, yc + flangeW / 2, deckBot],
        { section_family: 'T', flange_width_mm: flangeW, flange_thickness_mm: flangeT, axis: 'X' });
      webIds.push(webId); flangeIds.push(flangeId);
      addRel(out, 'support', flangeId, webId, 'fixed', 'T 梁翼缘与腹板组成同一 T 截面');
      addRel(out, 'support', deckId, flangeId, 'surface', '桥面板由 T 梁翼缘支承');
      for (const side of ['L', 'R']) {
        const xEnd = side === 'L' ? abutT : total - abutT;
        const bId = `BEARING-ELASTOMERIC-ABUT-${side}-${k}`;
        box(out, bId, 'bearing', 'structural', 'bearing', 'S', [xEnd - 250, yc - webW / 2 - 60, bearingBottom], [xEnd + 250, yc + webW / 2 + 60, bearingTop],
          { bearing_type: 'elastomeric_teaching', seat_level_mm: bearingBottom, supported: webId });
        bearingIds.push(bId);
        addRel(out, 'support', webId, bId, 'bearing', 'T 梁梁端通过支座传至桥台');
        addRel(out, 'support', bId, side === 'L' ? abutInfo.abutments.left : abutInfo.abutments.right, 'seat', '支座安放于桥台顶面');
      }
    }
    out.zones.push({ id: 'S-ZONE-MAIN', kind: 'bridge', span_mm: span, total_length_mm: total, deck_width_mm: layout.deck_width_mm, girder_centers_y_mm: girderCenters, support_stations_mm: layout.support_stations_mm });
    return { deckId, webIds, flangeIds, bearingIds, abutments: abutInfo.abutments, surfaceIds: site.surfaceIds, girderCenters };
  }

  /* ===================== C 连续箱梁桥 ===================== */
  function buildC(out, p, layout) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2, abutT = layout.abutment_thickness_mm;
    const x0 = abutT, x1 = total - abutT, spanSum = layout.spans_mm.reduce((a, b) => a + b, 0);
    const deckTop = layout.deck_level_mm - p.surface_thickness_mm, deckBot = deckTop - p.deck_thickness_mm;
    const boxDepth = p.box_depth_mm, topT = p.box_top_thickness_mm, bottomT = p.box_bottom_thickness_mm, webT = p.web_thickness_mm, bearingH = p.bearing_height_mm;
    const boxBottomZ = deckBot - boxDepth, boxBottomTopZ = boxBottomZ + bottomT, boxTopBottomZ = deckBot - topT;
    const bearingTop = boxBottomZ, bearingBottom = bearingTop - bearingH, supportTop = bearingBottom;
    const abutInfo = addAbutmentPair(out, p, layout, supportTop, 'C');
    const site = addSite(out, p, layout, abutInfo.abutments);
    const station = layout.pier_stations_mm[0];
    const pierCapId = 'PIER-CAP-CENTER-01', pierColId = 'PIER-COLUMN-CENTER-01', pierFoundId = 'FOUNDATION-PILE-CAP-CENTER-01';
    const capTop = supportTop, capBottom = capTop - p.pier_cap_depth_mm;
    box(out, pierCapId, 'pier_cap', 'structural', 'substructure', 'C', [station - 1300, -hb * 0.72, capBottom], [station + 1300, hb * 0.72, capTop], { material: 'reinforced_concrete_teaching', station_mm: station });
    box(out, pierColId, 'pier', 'structural', 'substructure', 'C', [station - p.pier_width_mm / 2, -hb * 0.36, layout.riverbed_level_mm], [station + p.pier_width_mm / 2, hb * 0.36, capBottom], { material: 'reinforced_concrete_teaching', station_mm: station });
    box(out, pierFoundId, 'foundation', 'structural', 'substructure', 'C', [station - 2200, -hb * 0.52, layout.riverbed_level_mm - p.foundation_depth_mm], [station + 2200, hb * 0.52, layout.riverbed_level_mm], { material: 'reinforced_concrete_teaching', support_level: 'foundation' });
    addRel(out, 'support', pierCapId, pierColId, 'fixed', '盖梁由桥墩墩身支承');
    addRel(out, 'support', pierColId, pierFoundId, 'fixed', '桥墩由承台/基础支承（教学示意）');
    const boxYmin = layout.lanes[0].minY + 450, boxYmax = layout.lanes[layout.lanes.length - 1].maxY - 450;
    const boxBottomId = 'BOX-GIRDER-BOTTOM-01', boxTopId = 'BOX-GIRDER-TOP-01';
    box(out, boxBottomId, 'box_bottom', 'structural', 'superstructure', 'C', [x0, boxYmin, boxBottomZ], [x1, boxYmax, boxBottomTopZ], { section_family: 'box', box_depth_mm: boxDepth, bottom_thickness_mm: bottomT, continuous_over_pier: true, pier_station_mm: station, span_total_mm: spanSum });
    box(out, boxTopId, 'box_top', 'structural', 'superstructure', 'C', [x0, boxYmin, boxTopBottomZ], [x1, boxYmax, deckBot], { section_family: 'box', top_thickness_mm: topT, continuous_over_pier: true, pier_station_mm: station });
    const webLines = [];
    for (let i = 0; i < p.web_lines; i++) {
      const y = boxYmin + 300 + (boxYmax - boxYmin - 600) * i / (p.web_lines - 1);
      webLines.push(y);
      const wid = `BOX-GIRDER-WEB-${String(i + 1).padStart(2, '0')}`;
      box(out, wid, 'box_web', 'structural', 'superstructure', 'C', [x0, y - webT / 2, boxBottomTopZ], [x1, y + webT / 2, boxTopBottomZ], { section_family: 'box', web_thickness_mm: webT, axis: 'X' });
      addRel(out, 'connect', wid, boxBottomId, 'fixed', '箱梁腹板与底板连接');
      addRel(out, 'connect', wid, boxTopId, 'fixed', '箱梁腹板与顶板连接');
    }
    for (const [did, dx, where] of [['DIAPHRAGM-BOX-ABUT-L-01', x0 + p.diaphragm_thickness_mm / 2, 'abutment_l'], ['DIAPHRAGM-BOX-PIER-01', station, 'pier'], ['DIAPHRAGM-BOX-ABUT-R-03', x1 - p.diaphragm_thickness_mm / 2, 'abutment_r']]) {
      box(out, did, 'diaphragm', 'structural', 'superstructure', 'C', [dx - p.diaphragm_thickness_mm / 2, boxYmin + 100, boxBottomTopZ], [dx + p.diaphragm_thickness_mm / 2, boxYmax - 100, boxTopBottomZ], { section_family: 'box', location: where, station_mm: dx });
      addRel(out, 'connect', did, boxBottomId, 'fixed', '箱梁横隔板与底板连接');
      addRel(out, 'connect', did, boxTopId, 'fixed', '箱梁横隔板与顶板连接');
    }
    const supportStations = layout.support_stations_mm;
    const bearingIds = [];
    supportStations.forEach((sx, si) => {
      const supportName = si === 0 ? 'ABUT-L' : si === supportStations.length - 1 ? 'ABUT-R' : 'PIER-C';
      const supportId = si === 0 ? abutInfo.abutments.left : si === supportStations.length - 1 ? abutInfo.abutments.right : pierCapId;
      for (let k = 0; k < 2; k++) {
        const yc = boxYmin + (boxYmax - boxYmin) * (k === 0 ? 0.25 : 0.75);
        const bId = `BEARING-POT-${supportName}-${String(k + 1).padStart(2, '0')}`;
        box(out, bId, 'bearing', 'structural', 'bearing', 'C', [sx - 300, yc - 400, bearingBottom], [sx + 300, yc + 400, bearingTop], { bearing_type: 'pot_bearing_teaching', seat_level_mm: bearingBottom, support_station_mm: sx });
        bearingIds.push(bId);
        addRel(out, 'support', boxBottomId, bId, 'bearing', '连续箱梁底板由支座支承（含中墩支座，梁体连续通过）');
        addRel(out, 'support', bId, supportId, 'seat', '支座安放于桥台/桥墩盖梁顶面');
      }
    });
    const deckId = 'DECK-SLAB-RC-CONT-01';
    box(out, deckId, 'deck_slab', 'structural', 'superstructure', 'C', [0, -hb, deckBot], [total, hb, deckTop], { deck_level_mm: layout.deck_level_mm, deck_thickness_mm: p.deck_thickness_mm, deck_length_mm: total, deck_width_mm: layout.deck_width_mm, span_panel_mm: spanSum });
    addRel(out, 'support', deckId, boxTopId, 'surface', '桥面板由连续箱梁顶板支承');
    addRel(out, 'support', deckId, abutInfo.abutments.left, 'surface', '桥面板端部由左桥台支承');
    addRel(out, 'support', deckId, abutInfo.abutments.right, 'surface', '桥面板端部由右桥台支承');
    out.zones.push({ id: 'C-ZONE-MAIN', kind: 'bridge', spans_mm: layout.spans_mm, total_length_mm: total, deck_width_mm: layout.deck_width_mm, pier_stations_mm: layout.pier_stations_mm, box_y_range_mm: [boxYmin, boxYmax], web_lines_y_mm: webLines });
    return { deckId, boxBottomId, boxTopId, webIds: out.components.filter(c => c.type === 'box_web').map(c => c.id), bearingIds, pierIds: [pierCapId, pierColId, pierFoundId], abutments: abutInfo.abutments, surfaceIds: site.surfaceIds };
  }

  /* ===================== H 空心板梁桥 ===================== */
  function buildH(out, p, layout) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2, abutT = layout.abutment_thickness_mm;
    const span = layout.spans_mm[0];
    const deckTop = layout.deck_level_mm - p.surface_thickness_mm, deckBot = deckTop - p.deck_thickness_mm;
    const slabDepth = p.hollow_slab_depth_mm, slabBottom = deckBot - slabDepth, bearingH = p.bearing_height_mm;
    const bearingTop = slabBottom, bearingBottom = bearingTop - bearingH, abutTop = bearingBottom;
    const abutInfo = addAbutmentPair(out, p, layout, abutTop, 'H');
    const site = addSite(out, p, layout, abutInfo.abutments);
    const deckId = 'DECK-SLAB-RC-HOLLOW-01';
    box(out, deckId, 'deck_slab', 'structural', 'superstructure', 'H', [0, -hb, deckBot], [total, hb, deckTop], { deck_level_mm: layout.deck_level_mm, deck_thickness_mm: p.deck_thickness_mm, deck_length_mm: total, deck_width_mm: layout.deck_width_mm, span_panel_mm: span });
    addRel(out, 'support', deckId, abutInfo.abutments.left, 'surface', '桥面板端部由左桥台支承');
    addRel(out, 'support', deckId, abutInfo.abutments.right, 'surface', '桥面板端部由右桥台支承');
    const n = p.hollow_slab_units, jw = p.wet_joint_width_mm;
    const laneMin = layout.lanes[0].minY, laneMax = layout.lanes[layout.lanes.length - 1].maxY;
    const unitW = (laneMax - laneMin - (n - 1) * jw) / n;
    const slabIds = [], bearingIds = [], jointIds = [];
    let y = laneMin;
    for (let i = 0; i < n; i++) {
      const k = String(i + 1).padStart(2, '0');
      const sid = `HOLLOW-SLAB-UNIT-${k}`;
      box(out, sid, 'hollow_slab', 'structural', 'superstructure', 'H', [abutT, y, slabBottom], [total - abutT, y + unitW, deckBot],
        { section_family: 'hollow', slab_depth_mm: slabDepth, unit_width_mm: unitW, void_count: 1, axis: 'X' });
      slabIds.push(sid);
      const vw = Math.min(p.hollow_void_width_mm, unitW - 240), vh = Math.min(p.hollow_void_height_mm, slabDepth - 180);
      const zc = (slabBottom + deckBot) / 2;
      addOpening(out, { id: `VOID-HOLLOW-${k}`, type: 'void', host: sid, shape: 'rect', min: [abutT + 400, y + unitW / 2 - vw / 2, zc - vh / 2], max: [total - abutT - 400, y + unitW / 2 + vw / 2, zc + vh / 2], through: true, axis: 'X', note: '空心板纵向孔洞示意（AABB 空洞记录；网格不挖洞）' });
      addRel(out, 'opening_in', `VOID-HOLLOW-${k}`, sid, 'void', '孔洞位于空心板单元内部');
      addRel(out, 'support', deckId, sid, 'surface', '桥面板由空心板梁支承');
      for (const side of ['L', 'R']) {
        const xEnd = side === 'L' ? abutT : total - abutT;
        const bId = `BEARING-ELASTOMERIC-ABUT-${side}-${k}`;
        box(out, bId, 'bearing', 'structural', 'bearing', 'H', [xEnd - 250, y + unitW / 2 - 220, bearingBottom], [xEnd + 250, y + unitW / 2 + 220, bearingTop], { bearing_type: 'elastomeric_teaching', seat_level_mm: bearingBottom, supported: sid });
        bearingIds.push(bId);
        addRel(out, 'support', sid, bId, 'bearing', '空心板梁端通过支座传至桥台');
        addRel(out, 'support', bId, side === 'L' ? abutInfo.abutments.left : abutInfo.abutments.right, 'seat', '支座安放于桥台顶面');
      }
      if (i < n - 1) {
        const jid = `WET-JOINT-TRANS-${k}`;
        box(out, jid, 'wet_joint', 'structural', 'superstructure', 'H', [abutT, y + unitW, slabBottom], [total - abutT, y + unitW + jw, deckBot], { joint_type: 'wet_joint_teaching', width_mm: jw, connects: [sid, `HOLLOW-SLAB-UNIT-${String(i + 2).padStart(2, '0')}`] });
        jointIds.push(jid);
        addRel(out, 'connect', jid, sid, 'joint', '湿接缝连接相邻空心板');
        y += unitW + jw;
      } else y += unitW;
    }
    for (let i = 0; i < jointIds.length; i++) addRel(out, 'connect', jointIds[i], slabIds[i + 1], 'joint', '湿接缝连接另一侧空心板');
    out.zones.push({ id: 'H-ZONE-MAIN', kind: 'bridge', span_mm: span, total_length_mm: total, deck_width_mm: layout.deck_width_mm, hollow_units: n, unit_width_mm: unitW, wet_joint_width_mm: jw, slab_ids: slabIds });
    return { deckId, slabIds, bearingIds, jointIds, abutments: abutInfo.abutments, surfaceIds: site.surfaceIds };
  }

  /* ===================== A / P 拱桥共用几何 ===================== */
  function buildArchBase(out, p, layout) {
    const total = layout.total_bridge_length_mm, hb = layout.deck_width_mm / 2, abutT = layout.abutment_thickness_mm;
    const span = layout.spans_mm[0], ag = p.arch_geometry;
    const deckTop = layout.deck_level_mm - p.surface_thickness_mm, deckBot = deckTop - p.deck_thickness_mm;
    const abutTop = deckBot;
    const abutInfo = addAbutmentPair(out, p, layout, abutTop, out.sceneId);
    const site = addSite(out, p, layout, abutInfo.abutments);
    const deckId = 'DECK-SLAB-RC-ARCH-01';
    box(out, deckId, 'deck_slab', 'structural', 'superstructure', out.sceneId, [0, -hb, deckBot], [total, hb, deckTop], { deck_level_mm: layout.deck_level_mm, deck_thickness_mm: p.deck_thickness_mm, deck_length_mm: total, deck_width_mm: layout.deck_width_mm, span_panel_mm: span });
    addRel(out, 'support', deckId, abutInfo.abutments.left, 'surface', '桥面板端部由左桥台支承');
    addRel(out, 'support', deckId, abutInfo.abutments.right, 'surface', '桥面板端部由右桥台支承');
    const ribCount = p.rib_count || 2;
    const ribSpan = Math.max(3000, layout.carriageway_width_mm * 0.52);
    const ribYs = ribCount === 2 ? [-ribSpan / 2, ribSpan / 2] : [0];
    const xStart = abutT, xEnd = total - abutT;
    const N = p.arch_segments, ringT = p.arch_ring_thickness_mm, ringW = p.arch_ring_width_mm;
    const absPoints = [];
    for (let i = 0; i <= N; i++) {
      const rel = ag.sample_points_rel[i] || ag.sample_points_rel[ag.sample_points_rel.length - 1];
      absPoints.push([xStart + span / 2 + rel[0], ag.springing_center_z_mm + rel[1]]);
    }
    function zOfX(x) {
      const t = Math.max(0, Math.min(1, (x - xStart) / span));
      const relX = -span / 2 + span * t;
      // 用已生成离散样本线性插值，保证与离散拱圈一致
      let j = Math.min(N - 1, Math.floor(t * N));
      const P0 = absPoints[j], P1 = absPoints[j + 1];
      const f = (x - P0[0]) / Math.max(1e-6, P1[0] - P0[0]);
      return P0[1] + (P1[1] - P0[1]) * f;
    }
    const ribSegments = {};
    const ribIds = [];
    ribYs.forEach((ry, ri) => {
      const rk = ri + 1, ids = [];
      for (let i = 0; i < N; i++) {
        const P0 = absPoints[i], P1 = absPoints[i + 1];
        const dx = P1[0] - P0[0], dz = P1[1] - P0[1];
        const L = Math.hypot(dx, dz);
        const rotY = -Math.atan2(dz, dx);
        const center = [(P0[0] + P1[0]) / 2, ry, (P0[1] + P1[1]) / 2];
        const id = `ARCH-RIB-${rk}-SEG-${String(i + 1).padStart(2, '0')}`;
        archBox(out, id, 'arch_rib_segment', 'structural', 'superstructure', out.sceneId, center, [L, ringW, ringT], rotY,
          { geometry_kind: 'arch_segment', rib: rk, segment: i + 1, segment_count: N, axis_type: ag.axis_type, span_mm: span, rise_mm: ag.rise_mm, rise_ratio: ag.rise_ratio, chord_length_mm: L, curve_t: (i + 0.5) / N });
        ids.push(id);
        if (i > 0) addRel(out, 'connect', id, ids[i - 1], 'joint', '拱圈相邻分段拼接（离散示意）');
      }
      const leftAbut = abutInfo.abutments.left, rightAbut = abutInfo.abutments.right;
      addRel(out, 'support', ids[0], leftAbut, 'springing', '左拱脚起拱点支承于左桥台');
      addRel(out, 'support', ids[N - 1], rightAbut, 'springing', '右拱脚起拱点支承于右桥台');
      ribSegments[ri] = ids; ribIds.push(...ids);
    });
    out.zones.push({ id: out.sceneId + '-ZONE-MAIN', kind: 'arch_bridge', span_mm: span, total_length_mm: total, deck_width_mm: layout.deck_width_mm, rise_mm: ag.rise_mm, rise_ratio: ag.rise_ratio, axis_type: ag.axis_type, springing_z_mm: ag.springing_center_z_mm, crown_center_z_mm: ag.crown_center_z_mm, rib_ys_mm: ribYs, rib_span_mm: ribSpan, arch_segment_count: N, arch_geometry: ag });
    return { deckId, abutments: abutInfo.abutments, surfaceIds: site.surfaceIds, ribSegments, ribIds, ribYs, ribSpan, absPoints, zOfX, xStart, xEnd, span, N, ringT, ringW, deckBot, deckTop, total, hb, abutT };
  }

  function buildA(out, p, layout) {
    const b = buildArchBase(out, p, layout);
    const fillIds = [];
    const slices = p.spandrel_fill_slices;
    const fillHalf = b.ribSpan / 2 + b.ringW / 2;
    for (let s = 0; s < slices; s++) {
      const xs = b.xStart + b.span * s / slices, xe = b.xStart + b.span * (s + 1) / slices;
      const zs = [b.zOfX(xs), b.zOfX((xs + xe) / 2), b.zOfX(xe)];
      const extTop = Math.max(...zs) + b.ringT / 2 / Math.cos(Math.atan(0.6));
      const bottom = Math.min(b.deckBot - 30, extTop);
      if (!(b.deckBot - bottom > 20)) continue;
      const id = `SPANDREL-FILL-${String(s + 1).padStart(2, '0')}`;
      box(out, id, 'spandrel_fill', 'structural', 'superstructure', 'A', [xs, -fillHalf, bottom], [xe, fillHalf, b.deckBot],
        { style: 'solid_spandrel', slice: s + 1, note: '实腹式拱上填充墙/腹拱简化块体（教学示意）' });
      fillIds.push(id);
      const segIdx = Math.max(0, Math.min(b.N - 1, Math.floor(((xs + xe) / 2 - b.xStart) / b.span * b.N)));
      b.ribSegments[0] && addRel(out, 'support', id, b.ribSegments[0][segIdx], 'surface', '实腹拱上填充由拱圈支承');
      b.ribSegments[1] && addRel(out, 'support', id, b.ribSegments[1][segIdx], 'surface', '实腹拱上填充由另一片拱圈支承');
      addRel(out, 'support', b.deckId, id, 'surface', '桥面板由实腹拱上填充支承');
    }
    out.zones[0].spandrel_fill_ids = fillIds;
    out.zones[0].style = 'solid_spandrel';
    return Object.assign(b, { fillIds });
  }

  function buildP(out, p, layout) {
    const b = buildArchBase(out, p, layout);
    const fractions = p.spandrel_column_fractions;
    const colIds = [], braceIds = [];
    const colCenters = [];
    fractions.forEach((f, ci) => {
      const x = b.xStart + b.span * f;
      const extTop = b.zOfX(x) + b.ringT / 2 / Math.cos(Math.atan(0.6));
      const colBottom = extTop, colTop = b.deckBot;
      if (!(colTop - colBottom > 200)) return;
      const segIdx = Math.max(0, Math.min(b.N - 1, Math.round(f * b.N - 0.5)));
      const pair = [];
      b.ribYs.forEach((ry, ri) => {
        const id = `SPANDREL-COLUMN-R${ri + 1}-${String(ci + 1).padStart(2, '0')}`;
        box(out, id, 'spandrel_column', 'structural', 'superstructure', 'P', [x - 280, ry - b.ringW * 0.32, colBottom], [x + 280, ry + b.ringW * 0.32, colTop],
          { style: 'open_spandrel', fraction: f, rib: ri + 1, height_mm: colTop - colBottom });
        colIds.push(id); pair.push(id);
        addRel(out, 'support', id, b.ribSegments[ri][segIdx], 'surface', '拱上立柱由主拱圈支承');
        addRel(out, 'support', b.deckId, id, 'surface', '桥面板由拱上立柱支承');
      });
      const bid = `TRANSVERSE-BRACE-${String(ci + 1).padStart(2, '0')}`;
      box(out, bid, 'transverse_brace', 'structural', 'superstructure', 'P', [x - 220, -b.ribSpan / 2 - 150, b.deckBot - 520], [x + 220, b.ribSpan / 2 + 150, b.deckBot - 180],
        { style: 'open_spandrel', fraction: f, note: '两片拱肋/立柱间横向联系示意' });
      braceIds.push(bid);
      addRel(out, 'connect', bid, pair[0], 'fixed', '横向联系连接左片拱肋立柱');
      addRel(out, 'connect', bid, pair[1], 'fixed', '横向联系连接右片拱肋立柱');
      colCenters.push({ fraction: f, x, pair, brace: bid, bottom: colBottom, top: colTop });
    });
    const smallIds = [];
    const nSmall = p.spandrel_arch_segments || 4;
    const groupsToArch = colCenters.length >= 4 ? [[0, 1, 'L'], [colCenters.length - 2, colCenters.length - 1, 'R']] : [];
    for (const [c0, c1, side] of groupsToArch) {
      const x0 = colCenters[c0].x, x1 = colCenters[c1].x, smallSpan = x1 - x0;
      const zSpring = b.deckBot - 1100;
      const riseSmall = Math.min(smallSpan * 0.16, 650);
      const ax = ArchAxis.generateArchAxis({ span_mm: smallSpan, rise_mm: riseSmall, type: 'circle', samples: nSmall + 1 });
      const pts = ax.points.map(q => [x0 + smallSpan / 2 + q[0], zSpring + q[1]]);
      b.ribYs.forEach((ry, ri) => {
        const ids = [];
        for (let i = 0; i < nSmall; i++) {
          const P0 = pts[i], P1 = pts[i + 1];
          const dx = P1[0] - P0[0], dz = P1[1] - P0[1], L = Math.hypot(dx, dz), rotY = -Math.atan2(dz, dx);
          const id = `SPANDREL-ARCH-${side}-R${ri + 1}-SEG-${String(i + 1).padStart(2, '0')}`;
          archBox(out, id, 'spandrel_arch_segment', 'structural', 'superstructure', 'P', [(P0[0] + P1[0]) / 2, ry, (P0[1] + P1[1]) / 2], [L, b.ringW * 0.55, Math.max(220, b.ringT * 0.32)], rotY,
            { geometry_kind: 'arch_segment', style: 'open_spandrel', side, rib: ri + 1, segment: i + 1, segment_count: nSmall, small_span_mm: smallSpan, rise_mm: riseSmall });
          ids.push(id); smallIds.push(id);
          if (i > 0) addRel(out, 'connect', id, ids[i - 1], 'joint', '腹拱分段拼接');
        }
        addRel(out, 'support', ids[0], colCenters[c0].pair[ri], 'springing', '腹拱左脚支承于拱上立柱');
        addRel(out, 'support', ids[nSmall - 1], colCenters[c1].pair[ri], 'springing', '腹拱右脚支承于拱上立柱');
      });
    }
    out.zones[0].spandrel_column_ids = colIds;
    out.zones[0].transverse_brace_ids = braceIds;
    out.zones[0].spandrel_arch_ids = smallIds;
    out.zones[0].style = 'open_spandrel';
    return Object.assign(b, { colIds, braceIds, smallIds });
  }

  function build(sceneId, variant, overrides) {
    const c = compute(sceneId, variant, overrides);
    const out = makeOut(c);
    let details;
    if (sceneId === 'S') details = buildS(out, c.params, c.layout);
    else if (sceneId === 'C') details = buildC(out, c.params, c.layout);
    else if (sceneId === 'H') details = buildH(out, c.params, c.layout);
    else if (sceneId === 'A') details = buildA(out, c.params, c.layout);
    else if (sceneId === 'P') details = buildP(out, c.params, c.layout);
    else throw new Error('未知场景: ' + sceneId);
    out.build_details = undefined;
    const payload = { schema: out.meta.schema, sceneId: out.sceneId, variant: out.variant, params: out.params, meta: out.meta, components: out.components, relations: out.relations, openings: out.openings, zones: out.zones };
    out.hash = U.hashOf(payload);
    out.hash_full = U.hashOf(Object.assign({ hash_schema: 'bridge-full-v1' }, payload));
    Object.defineProperty(out, 'details', { value: details, enumerable: false });
    return out;
  }

  const api = { SCENES, SCENE_NAMES, compute, build, buildWithOverrides: build };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.model = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
