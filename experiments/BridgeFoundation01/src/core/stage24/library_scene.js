/* BRDG-08 桥梁主要构件三维表达——统一构件库目录场景（Stage 24）。
 * 覆盖梁类、索塔类（H/A/门形/塔柱+横梁组合）、拉索类与下部结构/支座补充构件；
 * 所有构件通过同一 component_library 接口创建，带尺寸/截面/位置/ID/分类/连接端点/材质显示/分组图层。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const B24 = (global.BRIDGEPARAMS24 = global.BRIDGEPARAMS24 || {});
  const Lib = isNode ? require('./component_library.js') : B24.library;

  function validate(p) {
    const errors = [];
    if (!Array.isArray(p.catalog_origin_mm) || p.catalog_origin_mm.length !== 3) errors.push('catalog_origin_mm 必须为 3 维坐标');
    if (!(Number(p.catalog_row_spacing_mm) >= 4000)) errors.push('catalog_row_spacing_mm 必须 >= 4000');
    if (!(Number(p.catalog_col_spacing_mm) >= 5000)) errors.push('catalog_col_spacing_mm 必须 >= 5000');
    return { ok: errors.length === 0, errors };
  }

  function build(out, p) {
    const v = validate(p);
    if (!v.ok) throw new Error('BRDG-08 构件库参数无效: ' + v.errors.join('; '));
    const prefix = out.meta.short_id || out.sceneId;
    const zone = prefix;
    const ox = Number(p.catalog_origin_mm[0]), oy = Number(p.catalog_origin_mm[1]), oz = Number(p.catalog_origin_mm[2]);
    const rowSp = Number(p.catalog_row_spacing_mm), colSp = Number(p.catalog_col_spacing_mm);
    const st = (col, row) => [ox + col * colSp, oy + row * rowSp, oz];
    const catalogIndex = [];
    const addIndex = (type, ids, station, group) => {
      catalogIndex.push({ type, ids: [].concat(ids), station_mm: station, group, layer: Lib.layerFor(type) });
    };
    const mkAttrs = (extra) => Object.assign({ catalog_specimen: true, catalog_parameters: Object.assign({}, extra) }, extra);
    const cpsX = (cx, cy, cz, halfLen) => ({ start: [cx - halfLen, cy, cz], end: [cx + halfLen, cy, cz], center: [cx, cy, cz] });
    const cpsY = (cx, cy, cz, halfLen) => ({ start: [cx, cy - halfLen, cz], end: [cx, cy + halfLen, cz], center: [cx, cy, cz] });
    const baseZ = oz;

    /* Row 0: 梁类 7 种 */
    const beamDefs = [
      { type: 'simply_supported_girder', dims: [7000, 1500, 460], cp: 'x', params: { span_mm: 7000, girder_width_mm: 1500, girder_depth_mm: 460, support_condition: 'simply_supported_teaching' } },
      { type: 'continuous_girder', dims: [7600, 1500, 560], cp: 'x', params: { total_length_mm: 7600, spans_mm: [2500, 2500, 2500], support_count: 4, girder_depth_mm: 560 } },
      { type: 'box_girder_section', dims: [7000, 2200, 1100], cp: 'x', params: { span_mm: 7000, top_width_mm: 2200, bottom_width_mm: 1300, depth_mm: 1100, section_family: 'closed_box_teaching_block' } },
      { type: 't_girder_section', dims: [7000, 1900, 980], cp: 'x', params: { span_mm: 7000, flange_width_mm: 1900, web_width_mm: 420, depth_mm: 980, section_family: 't_section_teaching_block' } },
      { type: 'cross_beam', dims: [1100, 5000, 800], cp: 'y', params: { transverse_length_mm: 5000, beam_width_mm: 1100, beam_depth_mm: 800 } },
      { type: 'diaphragm', dims: [320, 3800, 1300], cp: 'y', params: { transverse_width_mm: 3800, plate_thickness_mm: 320, diaphragm_depth_mm: 1300 } },
      { type: 'stiffening_girder', dims: [7600, 1800, 900], cp: 'x', params: { length_mm: 7600, girder_width_mm: 1800, girder_depth_mm: 900, hanger_attachment_spacing_mm: 1200 } }
    ];
    beamDefs.forEach((d, i) => {
      const [cx, cy, cz0] = st(i, 0);
      const id = `${prefix}-BEAM-${d.type.toUpperCase().replace(/_/g, '-')}`;
      const cz = cz0 + d.dims[2] / 2;
      const half = d.cp === 'y' ? d.dims[1] / 2 : d.dims[0] / 2;
      Lib.box(out, {
        id, type: d.type, zone,
        center_mm: [cx, cy, cz], size_mm: d.dims.slice(),
        connection_points: d.cp === 'y' ? cpsY(cx, cy, cz, half) : cpsX(cx, cy, cz, half),
        attrs: mkAttrs(Object.assign({
          catalog_group: 'beams', showcase_id: `BEAM-${i + 1}`, parameter_schema: ['length_mm', 'width_mm', 'depth_mm', 'position_mm', 'rotation_rad', 'connection_points'],
          note: '截面/外观为教学块体近似，未建空腔、钢筋、预应力或倒角细部'
        }, d.params))
      });
      addIndex(d.type, id, [cx, cy, cz], 'beams');
    });

    /* Row 1: 索塔类 4 种形制（逻辑装配 + 语义部件） */
    const towerDefs = [
      { type: 'h_tower', shape: 'h', baseHalf: 1500, topHalf: 1500, height: 6200 },
      { type: 'a_tower', shape: 'a', baseHalf: 1900, topHalf: 1000, height: 6200 },
      { type: 'portal_tower', shape: 'portal', baseHalf: 1500, topHalf: 1500, height: 6200 },
      { type: 'tower_column_beam_combo', shape: 'column_beam', baseHalf: 1500, topHalf: 1500, height: 6200 }
    ];
    towerDefs.forEach((d, i) => {
      const [cx, cy, cz] = st(i, 1);
      const id = `${prefix}-TOWER-CAT-${d.type.toUpperCase().replace(/_/g, '-')}`;
      const asm = Lib.buildTowerAssembly(out, {
        id, tower_shape: d.shape, zone, center_x_mm: cx, center_y_mm: cy, base_z_mm: cz, top_z_mm: cz + d.height,
        base_half_width_mm: d.baseHalf, top_half_width_mm: d.topHalf,
        leg_size_x_mm: 560, leg_size_y_mm: 620, cross_beam_thickness_x_mm: 460, cross_beam_depth_z_mm: 480,
        top_offset_mm: 160, mid_offset_mm: 1800
      });
      asm.assembly.assembly_type = d.type;
      asm.assembly.showcase_id = `TOWER-${i + 1}`;
      for (const pid of asm.parts) {
        const c = out.components.find(x => x.id === pid);
        if (c) Object.assign(c.attrs, mkAttrs({ catalog_group: 'towers', showcase_id: `TOWER-${i + 1}`, tower_type: d.type, tower_shape: d.shape, parameter_schema: ['tower_shape', 'height_mm', 'leg_size_x_mm', 'leg_size_y_mm', 'position_mm', 'connection_points'] }));
      }
      addIndex(d.type, asm.parts, [cx, cy, cz], 'towers');
    });

    /* Row 2: 拉索类 5 种 */
    {
      const [cx, cy, cz] = st(0, 2);
      const id = `${prefix}-CABLE-STAY-01`;
      Lib.segment(out, {
        id, type: 'stay_cable', zone,
        start_mm: [cx - 2800, cy - 600, cz + 3200], end_mm: [cx + 2800, cy + 600, cz + 520],
        width_mm: 160, depth_mm: 160,
        attrs: mkAttrs({ catalog_group: 'cables', showcase_id: 'CABLE-1', parameter_schema: ['diameter_mm', 'start_mm', 'end_mm', 'anchor_block_mm'], cable_role: 'stay_cable', diameter_mm: 160, anchor_start_mm: [cx - 2800, cy - 600, cz + 3200], anchor_end_mm: [cx + 2800, cy + 600, cz + 520] })
      });
      addIndex('stay_cable', id, [cx, cy, cz + 1800], 'cables');
    }
    {
      const [cx, cy, cz] = st(1, 2);
      const pts = [
        [cx - 4200, cy, cz + 650], [cx - 1400, cy, cz + 2550],
        [cx + 1400, cy, cz + 2550], [cx + 4200, cy, cz + 650]
      ];
      const ids = [];
      for (let i = 0; i < 3; i++) {
        const id = `${prefix}-CABLE-MAIN-${String(i + 1).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'main_cable_segment', zone, start_mm: pts[i], end_mm: pts[i + 1],
          width_mm: 220, depth_mm: 220,
          attrs: mkAttrs({
            catalog_group: 'cables', showcase_id: 'CABLE-2', parameter_schema: ['diameter_mm', 'segment_count', 'curve_type', 'endpoints'], cable_id: 'LIB-MAIN-CABLE-CURVE',
            span_role: 'catalog_curve', segment_index: i + 1, segment_count: 3,
            curve_type: 'catenary_schematic_catalog', diameter_mm: 220
          })
        });
        ids.push(id);
        if (i > 0) Lib.addRelation(out, 'connect', id, ids[i - 1], 'joint', '构件库主缆示意分段连续性连接');
      }
      addIndex('main_cable_segment', ids, [cx, cy, cz + 1600], 'cables');
      out._libMainCableCurveIds = ids;
    }
    {
      const [cx, cy, cz] = st(2, 2);
      const id = `${prefix}-CABLE-HANGER-01`;
      Lib.segment(out, {
        id, type: 'hanger', zone,
        start_mm: [cx, cy, cz + 3400], end_mm: [cx, cy, cz + 500], width_mm: 90, depth_mm: 90,
        attrs: mkAttrs({ catalog_group: 'cables', showcase_id: 'CABLE-3', parameter_schema: ['diameter_mm', 'top_z_mm', 'bottom_z_mm'], hanger_role: 'vertical_hanger', diameter_mm: 90, top_z_mm: cz + 3400, bottom_z_mm: cz + 500 })
      });
      addIndex('hanger', id, [cx, cy, cz + 1900], 'cables');
    }
    {
      const [cx, cy, cz] = st(3, 2);
      const id = `${prefix}-CABLE-ANCHOR-01`;
      Lib.box(out, {
        id, type: 'cable_anchor', zone,
        center_mm: [cx, cy, cz + 500], size_mm: [900, 900, 700],
        attrs: mkAttrs({ catalog_group: 'cables', showcase_id: 'CABLE-4', parameter_schema: ['block_size_mm', 'anchor_point_mm'], anchor_role: 'generic_anchor', anchor_point_mm: [cx, cy, cz + 850], block_size_mm: [900, 900, 700] })
      });
      addIndex('cable_anchor', id, [cx, cy, cz + 500], 'cables');
    }
    {
      const [cx, cy, cz] = st(4, 2);
      const id = `${prefix}-CABLE-CLAMP-01`;
      Lib.box(out, {
        id, type: 'cable_clamp', zone,
        center_mm: [cx, cy, cz + 1200], size_mm: [620, 480, 520],
        attrs: mkAttrs({ catalog_group: 'cables', showcase_id: 'CABLE-5', parameter_schema: ['clamp_size_mm', 'clamp_type'], clamp_role: 'visual_connector', clamp_type: 'hanger_clamp_schematic', connection_note: '索夹基础视觉表达，不含螺栓/预紧力建模' })
      });
      addIndex('cable_clamp', id, [cx, cy, cz + 1200], 'cables');
    }

    /* Row 3/4: 下部结构与支座补充构件 */
    const subDefs = [
      { type: 'pier_column', dims: [1200, 1200, 3600], row: 3, col: 0, params: { column_height_mm: 3600, section_mm: [1200, 1200], pier_type: 'column_pier' } },
      { type: 'pier_cap', dims: [2400, 6200, 900], row: 3, col: 1, params: { cap_length_mm: 2400, cap_width_mm: 6200, cap_depth_mm: 900 } },
      { type: 'abutment', dims: [1400, 5600, 2800], row: 3, col: 2, params: { thickness_mm: 1400, width_mm: 5600, height_mm: 2800, abutment_type: 'solid_abutment' } },
      { type: 'wing_wall', dims: [3200, 400, 2200], row: 3, col: 3, params: { length_mm: 3200, thickness_mm: 400, height_mm: 2200 } },
      { type: 'backwall', dims: [380, 5000, 1400], row: 3, col: 4, params: { thickness_mm: 380, width_mm: 5000, height_mm: 1400 } },
      { type: 'approach_road', dims: [4200, 5200, 300], row: 3, col: 5, params: { length_mm: 4200, width_mm: 5200, thickness_mm: 300 }, nonStructural: true },
      { type: 'pile_cap', dims: [3600, 3600, 1500], row: 4, col: 0, params: { cap_size_mm: [3600, 3600, 1500], pile_grid_example: [2, 2] } },
      { type: 'pile', dims: [900, 900, 3600], row: 4, col: 1, params: { diameter_mm: 900, length_mm: 3600 } },
      { type: 'spread_footing', dims: [3200, 4200, 900], row: 4, col: 2, params: { size_mm: [3200, 4200, 900], foundation_type: 'spread_footing' } },
      { type: 'bearing_elastomeric', dims: [520, 620, 120], row: 4, col: 3, params: { size_mm: [520, 620, 120], restraint_mode: 'movable', teaching_concept_only: true, mechanical_simulation: false } },
      { type: 'bearing_pot', dims: [680, 680, 120], row: 4, col: 4, params: { size_mm: [680, 680, 120], restraint_mode: 'fixed', teaching_concept_only: true, mechanical_simulation: false } },
      { type: 'bearing_spherical', dims: [700, 700, 140], row: 4, col: 5, params: { size_mm: [700, 700, 140], restraint_mode: 'movable', teaching_concept_only: true, mechanical_simulation: false } }
    ];
    subDefs.forEach((d, i) => {
      const [cx, cy, cz] = st(d.col, d.row);
      const id = `${prefix}-SUB-${d.type.toUpperCase().replace(/_/g, '-')}`;
      const isBear = d.type.indexOf('bearing_') === 0;
      const dims = d.dims.slice();
      const extra = {
        catalog_group: isBear ? 'bearings' : 'substructure',
        showcase_id: `SUB-${i + 1}`, parameter_schema: ['size_mm', 'position_mm', 'rotation_rad', 'material', 'layer'],
        teaching_note: isBear ? '支座仅教学外形与固定/活动概念标注，不代表真实力学模型' : (d.nonStructural ? '引道/路基占位，非结构' : '下部结构教学构件')
      };
      Object.assign(extra, d.params);
      if (isBear) { extra.bearing_type = d.type.replace('bearing_', '') + '_teaching_shape'; extra.teaching_concept_only = true; extra.mechanical_simulation = false; }
      Lib.box(out, {
        id, type: d.type, zone, category: d.nonStructural ? 'non_structural' : 'structural',
        center_mm: [cx, cy, cz + dims[2] / 2], size_mm: dims,
        attrs: mkAttrs(extra)
      });
      addIndex(d.type, id, [cx, cy, cz + dims[2] / 2], extra.catalog_group);
    });

    const mainCableCurveIds = out._libMainCableCurveIds || [];
    delete out._libMainCableCurveIds;

    const coveredTypes = Array.from(new Set(catalogIndex.map(c => c.type)));
    const zonesObj = {
      id: `${prefix}-ZONE-CATALOG`, kind: 'component_library_catalog', course: 'BRDG-08',
      catalog_origin_mm: [ox, oy, oz], row_spacing_mm: rowSp, col_spacing_mm: colSp,
      catalog_index: catalogIndex, covered_types: coveredTypes,
      covered_assemblies: (out.assemblies || []).map(a => ({ id: a.id, tower_shape: a.tower_shape, assembly_type: a.assembly_type, parts: a.parts.slice() })),
      main_cable_curve_showcase: { cable_id: 'LIB-MAIN-CABLE-CURVE', segment_ids: mainCableCurveIds, continuous_check_required: true },
      component_count: out.components.length,
      layers: Array.from(new Set(out.components.map(c => c.layer))),
      explode_vectors_mm: Lib.LAYER_EXPLODE,
      decomposition_order: ['catalog', 'accessory', 'bearing', 'deck', 'substructure', 'tower', 'cable', 'anchor', 'foundation'].filter(l => out.components.some(c => c.layer === l)),
      truthfulness_note: '构件库仅验证参数完整性、几何块体有效性、端点、复用与分组接口；非真实截面细部/配筋/BIM 模型。'
    };
    out.zones.push(zonesObj);
    return { catalogIndex, coveredTypes, assemblies: out.assemblies };
  }

  const api = { validate, build };
  if (B24.builders) B24.builders.component_library = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);