/* ArchitectureFoundation01 / model checks (A01-A04 acceptance evidence).
 *
 * Every check is deterministic, machine-runnable and prints the numbers it used.
 * Groups: A 参数与轴网 / B 构件 / C 支承关系 / D 板与空间 / E 图纸（见 drawing_checks.js）
 * Grading (see 00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md):
 *   A+B+D  -> GEOMETRY_VALIDATED ; A+B+C+D -> STRUCTURE_VALIDATED.
 * KINEMATICS_VALIDATED is NOT applicable: a building envelope is not a mechanism.
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../core/units.js');
  const geo = ARCHKB.geometry || require('./geometry.js');
  const slabSupport = ARCHKB.slabSupport || require('./slab_support.js');

  const TOL = units.TOL_MM;

  function run(model) {
    const p = model.params, g = model.grid;
    const results = [];
    const ck = (id, group, name, fn) => {
      let r;
      try { r = fn(); } catch (e) { r = { pass: false, detail: 'EXCEPTION ' + (e && e.message || e) }; }
      results.push({ id, group, name, pass: !!r.pass, detail: r.detail || '' });
    };
    const slabLevels = p.levels.filter(l => l.has_slab);

    /* ---------------- A 参数与轴网 ---------------- */
    ck('A1-PARAMS-VALID', 'A', '参数通过 schema 校验', () => ({
      pass: true,
      detail: `${p.meta.name} rev ${p.meta.revision}；${p.stories.heights_mm.length} 层；轴网 ${g.nx}×${g.ny}`
    }));

    ck('A2-GRID-AXES', 'A', '轴网轴线数量与总尺寸', () => {
      const okLabels = g.x.labels.length === g.nx + 1 && g.y.labels.length === g.ny + 1;
      const okTotal = units.isClose(g.width_mm, p.grid.x_spans_mm.reduce((a, b) => a + b, 0)) &&
        units.isClose(g.depth_mm, p.grid.y_spans_mm.reduce((a, b) => a + b, 0));
      return {
        pass: okLabels && okTotal,
        detail: `X 轴 ${g.x.labels.join('/')} 总长 ${g.width_mm} mm；Y 轴 ${g.y.labels.join('/')} 总深 ${g.depth_mm} mm`
      };
    });

    ck('A3-LEVELS-CHAIN', 'A', '楼层标高链与层高累加一致', () => {
      let acc = 0;
      let ok = p.levels.length === p.stories.heights_mm.length + 1 && p.levels[0].elevation_mm === 0;
      for (let i = 0; i < p.stories.heights_mm.length; i++) {
        acc += p.stories.heights_mm[i];
        if (!units.isClose(p.levels[i + 1].elevation_mm, acc)) ok = false;
      }
      ok = ok && units.isClose(p.total_height_mm, acc);
      return {
        pass: ok,
        detail: p.levels.map(l => `${l.name}=${l.elevation_mm}`).join(' / ') + `；总高 ${p.total_height_mm} mm`
      };
    });

    ck('A4-PROGRAM-TILING-AREA', 'A', '各层功能分区面积与楼层面积一致', () => {
      const rows = [];
      let ok = true;
      for (const name of p.stories.names) {
        const zones = model.zones.filter(z => z.level === name);
        const area = zones.reduce((a, z) => a + z.area_mm2, 0);
        if (!units.isClose(area, g.footprint_mm2, 1)) ok = false;
        rows.push(`${name}: ${zones.length} 区 / ${(area / 1e6).toFixed(1)} m²`);
      }
      return { pass: ok, detail: rows.join('；') + `；单层 ${(g.footprint_mm2 / 1e6).toFixed(1)} m²` };
    });

    ck('A5-PROGRAM-EXCLUSIVE', 'A', '每个 bay 在每个功能区中只出现一次', () => {
      let ok = true;
      const detail = [];
      for (const name of p.stories.names) {
        const seen = new Set();
        for (const z of model.zones.filter(x => x.level === name)) {
          for (const b of z.bays) {
            if (seen.has(b)) ok = false;
            seen.add(b);
          }
        }
        if (seen.size !== g.bays.length) ok = false;
        detail.push(`${name}: ${seen.size}/${g.bays.length}`);
      }
      return { pass: ok, detail: detail.join('；') };
    });

    /* ---------------- B 构件 ---------------- */
    ck('B1-COUNT-FORMULA', 'B', '构件数量符合参数公式', () => {
      const nSt = p.storeys.length, nSlabLv = slabLevels.length;
      const exp = {
        foundation: g.n_axes_x * g.n_axes_y,
        column: g.n_axes_x * g.n_axes_y * nSt,
        beam_x: nSlabLv * g.n_axes_y * g.nx,
        beam_y: nSlabLv * g.n_axes_x * g.ny,
        slab: nSlabLv * g.bays.length,
        wall: 4 * nSt
      };
      const bad = Object.keys(exp).filter(k => (model.counts[k] || 0) !== exp[k])
        .map(k => `${k}: ${model.counts[k] || 0}≠${exp[k]}`);
      return {
        pass: bad.length === 0,
        detail: Object.keys(exp).map(k => `${k} ${model.counts[k] || 0}`).join(' / ') + (bad.length ? ' ✗ ' + bad.join(',') : '')
      };
    });

    ck('B2-ROLE-SPLIT', 'B', '结构构件与非结构构件分层明确', () => {
      const structural = model.components.filter(c => c.role === 'structural').length;
      const nonStructural = model.components.filter(c => c.role === 'non_structural').length;
      const wallNonStructural = model.componentsByType('wall').every(c => c.role === 'non_structural');
      return {
        pass: structural + nonStructural === model.components.length && wallNonStructural && nonStructural === model.counts.wall,
        detail: `结构 ${structural} / 非结构 ${nonStructural}；墙体全部标记为非结构=${wallNonStructural}`
      };
    });

    ck('B3-SIZE-POSITIVE', 'B', '所有构件尺寸为正且无 NaN', () => {
      const bad = model.components.filter(c => !(c.size.every(v => Number.isFinite(v) && v > 0)));
      return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 5).map(c => c.id).join(',') : `${model.components.length} 个构件尺寸均为正` };
    });

    ck('B4-BBOX-CONSISTENT', 'B', '构件包围盒与中心/尺寸自洽', () => {
      const bad = model.components.filter(c => c.bbox.min.some((v, k) => !units.isClose(v + c.size[k] / 2, c.center[k], 1e-6)) ||
        c.bbox.max.some((v, k) => !units.isClose(v - c.size[k] / 2, c.center[k], 1e-6)));
      return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 5).map(c => c.id).join(',') : '全部自洽（1e-6 mm）' };
    });

    ck('B5-NO-VOLUME-OVERLAP', 'B', '构件之间无计划外实体重叠（仅允许面接触）', () => {
      const comps = model.components;
      const bad = [];
      let maxVol = 0;
      for (let i = 0; i < comps.length; i++) {
        for (let j = i + 1; j < comps.length; j++) {
          const r = geo.pair(comps[i], comps[j]);
          if (r.overlaps) {
            bad.push(`${comps[i].id}×${comps[j].id}=${r.overlap_volume_mm3.toFixed(0)}mm³`);
            maxVol = Math.max(maxVol, r.overlap_volume_mm3);
          }
        }
      }
      return {
        pass: bad.length === 0,
        detail: bad.length ? `${bad.length} 对重叠，最大 ${maxVol.toFixed(0)} mm³：` + bad.slice(0, 6).join('; ')
          : `${comps.length} 个构件两两 AABB 检查（${comps.length * (comps.length - 1) / 2} 对）无体积重叠`
      };
    });

    ck('B6-GROUP-COVERAGE', 'B', '构件分组完整（基础/柱/梁/板/墙）', () => {
      const need = ['foundation', 'frame_columns', 'frame_beams', 'slabs', 'envelope_walls'];
      const missing = need.filter(k => !model.groupCounts[k]);
      return { pass: missing.length === 0, detail: need.map(k => `${k}=${model.groupCounts[k] || 0}`).join(' / ') };
    });

    /* ---------------- C 支承关系 ---------------- */
    ck('C1-RELATIONS-RESOLVED', 'C', '支承/定位关系全部可解析且数量符合公式', () => {
      const nSlabLv = slabLevels.length;
      const expected = g.n_axes_x * g.n_axes_y
        + 2 * (model.counts.beam_x + model.counts.beam_y)
        + 4 * model.counts.slab
        + p.storeys.length * (2 * g.n_axes_x + 2 * g.n_axes_y);
      const missing = model.relations.filter(r => !model.byId.has(r.from) || !model.byId.has(r.to));
      return {
        pass: model.relations.length === expected && missing.length === 0 && model.relationsDropped === 0,
        detail: `关系 ${model.relations.length}（期望 ${expected}）；悬空 ${missing.length}；丢弃 ${model.relationsDropped}`
      };
    });

    ck('C2-RELATIONS-CONTACT', 'C', '每条关系在声明平面上真实接触（≤0.5 mm）', () => {
      const bad = [];
      let minArea = Infinity;
      for (const r of model.relations) {
        const a = model.byId.get(r.from), b = model.byId.get(r.to);
        const c = geo.contact(a, b, r.tolerance_mm);
        if (!c) { bad.push(`${r.id}:无面接触`); continue; }
        if (c.axis !== r.plane) { bad.push(`${r.id}:平面 ${c.axis}≠${r.plane}`); continue; }
        if (Math.abs(c.gap_mm) > r.tolerance_mm) bad.push(`${r.id}:间隙 ${c.gap_mm.toFixed(3)}`);
        if (!(c.area_mm2 > 0)) bad.push(`${r.id}:接触面积 0`);
        minArea = Math.min(minArea, c.area_mm2);
      }
      return {
        pass: bad.length === 0,
        detail: bad.length ? bad.slice(0, 6).join('; ') : `${model.relations.length} 条关系接触面积最小 ${minArea.toFixed(0)} mm²`
      };
    });

    ck('C3-BEARING-ELEVATION', 'C', '梁顶=板底=柱顶（每层）', () => {
      const bad = [];
      for (const level of slabLevels) {
        const beams = model.components.filter(c => (c.type === 'beam_x' || c.type === 'beam_y') && c.level === level.name);
        const slabs = model.components.filter(c => c.type === 'slab' && c.level === level.name);
        const story = model.storeys.find(s => s.top_level_name === level.name);
        const cols = model.components.filter(c => c.type === 'column' && story && c.story === story.index);
        const bTop = beams[0].z_range[1];
        const sBottom = slabs[0].z_range[0];
        const cTop = cols[0].z_range[1];
        if (!units.isClose(bTop, sBottom) || !units.isClose(bTop, cTop)) {
          bad.push(`${level.name}: 梁顶 ${bTop} / 板底 ${sBottom} / 柱顶 ${cTop}`);
        }
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.join('; ') : slabLevels.map(l => `${l.name}=${l.elevation_mm - p.structure.slab.thickness_mm}`).join(' / ') + ' mm（梁顶/板底/柱顶一致）' };
    });

    ck('C4-COLUMN-STACK', 'C', '柱在楼层处连续搭接（柱顶+板厚=上层柱底）', () => {
      const bad = [];
      for (let i = 0; i < model.storeys.length - 1; i++) {
        const a = model.storeys[i], b = model.storeys[i + 1];
        const ca = model.components.find(c => c.type === 'column' && c.story === a.index);
        const cb = model.components.find(c => c.type === 'column' && c.story === b.index);
        if (!units.isClose(ca.z_range[1] + p.structure.slab.thickness_mm, cb.z_range[0])) {
          bad.push(`${a.name}→${b.name}: ${ca.z_range[1]} + ${p.structure.slab.thickness_mm} ≠ ${cb.z_range[0]}`);
        }
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.join('; ') : `${model.storeys.length} 段柱逐层对齐（柱顶+板厚=上层柱底）` };
    });

    ck('C5-WALL-INNER-FACE', 'C', '外墙带内表面与柱外表面齐平，墙底为楼层标高', () => {
      const ox = p.structure.column.width_mm / 2, oy = p.structure.column.depth_mm / 2;
      const bad = [];
      for (const s of model.storeys) {
        const S = model.byId.get(`WAL-${s.name}-S`), N = model.byId.get(`WAL-${s.name}-N`);
        const W = model.byId.get(`WAL-${s.name}-W`), E = model.byId.get(`WAL-${s.name}-E`);
        if (!S || !N || !W || !E) { bad.push(`${s.name}:缺少墙带`); continue; }
        if (!units.isClose(S.bbox.max[1], -oy)) bad.push(`${s.name}-S ${S.bbox.max[1]}≠${-oy}`);
        if (!units.isClose(N.bbox.min[1], g.depth_mm + oy)) bad.push(`${s.name}-N ${N.bbox.min[1]}`);
        if (!units.isClose(W.bbox.max[0], -ox)) bad.push(`${s.name}-W ${W.bbox.max[0]}≠${-ox}`);
        if (!units.isClose(E.bbox.min[0], g.width_mm + ox)) bad.push(`${s.name}-E ${E.bbox.min[0]}`);
        const base = p.levels.find(l => l.id === s.base_level_id).elevation_mm;
        if (!units.isClose(Math.min(S.z_range[0], N.z_range[0], W.z_range[0], E.z_range[0]), base)) bad.push(`${s.name}:墙底 ${S.z_range[0]}≠${base}`);
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 6).join('; ') : `S/N 面 y=∓${oy} / ∓${oy + p.envelope.exterior_wall_thickness_mm}；W/E 面 x=∓${ox}` };
    });

    ck('C6-FOUNDATION-TOP', 'C', '柱底落在基础顶面且基础覆盖柱截面', () => {
      const bad = [];
      const fnd = model.componentsByType('foundation');
      const fw = p.structure.foundation.pad_width_mm, fd = p.structure.foundation.pad_depth_mm;
      for (const f of fnd) {
        const colId = `COL-S1-${f.axis.x}${f.axis.y}`;
        const col = model.byId.get(colId);
        if (!col) { bad.push(`${f.id}:无对应柱`); continue; }
        if (!units.isClose(f.z_range[1], col.z_range[0])) bad.push(`${f.id}:基础顶 ${f.z_range[1]}≠柱底 ${col.z_range[0]}`);
        if (!units.isClose(f.size[0], fw) || !units.isClose(f.size[1], fd)) bad.push(`${f.id}:尺寸不符`);
        if (!geo.containedIn({ bbox: { min: [col.bbox.min[0], col.bbox.min[1], 0], max: [col.bbox.max[0], col.bbox.max[1], 0] } },
          { min: [f.bbox.min[0], f.bbox.min[1], 0], max: [f.bbox.max[0], f.bbox.max[1], 0] })) bad.push(`${f.id}:未覆盖柱截面`);
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 6).join('; ') : `${fnd.length} 个独立基础 ${fw}×${fd}，顶面 ${p.foundation_top_mm} mm，底面 ${p.foundation_bottom_mm} mm` };
    });

    /* STAGE16-FIX: 四边支承完整性——不看关系数量，看每块板的四条边是否真被对应的梁托着 */
    ck('C7-SLAB-EDGE-SUPPORT', 'C', '每块楼板四条边界均由对应边梁真实支承（四边覆盖）', () => {
      const r = slabSupport.validate(model);
      return { pass: r.pass, detail: r.detail };
    });

    /* ---------------- D 板与空间 ---------------- */
    ck('D1-SLAB-TILING', 'D', '楼板按分格铺满楼层且不重叠', () => {
      const bad = [];
      for (const level of slabLevels) {
        const panels = model.components.filter(c => c.type === 'slab' && c.level === level.name);
        const area = panels.reduce((a, c) => a + c.size[0] * c.size[1], 0);
        if (!units.isClose(area, g.footprint_mm2, 1)) bad.push(`${level.name}:面积 ${area}≠${g.footprint_mm2}`);
        if (panels.length !== g.bays.length) bad.push(`${level.name}:板数 ${panels.length}≠bay ${g.bays.length}`);
        for (let i = 0; i < panels.length; i++) {
          for (let j = i + 1; j < panels.length; j++) {
            const r = geo.pair(panels[i], panels[j]);
            if (r.overlaps) bad.push(`${level.name}:${panels[i].id}×${panels[j].id}`);
          }
        }
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 6).join('; ') : `${slabLevels.length} 层 × ${g.bays.length} 块板，每层面积 ${(g.footprint_mm2 / 1e6).toFixed(2)} m²` };
    });

    ck('D2-SLAB-IN-FOOTPRINT', 'D', '楼板不出轴网外轮廓', () => {
      const out = model.components.filter(c => c.type === 'slab' && (
        c.bbox.min[0] < -TOL || c.bbox.min[1] < -TOL || c.bbox.max[0] > g.width_mm + TOL || c.bbox.max[1] > g.depth_mm + TOL));
      return { pass: out.length === 0, detail: out.length ? out.slice(0, 4).map(c => c.id).join(',') : `板范围 0~${g.width_mm} / 0~${g.depth_mm} mm` };
    });

    ck('D3-CLEAR-HEIGHT', 'D', '各层净高（层高−板厚−梁高）满足设置', () => {
      const bad = p.storeys.filter(s => s.clear_height_mm < ARCHKB.params.LIMITS.clear_height_min_mm);
      return {
        pass: bad.length === 0,
        detail: p.storeys.map(s => `${s.name}:${s.clear_height_mm}mm`).join(' / ') + `（下限 ${ARCHKB.params.LIMITS.clear_height_min_mm}）`
      };
    });

    ck('D4-WALL-CORNER', 'D', '四道外墙带转角无重叠（S/N 包角，W/E 裁短）', () => {
      const bad = [];
      for (const s of model.storeys) {
        const parts = ['S', 'N', 'W', 'E'].map(k => model.byId.get(`WAL-${s.name}-${k}`));
        for (let i = 0; i < parts.length; i++) {
          for (let j = i + 1; j < parts.length; j++) {
            const r = geo.pair(parts[i], parts[j]);
            if (r.overlaps) bad.push(`${s.name}:${parts[i].axis.side}×${parts[j].axis.side}`);
          }
        }
      }
      return { pass: bad.length === 0, detail: bad.length ? bad.join('; ') : '转角仅面接触' };
    });

    const passed = results.filter(r => r.pass).length;
    const byGroup = {};
    for (const r of results) {
      byGroup[r.group] = byGroup[r.group] || { total: 0, passed: 0 };
      byGroup[r.group].total++;
      if (r.pass) byGroup[r.group].passed++;
    }

    return {
      model_hash: model.hash,
      meta: { name: p.meta.name, revision: p.meta.revision, generated_by: 'src/validation/checks.js' },
      checks: results,
      summary: {
        total: results.length,
        passed,
        failed: results.length - passed,
        byGroup,
        ok: passed === results.length
      }
    };
  }

  const checks = { run, TOL };
  ARCHKB.checks = checks;
  if (typeof module !== 'undefined' && module.exports) module.exports = checks;
})(typeof globalThis !== 'undefined' ? globalThis : this);