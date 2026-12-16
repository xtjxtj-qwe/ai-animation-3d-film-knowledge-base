/* Stage 25 通用模块 GEN-ROAD-01：道路生成系统（跨城市 / 地形 / 交通场景复用）。
 * 表达：道路中心线（X 向直线段）、纵坡、横坡、车道、路肩、中央分隔带、标线、路基；
 * 道路横断面宽度 = 车道总宽 + 中央分隔带 + 2×路肩 + 2×路缘带。
 * 仅几何与参数化表达；不做道路纵断面竖曲线、排水或规范验算。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;

  function validateRoadSpec(spec) {
    const errors = [];
    const req = ['lane_count', 'lane_width_mm', 'shoulder_width_mm', 'median_width_mm', 'curb_width_mm', 'x_from_mm', 'x_to_mm', 'z_from_mm', 'z_to_mm'];
    for (const k of req) if (spec[k] === undefined || spec[k] === null || !Number.isFinite(Number(spec[k]))) errors.push('road_field_invalid:' + k);
    if (errors.length) return { ok: false, errors };
    if (!(spec.lane_count >= 1) || spec.lane_count !== Math.floor(spec.lane_count)) errors.push('lane_count_invalid');
    if (!(spec.x_to_mm > spec.x_from_mm)) errors.push('x_range_invalid');
    if (!(spec.lane_width_mm > 0) || !(spec.shoulder_width_mm >= 0) || !(spec.median_width_mm >= 0) || !(spec.curb_width_mm >= 0)) errors.push('width_invalid');
    if (spec.lane_count % 2 !== 0) errors.push('lane_count_must_be_even_symmetric');
    return { ok: errors.length === 0, errors };
  }

  function roadCrossSection(spec) {
    const n = Number(spec.lane_count), lw = Number(spec.lane_width_mm);
    const sh = Number(spec.shoulder_width_mm), med = Number(spec.median_width_mm), curb = Number(spec.curb_width_mm || 0);
    const laneSpan = n * lw;
    const half = laneSpan / 2 + med / 2 + sh + curb;
    const strips = [];
    if (curb > 0) { strips.push({ kind: 'curb', index: 0, y_min_mm: -half, y_max_mm: -half + curb, width_mm: curb, center_y_mm: -half + curb / 2 }); }
    strips.push({ kind: 'shoulder', index: 0, y_min_mm: -half + curb, y_max_mm: -half + curb + sh, width_mm: sh, center_y_mm: -half + curb + sh / 2 });
    for (let i = 0; i < n; i++) {
      const y0 = -laneSpan / 2 + i * lw;
      strips.push({ kind: 'lane', index: i, y_min_mm: y0, y_max_mm: y0 + lw, width_mm: lw, center_y_mm: y0 + lw / 2 });
    }
    strips.push({ kind: 'shoulder', index: 1, y_min_mm: half - curb - sh, y_max_mm: half - curb, width_mm: sh, center_y_mm: half - curb - sh / 2 });
    if (curb > 0) { strips.push({ kind: 'curb', index: 1, y_min_mm: half - curb, y_max_mm: half, width_mm: curb, center_y_mm: half - curb / 2 }); }
    if (med > 0) strips.push({ kind: 'median', index: 0, y_min_mm: -med / 2, y_max_mm: med / 2, width_mm: med, center_y_mm: 0 });
    strips.sort((a, b) => a.y_min_mm - b.y_min_mm);
    return { total_width_mm: half * 2, lane_span_mm: laneSpan, half_width_mm: half, strips };
  }

  function markingPositions(spec, cross) {
    const n = Number(spec.lane_count), lw = Number(spec.lane_width_mm), med = Number(spec.median_width_mm);
    const laneSpan = n * lw, ys = [];
    for (let i = 1; i < n; i++) {
      if (med > 0 && i === n / 2) continue; /* 中央分隔带处不画车道分界线 */
      ys.push({ kind: 'lane_divider', y_mm: -laneSpan / 2 + i * lw });
    }
    ys.push({ kind: 'edge_line', y_mm: -(laneSpan / 2 - 250) });
    ys.push({ kind: 'edge_line', y_mm: (laneSpan / 2 - 250) });
    return ys;
  }

  function createRoad(spec) {
    const v = validateRoadSpec(spec);
    if (!v.ok) throw new Error('createRoad 参数无效: ' + v.errors.join('; '));
    const cross = roadCrossSection(spec);
    const x0 = Number(spec.x_from_mm), x1 = Number(spec.x_to_mm), z0 = Number(spec.z_from_mm), z1 = Number(spec.z_to_mm);
    const segmentCount = Math.max(1, Math.floor(Number(spec.segment_count || 2)));
    const grade = (z1 - z0) / (x1 - x0);
    const crossSlope = Number(spec.cross_slope || 0.02);
    const segments = [];
    for (let i = 0; i < segmentCount; i++) {
      const xa = x0 + (x1 - x0) * i / segmentCount, xb = x0 + (x1 - x0) * (i + 1) / segmentCount;
      const za = z0 + (z1 - z0) * i / segmentCount, zb = z0 + (z1 - z0) * (i + 1) / segmentCount;
      segments.push({ segment_index: i + 1, x_start_mm: xa, x_end_mm: xb, z_start_mm: za, z_end_mm: zb, grade: Number(((zb - za) / (xb - xa)).toFixed(8)) });
    }
    return {
      schema: 'generic-road-v1',
      road_id: spec.road_id || 'ROAD-01',
      name: spec.name || spec.road_id || 'ROAD-01',
      y_center_mm: Number(spec.y_center_mm || 0),
      lane_count: Number(spec.lane_count), lane_width_mm: Number(spec.lane_width_mm),
      shoulder_width_mm: Number(spec.shoulder_width_mm), median_width_mm: Number(spec.median_width_mm),
      curb_width_mm: Number(spec.curb_width_mm || 0),
      marking_width_mm: Number(spec.marking_width_mm || 150),
      surface_thickness_mm: Number(spec.surface_thickness_mm || 100),
      base_thickness_mm: Number(spec.base_thickness_mm || 300),
      cross_slope: crossSlope,
      grade: Number(grade.toFixed(8)),
      length_mm: Math.abs(x1 - x0),
      x_from_mm: x0, x_to_mm: x1, z_from_mm: z0, z_to_mm: z1,
      cross_section: cross,
      markings: markingPositions(spec, cross),
      segments,
      teaching_assumption: true
    };
  }

  function roadZAtX(road, x) {
    const segs = road.segments;
    for (const s of segs) {
      const a = Math.min(s.x_start_mm, s.x_end_mm), b = Math.max(s.x_start_mm, s.x_end_mm);
      if (x >= a - 1e-6 && x <= b + 1e-6) {
        const t = (x - s.x_start_mm) / (s.x_end_mm - s.x_start_mm);
        return s.z_start_mm + (s.z_end_mm - s.z_start_mm) * t;
      }
    }
    return null;
  }

  function validateRoad(road, bounds) {
    const errors = [];
    if (!road || road.schema !== 'generic-road-v1') errors.push('road_schema_invalid');
    if (!road || !Array.isArray(road.segments) || !road.segments.length) errors.push('segments_missing');
    if (!errors.length) {
      const cx = road.cross_section;
      let sum = 0;
      for (const st of cx.strips) sum += st.width_mm;
      if (Math.abs(sum - cx.total_width_mm) > 1) errors.push('cross_section_sum_mismatch');
      const lanes = cx.strips.filter(s => s.kind === 'lane');
      if (lanes.length !== road.lane_count) errors.push('lane_count_mismatch');
      if (Math.abs(road.grade - (road.segments[0].grade)) > 1e-4 && Math.abs(road.grade - road.segments[road.segments.length - 1].grade) > 1e-4) errors.push('grade_inconsistent');
      const maxGrade = bounds && bounds.road_grade ? bounds.road_grade[1] : 0.12;
      if (!(Math.abs(road.grade) <= maxGrade + 1e-9)) errors.push('grade_out_of_bounds:' + road.grade);
      if (!(road.cross_slope >= 0 && road.cross_slope <= 0.06)) errors.push('cross_slope_out_of_bounds:' + road.cross_slope);
      for (let i = 0; i < road.segments.length; i++) {
        const s = road.segments[i];
        if (!(s.x_end_mm > s.x_start_mm)) errors.push('segment_x_invalid');
        if (i > 0) {
          const p = road.segments[i - 1];
          if (Math.abs(p.x_end_mm - s.x_start_mm) > 1e-6 || Math.abs(p.z_end_mm - s.z_start_mm) > 0.5) errors.push('segment_discontinuity:' + (i + 1));
        }
      }
    }
    return { ok: errors.length === 0, errors, stats: { segments: road && road.segments ? road.segments.length : 0, total_width_mm: road && road.cross_section ? road.cross_section.total_width_mm : 0 } };
  }

  /* 将道路对象转为构件并写入 out（依赖传入的 Lib 构件库）。prefix 保证全局 ID 唯一。 */
  function buildRoad(out, Lib, road, prefix) {
    const ids = [];
    const strips = road.cross_section.strips;
    const thk = road.surface_thickness_mm;
    for (const seg of road.segments) {
      const si = String(seg.segment_index).padStart(2, '0');
      const zLine = (x) => seg.z_start_mm + (seg.z_end_mm - seg.z_start_mm) * ((x - seg.x_start_mm) / (seg.x_end_mm - seg.x_start_mm));
      const mkStrip = (st, kind, tag) => {
        const yc = road.y_center_mm + st.center_y_mm;
        const zTop = (x) => zLine(x) - road.cross_slope * Math.abs(st.center_y_mm);
        const id = `${prefix}-RD-${si}-${tag}`;
        Lib.segment(out, {
          id, type: kind, zone: out.sceneId,
          start_mm: [seg.x_start_mm, yc, zTop(seg.x_start_mm) - thk / 2], end_mm: [seg.x_end_mm, yc, zTop(seg.x_end_mm) - thk / 2],
          width_mm: st.width_mm, depth_mm: thk,
          attrs: { road_id: road.road_id, strip_kind: st.kind, lane_index: st.index, cross_slope: road.cross_slope, grade: seg.grade, width_mm: st.width_mm }
        });
        ids.push(id);
      };
      /* 路基 */
      const baseThk = road.base_thickness_mm;
      const zBaseTop = (x) => zLine(x) - thk;
      const baseId = `${prefix}-RD-${si}-BASE`;
      Lib.segment(out, {
        id: baseId, type: 'road_base', zone: out.sceneId,
        start_mm: [seg.x_start_mm, road.y_center_mm, zBaseTop(seg.x_start_mm) - baseThk / 2], end_mm: [seg.x_end_mm, road.y_center_mm, zBaseTop(seg.x_end_mm) - baseThk / 2],
        width_mm: road.cross_section.total_width_mm, depth_mm: baseThk,
        attrs: { road_id: road.road_id, strip_kind: 'base', grade: seg.grade }
      });
      ids.push(baseId);
      let laneN = 0, shoulderN = 0, medN = 0;
      for (const st of strips) {
        if (st.kind === 'lane') { laneN++; mkStrip(st, 'road_lane', `LANE-${String(laneN).padStart(2, '0')}`); }
        else if (st.kind === 'shoulder') { shoulderN++; mkStrip(st, 'road_shoulder', `SHOULDER-${String(shoulderN).padStart(2, '0')}`); }
        else if (st.kind === 'median') { medN++; mkStrip(st, 'road_median', `MEDIAN-${String(medN).padStart(2, '0')}`); }
      }
      /* 标线：位于路面顶面以上（薄层） */
      road.markings.forEach((m, mi) => {
        const yc = road.y_center_mm + m.y_mm;
        const zTop = (x) => zLine(x) - road.cross_slope * Math.abs(m.y_mm) + 6;
        const id = `${prefix}-RD-${si}-MARK-${String(mi + 1).padStart(2, '0')}`;
        Lib.segment(out, {
          id, type: 'road_marking', zone: out.sceneId,
          start_mm: [seg.x_start_mm, yc, zTop(seg.x_start_mm)], end_mm: [seg.x_end_mm, yc, zTop(seg.x_end_mm)],
          width_mm: road.marking_width_mm, depth_mm: 8,
          attrs: { road_id: road.road_id, strip_kind: m.kind, y_mm: m.y_mm }
        });
        ids.push(id);
      });
    }
    return ids;
  }

  const api = { validateRoadSpec, roadCrossSection, markingPositions, createRoad, roadZAtX, validateRoad, buildRoad };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { road_generator: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);