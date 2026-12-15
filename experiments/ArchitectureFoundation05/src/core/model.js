/* ArchitectureFoundation05 / ARCH-17 unified procedural model.
 *
 * 一个生成器覆盖五类综合验证场景 + 基础类型对比：
 *   A 多层框架 + 独立基础      B 剪力墙 + 筏板基础      C 桩基础 + 多桩承台
 *   D 地层剖面 + 基坑 + 地下基础  TYPES 浅基础与桩基础对比
 *
 * 复用（不复制实现）：
 *   units / TOL / stableStringify / hashOf ← ArchitectureFoundation01/src/core/units.js
 *   对象 schema {id,type,group,system,role,bbox,size,center,z_range,volume_mm3,attrs}
 *   关系 schema {id,kind,from,to,tolerance_mm,note}
 *
 * 内核为 AABB 教学模型：不是 CSG/BIM/工程量模型，不含承载力、沉降、抗浮或规范计算。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const P = ARCHKB.foundationParams || require('../../config/foundation.js');
  const TOL = units.TOL_MM;

  const r2 = v => Math.round(v * 100) / 100;

  function mk(id, type, role, x0, x1, y0, y1, z0, z1, attrs) {
    if (!(x1 >= x0 && y1 >= y0 && z1 >= z0)) throw new Error(`非法尺寸 ${id}: ${[x0, x1, y0, y1, z0, z1]}`);
    const a = Object.assign({ teaching_assumption: true }, attrs || {});
    const bbox = { min: [x0, y0, z0], max: [x1, y1, z1] };
    const size = [x1 - x0, y1 - y0, z1 - z0];
    return {
      id, type, role, group: a.group || 'structure', system: a.system || 'A', bbox, size,
      center: [r2((x0 + x1) / 2), r2((y0 + y1) / 2), r2((z0 + z1) / 2)],
      z_range: [z0, z1], volume_mm3: size[0] * size[1] * size[2], attrs: a
    };
  }

  function fullHashPayload(m) {
    return {
      schema: 'arch17-full-v1',
      scenario: m.scenario,
      geometry: m.components.map(c => ({ i: c.id, t: c.type, g: c.group, b: c.bbox, s: c.size, a: c.attrs })),
      relations: m.relations.map(r => ({ i: r.id, k: r.kind, f: r.from, t: r.to })),
      soil: m.soil,
      spaces: m.spaces,
      timeline: { fps: P.timeline.fps, frames: P.timeline.frames, chapters: P.timeline.chapters }
    };
  }
  const hashGeometryOf = m => units.hashOf(m.components.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })));
  const hashFullOf = m => units.hashOf(fullHashPayload(m));

  const isType = (m, t) => m.components.filter(c => c.type === t);
  const oneByType = (m, t) => isType(m, t)[0];

  function build(rawOverride) {
    const override = rawOverride || {};
    const scenario = ['A', 'B', 'C', 'D', 'TYPES'].includes(override.scenario) ? override.scenario : 'A';
    const comps = [], relations = [], spaces = [];
    const dirty = { rebar: 0 };
    const push = c => { comps.push(c); return c; };
    const rel = (kind, from, to, note, extra) => {
      const id = `REL-${relations.length + 1}`;
      relations.push(Object.assign({ id, kind, from, to, tolerance_mm: TOL, note: note || '' }, extra || {}));
    };
    const add = (id, type, role, x0, x1, y0, y1, z0, z1, attrs) => {
      const system = scenario === 'TYPES' ? 'TYPES' : scenario;
      const a = Object.assign({ system, scenario }, attrs || {});
      if (['rebar', 'column_dowel', 'pile_dowel'].includes(type)) a.group = 'reinforcement';
      else if (['soil_layer', 'groundwater'].includes(type)) a.group = 'geology';
      else if (['soil_excavation', 'soil_backfill', 'formwork', 'setting_out', 'pit_boundary'].includes(type)) a.group = 'construction';
      else a.group = 'structure';
      if (type === 'rebar' && a.rebar_order == null) { a.rebar_order = null; dirty.rebar++; }
      return push(mk(id, type, role, x0, x1, y0, y1, z0, z1, a));
    };

    /* ---------- 公共构造器：垫层 / 模板 / 钢筋 / 土层 ---------- */
    function addCushion(id, x0, x1, y0, y1, topZ, hostId, note) {
      const ov = P.cushion_overhang_mm, t = P.cushion_mm;
      const c = add(id, 'foundation_cushion', 'cushion', x0 - ov, x1 + ov, y0 - ov, y1 + ov, topZ - t, topZ,
        { host: hostId, thickness_mm: t, overhang_mm: ov, note: note || '混凝土垫层教学示意' });
      rel('foundation_on_cushion', hostId, c.id, '基础底面与垫层顶面接触');
      return c;
    }

    function addFormwork(host, prefix) {
      const g = P.formwork_gap_mm, t = P.formwork_thickness_mm;
      const b = host.bbox;
      const panels = [
        ['W', b.min[0] - g - t, b.min[0] - g, b.min[1], b.max[1]],
        ['E', b.max[0] + g, b.max[0] + g + t, b.min[1], b.max[1]],
        ['S', b.min[0], b.max[0], b.min[1] - g - t, b.min[1] - g],
        ['N', b.min[0], b.max[0], b.max[1] + g, b.max[1] + g + t]
      ];
      const out = [];
      for (const [side, x0, x1, y0, y1] of panels) {
        const f = add(`${prefix}-FW-${side}`, 'formwork', 'formwork', x0, x1, y0, y1, b.min[2], b.max[2],
          { host: host.id, side, thickness_mm: t, gap_mm: g, note: '模板仅表达基础侧模示意，不含支撑体系' });
        rel('formwork_surrounds', f.id, host.id, '模板位于混凝土外侧并留安装间隙');
        out.push(f);
      }
      return out;
    }

    function addRebarMesh(host, prefix, x0, x1, y0, y1, zCenter, groupName) {
      const rb = P.rebar_sample, cover = P.cover_mm, bt = rb.bar_visual_thickness_mm;
      const Lx = x1 - x0, Ly = y1 - y0;
      const nx = Math.max(rb.min_bars_per_dir, Math.min(rb.max_bars_per_dir, Math.round(Ly / rb.footing_spacing_mm)));
      const ny = Math.max(rb.min_bars_per_dir, Math.min(rb.max_bars_per_dir, Math.round(Lx / rb.footing_spacing_mm)));
      const out = [];
      for (let i = 0; i < nx; i++) {
        const yc = y0 + cover + bt / 2 + (i / Math.max(1, nx - 1)) * Math.max(0, Ly - 2 * cover - bt);
        const c = add(`${prefix}-RB-${groupName}-X-${i + 1}`, 'rebar', 'bottom/top mesh', x0 + cover, x1 - cover,
          yc - bt / 2, yc + bt / 2, zCenter - bt / 2, zCenter + bt / 2,
          { host: host.id, rebar_group: groupName, direction: 'x', sample_index: i, cover_mm: cover,
            bar_diameter_nominal_mm: rb.footing_diameter_mm, spacing_m: null,
            sampled: true, note: '抽样钢筋示意，非翻样；视觉加粗到 60mm 以便识读' });
        rel('rebar_in', c.id, host.id, '钢筋位于混凝土保护层内');
        out.push(c);
      }
      for (let i = 0; i < ny; i++) {
        const xc = x0 + cover + bt / 2 + (i / Math.max(1, ny - 1)) * Math.max(0, Lx - 2 * cover - bt);
        const c = add(`${prefix}-RB-${groupName}-Y-${i + 1}`, 'rebar', 'bottom/top mesh', xc - bt / 2, xc + bt / 2,
          y0 + cover, y1 - cover, zCenter - bt / 2, zCenter + bt / 2,
          { host: host.id, rebar_group: groupName, direction: 'y', sample_index: i, cover_mm: cover,
            bar_diameter_nominal_mm: rb.footing_diameter_mm, sampled: true,
            note: '抽样钢筋示意，非翻样；视觉加粗到 60mm 以便识读' });
        rel('rebar_in', c.id, host.id, '钢筋位于混凝土保护层内');
        out.push(c);
      }
      return out;
    }

    function addDowels(host, prefix, columnCenters, colW, colTopZ) {
      const rb = P.rebar_sample, cover = P.cover_mm, bt = rb.bar_visual_thickness_mm;
      const out = [];
      const zb = host.bbox.min[2] + cover + bt;
      const zt = host.bbox.max[2] + rb.dowel_into_column_mm;
      let n = 0;
      for (const [cx, cy] of columnCenters) {
        const off = Math.max(40, colW / 2 - cover - bt / 2);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
          n++;
          const bx = cx + sx * off, by = cy + sy * off;
          const c = add(`${prefix}-DOWEL-${n}`, 'column_dowel', 'column starter', bx - bt / 2, bx + bt / 2, by - bt / 2, by + bt / 2,
            zb, zt, { host: host.id, host_column: null, nominal_diameter_mm: rb.dowel_diameter_mm,
              anchor_depth_mm: r2(zt - zb), into_footing_mm: r2(host.bbox.max[2] - zb),
              into_column_mm: rb.dowel_into_column_mm, teaching_only: true,
              note: '柱插筋长度/弯折为教学示意，不作为锚固长度依据' });
          rel('dowel_anchored_in', c.id, host.id, '插筋伸入基础内');
          out.push(c);
        }
      }
      return out;
    }

    function addColumn(id, cx, cy, w, d, z0, z1, superOrder, note) {
      return add(id, 'column', 'vertical load member', cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2, z0, z1,
        { super_order: superOrder, note: note || '上部框架柱教学示意' });
    }

    function linkColumnOnFooting(col, foot) {
      const gap = r2(col.bbox.min[2] - foot.bbox.max[2]);
      const dx = Math.abs(col.center[0] - foot.center[0]), dy = Math.abs(col.center[1] - foot.center[1]);
      rel('column_on_foundation', col.id, foot.id, '柱底与基础顶面接触且平面中心对齐',
        { gap_z_mm: gap, offset_x_mm: r2(dx), offset_y_mm: r2(dy) });
      for (const d of comps.filter(c => c.type === 'column_dowel' && !c.attrs.host_column)) {
        if (d.system === col.system && d.attrs.host_column == null &&
          Math.abs(d.center[0] - col.center[0]) <= col.size[0] / 2 + TOL &&
          Math.abs(d.center[1] - col.center[1]) <= col.size[1] / 2 + TOL) {
          d.attrs.host_column = col.id;
          rel('dowel_into_column', d.id, col.id, '柱插筋伸入上部柱截面内');
        }
      }
    }

    function addSettingOut(prefix, rect) {
      const t = 80, h = 30, x0 = rect.x0, x1 = rect.x1, y0 = rect.y0, y1 = rect.y1;
      add(`${prefix}-SET-OUT-S`, 'setting_out', 'setting out', x0, x1, y0 - t, y0, 0, h, { note: '测量放线示意（地面线框）' });
      add(`${prefix}-SET-OUT-N`, 'setting_out', 'setting out', x0, x1, y1, y1 + t, 0, h, { note: '测量放线示意（地面线框）' });
      add(`${prefix}-SET-OUT-W`, 'setting_out', 'setting out', x0 - t, x0, y0, y1, 0, h, { note: '测量放线示意（地面线框）' });
      add(`${prefix}-SET-OUT-E`, 'setting_out', 'setting out', x1, x1 + t, y0, y1, 0, h, { note: '测量放线示意（地面线框）' });
    }

    function addPitBoundary(prefix, r) {
      const t = 160, h = 120;
      add(`${prefix}-PIT-S`, 'pit_boundary', 'excavation limit', r.x0, r.x1, r.y0 - t, r.y0, 0, h, { note: '基坑开挖边界示意' });
      add(`${prefix}-PIT-N`, 'pit_boundary', 'excavation limit', r.x0, r.x1, r.y1, r.y1 + t, 0, h, { note: '基坑开挖边界示意' });
      add(`${prefix}-PIT-W`, 'pit_boundary', 'excavation limit', r.x0 - t, r.x0, r.y0, r.y1, 0, h, { note: '基坑开挖边界示意' });
      add(`${prefix}-PIT-E`, 'pit_boundary', 'excavation limit', r.x1, r.x1 + t, r.y0, r.y1, 0, h, { note: '基坑开挖边界示意' });
    }

    function addBackfillRing(prefix, pit, footprint) {
      const z0 = pit.bottom, z1 = 0;
      const segs = [
        ['S', pit.x0, pit.x1, pit.y0, footprint.y0],
        ['N', pit.x0, pit.x1, footprint.y1, pit.y1],
        ['W', pit.x0, footprint.x0, footprint.y0, footprint.y1],
        ['E', footprint.x1, pit.x1, footprint.y0, footprint.y1]
      ];
      for (const [side, x0, x1, y0, y1] of segs) {
        if (x1 - x0 > TOL && y1 - y0 > TOL) {
          add(`${prefix}-BACKFILL-${side}`, 'soil_backfill', 'backfill', x0, x1, y0, y1, z0, z1,
            { pit: prefix, side, note: '肥槽/基础周边回填土示意；未模拟分层压实与压实系数' });
        }
      }
    }

    function addSoilLayers(prefix, opts) {
      const o = opts || {};
      const site = P.site;
      const pit = o.pit || null;
      for (const L of P.soil.layers) {
        const attrBase = { layer_key: L.key, layer_label: L.label, color: L.color, thickness_mm: L.top - L.bottom,
          visual_only: true, assumed: true, bearing: !!L.bearing, note: '土层颜色/厚度为示意参数，非勘察数据' };
        /* 整层都在基坑底以下，或整层都在基坑底以上且基坑不切穿该层 → 完整层盒体。
         * 只有基坑底切入该层内部时，才拆成环段 + 坑底以下完整段，形成真实“坑洞”。 */
        if (!pit || L.top <= pit.bottom) {
          add(`${prefix}-SOIL-${L.key}`, 'soil_layer', 'stratum', site.x0, site.x1, site.y0, site.y1, L.bottom, L.top, attrBase);
        } else {
          const top = L.top, cutBottom = Math.max(pit.bottom, L.bottom);
          const segs = [
            ['N', site.x0, site.x1, pit.y1, site.y1],
            ['S', site.x0, site.x1, site.y0, pit.y0],
            ['W', site.x0, pit.x0, pit.y0, pit.y1],
            ['E', pit.x1, site.x1, pit.y0, pit.y1]
          ];
          for (const [side, x0, x1, y0, y1] of segs) {
            add(`${prefix}-SOIL-${L.key}-${side}`, 'soil_layer', 'stratum', x0, x1, y0, y1, cutBottom, top,
              Object.assign({}, attrBase, { segment: side, ring_around_pit: true, note: '基坑范围挖除后的土层环段；颜色/厚度为示意' }));
          }
          if (L.bottom < cutBottom) {
            add(`${prefix}-SOIL-${L.key}-BELOW`, 'soil_layer', 'stratum', site.x0, site.x1, site.y0, site.y1, L.bottom, cutBottom,
              Object.assign({}, attrBase, { below_pit: true, note: '基坑底面以下土层；颜色/厚度为示意' }));
          }
        }
      }
      const gz = P.soil.groundwater_z;
      if (!o.pit) {
        add(`${prefix}-GW`, 'groundwater', 'water table', site.x0, site.x1, site.y0, site.y1, gz - 80, gz,
          { level_mm: gz, visual_only: true, note: '地下水位面示意；未模拟降水/渗流' });
      } else {
        const pit2 = o.pit;
        const segs = [
          ['N', site.x0, site.x1, pit2.y1, site.y1],
          ['S', site.x0, site.x1, site.y0, pit2.y0],
          ['W', site.x0, pit2.x0, pit2.y0, pit2.y1],
          ['E', pit2.x1, site.x1, pit2.y0, pit2.y1]
        ];
        for (const [side, x0, x1, y0, y1] of segs) {
          add(`${prefix}-GW-${side}`, 'groundwater', 'water table', x0, x1, y0, y1, gz - 80, gz,
            { level_mm: gz, segment: side, ring_around_pit: true, visual_only: true,
              note: '地下水位面（基坑周边环形显示）；未模拟基坑降水' });
        }
      }
      const gwLayerKey = layerKeyAt(gz);
      const gwLayer = P.soil.layers.find(L => L.key === gwLayerKey) || { label: gwLayerKey };
      rel('groundwater_in_layer', `${prefix}-GW${o.pit ? '-N' : ''}`, gwLayerKey,
        `地下水位位于${gwLayer.label}内（示意）`, { level_mm: gz });
    }

    function layerKeyAt(z) {
      return (P.soil.layers.find(L => z <= L.top && z >= L.bottom) || {}).key || null;
    }

    /* ---------- 通用浅基础单元 ---------- */
    function addIsolated(prefix, cx, cy, opt) {
      const o = Object.assign({ bottomZ: -1500, s1: 3200, s2: 2200, h1: 350, h2: 350, colW: 500,
        colTop: 1200, superOrder: 0.1, withColumn: true, withSettingOut: false, tieLabel: '' }, opt);
      const b = o.bottomZ, mid = b + o.h1, top = mid + o.h2;
      const f1 = add(`${prefix}-ISO-STEP1`, 'foundation_isolated_step', 'spread footing', cx - o.s1 / 2, cx + o.s1 / 2, cy - o.s1 / 2, cy + o.s1 / 2, b, mid,
        { shape: 'stepped', step: 1, note: '阶梯形独立基础下阶' });
      const f2 = add(`${prefix}-ISO-STEP2`, 'foundation_isolated_step', 'spread footing', cx - o.s2 / 2, cx + o.s2 / 2, cy - o.s2 / 2, cy + o.s2 / 2, mid, top,
        { shape: 'stepped', step: 2, note: '阶梯形独立基础上阶（柱脚支承面）' });
      rel('foundation_step_stack', f2.id, f1.id, '上阶坐落在下阶顶面');
      const cu = addCushion(`${prefix}-ISO-CUSHION`, cx - o.s1 / 2, cx + o.s1 / 2, cy - o.s1 / 2, cy + o.s1 / 2, b, f1.id);
      rel('cushion_on_soil', cu.id, layerKeyAt(cu.bbox.min[2]), '垫层底面落在持力土层（教学示意）', { layer_key: layerKeyAt(cu.bbox.min[2]) });
      addRebarMesh(f1, `${prefix}-ISO`, cx - o.s1 / 2, cx + o.s1 / 2, cy - o.s1 / 2, cy + o.s1 / 2, b + P.cover_mm + P.rebar_sample.bar_visual_thickness_mm / 2, 'bottom');
      addDowels(f1, `${prefix}-ISO`, [[cx, cy]], o.colW, o.colTop);
      addFormwork(f1, `${prefix}-ISO`);
      let col = null;
      if (o.withColumn) {
        col = addColumn(`${prefix}-COL`, cx, cy, o.colW, o.colW, top, o.colTop, o.superOrder, '上部框架柱');
        linkColumnOnFooting(col, f2);
      }
      if (o.withSettingOut) addSettingOut(`${prefix}-ISO`, { x0: cx - o.s1 / 2, x1: cx + o.s1 / 2, y0: cy - o.s1 / 2, y1: cy + o.s1 / 2 });
      return { f1, f2, cu, col, top, bottom: b };
    }

    function addStrip(prefix, x0, x1, cy, opt) {
      const o = Object.assign({ width: 1200, bottomZ: -1500, height: 600, wallT: 240, wallTop: 1200, withSettingOut: false }, opt);
      const b = o.bottomZ, top = b + o.height;
      const st = add(`${prefix}-STRIP`, 'foundation_strip', 'wall strip footing', x0, x1, cy - o.width / 2, cy + o.width / 2, b, top,
        { length_mm: x1 - x0, width_mm: o.width, height_mm: o.height, continuous: true, note: '墙下连续条形基础' });
      const cu = addCushion(`${prefix}-STRIP-CUSHION`, x0, x1, cy - o.width / 2, cy + o.width / 2, b, st.id);
      rel('cushion_on_soil', cu.id, layerKeyAt(cu.bbox.min[2]), '垫层底面落在持力土层（教学示意）', { layer_key: layerKeyAt(cu.bbox.min[2]) });
      /* 纵向 2 根 + 横向抽样 */
      const rb = P.rebar_sample, cover = P.cover_mm, bt = rb.bar_visual_thickness_mm;
      const zc = b + cover + bt / 2;
      for (const [s, yoff] of [['A', -o.width / 2 + cover + bt / 2], ['B', o.width / 2 - cover - bt / 2]]) {
        const r = add(`${prefix}-STRIP-RB-LONG-${s}`, 'rebar', 'longitudinal bar', x0 + cover, x1 - cover, cy + yoff - bt / 2, cy + yoff + bt / 2,
          zc - bt / 2, zc + bt / 2, { host: st.id, rebar_group: 'strip_bottom', direction: 'x', cover_mm: cover,
            bar_diameter_nominal_mm: rb.footing_diameter_mm, sampled: true, note: '条形基础纵向钢筋示意' });
        rel('rebar_in', r.id, st.id, '钢筋位于保护层内');
      }
      const nt = 7;
      for (let i = 0; i < nt; i++) {
        const xc = x0 + cover + bt / 2 + i * (x1 - x0 - 2 * cover - bt) / (nt - 1);
        const r = add(`${prefix}-STRIP-RB-T${i + 1}`, 'rebar', 'transverse bar', xc - bt / 2, xc + bt / 2,
          cy - o.width / 2 + cover, cy + o.width / 2 - cover, zc - bt / 2, zc + bt / 2,
          { host: st.id, rebar_group: 'strip_transverse', direction: 'y', cover_mm: cover,
            bar_diameter_nominal_mm: rb.footing_diameter_mm, sampled: true, note: '条形基础横向钢筋示意' });
        rel('rebar_in', r.id, st.id, '钢筋位于保护层内');
      }
      const wall = add(`${prefix}-WALL`, 'wall', 'wall', x0, x1, cy - o.wallT / 2, cy + o.wallT / 2, top, o.wallTop,
        { super_order: 0.08, note: '墙下条形基础上的墙体' });
      rel('wall_on_strip', wall.id, st.id, '墙体与条形基础上下对应、底顶接触', { gap_z_mm: r2(wall.bbox.min[2] - st.bbox.max[2]) });
      addFormwork(st, `${prefix}-STRIP`);
      if (o.withSettingOut) addSettingOut(`${prefix}-STRIP`, { x0, x1, y0: cy - o.width / 2, y1: cy + o.width / 2 });
      return { st, cu, wall };
    }

    function addCombined(prefix, cx, cy, opt) {
      const o = Object.assign({ cols: [-2200, 2200], w: 9000, d: 3200, bottomZ: -1500, h: 800, colW: 500, colTop: 1200 }, opt);
      const b = o.bottomZ, top = b + o.h;
      const x0 = cx - o.w / 2, x1 = cx + o.w / 2, y0 = cy - o.d / 2, y1 = cy + o.d / 2;
      const ft = add(`${prefix}-COM-FOOTING`, 'foundation_combined', 'combined footing', x0, x1, y0, y1, b, top,
        { supports_columns: o.cols.length, note: '双柱联合基础（共用一块底板）' });
      const cu = addCushion(`${prefix}-COM-CUSHION`, x0, x1, y0, y1, b, ft.id);
      rel('cushion_on_soil', cu.id, layerKeyAt(cu.bbox.min[2]), '垫层底面落在持力土层（教学示意）', { layer_key: layerKeyAt(cu.bbox.min[2]) });
      addRebarMesh(ft, `${prefix}-COM`, x0, x1, y0, y1, b + P.cover_mm + P.rebar_sample.bar_visual_thickness_mm / 2, 'bottom');
      const centers = o.cols.map(dx => [cx + dx, cy]);
      addDowels(ft, `${prefix}-COM`, centers, o.colW, o.colTop);
      addFormwork(ft, `${prefix}-COM`);
      centers.forEach(([x, y], i) => {
        const col = addColumn(`${prefix}-COL-${i + 1}`, x, y, o.colW, o.colW, top, o.colTop, 0.1 + i * 0.04, '联合基础上的柱');
        linkColumnOnFooting(col, ft);
      });
      return { ft, cu };
    }

    function addRaft(prefix, rect, opt) {
      const o = Object.assign({ top: -900, bottom: -1700, walls: true, wallY: null, withSettingOut: false, superBase: 0.05 }, opt);
      const x0 = rect.x0, x1 = rect.x1, y0 = rect.y0, y1 = rect.y1;
      const raft = add(`${prefix}-RAFT`, 'foundation_raft', 'raft', x0, x1, y0, y1, o.bottom, o.top,
        { thickness_mm: o.top - o.bottom, plan_area_m2: r2((x1 - x0) * (y1 - y0) / 1e6), note: '平板式筏板基础' });
      const cu = addCushion(`${prefix}-RAFT-CUSHION`, x0, x1, y0, y1, o.bottom, raft.id);
      rel('cushion_on_soil', cu.id, layerKeyAt(cu.bbox.min[2]), '垫层底面落在持力土层（教学示意）', { layer_key: layerKeyAt(cu.bbox.min[2]) });
      const cover = P.cover_mm, bt = P.rebar_sample.bar_visual_thickness_mm;
      addRebarMesh(raft, `${prefix}-RAFT`, x0, x1, y0, y1, o.bottom + cover + bt / 2, 'bottom');
      addRebarMesh(raft, `${prefix}-RAFT`, x0, x1, y0, y1, o.top - cover - bt / 2, 'top');
      addFormwork(raft, `${prefix}-RAFT`);
      if (o.withSettingOut) addSettingOut(`${prefix}-RAFT`, rect);
      return { raft, cu };
    }

    function addBox(prefix, cx, cy, opt) {
      const o = Object.assign({ w: 9000, d: 6000, baseBottom: -2900, baseH: 500, wallTop: -1300, topT: 500 }, opt);
      const x0 = cx - o.w / 2, x1 = cx + o.w / 2, y0 = cy - o.d / 2, y1 = cy + o.d / 2;
      const base = add(`${prefix}-BOX-BASE`, 'box_base_slab', 'box foundation', x0, x1, y0, y1, o.baseBottom, o.baseBottom + o.baseH,
        { note: '箱形基础底板' });
      const cu = addCushion(`${prefix}-BOX-CUSHION`, x0, x1, y0, y1, o.baseBottom, base.id);
      rel('cushion_on_soil', cu.id, layerKeyAt(cu.bbox.min[2]), '垫层底面落在持力土层（教学示意）', { layer_key: layerKeyAt(cu.bbox.min[2]) });
      const wt = 350, zWall0 = o.baseBottom + o.baseH, zWall1 = o.wallTop;
      const wallS = add(`${prefix}-BOX-WALL-S`, 'box_wall', 'box wall', x0, x1, y0, y0 + wt, zWall0, zWall1, { side: 'S', note: '箱形基础外墙' });
      const wallN = add(`${prefix}-BOX-WALL-N`, 'box_wall', 'box wall', x0, x1, y1 - wt, y1, zWall0, zWall1, { side: 'N', note: '箱形基础外墙' });
      const wallW = add(`${prefix}-BOX-WALL-W`, 'box_wall', 'box wall', x0, x0 + wt, y0 + wt, y1 - wt, zWall0, zWall1, { side: 'W', note: '箱形基础外墙' });
      const wallE = add(`${prefix}-BOX-WALL-E`, 'box_wall', 'box wall', x1 - wt, x1, y0 + wt, y1 - wt, zWall0, zWall1, { side: 'E', note: '箱形基础外墙' });
      const wallI = add(`${prefix}-BOX-WALL-I`, 'box_wall', 'box wall', cx - 150, cx + 150, y0 + wt, y1 - wt, zWall0, zWall1, { side: 'I', note: '箱形基础内墙' });
      const top = add(`${prefix}-BOX-TOP`, 'box_top_slab', 'box foundation', x0, x1, y0, y1, o.wallTop, o.wallTop + o.topT,
        { note: '箱形基础顶板' });
      rel('box_wall_on_base', wallS.id, base.id, '箱形基础外墙坐落在底板上');
      rel('box_wall_on_base', wallN.id, base.id, '箱形基础外墙坐落在底板上');
      rel('box_wall_on_base', wallW.id, base.id, '箱形基础外墙坐落在底板上');
      rel('box_wall_on_base', wallE.id, base.id, '箱形基础外墙坐落在底板上');
      rel('box_wall_on_base', wallI.id, base.id, '箱形基础内墙坐落在底板上');
      rel('box_top_on_walls', top.id, wallS.id, '箱形基础顶板支承于墙体顶面');
      rel('box_top_on_walls', top.id, wallN.id, '箱形基础顶板支承于墙体顶面');
      rel('box_top_on_walls', top.id, wallW.id, '箱形基础顶板支承于墙体顶面');
      rel('box_top_on_walls', top.id, wallE.id, '箱形基础顶板支承于墙体顶面');
      rel('box_top_on_walls', top.id, wallI.id, '箱形基础顶板支承于墙体顶面');
      spaces.push({ id: `${prefix}-BOX-VOID`, kind: 'box_void', x0: x0 + wt, x1: x1 - wt, y0: y0 + wt, y1: y1 - wt, z0: zWall0, z1: zWall1 });
      const rb = P.rebar_sample, cover = P.cover_mm, bt = rb.bar_visual_thickness_mm;
      addRebarMesh(base, `${prefix}-BOX`, x0, x1, y0, y1, o.baseBottom + cover + bt / 2, 'bottom');
      addFormwork(base, `${prefix}-BOX`);
      return { base, top, cu };
    }

    function addPileGroup(prefix, cx, cy, opt) {
      const o = Object.assign({ capSize: 3400, capTop: -1000, capBottom: -2000, pileD: 500, pileLen: 16000,
        offsets: P.pileC.pile_offsets, pileType: 'cast_in_place', colW: 550, colTop: 1200, withColumn: true, withSettingOut: false }, opt);
      const cap = add(`${prefix}-CAP`, 'pile_cap', 'pile cap', cx - o.capSize / 2, cx + o.capSize / 2, cy - o.capSize / 2, cy + o.capSize / 2, o.capBottom, o.capTop,
        { thickness_mm: o.capTop - o.capBottom, pile_count: o.offsets.length, note: '多桩承台（刚性承台教学示意）' });
      const pileTop = o.capBottom + 100; // 桩顶嵌入承台 100mm（示意）
      const pileBottom = pileTop - o.pileLen;
      const capCover = P.cover_mm, bt = P.rebar_sample.bar_visual_thickness_mm;
      addRebarMesh(cap, `${prefix}-CAP`, cx - o.capSize / 2, cx + o.capSize / 2, cy - o.capSize / 2, cy + o.capSize / 2, o.capBottom + capCover + bt / 2, 'bottom');
      addRebarMesh(cap, `${prefix}-CAP`, cx - o.capSize / 2, cx + o.capSize / 2, cy - o.capSize / 2, cy + o.capSize / 2, o.capTop - capCover - bt / 2, 'top');
      addFormwork(cap, `${prefix}-CAP`);
      const piles = [];
      o.offsets.forEach(([dx, dy], i) => {
        const px = cx + dx, py = cy + dy, rad = o.pileD / 2;
        const p = add(`${prefix}-PILE-${i + 1}`, 'pile', 'deep pile', px - rad, px + rad, py - rad, py + rad, pileBottom, pileTop,
          { diameter_mm: o.pileD, length_mm: o.pileLen, top_z: pileTop, bottom_z: pileBottom,
            embedded_in_cap_mm: r2(pileTop - o.capBottom), pile_type: o.pileType,
            pile_type_label: (P.pileTypes.find(x => x.id === o.pileType) || {}).label || o.pileType,
            note: '直桩几何示意；不表达成孔/沉桩工艺细节、扩底、接桩或钢筋笼' });
        piles.push(p);
        rel('pile_in_cap', p.id, cap.id, '桩顶嵌入承台内并位于承台轮廓内', { embedded_mm: r2(pileTop - o.capBottom), required_mm: 50 });
        /* 层穿越关系（真实 z 区间相交） */
        for (const L of P.soil.layers) {
          if (p.bbox.min[2] < L.top && p.bbox.max[2] > L.bottom) {
            rel('pile_penetrates_layer', p.id, L.key, '桩身穿越该土层', { overlap_z_mm: r2(Math.min(p.bbox.max[2], L.top) - Math.max(p.bbox.min[2], L.bottom)) });
          }
        }
        /* 桩顶纵筋示意：4 根伸入承台 400mm */
        const off = rad - P.cover_mm - 30;
        const z0 = pileBottom + P.cover_mm, z1 = o.capBottom + 400;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const bx = px + sx * off, by = py + sy * off;
          const r = add(`${prefix}-PILE-${i + 1}-DOWEL-${sx < 0 ? 'W' : 'E'}${sy < 0 ? 'S' : 'N'}`, 'pile_dowel', 'pile starter',
            bx - 30, bx + 30, by - 30, by + 30, z0, z1,
            { host: p.id, host_cap: cap.id, into_cap_mm: r2(z1 - o.capBottom), teaching_only: true,
              note: '桩顶主筋伸入承台示意（锚固长度未按规范校核）' });
          rel('pile_dowel_in_cap', r.id, cap.id, '桩顶主筋伸入承台内');
        }
      });
      let col = null;
      if (o.withColumn) {
        col = addColumn(`${prefix}-COL`, cx, cy, o.colW, o.colW, o.capTop, o.colTop, 0.05, '桩承台上的柱');
        linkColumnOnFooting(col, cap);
      }
      if (o.withSettingOut) addSettingOut(`${prefix}-PILE`, { x0: cx - o.capSize / 2, x1: cx + o.capSize / 2, y0: cy - o.capSize / 2, y1: cy + o.capSize / 2 });
      return { cap, piles, col };
    }

    /* ================= 场景 A：多层框架 + 独立基础 ================= */
    if (scenario === 'A') {
      const F = P.frameA, b = F.isolated.bottom_z, top = b + F.isolated.step1_h + F.isolated.step2_h;
      let colNo = 0;
      const footMap = new Map();
      for (let iy = 0; iy < F.y_rows.length; iy++) for (let ix = 0; ix < F.x_cols.length; ix++) {
        const key = `${ix + 1}${iy + 1}`;
        const r = addIsolated(`A-${key}`, F.x_cols[ix], F.y_rows[iy], {
          bottomZ: b, s1: F.isolated.bottom_size, s2: F.isolated.step2_size, h1: F.isolated.step1_h, h2: F.isolated.step2_h,
          colW: F.col.w, colTop: F.levels[F.levels.length - 1], withSettingOut: false, superOrder: 0.04
        });
        footMap.set(key, { ...r, cx: F.x_cols[ix], cy: F.y_rows[iy], ix, iy });
        if (r.col) r.col.attrs.super_order = 0.04;
      }
      /* 基础梁：相邻独立基础上阶之间，端面与上阶侧面接触 */
      const th = F.tie_beam.h, tw = F.tie_beam.w;
      for (let iy = 0; iy < F.y_rows.length; iy++) for (let ix = 0; ix < F.x_cols.length - 1; ix++) {
        const a = footMap.get(`${ix + 1}${iy + 1}`), c = footMap.get(`${ix + 2}${iy + 1}`);
        const x0 = a.f2.bbox.max[0], x1 = c.f2.bbox.min[0];
        const beam = add(`A-FB-X-${ix + 1}${iy + 1}`, 'foundation_beam', 'tie beam', x0, x1, a.cy - tw / 2, a.cy + tw / 2, top - th, top,
          { axis: 'x', note: '基础梁连接相邻独立基础上阶' });
        rel('foundation_beam_connects', beam.id, a.f2.id, '梁端与基础上阶侧面接触', { gap_mm: r2(x0 - a.f2.bbox.max[0]) });
        rel('foundation_beam_connects', beam.id, c.f2.id, '梁端与基础上阶侧面接触', { gap_mm: r2(x1 - c.f2.bbox.min[0]) });
      }
      for (let ix = 0; ix < F.x_cols.length; ix++) for (let iy = 0; iy < F.y_rows.length - 1; iy++) {
        const a = footMap.get(`${ix + 1}${iy + 1}`), c = footMap.get(`${ix + 1}${iy + 2}`);
        const y0 = a.f2.bbox.max[1], y1 = c.f2.bbox.min[1];
        const beam = add(`A-FB-Y-${ix + 1}${iy + 1}`, 'foundation_beam', 'tie beam', a.cx - tw / 2, a.cx + tw / 2, y0, y1, top - th, top,
          { axis: 'y', note: '基础梁连接相邻独立基础上阶' });
        rel('foundation_beam_connects', beam.id, a.f2.id, '梁端与基础上阶侧面接触', { gap_mm: r2(y0 - a.f2.bbox.max[1]) });
        rel('foundation_beam_connects', beam.id, c.f2.id, '梁端与基础上阶侧面接触', { gap_mm: r2(y1 - c.f2.bbox.min[1]) });
      }
      /* 上部框架：柱连续到顶，梁板位于 3 个楼层 */
      const colsAt = (ix, iy) => comps.find(c => c.id === `A-${ix + 1}${iy + 1}-COL`);
      const upLevels = F.levels.slice(1);
      upLevels.forEach((L, li) => {
        const soBeam = 0.28 + li * 0.16, soSlab = 0.63 + li * 0.14;
        for (const xi of F.x_cols) for (const yi of F.y_rows) {
          /* 柱跨间梁：沿 x */
        }
        for (let r = 0; r < F.y_rows.length; r++) for (let i = 0; i < F.x_cols.length - 1; i++) {
          const c1 = colsAt(i, r), c2 = colsAt(i + 1, r);
          const beam = add(`A-BM-X-${li + 1}-${i + 1}-${r + 1}`, 'beam', 'frame beam',
            c1.bbox.max[0], c2.bbox.min[0], F.y_rows[r] - F.beam.w / 2, F.y_rows[r] + F.beam.w / 2,
            L - F.slab_t - F.beam.h, L - F.slab_t, { level: L, axis: 'x', super_order: soBeam, note: '楼层框架梁' });
          rel('beam_end_on_column', beam.id, c1.id, '梁端支承于柱侧', { gap_mm: r2(beam.bbox.min[0] - c1.bbox.max[0]) });
          rel('beam_end_on_column', beam.id, c2.id, '梁端支承于柱侧', { gap_mm: r2(c2.bbox.min[0] - beam.bbox.max[0]) });
        }
        for (let cidx = 0; cidx < F.x_cols.length; cidx++) for (let j = 0; j < F.y_rows.length - 1; j++) {
          const c1 = colsAt(cidx, j), c2 = colsAt(cidx, j + 1);
          const beam = add(`A-BM-Y-${li + 1}-${cidx + 1}-${j + 1}`, 'beam', 'frame beam',
            F.x_cols[cidx] - F.beam.w / 2, F.x_cols[cidx] + F.beam.w / 2,
            c1.bbox.max[1], c2.bbox.min[1], L - F.slab_t - F.beam.h, L - F.slab_t,
            { level: L, axis: 'y', super_order: soBeam, note: '楼层框架梁' });
          rel('beam_end_on_column', beam.id, c1.id, '梁端支承于柱侧', { gap_mm: r2(beam.bbox.min[1] - c1.bbox.max[1]) });
          rel('beam_end_on_column', beam.id, c2.id, '梁端支承于柱侧', { gap_mm: r2(c2.bbox.min[1] - beam.bbox.max[1]) });
        }
        const margin = 250;
        const slab = add(`A-SLAB-${li + 1}`, 'slab', 'floor slab',
          F.x_cols[0] - margin, F.x_cols[F.x_cols.length - 1] + margin,
          F.y_rows[0] - margin, F.y_rows[F.y_rows.length - 1] + margin,
          L - F.slab_t, L, { level: L, thickness_mm: F.slab_t, super_order: soSlab, note: '楼板（AABB 教学表示）' });
        const firstBeam = comps.find(c => c.id === `A-BM-X-${li + 1}-1-1`);
        rel('slab_on_beam', slab.id, firstBeam.id, '楼板支承于梁系（示意关系）');
      });
      /* 基坑土体/回填/放线/边界 */
      const ex = F.excavation;
      add('A-PIT-SOIL', 'soil_excavation', 'excavated soil', ex.x0, ex.x1, ex.y0, ex.y1, ex.bottom, P.site.ground_z,
        { pit: 'A', depth_mm: -ex.bottom, dynamic: 'shrink_top_on_excavation', note: '基坑待挖土体（施工动画中顶面下降）' });
      addPitBoundary('A', ex);
      addSettingOut('A', { x0: ex.x0, x1: ex.x1, y0: ex.y0, y1: ex.y1 });
      addBackfillRing('A', ex, { x0: F.x_cols[0] - 1600, x1: F.x_cols[F.x_cols.length - 1] + 1600, y0: F.y_rows[0] - 1600, y1: F.y_rows[F.y_rows.length - 1] + 1600 });
    }

    /* ================= 场景 B：剪力墙 + 筏板基础 ================= */
    if (scenario === 'B') {
      const R = P.raftB, rect = R.raft;
      addRaft('B', rect, { top: rect.top, bottom: rect.bottom, withSettingOut: false });
      const slabX0 = R.wall_x0 - 250, slabX1 = R.wall_x1 + 250;
      const slabY0 = R.wall_y[0] - R.wall_t / 2, slabY1 = R.wall_y[R.wall_y.length - 1] + R.wall_t / 2;
      const nStorey = 3;
      for (let s = 0; s < nStorey; s++) {
        const wallZ0 = rect.top + s * R.storey_h;
        const slabTop = wallZ0 + R.storey_h;
        const wallZ1 = slabTop - R.slab_t;
        R.wall_y.forEach((yc, wi) => {
          const w = add(`B-WALL-S${s + 1}-${wi + 1}`, 'shear_wall', 'shear wall', R.wall_x0, R.wall_x1, yc - R.wall_t / 2, yc + R.wall_t / 2, wallZ0, wallZ1,
            { storey: s + 1, super_order: 0.04 + s * 0.28 + wi * 0.012, note: '剪力墙墙肢（未开洞教学示意）' });
          if (s === 0) rel('wall_on_raft', w.id, 'B-RAFT', '首层墙体底部与筏板顶面接触', { gap_z_mm: r2(w.bbox.min[2] - rect.top) });
          else rel('wall_on_wall', w.id, `B-WALL-S${s}-${wi + 1}`, '上层墙体与下层墙体连续对应');
        });
        const slab = add(`B-SLAB-${s + 1}`, 'slab', 'floor slab', slabX0, slabX1, slabY0, slabY1, wallZ1, slabTop,
          { level: slabTop, thickness_mm: R.slab_t, super_order: 0.22 + s * 0.28, note: '楼层板/筏板上的水平构件' });
        const wallId = `B-WALL-S${s + 1}-1`;
        rel('slab_on_wall', slab.id, wallId, '楼板与剪力墙顶部/底部支承关系（示意）');
      }
      const pad = R.excavation_pad;
      const ex = { x0: rect.x0 - pad, x1: rect.x1 + pad, y0: rect.y0 - pad, y1: rect.y1 + pad, bottom: R.pit_bottom };
      add('B-PIT-SOIL', 'soil_excavation', 'excavated soil', ex.x0, ex.x1, ex.y0, ex.y1, ex.bottom, 0,
        { pit: 'B', depth_mm: -ex.bottom, dynamic: 'shrink_top_on_excavation' });
      addPitBoundary('B', ex);
      addSettingOut('B', ex);
      addBackfillRing('B', ex, { x0: slabX0, x1: slabX1, y0: slabY0, y1: slabY1 });
    }

    /* ================= 场景 C：桩基础 + 多桩承台 + 地层 ================= */
    if (scenario === 'C') {
      const C = P.pileC;
      addSoilLayers('C', {});
      addSettingOut('C', C.excavation);
      addPitBoundary('C', C.excavation);
      add('C-PIT-SOIL', 'soil_excavation', 'excavated soil', C.excavation.x0, C.excavation.x1, C.excavation.y0, C.excavation.y1, C.excavation.bottom, 0,
        { pit: 'C', depth_mm: -C.excavation.bottom, dynamic: 'shrink_top_on_excavation' });
      const upLevels = C.levels;
      const capData = [];
      C.cols.forEach(([cx, cy], i) => {
        const r = addPileGroup(`C-${i + 1}`, cx, cy, {
          capSize: C.cap.size, capTop: C.cap.top, capBottom: C.cap.bottom, pileD: C.pile.diameter, pileLen: C.pile.length,
          offsets: C.pile_offsets, pileType: C.pile_type, colW: C.col.w, colTop: upLevels[upLevels.length - 1], superOrder: 0.04
        });
        capData.push({ ...r, cx, cy });
      });
      const colAt = (cx, cy) => capData.find(c => c.cx === cx && c.cy === cy).col;
      upLevels.forEach((L, li) => {
        const soBeam = 0.28 + li * 0.28, soSlab = 0.64 + li * 0.24;
        for (const cy of [C.cols[0][1], C.cols[2][1]]) {
          const c1 = colAt(C.cols[0][0], cy), c2 = colAt(C.cols[1][0], cy);
          const b = add(`C-BM-X-${li + 1}-${cy === C.cols[0][1] ? 'S' : 'N'}`, 'beam', 'frame beam',
            c1.bbox.max[0], c2.bbox.min[0], cy - C.beam.w / 2, cy + C.beam.w / 2, L - C.slab_t - C.beam.h, L - C.slab_t,
            { level: L, axis: 'x', super_order: soBeam, note: '桩基上部框架梁' });
          rel('beam_end_on_column', b.id, c1.id, '梁端支承于柱侧');
          rel('beam_end_on_column', b.id, c2.id, '梁端支承于柱侧');
        }
        for (const cx of [C.cols[0][0], C.cols[1][0]]) {
          const c1 = colAt(cx, C.cols[0][1]), c2 = colAt(cx, C.cols[2][1]);
          const b = add(`C-BM-Y-${li + 1}-${cx === C.cols[0][0] ? 'W' : 'E'}`, 'beam', 'frame beam',
            cx - C.beam.w / 2, cx + C.beam.w / 2, c1.bbox.max[1], c2.bbox.min[1], L - C.slab_t - C.beam.h, L - C.slab_t,
            { level: L, axis: 'y', super_order: soBeam, note: '桩基上部框架梁' });
          rel('beam_end_on_column', b.id, c1.id, '梁端支承于柱侧');
          rel('beam_end_on_column', b.id, c2.id, '梁端支承于柱侧');
        }
        const slab = add(`C-SLAB-${li + 1}`, 'slab', 'floor slab',
          C.cols[0][0] - C.col.w / 2, C.cols[1][0] + C.col.w / 2, C.cols[0][1] - C.col.w / 2, C.cols[2][1] + C.col.w / 2,
          L - C.slab_t, L, { level: L, thickness_mm: C.slab_t, super_order: soSlab, note: '桩基上部楼板' });
        rel('slab_on_beam', slab.id, `C-BM-X-${li + 1}-S`, '楼板支承于梁系（示意关系）');
      });
      /* 回填：桩承台周边至地面 */
      const foot = { x0: C.cols[0][0] - 2000, x1: C.cols[1][0] + 2000, y0: C.cols[0][1] - 2000, y1: C.cols[2][1] + 2000 };
      const ex = { x0: C.excavation.x0, x1: C.excavation.x1, y0: C.excavation.y0, y1: C.excavation.y1, bottom: C.excavation.bottom };
      addBackfillRing('C', ex, foot);
    }

    /* ================= 场景 D：地层剖面 + 基坑 + 地下基础 ================= */
    if (scenario === 'D') {
      const D = P.pitD, pit = P.soil.pit_d;
      addSoilLayers('D', { pit });
      addPitBoundary('D', pit);
      add('D-PIT-SOIL', 'soil_excavation', 'excavated soil', pit.x0, pit.x1, pit.y0, pit.y1, pit.bottom, 0,
        { pit: 'D', depth_mm: -pit.bottom, dynamic: 'shrink_top_on_excavation', note: 'D 场景基坑已开挖；此对象供施工阶段/负向检查使用' });
      const footBottom = pit.bottom + P.cushion_mm; // -5700：垫层 -5800..-5700
      const top = footBottom + D.footing.height;
      const footAt = [];
      D.cols.forEach(([cx, cy], i) => {
        const r = addIsolated(`D-${i + 1}`, cx, cy, {
          bottomZ: footBottom, s1: D.footing.bottom_size, s2: D.footing.step2_size, h1: D.footing.height / 2, h2: D.footing.height / 2,
          colW: D.col.w, colTop: D.levels[0], withColumn: true, superOrder: 0.05
        });
        footAt.push({ ...r, cx, cy });
      });
      /* 首层梁板：建立地面以上的连续关系 */
      const L = D.levels[0], soBeam = 0.35, soSlab = 0.68;
      const colAt = (cx, cy) => footAt.find(c => c.cx === cx && c.cy === cy).col;
      for (const cy of [D.cols[0][1], D.cols[2][1]]) {
        const c1 = colAt(D.cols[0][0], cy), c2 = colAt(D.cols[1][0], cy);
        const b = add(`D-BM-X-${cy === D.cols[0][1] ? 'S' : 'N'}`, 'beam', 'grade beam',
          c1.bbox.max[0], c2.bbox.min[0], cy - D.beam.w / 2, cy + D.beam.w / 2, L - D.slab_t - D.beam.h, L - D.slab_t,
          { level: L, axis: 'x', super_order: soBeam, note: '地下基础上的首层框架梁' });
        rel('beam_end_on_column', b.id, c1.id, '梁端支承于柱侧');
        rel('beam_end_on_column', b.id, c2.id, '梁端支承于柱侧');
      }
      for (const cx of [D.cols[0][0], D.cols[1][0]]) {
        const c1 = colAt(cx, D.cols[0][1]), c2 = colAt(cx, D.cols[2][1]);
        const b = add(`D-BM-Y-${cx === D.cols[0][0] ? 'W' : 'E'}`, 'beam', 'grade beam',
          cx - D.beam.w / 2, cx + D.beam.w / 2, c1.bbox.max[1], c2.bbox.min[1], L - D.slab_t - D.beam.h, L - D.slab_t,
          { level: L, axis: 'y', super_order: soBeam, note: '地下基础上的首层框架梁' });
        rel('beam_end_on_column', b.id, c1.id, '梁端支承于柱侧');
        rel('beam_end_on_column', b.id, c2.id, '梁端支承于柱侧');
      }
      const slab = add('D-SLAB-1', 'slab', 'floor slab',
        D.cols[0][0] - D.col.w / 2, D.cols[1][0] + D.col.w / 2, D.cols[0][1] - D.col.w / 2, D.cols[2][1] + D.col.w / 2,
        L - D.slab_t, L, { level: L, thickness_mm: D.slab_t, super_order: soSlab, note: '首层楼板（用于连续剖切展示）' });
      rel('slab_on_beam', slab.id, 'D-BM-X-S', '楼板支承于梁系（示意关系）');
    }

    /* ================= 场景 TYPES：基础类型对比 ================= */
    if (scenario === 'TYPES') {
      addSoilLayers('T', {});
      for (const st of P.galleryT.stations) {
        if (st.type === 'isolated') addIsolated('T-ISO', st.x, st.y, { colTop: 1400 });
        else if (st.type === 'strip') addStrip('T-STR', st.x - st.length / 2, st.x + st.length / 2, st.y, { wallTop: 1400 });
        else if (st.type === 'combined') addCombined('T-COM', st.x, st.y, { colTop: 1400 });
        else if (st.type === 'raft') {
          const r = addRaft('T-RAF', { x0: st.x - st.w / 2, x1: st.x + st.w / 2, y0: st.y - st.d / 2, y1: st.y + st.d / 2 },
            { top: -900, bottom: -1600, withSettingOut: false });
          for (const [i, yy] of [[0, st.y - 1400], [1, st.y + 1400]]) {
            const w = add(`T-RAF-WALL-${i + 1}`, 'shear_wall', 'raft wall stub', st.x - st.w / 2 + 700, st.x + st.w / 2 - 700,
              yy - 125, yy + 125, -900, -200, { super_order: 0.1, note: '筏板上的墙体短肢示意' });
            rel('wall_on_raft', w.id, r.raft.id, '墙体底部与筏板顶面接触');
          }
        } else if (st.type === 'box') addBox('T-BOX', st.x, st.y, {});
        else if (st.type === 'pile') addPileGroup('T-PILE', st.x, st.y, { colTop: 1400 });
      }
    }

    /* 分配钢筋动画顺序，使抽样钢筋可逐条出现 */
    let ri = 0, rn = comps.filter(c => c.type === 'rebar').length;
    for (const c of comps) {
      if (c.type === 'rebar') { c.attrs.rebar_order = rn <= 1 ? 0 : ri / (rn - 1); ri++; }
      if (c.type === 'column_dowel' || c.type === 'pile_dowel') c.attrs.rebar_order = 0.1;
    }

    const byId = new Map(comps.map(c => [c.id, c]));
    const model = {
      meta: Object.assign({}, P.meta, { scenario, scenarioLabel: scenarioLabel(scenario) }),
      scenario, scenarioLabel: scenarioLabel(scenario),
      params: P,
      components: comps, relations, byId, spaces,
      relationsOf: kind => relations.filter(r => r.kind === kind),
      soil: {
        layers: P.soil.layers.map(L => ({ key: L.key, label: L.label, top: L.top, bottom: L.bottom, thickness_mm: L.top - L.bottom, color: L.color, visual_only: true, assumed: true })),
        groundwater_z: P.soil.groundwater_z,
        pit_d: P.soil.pit_d
      },
      timeline: P.timeline,
      summary: {}
    };
    model.hashPayload = fullHashPayload(model);
    model.hash = hashGeometryOf(model);
    model.hashFull = units.hashOf(model.hashPayload);
    const countBy = key => model.components.reduce((a, c) => { const v = typeof key === 'function' ? key(c) : c[key]; a[v] = (a[v] || 0) + 1; return a; }, {});
    model.summary = {
      scenario, label: scenarioLabel(scenario),
      components: comps.length, relations: relations.length,
      byType: countBy('type'), byGroup: countBy('group'),
      hash: model.hash, hashFull: model.hashFull,
      z_min: Math.min(...comps.map(c => c.bbox.min[2])), z_max: Math.max(...comps.map(c => c.bbox.max[2]))
    };
    return model;
  }

  function scenarioLabel(k) {
    return ({ A: P.frameA.label, B: P.raftB.label, C: P.pileC.label, D: P.pitD.label, TYPES: P.galleryT.label })[k] || k;
  }

  /* 简单参数合理性校验：供程序化配置与负向测试使用。 */
  function validateParams(override) {
    const e = [];
    const q = override || {};
    if (q.pileSpacingRatio != null && q.pileSpacingRatio < 3) e.push('桩中心距小于 3d（教学示意要求）');
    if (q.pileLength != null && q.pileLength <= 0) e.push('桩长必须为正');
    if (q.groundwaterZ != null && q.groundwaterZ > P.soil.layers[0].top) e.push('地下水位不能高于地坪');
    if (q.raftThickness != null && q.raftThickness < 200) e.push('筏板厚度过小（<200mm）');
    if (q.cover != null && q.cover < 20) e.push('保护层过小（<20mm，教学下限检查）');
    if (q.stepSizes && !(q.stepSizes[0] > q.stepSizes[1])) e.push('独立基础下阶应大于上阶');
    return { ok: e.length === 0, errors: e };
  }

  const api = { build, validateParams, fullHashPayload, hashGeometryOf, hashFullOf,
    layerKeyAt: z => (P.soil.layers.find(L => z <= L.top && z >= L.bottom) || {}).key || null, scenarioLabel };
  ARCHKB.model05 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);