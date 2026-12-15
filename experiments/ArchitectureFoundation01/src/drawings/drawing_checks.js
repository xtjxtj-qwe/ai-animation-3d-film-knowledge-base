/* ArchitectureFoundation01 / A02 drawing <-> model cross-checks.
 *
 * The point of A02 is not "a pretty sheet": it is that plan / elevation / section and the
 * 3D model are the SAME data seen from different places. These checks fail if they diverge.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../core/units.js');
  const geo = ARCHKB.geometry || require('../validation/geometry.js');
  const builders = ARCHKB.drawings || require('./builders.js');
  const modelMod = ARCHKB.model || require('../core/model.js');

  function unionRect(entities, componentType) {
    const rects = entities.filter(e => e.kind === 'rect' && e.component_id &&
      (!componentType || e.component_type === componentType));
    if (!rects.length) return null;
    const min = [Infinity, Infinity], max = [-Infinity, -Infinity];
    for (const r of rects) {
      min[0] = Math.min(min[0], r.x); min[1] = Math.min(min[1], r.y);
      max[0] = Math.max(max[0], r.x + r.w); max[1] = Math.max(max[1], r.y + r.h);
    }
    return { min, max, size: [max[0] - min[0], max[1] - min[1]] };
  }

  function run(model) {
    const p = model.params, g = model.grid;
    const plans = p.stories.names.map(n => builders.plan(model, n));
    const plan = plans[0];
    const elev = builders.elevation(model, 'south');
    const sect = builders.section(model, p.drawings.section_axis);
    const results = [];
    const ck = (id, name, fn) => {
      let r;
      try { r = fn(); } catch (e) { r = { pass: false, detail: 'EXCEPTION ' + (e && e.message || e) }; }
      results.push({ id, group: 'E', name, pass: !!r.pass, detail: r.detail || '' });
    };
    const ox = p.structure.column.width_mm / 2, oy = p.structure.column.depth_mm / 2;
    const t = p.envelope.exterior_wall_thickness_mm;

    ck('E1-PLAN-CUT-MEMBERS', '平面图剖切构件数量与截面尺寸', () => {
      const cols = plan.entities.filter(e => e.component_type === 'column');
      const walls = plan.entities.filter(e => e.component_type === 'wall');
      const bad = [];
      for (const c of cols) {
        const comp = model.byId.get(c.component_id);
        if (!units.isClose(c.w, comp.size[0]) || !units.isClose(c.h, comp.size[1])) bad.push(`${c.component_id} 截面 ${c.w}×${c.h}`);
      }
      const ok = cols.length === g.n_axes_x * g.n_axes_y && walls.length === 4 && bad.length === 0;
      return { pass: ok, detail: `柱切 ${cols.length}/${g.n_axes_x * g.n_axes_y}；墙切 ${walls.length}；截面异常 ${bad.length}` };
    });

    ck('E2-PLAN-EXTENT', '平面图外包尺寸=轴网+外墙带', () => {
      const colBox = unionRect(plan.entities, 'column');
      const wallBox = unionRect(plan.entities, 'wall');
      const min = [Math.min(colBox.min[0], wallBox.min[0]), Math.min(colBox.min[1], wallBox.min[1])];
      const max = [Math.max(colBox.max[0], wallBox.max[0]), Math.max(colBox.max[1], wallBox.max[1])];
      const exp = { min: [-(ox + t), -(oy + t)], max: [g.width_mm + ox + t, g.depth_mm + oy + t] };
      const ok = units.isClose(min[0], exp.min[0]) && units.isClose(min[1], exp.min[1]) &&
        units.isClose(max[0], exp.max[0]) && units.isClose(max[1], exp.max[1]);
      return {
        pass: ok,
        detail: `剖切构件外包 (${min[0]},${min[1]})~(${max[0]},${max[1]})；期望 (${exp.min[0]},${exp.min[1]})~(${exp.max[0]},${exp.max[1]})`
      };
    });

    ck('E3-ELEVATION-HEIGHTS', '立面楼层线与总高一致', () => {
      const levelLines = elev.entities.filter(e => e.kind === 'line' && e.style === 'outline' && e.y1 === e.y2);
      const zs = Array.from(new Set(levelLines.map(e => e.y1))).sort((a, b) => a - b);
      const expected = p.levels.map(l => l.elevation_mm);
      const ok = zs.length === expected.length && zs.every((z, i) => units.isClose(z, expected[i]));
      const dims = elev.entities.filter(e => e.kind === 'dim' && e.orientation === 'v').map(e => Number(e.text));
      const storyOk = p.storeys.every(s => dims.includes(s.height_mm));
      return {
        pass: ok && storyOk,
        detail: `楼层线 ${zs.join('/')}；层高标注 ${dims.join('/')}`
      };
    });

    ck('E4-SECTION-MEMBER-SIZES', '剖面构件厚度/深度与参数一致', () => {
      const colRects = sect.entities.filter(e => e.kind === 'rect' && /^COL-/.test(e.component_id || ''));
      const slabRects = sect.entities.filter(e => e.kind === 'rect' && /^SLB-/.test(e.component_id || ''));
      const beamRects = sect.entities.filter(e => e.kind === 'rect' && /^BMX-/.test(e.component_id || ''));
      const fndRects = sect.entities.filter(e => e.kind === 'rect' && /^FND-/.test(e.component_id || ''));
      const bad = [];
      for (const r of colRects) if (!units.isClose(r.w, p.structure.column.width_mm)) bad.push(`柱宽 ${r.w}`);
      for (const r of slabRects) if (!units.isClose(r.h, p.structure.slab.thickness_mm)) bad.push(`板厚 ${r.h}`);
      for (const r of beamRects) if (!units.isClose(r.h, p.structure.beam.depth_mm)) bad.push(`梁高 ${r.h}`);
      for (const r of fndRects) if (!units.isClose(r.h, p.structure.foundation.thickness_mm)) bad.push(`基础厚 ${r.h}`);
      const countOk = colRects.length === g.n_axes_x * model.storeys.length &&
        fndRects.length === g.n_axes_x;
      return {
        pass: bad.length === 0 && countOk,
        detail: `柱切 ${colRects.length}（期望 ${g.n_axes_x * model.storeys.length}）基础 ${fndRects.length}（期望 ${g.n_axes_x}）板 ${slabRects.length} 梁 ${beamRects.length}；异常 ${bad.length ? bad.slice(0, 4).join(',') : '无'}`
      };
    });

    ck('E5-PROVENANCE', '图纸实体可回溯到构件，且主要构件类型全覆盖', () => {
      const all = new Set();
      for (const pl of plans) for (const id of pl.provenance) all.add(id);
      for (const id of sect.provenance) all.add(id);
      const ratio = type => {
        const list = model.componentsByType(type);
        const hit = list.filter(c => all.has(c.id)).length;
        return { hit, total: list.length, ratio: list.length ? hit / list.length : 1 };
      };
      const f = ratio('foundation'), c = ratio('column'), w = ratio('wall');
      const slabLevels = new Set(model.componentsByType('slab').filter(x => all.has(x.id)).map(x => x.level));
      const bxLevels = new Set(model.componentsByType('beam_x').filter(x => all.has(x.id)).map(x => x.level));
      const byLevels = new Set(model.componentsByType('beam_y').filter(x => all.has(x.id)).map(x => x.level));
      const nSlab = model.levels.filter(l => l.has_slab).length;
      const ok = f.ratio === 1 && c.ratio === 1 && w.ratio === 1 &&
        slabLevels.size === nSlab && bxLevels.size === nSlab && byLevels.size === nSlab;
      return {
        pass: ok,
        detail: `基础 ${f.hit}/${f.total} 柱 ${c.hit}/${c.total} 墙 ${w.hit}/${w.total}；板/纵梁/横梁覆盖楼层 ${slabLevels.size}/${bxLevels.size}/${byLevels.size}（共 ${nSlab}）`
      };
    });

    ck('E6-DRAWING-ROUNDTRIP', '由图纸轴线与楼层线反推参数后重建模型一致', () => {
      // vertical axis lines in plan
      const vx = Array.from(new Set(plan.entities
        .filter(e => e.kind === 'line' && e.style === 'axis' && e.x1 === e.x2)
        .map(e => e.x1))).sort((a, b) => a - b);
      const hy = Array.from(new Set(plan.entities
        .filter(e => e.kind === 'line' && e.style === 'axis' && e.y1 === e.y2)
        .map(e => e.y1))).sort((a, b) => a - b);
      const zs = Array.from(new Set(elev.entities
        .filter(e => e.kind === 'line' && e.style === 'outline' && e.y1 === e.y2)
        .map(e => e.y1))).sort((a, b) => a - b);

      const spansOf = arr => arr.slice(1).map((v, i) => v - arr[i]);
      const xSpans = spansOf(vx), ySpans = spansOf(hy), heights = spansOf(zs);
      const rebuiltParams = JSON.parse(JSON.stringify(p));
      rebuiltParams.grid.x_spans_mm = xSpans;
      rebuiltParams.grid.y_spans_mm = ySpans;
      rebuiltParams.stories.heights_mm = heights;
      rebuiltParams.stories.names = heights.map((_, i) => `F${i + 1}`);
      rebuiltParams.stories.slabs_at = heights.map((_, i) => i === 0 ? null : `F${i + 1}`).filter(Boolean).concat([p.stories.roof_name]);
      rebuiltParams.program = p.program.map(z => Object.assign({}, z, {
        level: z.level === p.stories.names[0] ? 'F1' : z.level.replace(/^F\d+$/, m => m)
      })).filter(z => rebuiltParams.stories.names.includes(z.level));

      const rebuilt = modelMod.build(rebuiltParams);
      const sameGrid = units.isClose(rebuilt.grid.width_mm, g.width_mm) && units.isClose(rebuilt.grid.depth_mm, g.depth_mm);
      const sameLevels = rebuilt.levels.length === p.levels.length &&
        rebuilt.levels.every((l, i) => units.isClose(l.elevation_mm, p.levels[i].elevation_mm));
      const sameCounts = rebuilt.components.length === model.components.length;
      return {
        pass: sameGrid && sameLevels && sameCounts,
        detail: `反推 x=${xSpans.join('/')} y=${ySpans.join('/')} h=${heights.join('/')}；重建 ${rebuilt.components.length} 构件 vs 原 ${model.components.length}`
      };
    });

    const passed = results.filter(r => r.pass).length;
    return {
      model_hash: model.hash,
      drawings: {
        plan: { level: plan.level, cut_z_mm: plan.cut_z_mm, entities: plan.entities.length, provenance: plan.provenance.length },
        elevation: { side: elev.side, entities: elev.entities.length, provenance: elev.provenance.length },
        section: { axis: sect.axis, cut_y_mm: sect.cut_y_mm, entities: sect.entities.length, provenance: sect.provenance.length }
      },
      checks: results,
      summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length }
    };
  }

  const drawingChecks = { run, unionRect };
  ARCHKB.drawingChecks = drawingChecks;
  if (typeof module !== 'undefined' && module.exports) module.exports = drawingChecks;
})(typeof globalThis !== 'undefined' ? globalThis : this);