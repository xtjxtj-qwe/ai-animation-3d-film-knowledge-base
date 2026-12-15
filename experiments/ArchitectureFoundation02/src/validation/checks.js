/* ArchitectureFoundation02 / 结构体系与竖向空间校验（ARCH-05 ~ ARCH-09 的判定口）。
 *
 * 设计原则（沿用 Stage 16 + 统一验收标准）：
 *   1. 每一项都是几何判定，不是名称判定：梁端必须真的碰到柱面，墙必须真的对齐。
 *   2. 不写死数量：期望值由参数推导（层数、轴网、分格、踏步/踢面）。
 *   3. 负向可检出：tests/run_node_tests.js 会真的删构件/错位/改标高，检查必须报错。
 *
 * 复用：geometry.js（面接触/AABB）、slab_support.js（板四边支承）来自 Stage 16。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const geo = ARCHKB.geometry || require('../../../ArchitectureFoundation01/src/validation/geometry.js');
  const slabSupport = ARCHKB.slabSupport || require('../../../ArchitectureFoundation01/src/validation/slab_support.js');

  const TOL = units.TOL_MM;

  function touch(a, b, axis) {
    const c = geo.contact(a, b, TOL);
    if (!c) return { ok: false, why: '无面接触' };
    if (axis && c.axis !== axis) return { ok: false, why: `接触轴 ${c.axis} ≠ ${axis}` };
    if (Math.abs(c.gap_mm) > TOL) return { ok: false, why: `间隙 ${c.gap_mm.toFixed(3)}` };
    if (!(c.area_mm2 > 0)) return { ok: false, why: '接触面积 0' };
    return { ok: true, c };
  }

  const overlapVolume = (a, b) => geo.pair(a, b).overlap_volume_mm3;

  function insideRect(c, r, tol = TOL) {
    return c.bbox.min[0] >= r.x0 - tol && c.bbox.max[0] <= r.x1 + tol &&
      c.bbox.min[1] >= r.y0 - tol && c.bbox.max[1] <= r.y1 + tol;
  }

  /* ---------------- 检查集合 ---------------- */
  function run(model) {
    const p = model.params;
    const g = model.grid;
    const h = p.storey_height_mm;
    const slab = p.slab_mm;
    const checks = [];
    const add = (id, group, name, pass, detail) => checks.push({ id, group, name, pass: !!pass, detail });

    const byType = t => model.componentsByType(t);
    const rel = (kind, from) => model.relations.filter(r => r.kind === kind && (!from || r.from === from));

    /* A. 构件与几何基本合法性 ---------------------------------------------- */
    (function A1() {
      const ids = new Set();
      const bad = [];
      for (const c of model.components) {
        if (ids.has(c.id)) bad.push(`重复 ID ${c.id}`);
        ids.add(c.id);
        if (c.size.some(v => !(v > 0))) bad.push(`${c.id} 尺寸非正`);
        if (!model.levels.some(l => l.name === c.level)) bad.push(`${c.id} 楼层 ${c.level} 不存在`);
      }
      add('A1-COMPONENT-VALID', 'A', '构件 ID 唯一、尺寸为正、楼层有效', bad.length === 0,
        bad.length ? bad.slice(0, 4).join('; ') : `${model.components.length} 构件全部合法`);
    })();

    (function A2() {
      const errs = [];
      for (const lv of model.levels) {
        const want = lv.name === 'RF' ? p.storeys.length * h : (lv.index - 1) * h;
        if (!units.isClose(lv.z, want, TOL)) errs.push(`${lv.name} 标高 ${lv.z} ≠ ${want}`);
      }
      if (!units.isClose(model.bbox.max[2], p.storeys.length * h, TOL)) errs.push(`模型顶 ${model.bbox.max[2]} ≠ ${p.storeys.length * h}`);
      if (!units.isClose(model.bbox.min[2], -p.foundation.depth, TOL)) errs.push(`模型底 ${model.bbox.min[2]} ≠ ${-p.foundation.depth}`);
      add('A2-LEVEL-DATUM', 'A', '楼层标高与模型总高符合参数推导', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${model.levels.length} 个标高，总高 ${p.storeys.length * h} mm`);
    })();

    (function A3() {
      const cs = model.components;
      const bad = [];
      for (let i = 0; i < cs.length; i++) {
        for (let j = i + 1; j < cs.length; j++) {
          const v = overlapVolume(cs[i], cs[j]);
          if (v > 1000) bad.push(`${cs[i].id} × ${cs[j].id} 重叠 ${Math.round(v / 1000)}k mm³`);
        }
      }
      add('A3-NO-INTERPENETRATION', 'A', '构件之间无未声明的体积穿插', bad.length === 0,
        bad.length ? `${bad.length} 处：${bad.slice(0, 4).join('; ')}` : `${cs.length} 构件两两比对，0 处体积穿插`);
    })();

    (function A4() {
      const ids = new Set();
      const errs = [];
      for (const r of model.relations) {
        if (ids.has(r.id)) errs.push(`重复关系 ID ${r.id}`);
        ids.add(r.id);
        if (!model.byId.has(r.from) || !model.byId.has(r.to)) errs.push(`${r.id} 指向不存在的构件`);
      }
      add('A4-RELATION-INTEGRITY', 'A', '关系 ID 唯一且两端构件都存在', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${model.relations.length} 条关系全部可追溯`);
    })();

    /* B. 梁柱框架 ---------------------------------------------------------- */
    (function B1() {
      const beams = model.components.filter(c => c.type === 'beam_x' || c.type === 'beam_y');
      const errs = [];
      for (const b of beams) {
        const rs = rel('beam_end_on_column', b.id);
        if (rs.length !== 2) { errs.push(`${b.id} 梁端支承关系 ${rs.length} 条（应为 2）`); continue; }
        const axis = b.type === 'beam_x' ? 'x' : 'y';
        for (const r of rs) {
          const col = model.byId.get(r.to);
          if (!col || col.type !== 'column') { errs.push(`${r.id} 未指向柱`); continue; }
          const t = touch(b, col, axis);
          if (!t.ok) errs.push(`${r.id} ${t.why}`);
          if (!units.isClose(b.z_range[1], col.z_range[1], TOL)) errs.push(`${r.id} 梁顶 ${b.z_range[1]} ≠ 柱顶 ${col.z_range[1]}`);
        }
      }
      add('B1-BEAM-ENDS-ON-COLUMN', 'B', '每根主梁两端真实支承在柱上（梁顶=柱顶）', errs.length === 0,
        errs.length ? `${errs.length} 项问题：${errs.slice(0, 3).join('; ')}` : `${beams.length} 根主梁 × 2 端全部接触柱面`);
    })();

    (function B2() {
      const secs = byType('beam_secondary');
      const errs = [];
      for (const b of secs) {
        const rs = rel('beam_end_on_beam', b.id);
        if (rs.length !== 2) { errs.push(`${b.id} 次梁端部关系 ${rs.length} 条`); continue; }
        for (const r of rs) {
          const host = model.byId.get(r.to);
          if (!host || host.type !== 'beam_y') { errs.push(`${r.id} 未指向主梁`); continue; }
          const t = touch(b, host, 'x');
          if (!t.ok) errs.push(`${r.id} ${t.why}`);
          if (!units.isClose(b.z_range[1], host.z_range[1], TOL)) errs.push(`${r.id} 次梁顶 ${b.z_range[1]} ≠ 主梁顶 ${host.z_range[1]}`);
        }
      }
      add('B2-SECONDARY-ON-PRIMARY', 'B', '次梁两端支承在主梁上且梁顶齐平', errs.length === 0,
        errs.length ? `${errs.length} 项问题：${errs.slice(0, 3).join('; ')}` : `${secs.length} 根次梁两级传力关系成立`);
    })();

    (function B3() {
      const cols = byType('column');
      const errs = [];
      for (const c of cols) {
        const onX = g.x.positions.some(v => units.isClose(v, c.center[0], TOL));
        const onY = g.y.positions.some(v => units.isClose(v, c.center[1], TOL));
        if (!onX || !onY) errs.push(`${c.id} 不在轴网交点上`);
      }
      const want = g.n_axes_x * g.n_axes_y * p.storeys.length;
      if (cols.length !== want) errs.push(`柱段数 ${cols.length} ≠ 轴网交点 ${g.n_axes_x * g.n_axes_y} × ${p.storeys.length}`);
      add('B3-COLUMN-ON-GRID', 'B', '柱段全部落在轴网交点、数量=交点数×层数', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${cols.length} 段柱 / ${g.n_axes_x * g.n_axes_y} 个交点`);
    })();

    /* C. 楼板与核心筒楼面 -------------------------------------------------- */
    (function C1() {
      const v = slabSupport.validate(model);
      add('C1-SLAB-EDGE-SUPPORT', 'C', '楼板四边由主梁支承且接触真实', v.pass, v.detail);
    })();

    (function C2() {
      const errs = [];
      for (const s of byType('slab')) {
        const lv = model.levels.find(l => l.name === s.level);
        if (!lv) { errs.push(`${s.id} 楼层无效`); continue; }
        if (!units.isClose(s.z_range[1], lv.z, TOL)) errs.push(`${s.id} 板顶 ${s.z_range[1]} ≠ 标高 ${lv.z}`);
        if (!units.isClose(s.z_range[1] - s.z_range[0], slab, TOL)) errs.push(`${s.id} 板厚异常`);
        for (const r of rel('slab_on_beam', s.id)) {
          const b = model.byId.get(r.to);
          if (!b) { errs.push(`${r.id} 梁不存在`); continue; }
          if (!units.isClose(b.z_range[1], s.z_range[0], TOL)) errs.push(`${r.id} 梁顶 ${b.z_range[1]} ≠ 板底 ${s.z_range[0]}`);
        }
      }
      add('C2-SLAB-LEVEL-MATCH', 'C', '板顶=楼层标高、板厚一致、梁顶=板底', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${byType('slab').length} 块板标高与梁板关系一致`);
    })();

    (function C3() {
      const floors = byType('core_floor');
      const errs = [];
      for (const f of floors) {
        const rs = rel('core_floor_on_wall', f.id);
        if (!rs.length) { errs.push(`${f.id} 无筒壁/井壁支承关系`); continue; }
        let okAny = false;
        for (const r of rs) {
          const w = model.byId.get(r.to);
          if (!w) { errs.push(`${r.id} 墙不存在`); continue; }
          if (touch(f, w, 'z').ok) okAny = true;
        }
        if (!okAny) errs.push(`${f.id} 与声明墙体无真实接触`);
        if (!insideRect(f, { x0: p.core.x0, x1: p.core.x1, y0: p.core.y0, y1: p.core.y1 })) errs.push(`${f.id} 超出核心筒范围`);
      }
      const want = (p.storeys.length - 1) * 2;
      if (floors.length !== want) errs.push(`核心筒楼面 ${floors.length} ≠ 期望 ${want}`);
      add('C3-CORE-FLOOR-SUPPORT', 'C', '核心筒楼面落在筒壁/井道壁上且不越界', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${floors.length} 块核心筒楼面均有真实支承`);
    })();

    /* D. 竖向连续性 -------------------------------------------------------- */
    (function D1() {
      const cols = byType('column');
      const byAxes = new Map();
      for (const c of cols) {
        if (!byAxes.has(c.axes)) byAxes.set(c.axes, []);
        byAxes.get(c.axes).push(c);
      }
      const errs = [];
      for (const [axes, segs] of byAxes) {
        segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
        if (segs.length !== p.storeys.length) errs.push(`${axes} 柱段 ${segs.length} ≠ ${p.storeys.length}`);
        for (let i = 0; i + 1 < segs.length; i++) {
          const a = segs[i], b = segs[i + 1];
          if (!units.isClose(a.z_range[1] + slab, b.z_range[0], TOL)) errs.push(`${axes} ${a.id}顶+板厚 ≠ ${b.id}底`);
          if (!units.isClose(a.center[0], b.center[0], TOL) || !units.isClose(a.center[1], b.center[1], TOL)) errs.push(`${axes} 上下柱段平面错位`);
          const r = model.relations.find(x => x.kind === 'column_continues_through_slab' && x.from === a.id && x.to === b.id);
          if (!r) errs.push(`${axes} 缺少 ${a.id}→${b.id} 连续关系`);
        }
      }
      const wantChains = g.n_axes_x * g.n_axes_y;
      if (byAxes.size !== wantChains) errs.push(`柱链 ${byAxes.size} ≠ ${wantChains}`);
      add('D1-COLUMN-CONTINUITY', 'D', '柱按层分段但竖向连续（段顶+板厚=上段底，有显式连接关系）', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${byAxes.size} 条柱链 × ${p.storeys.length} 段，段间关系齐全`);
    })();

    (function D2() {
      const walls = model.components.filter(c => (c.type === 'wall_shear' || c.type === 'wall_core') && !/-L$/.test(c.id));
      const groups = new Map();
      for (const w of walls) {
        const key = w.type === 'wall_shear' ? `SW:${w.wall_tag}` : `CORE:${w.id.replace(/-S\d+-/, '-S*-')}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(w);
      }
      const errs = [];
      for (const [key, segs] of groups) {
        segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
        if (segs.length !== p.storeys.length) errs.push(`${key} 段数 ${segs.length} ≠ ${p.storeys.length}`);
        for (let i = 0; i + 1 < segs.length; i++) {
          const a = segs[i], b = segs[i + 1];
          if (!units.isClose(a.z_range[1] + slab, b.z_range[0], TOL)) errs.push(`${key} 竖向不连续`);
          if (!units.isClose(a.center[0], b.center[0], TOL) || !units.isClose(a.center[1], b.center[1], TOL)) errs.push(`${key} 平面错位`);
          if (!units.isClose(a.size[0], b.size[0], TOL) || !units.isClose(a.size[1], b.size[1], TOL)) errs.push(`${key} 截面变化未声明`);
        }
      }
      add('D2-WALL-CONTINUITY', 'D', '剪力墙与筒壁上下层连续、不错位、不无故变截面', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${groups.size} 组墙链均连续（含门洞两侧）`);
    })();

    (function D3() {
      const errs = [];
      const nBays = g.bays.length;
      for (const lv of model.levels) {
        if (!lv.has_slab) continue;
        const slabs = byType('slab').filter(s => s.level === lv.name);
        const want = lv.kind === 'roof' ? nBays : nBays - 1;
        if (slabs.length !== want) errs.push(`${lv.name} 板 ${slabs.length} ≠ ${want}`);
        for (const s of slabs) {
          const rs = rel('slab_on_beam', s.id);
          if (rs.length !== 4) errs.push(`${s.id} 四边关系 ${rs.length}`);
          const slv = model.levels.find(l => l.name === s.level);
          if (!units.isClose(s.z_range[1], slv.z, TOL)) errs.push(`${s.id} 板顶 ≠ 标高`);
        }
        if (lv.kind === 'floor') {
          const cf = byType('core_floor').filter(f => f.level === lv.name);
          if (cf.length !== 2) errs.push(`${lv.name} 核心筒楼面 ${cf.length} ≠ 2`);
        }
      }
      add('D3-LEVEL-PLATE-COMPLETE', 'D', '每个有板层的楼板数量/四边关系/核心筒楼面齐全', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${p.derived.slab_levels.length} 个有板层（5 层楼板 + 屋面）`);
    })();

    (function D4() {
      const errs = [];
      const sum = p.storeys.reduce((a, s) => a + (s.z1 - s.z0), 0);
      if (!units.isClose(sum, p.storeys.length * h, TOL)) errs.push(`层高累计 ${sum} ≠ ${p.storeys.length * h}`);
      for (const s of p.storeys) {
        if (!units.isClose(s.clear_height, h - slab, TOL)) errs.push(`S${s.index} 净高 ${s.clear_height} ≠ ${h - slab}`);
      }
      add('D4-VERTICAL-HEIGHT', 'D', '层高/净高/总高由参数推导一致', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${p.storeys.length} 层 × ${h} = ${p.storeys.length * h} mm，净高 ${h - slab}`);
    })();

    /* E. 竖向交通 ---------------------------------------------------------- */
    (function E1() {
      const errs = [];
      const riser = p.stair.riser, tt = p.stair.tread_thickness, rt = p.stair.riser_thickness;
      const nT = p.derived.treads_per_flight;
      for (const s of p.storeys) {
        const seq = [];
        const need = [];
        for (let k = 1; k <= nT; k++) need.push(`STAIR-${s.index}-A-${k}`);
        need.push(`STAIR-${s.index}-MID`);
        for (let k = 1; k <= nT; k++) need.push(`STAIR-${s.index}-B-${k}`);
        let missing = 0;
        for (const id of need) {
          const c = model.byId.get(id);
          if (!c) { missing++; continue; }
          seq.push(c.z_range[1]);
        }
        if (missing) { errs.push(`S${s.index} 缺少 ${missing} 级踏面/平台（应 ${need.length} 件）`); continue; }
        seq.push(s.z1);
        let prev = s.z0;
        for (const top of seq) {
          if (!units.isClose(top - prev, riser, TOL)) errs.push(`S${s.index} 踢面 ${(top - prev).toFixed(1)} ≠ ${riser}`);
          prev = top;
        }

        /* 每一级必须有独立踢面板：高 + 踏面厚 = 150，顶面顶住踏面底，宽度 = riser_thickness，
           且位于该级踏面的前缘（A 跑在前缘 +x 侧，B 跑在前缘 -x 侧）。 */
        for (const f of ['A', 'B']) {
          for (let k = 1; k <= nT; k++) {
            const t = model.byId.get(`STAIR-${s.index}-${f}-${k}`);
            const rb = model.byId.get(`STAIR-${s.index}-${f}-${k}-R`);
            if (!t) { errs.push(`S${s.index}${f}-${k} 踏面缺失`); continue; }
            if (!rb) { errs.push(`S${s.index}${f}-${k} 踢面板缺失`); continue; }
            if (!units.isClose(rb.size[2] + tt, riser, TOL)) errs.push(`${rb.id} 踢面板 ${rb.size[2]} + 踏面 ${tt} ≠ ${riser}`);
            if (!units.isClose(rb.z_range[1], t.z_range[0], TOL)) errs.push(`${rb.id} 顶 ${rb.z_range[1]} ≠ 踏面底 ${t.z_range[0]}`);
            if (!units.isClose(rb.z_range[0], t.z_range[0] - (riser - tt), TOL)) errs.push(`${rb.id} 底标高与踢面高不符`);
            if (!units.isClose(rb.size[0], rt, TOL)) errs.push(`${rb.id} 踢面板宽 ${rb.size[0]} ≠ ${rt}`);
            if (f === 'A' && !units.isClose(rb.bbox.min[0], t.bbox.min[0], TOL)) errs.push(`${rb.id} 不在踏面前缘（+x）`);
            if (f === 'B' && !units.isClose(rb.bbox.max[0], t.bbox.max[0], TOL)) errs.push(`${rb.id} 不在踏面前缘（-x）`);
          }
        }
      }
      add('E1-STAIR-RISERS', 'E', '每层 26 个竖向高差、逐级=踢面高；每一级都有踢面板且高+踏面厚=踢面高', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${p.derived.risers_per_storey} 个高差/层 × ${p.storeys.length} 层，踢面板 ${riser - tt}+${tt}=${riser} mm`);
    })();

    (function E2() {
      const errs = [];
      const nT = p.derived.treads_per_flight;
      const tread = p.stair.tread, tt = p.stair.tread_thickness;
      const fw = p.stair.flight_width;
      const well = p.stair.well;
      for (const s of p.storeys) {
        for (const f of ['A', 'B']) {
          const steps = [];
          let lost = 0;
          for (let k = 1; k <= nT; k++) {
            const st = model.byId.get(`STAIR-${s.index}-${f}-${k}`);
            if (!st) { lost++; continue; }
            steps.push(st);
          }
          if (lost) { errs.push(`S${s.index}${f} 缺少 ${lost} 块踏面`); continue; }
          for (const st of steps) {
            if (!units.isClose(st.size[0], tread, TOL)) errs.push(`${st.id} 踏面深 ${st.size[0]} ≠ ${tread}`);
            if (!units.isClose(st.size[2], tt, TOL)) errs.push(`${st.id} 踏面厚 ${st.size[2]} ≠ ${tt}（踏面厚度必须独立且恒定）`);
            if (!units.isClose(st.size[1], fw, TOL)) errs.push(`${st.id} 梯段宽 ${st.size[1]} ≠ ${fw}`);
            if (!insideRect(st, well)) errs.push(`${st.id} 超出楼梯井`);
          }
          steps.sort((a, b) => a.center[0] - b.center[0]);
          for (let i = 0; i + 1 < steps.length; i++) {
            const gap = steps[i + 1].bbox.min[0] - steps[i].bbox.max[0];
            if (!units.isClose(gap, 0, TOL)) errs.push(`S${s.index}${f} 第 ${i + 1}/${i + 2} 级间有 ${gap.toFixed(1)} 缝隙`);
          }
          /* 沿上行方向逐级升高：A 跑 +x，B 跑 -x。位置顺序与编号必须一致，
             否则就是梯段方向接反（踢面会朝下）。 */
          const upOrder = f === 'A' ? steps : steps.slice().reverse();
          for (let i = 0; i + 1 < upOrder.length; i++) {
            const rise = upOrder[i + 1].z_range[1] - upOrder[i].z_range[1];
            if (!units.isClose(rise, p.stair.riser, TOL)) errs.push(`S${s.index}${f} ${upOrder[i].id}→${upOrder[i + 1].id} 上升 ${rise.toFixed(1)}（方向或标高错误）`);
          }
          /* 梯梁：不是垫块，是连续支承链的一部分。每级两块（两侧），梁顶=踏面底，梁高恒定 */
          const sw = p.stair.stringer.width, sd = p.stair.stringer.depth;
          for (const side of [1, 2]) {
            for (let k = 1; k <= nT; k++) {
              const sg = model.byId.get(`STAIR-${s.index}-${f}-STR-${side}-${k}`);
              if (!sg) { errs.push(`STAIR-${s.index}-${f}-STR-${side}-${k} 梯梁段缺失`); continue; }
              if (!units.isClose(sg.size[1], sw, TOL)) errs.push(`${sg.id} 梁宽 ${sg.size[1]} ≠ ${sw}`);
              if (!units.isClose(sg.size[2], sd, TOL)) errs.push(`${sg.id} 梁高 ${sg.size[2]} ≠ ${sd}`);
              if (!units.isClose(sg.z_range[1], model.byId.get(`STAIR-${s.index}-${f}-${k}`).z_range[0], TOL)) errs.push(`${sg.id} 梁顶未顶住踏面底`);
            }
          }
          /* 同层楼梯构件之间不得有未声明的体积穿插（踏面/踢面/梯梁/平台）。
             梯梁与踏面之间只有 z 向贴面，若梁顶抬高就会在这里暴露。 */
          const parts = model.components.filter(c => c.type.indexOf('stair_') === 0 && c.level === s.level_below);
          for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
            const v = overlapVolume(parts[i], parts[j]);
            if (v > 1000) errs.push(`${parts[i].id} × ${parts[j].id} 穿插 ${Math.round(v / 1000)}k mm³`);
          }
        }
      }
      add('E2-STAIR-TREADS', 'E', '踏面深度/厚度恒定、逐级连续、方向正确、梯梁顶托踏面底、楼梯构件互不穿插', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${nT} 级/跑 × 2 跑 × ${p.storeys.length} 层，踏面 ${tread}×${tt}，梯梁 ${p.stair.stringer.width}×${p.stair.stringer.depth}`);
    })();

    (function E3() {
      const errs = [];
      const midZ = p.derived.mid_landing_z_mm;
      const lt = p.stair.landing_thickness, riser = p.stair.riser, nT = p.derived.treads_per_flight;
      for (const s of p.storeys) {
        const low = model.byId.get(`STAIR-${s.index}-LOW`);
        const mid = model.byId.get(`STAIR-${s.index}-MID`);
        if (!low || !mid) { errs.push(`S${s.index} 平台缺失`); continue; }
        if (!units.isClose(low.z_range[1], s.z0, TOL)) errs.push(`${low.id} 顶 ${low.z_range[1]} ≠ 楼层 ${s.z0}`);
        if (!units.isClose(mid.z_range[1], s.z0 + midZ, TOL)) errs.push(`${mid.id} 顶 ${mid.z_range[1]} ≠ 半层 ${s.z0 + midZ}`);
        if (!units.isClose(low.size[2], lt, TOL)) errs.push(`${low.id} 厚 ${low.size[2]} ≠ ${lt}（平台厚=踢面高，边缘即第 13 级踢面）`);
        if (!units.isClose(mid.size[2], lt, TOL)) errs.push(`${mid.id} 厚 ${mid.size[2]} ≠ ${lt}`);
        const eWall = model.byId.get(`CORE-W-S${s.index}-E-1`);
        if (!touch(mid, eWall, 'x').ok) errs.push(`${mid.id} 未搭在东侧筒壁`);
        if (s.index > 1) {
          const plate = model.byId.get(`CORE-FLOOR-${s.level_below}-S`);
          if (!touch(low, plate, 'y').ok) errs.push(`${low.id} 与同层核心筒楼面不连续`);
        }
        /* 四处必须真实衔接（面接触，不是贴边）：
           1) 楼层平台 ← A 跑起步踢面板（z）
           2) 中间平台 ← B 跑起步踢面板（z）
           3) 中间平台底 ← A 跑末级踏面顶（z）
           4) 上层楼层平台底 ← B 跑末级踏面顶（z） */
        const a1 = model.byId.get(`STAIR-${s.index}-A-1-R`);
        if (!a1) errs.push(`S${s.index} A 跑起步踢面板缺失`);
        else if (!touch(a1, low, 'z').ok) errs.push(`${a1.id} 未落在楼层平台上`);
        const b1 = model.byId.get(`STAIR-${s.index}-B-1-R`);
        if (!b1) errs.push(`S${s.index} B 跑起步踢面板缺失`);
        else if (!touch(b1, mid, 'z').ok) errs.push(`${b1.id} 未落在中间平台上`);
        const aTop = model.byId.get(`STAIR-${s.index}-A-${nT}`);
        if (!aTop) errs.push(`S${s.index} A 跑末级踏面缺失`);
        else if (!touch(aTop, mid, 'z').ok) errs.push(`${aTop.id} 与中间平台底未接触`);
        const bTop = model.byId.get(`STAIR-${s.index}-B-${nT}`);
        if (!bTop) errs.push(`S${s.index} B 跑末级踏面缺失`);
        else if (s.index < p.storeys.length) {
          const upLow = model.byId.get(`STAIR-${s.index + 1}-LOW`);
          if (!touch(bTop, upLow, 'z').ok) errs.push(`${bTop.id} 与上层楼层平台底未接触`);
          if (!units.isClose(bTop.z_range[1], s.z1 - riser, TOL)) errs.push(`${bTop.id} 顶 ${bTop.z_range[1]} ≠ ${s.z1 - riser}`);
        } else {
          /* 顶层：到达面由屋面板承担。屋面板厚 120 < 踢面 150，
             还剩 30 mm 收口未表达（未开楼梯洞口，见 GAP-115）。这里只核对可核对的量。 */
          const roof = model.byId.get(`SLB-RF-${p.core.bay}`);
          if (!roof) errs.push('屋面核心筒分格板缺失');
          else {
            if (!units.isClose(roof.z_range[0] - bTop.z_range[1], riser - p.slab_mm, TOL)) {
              errs.push(`顶层到达：踏面顶 ${bTop.z_range[1]} 到屋面板底 ${roof.z_range[0]} 的收口 ${(roof.z_range[0] - bTop.z_range[1]).toFixed(1)} ≠ ${riser - p.slab_mm}`);
            }
            if (!units.isClose(bTop.z_range[1], s.z1 - riser, TOL)) errs.push(`顶层末级踏面顶 ${bTop.z_range[1]} ≠ ${s.z1 - riser}`);
          }
        }
      }
      add('E3-STAIR-LANDINGS', 'E', '平台标高/厚度正确，四处踏面↔平台衔接为真实面接触', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `${p.storeys.length} 层平台标高/厚度正确，起步与到达共 ${p.storeys.length * 4} 处面接触`);
    })();

    (function E4() {
      const car = model.byId.get('LIFT-CAR');
      const errs = [];
      const v = p.lift.void;
      const cl = p.lift.car.clearance;
      if (car.bbox.min[0] < v.x0 + cl - TOL || car.bbox.max[0] > v.x1 - cl + TOL) errs.push(`轿厢 x 向净距不足`);
      if (car.bbox.min[1] < v.y0 + cl - TOL || car.bbox.max[1] > v.y1 - cl + TOL) errs.push(`轿厢 y 向净距不足`);
      if (car.size[2] > p.storey_height_mm - slab) errs.push('轿厢高度超过层净高');
      const storey = p.storeys.find(s => car.z_range[0] >= s.z0 - TOL && car.z_range[1] <= s.z1 + TOL);
      if (!storey) errs.push('轿厢跨越楼层（未停靠在单一层内）');
      add('E4-LIFT-CAR-IN-SHAFT', 'E', '轿厢位于井道净空内、留 100 mm 净距、不跨层', errs.length === 0,
        errs.length ? errs.join('; ') : `轿厢 ${car.size.map(v => Math.round(v)).join('×')} 位于 ${car.level} 井道内`);
    })();

    (function E5() {
      const doors = byType('lift_door');
      const errs = [];
      const d = p.lift.door;
      const v = p.lift.void;
      for (const s of p.storeys) {
        const leaves = doors.filter(x => x.id.startsWith(`LIFT-DOOR-S${s.index}-`));
        if (leaves.length !== 2) errs.push(`S${s.index} 层门 ${leaves.length} ≠ 2`);
        for (const lf of leaves) {
          if (lf.bbox.min[1] < d.from - TOL || lf.bbox.max[1] > d.to + TOL) errs.push(`${lf.id} 超出井道门洞`);
          if (!units.isClose(lf.z_range[0], s.z0, TOL)) errs.push(`${lf.id} 门底 ${lf.z_range[0]} ≠ 楼层 ${s.z0}`);
          if (!units.isClose(lf.z_range[1] - lf.z_range[0], d.height, TOL)) errs.push(`${lf.id} 门高异常`);
          if (lf.bbox.min[0] < v.x1 - TOL || lf.bbox.max[0] > v.x1 + p.lift.wall + TOL) errs.push(`${lf.id} 不在井道东壁厚度内`);
        }
        // 门洞范围内在该层不应有井道壁实体（过梁在门高以上）
        const wallSegs = byType('lift_shaft_wall').filter(w => w.level === s.level_above && w.side === 'E-1');
        for (const w of wallSegs) {
          if (w.bbox.max[1] > d.from + TOL && w.z_range[1] > s.z0 + d.height) errs.push(`${w.id} 与门洞范围冲突`);
        }
      }
      add('E5-LIFT-DOORS', 'E', '每层两扇层门位于门洞内、门底=楼层标高', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${doors.length} 扇层门（${p.storeys.length} 层 × 2）位置正确`);
    })();

    (function E6() {
      const walls = byType('lift_shaft_wall').filter(w => !/-L$/.test(w.id));
      const groups = new Map();
      for (const w of walls) {
        const key = w.id.replace(/-S\d+-/, '-S*-');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(w);
      }
      const errs = [];
      for (const [key, segs] of groups) {
        segs.sort((a, b) => a.z_range[0] - b.z_range[0]);
        if (segs.length !== p.storeys.length) errs.push(`${key} 段数 ${segs.length} ≠ ${p.storeys.length}`);
        for (let i = 0; i + 1 < segs.length; i++) {
          if (!units.isClose(segs[i].z_range[1] + slab, segs[i + 1].z_range[0], TOL)) errs.push(`${key} 竖向不连续`);
        }
      }
      add('E6-SHAFT-CONTINUITY', 'E', '井道壁上下层连续（与筒壁、楼板标高协调）', errs.length === 0,
        errs.length ? errs.slice(0, 3).join('; ') : `${groups.size} 组井道壁 × ${p.storeys.length} 层连续`);
    })();

    /* E7. 梯段支承结构（锯齿形梯梁）—— 不是数量检查，是支承路径的连通性检查
       1. 每跑两侧各一根梯梁，共 nT 段；梁宽/梁高恒定，梁顶 = 该级踏面底
       2. 相邻梁段在竖直接缝处真实面接触（间隙 ≤ TOL、接触面积 > 0），首尾相接成连续支承链
       3. 梁段 1 的端面真实抵在平台竖向侧面上（A 跑→楼层平台，B 跑→中间平台）
       4. 每级踏面两端各有一根梁托住（z 向面接触，面积 ≥ 梁宽 × 200）
       5. 链条末端经末级踏面与到达平台衔接（顶层经屋面收口，见 GAP-115）
       6. 梯梁与筒壁/井壁/楼板/平台之间没有未声明的穿插 */
    (function E7() {
      const errs = [];
      const nT = p.derived.treads_per_flight;
      const sw = p.stair.stringer.width, sd = p.stair.stringer.depth;
      const riser = p.stair.riser;
      const plates = model.components.filter(c => c.type === 'slab' || c.type === 'core_floor' ||
        c.type === 'wall_core' || c.type === 'lift_shaft_wall');
      let chains = 0;
      for (const s of p.storeys) {
        for (const f of ['A', 'B']) {
          const startLanding = model.byId.get(f === 'A' ? `STAIR-${s.index}-LOW` : `STAIR-${s.index}-MID`);
          for (const side of [1, 2]) {
            const segs = [];
            for (let k = 1; k <= nT; k++) {
              const seg = model.byId.get(`STAIR-${s.index}-${f}-STR-${side}-${k}`);
              const tread = model.byId.get(`STAIR-${s.index}-${f}-${k}`);
              if (!seg) { errs.push(`S${s.index}${f} 第 ${side} 侧梯梁第 ${k} 段缺失（支承链断开）`); continue; }
              if (!tread) { errs.push(`S${s.index}${f} 第 ${k} 级踏面缺失`); continue; }
              segs.push({ k, seg, tread });
              if (!units.isClose(seg.size[1], sw, TOL)) errs.push(`${seg.id} 梁宽 ${seg.size[1]} ≠ ${sw}`);
              if (!units.isClose(seg.size[2], sd, TOL)) errs.push(`${seg.id} 梁高 ${seg.size[2]} ≠ ${sd}`);
              if (!units.isClose(seg.z_range[1], tread.z_range[0], TOL)) errs.push(`${seg.id} 梁顶 ${seg.z_range[1]} ≠ 踏面底 ${tread.z_range[0]}`);
              if (!(sd > riser)) errs.push(`${seg.id} 梁高 ${sd} 不大于踢面 ${riser}，相邻段在接缝处不重叠`);
            }
            if (segs.length !== nT) { errs.push(`S${s.index}${f} 第 ${side} 侧梯梁只有 ${segs.length}/${nT} 段`); continue; }
            /* 1) 段间连续 */
            for (let i = 0; i + 1 < segs.length; i++) {
              const a = segs[i].seg, b = segs[i + 1].seg;
              const c = geo.contact(a, b, TOL);
              if (!c || c.axis !== 'x' || !(c.area_mm2 > 0)) errs.push(`${a.id} ↔ ${b.id} 未连续（接缝无面接触）`);
              else if (Math.abs(c.gap_mm) > TOL) errs.push(`${a.id} ↔ ${b.id} 接缝间隙 ${c.gap_mm.toFixed(2)}`);
              if (!units.isClose(a.z_range[1] + riser, b.z_range[1], TOL)) errs.push(`${a.id}→${b.id} 梁顶上升 ≠ 踢面 ${riser}`);
            }
            /* 2) 下端抵在平台上 */
            if (!startLanding) errs.push(`S${s.index}${f} 起始平台缺失`);
            else {
              const c = geo.contact(segs[0].seg, startLanding, TOL);
              if (!c || c.axis !== 'x' || !(c.area_mm2 > 0)) errs.push(`${segs[0].seg.id} 端部未抵在 ${startLanding.id} 上（悬空）`);
            }
            /* 3) 每级踏面两端各被一根梁托住 */
            for (const item of segs) {
              const c = geo.contact(item.tread, item.seg, TOL);
              if (!c || c.axis !== 'z' || !(c.area_mm2 >= sw * 200 - 1)) errs.push(`${item.tread.id} 未被 ${item.seg.id} 有效托住（接触面积 ${c ? Math.round(c.area_mm2) : 0} mm²）`);
            }
            /* 4) 上端经末级踏面接到到达平台：A 跑→本层中间平台，B 跑→上层楼层平台 */
            const topTread = segs[nT - 1].tread;
            const upperId = f === 'A' ? `STAIR-${s.index}-MID`
              : (s.index < p.storeys.length ? `STAIR-${s.index + 1}-LOW` : null);
            const upper = upperId ? model.byId.get(upperId) : null;
            if (upper) {
              const c = geo.contact(topTread, upper, TOL);
              if (!c || c.axis !== 'z' || !(c.area_mm2 > 0)) errs.push(`S${s.index}${f} 上端 ${topTread.id} 未接到 ${upper.id}`);
            } else if (!units.isClose(topTread.z_range[1], s.z1 - riser, TOL)) {
              /* 顶层：屋面未开洞，到达面由屋面边缘承担，这里只核对末级踏面标高（GAP-115） */
              errs.push(`S${s.index}${f} 顶层末级踏面顶 ${topTread.z_range[1]} ≠ ${s.z1 - riser}`);
            }
            /* 5) 梯梁不得穿墙/穿板/穿平台 */
            for (const item of segs) {
              for (const pl of plates) {
                const v = overlapVolume(item.seg, pl);
                if (v > 1000) errs.push(`${item.seg.id} × ${pl.id} 穿插 ${Math.round(v / 1000)}k mm³`);
              }
              for (const land of [`STAIR-${s.index}-LOW`, `STAIR-${s.index}-MID`]) {
                const L = model.byId.get(land);
                if (L && overlapVolume(item.seg, L) > 1000) errs.push(`${item.seg.id} × ${L.id} 穿插`);
              }
            }
            chains++;
          }
        }
      }
      add('E7-STAIR-STRINGER-PATH', 'E', '梯梁两侧连续成链、两端真实连接平台、每级踏面双梁支承、无悬空无穿插', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ')
          : `${chains} 条梯梁链（${p.storeys.length} 层 × 2 跑 × 2 侧）× ${nT} 段，梁 ${sw}×${sd}，接缝重叠 ${sd - riser} mm`);
    })();

    /* E8. 梯梁段间连接构造（内侧拼接板）—— 判定的是"接缝是否真的被连接构件跨接"，
          不是"AABB 有没有碰上"。三个量必须同时成立：
            1. 存在拼接板，且与**两侧**梁段都是 y 向面接触（零体积穿插，不靠重叠冒充）
            2. 覆盖范围：接缝两侧各伸 ≥ 60 mm、竖向覆盖 ≥ 接缝重叠高度的 60%
            3. 板厚 ≥ 6 mm（能被认作板件，而不是退化的薄片）
          另核对整条路径的首尾（下平台 / 到达平台）与断点定位信息。 */
    (function E8() {
      const errs = [];
      const nT = p.derived.treads_per_flight;
      const sw = p.stair.stringer.width, sd = p.stair.stringer.depth;
      const riser = p.stair.riser;
      const sp = p.stair.stringer.splice;
      const MIN_COVER = 60;
      const overlapH = sd - riser;
      const MIN_Z = overlapH * 0.6;
      let joints = 0, verified = 0;
      const span = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
      for (const s of p.storeys) {
        for (const f of ['A', 'B']) {
          for (const side of [1, 2]) {
            const segs = [];
            for (let k = 1; k <= nT; k++) {
              const seg = model.byId.get(`STAIR-${s.index}-${f}-STR-${side}-${k}`);
              if (!seg) {
                const xAt = f === 'A' ? p.stair.flights.x0 + (k - 1) * p.stair.tread : p.stair.flights.x1 - k * p.stair.tread;
                const zAt = (f === 'A' ? s.z0 : s.z0 + p.derived.mid_landing_z_mm) + k * riser - p.stair.tread_thickness;
                errs.push(`梯梁断点：STAIR-${s.index}-${f}-STR-${side}-${k} 缺失（x≈${xAt}, 梁顶 z≈${zAt}）`);
              }
              segs.push(seg || null);
            }
            /* 首尾路径 */
            const startLanding = model.byId.get(f === 'A' ? `STAIR-${s.index}-LOW` : `STAIR-${s.index}-MID`);
            if (segs[0] && startLanding) {
              const c = geo.contact(segs[0], startLanding, TOL);
              if (!c || c.axis !== 'x' || !(c.area_mm2 > 0)) errs.push(`${segs[0].id} 未抵下平台 ${startLanding.id}（路径起点断开）`);
            }
            const topTread = model.byId.get(`STAIR-${s.index}-${f}-${nT}`);
            const upperId = f === 'A' ? `STAIR-${s.index}-MID` : (s.index < p.storeys.length ? `STAIR-${s.index + 1}-LOW` : null);
            const upper = upperId ? model.byId.get(upperId) : null;
            if (topTread && upper) {
              const c = geo.contact(topTread, upper, TOL);
              if (!c || c.axis !== 'z' || !(c.area_mm2 > 0)) errs.push(`${topTread.id} 未接到 ${upper.id}（路径终点断开）`);
            }
            for (let k = 1; k < nT; k++) {
              const a = segs[k - 1], b = segs[k];
              const xj = f === 'A' ? p.stair.flights.x0 + k * p.stair.tread : p.stair.flights.x1 - k * p.stair.tread;
              const ztK = (f === 'A' ? s.z0 : s.z0 + p.derived.mid_landing_z_mm) + k * riser - p.stair.tread_thickness;
              if (!a || !b) continue;
              joints++;
              const id = `STAIR-${s.index}-${f}-SPL-${side}-${k}`;
              const spl = model.byId.get(id);
              if (!spl) { errs.push(`断点 x=${xj} z=${ztK}：${a.id} ↔ ${b.id} 之间缺少拼接板 ${id}`); continue; }
              if (spl.type !== 'stair_stringer_splice') { errs.push(`${id} 类型为 ${spl.type}，不是连接构件`); continue; }
              const ca = geo.contact(spl, a, TOL), cb = geo.contact(spl, b, TOL);
              if (!ca || ca.axis !== 'y' || !(ca.area_mm2 > 0)) errs.push(`${id} 与 ${a.id} 无有效贴面接触（不得只靠 AABB 相交）`);
              if (!cb || cb.axis !== 'y' || !(cb.area_mm2 > 0)) errs.push(`${id} 与 ${b.id} 无有效贴面接触（不得只靠 AABB 相交）`);
              const covA = span(spl.bbox.min[0], spl.bbox.max[0], a.bbox.min[0], a.bbox.max[0]);
              const covB = span(spl.bbox.min[0], spl.bbox.max[0], b.bbox.min[0], b.bbox.max[0]);
              const covZ = span(spl.bbox.min[2], spl.bbox.max[2], Math.max(a.bbox.min[2], b.bbox.min[2]), Math.min(a.bbox.max[2], b.bbox.max[2]));
              if (!(covA >= MIN_COVER)) errs.push(`${id} 前段覆盖 ${covA.toFixed(0)} < ${MIN_COVER} mm（x=${xj} 接缝连接长度不足）`);
              if (!(covB >= MIN_COVER)) errs.push(`${id} 后段覆盖 ${covB.toFixed(0)} < ${MIN_COVER} mm（x=${xj} 接缝连接长度不足）`);
              if (!(covZ >= MIN_Z)) errs.push(`${id} 竖向覆盖 ${covZ.toFixed(0)} < ${MIN_Z.toFixed(0)} mm（接缝重叠区未覆盖）`);
              if (!(spl.size[1] >= 6)) errs.push(`${id} 板厚 ${spl.size[1]} < 6 mm`);
              if (!units.isClose(spl.size[1], sp.thickness, TOL) || !units.isClose(spl.size[0], sp.length, TOL)) {
                errs.push(`${id} 尺寸 ${spl.size.map(v => Math.round(v)).join('×')} 与参数 ${sp.length}×${sp.thickness} 不一致`);
              }
              verified++;
            }
          }
        }
      }
      add('E8-STAIR-STRINGER-JOINTS', 'E', '每处梯梁接缝由拼接板真实跨接（贴面接触 + 覆盖范围 + 板厚），路径首尾完整，断点可定位', errs.length === 0,
        errs.length ? errs.slice(0, 5).join('; ')
          : `${joints} 处接缝 × 拼接板 ${verified} 块，单侧覆盖 ${sp.length / 2} mm、竖向覆盖 ${overlapH} mm（阈值 ≥${MIN_COVER}/${MIN_Z.toFixed(0)}）`);
    })();

    /* F. 空间冲突 ---------------------------------------------------------- */
    (function F1() {
      const coreBox = { min: [p.core.x0, p.core.y0, 0], max: [p.core.x1, p.core.y1, p.storeys.length * h] };
      const bad = model.components.filter(c => (c.type === 'beam_x' || c.type === 'beam_y' || c.type === 'beam_secondary'))
        .filter(b => b.bbox.max[0] > coreBox.min[0] && b.bbox.min[0] < coreBox.max[0] &&
          b.bbox.max[1] > coreBox.min[1] && b.bbox.min[1] < coreBox.max[1] &&
          b.bbox.max[2] > coreBox.min[2] && b.bbox.min[2] < coreBox.max[2]);
      add('F1-NO-BEAM-IN-CORE', 'F', '核心筒净空内没有梁穿过', bad.length === 0,
        bad.length ? bad.slice(0, 4).map(b => b.id).join('; ') : '梁全部在筒外按轴网布置');
    })();

    (function F2() {
      const well = { min: [p.stair.well.x0, p.stair.well.y0, 0], max: [p.stair.well.x1, p.stair.well.y1, p.storeys.length * h - slab] };
      const intruders = [];
      for (const c of model.components) {
        if (c.type === 'stair_step' || c.type === 'stair_riser' || c.type === 'stair_stringer' || c.type === 'stair_stringer_splice' || c.type === 'stair_landing') continue;
        if (c.type === 'wall_core' || c.type === 'lift_shaft_wall') continue; // 边界墙体可贴边
        const inter = c.bbox.max[0] > well.min[0] + TOL && c.bbox.min[0] < well.max[0] - TOL &&
          c.bbox.max[1] > well.min[1] + TOL && c.bbox.min[1] < well.max[1] - TOL &&
          c.bbox.max[2] > well.min[2] && c.bbox.min[2] < well.max[2];
        if (inter) intruders.push(c.id);
      }
      add('F2-STAIR-WELL-EXCLUSIVE', 'F', '楼梯井体量内只有楼梯构件', intruders.length === 0,
        intruders.length ? intruders.slice(0, 4).join('; ') : '楼梯井内无其他构件侵入');
    })();

    (function F3() {
      const stair = model.components.filter(c => c.type === 'stair_step' || c.type === 'stair_riser' || c.type === 'stair_stringer' || c.type === 'stair_stringer_splice' || c.type === 'stair_landing');
      const plates = model.components.filter(c => c.type === 'slab' || c.type === 'core_floor');
      const bad = [];
      for (const s of stair) for (const p2 of plates) {
        const v = overlapVolume(s, p2);
        if (v > 1000) bad.push(`${s.id} × ${p2.id}`);
      }
      add('F3-STAIR-NOT-THROUGH-SLAB', 'F', '楼梯不穿透楼板/核心筒楼面', bad.length === 0,
        bad.length ? `${bad.length} 处：${bad.slice(0, 3).join('; ')}` : `${stair.length} 个楼梯构件与 ${plates.length} 块楼板无穿插`);
    })();

    (function F4() {
      const v = p.lift.void;
      const box = { min: [v.x0, v.y0, 0], max: [v.x1, v.y1, p.storeys.length * h - slab] };
      const bad = [];
      for (const c of model.components) {
        if (c.group === 'circulation' && (c.type === 'lift_car' || c.type === 'lift_door' || c.type === 'lift_shaft_wall')) continue;
        const inter = c.bbox.max[0] > box.min[0] + TOL && c.bbox.min[0] < box.max[0] - TOL &&
          c.bbox.max[1] > box.min[1] + TOL && c.bbox.min[1] < box.max[1] - TOL &&
          c.bbox.max[2] > box.min[2] && c.bbox.min[2] < box.max[2];
        if (inter) bad.push(c.id);
      }
      add('F4-LIFT-VOID-EXCLUSIVE', 'F', '电梯井净空内只有电梯构件', bad.length === 0,
        bad.length ? bad.slice(0, 4).join('; ') : '井道净空内无其他构件侵入');
    })();

    /* G. 结构体系标记 ------------------------------------------------------ */
    (function G1() {
      const allowed = ['foundation', 'frame', 'shear_wall', 'core', 'envelope', 'partition', 'circulation'];
      const errs = [];
      for (const c of model.components) {
        if (allowed.indexOf(c.system) < 0) errs.push(`${c.id} 体系标记 ${c.system} 非法`);
      }
      const env = byType('wall_envelope'), part = byType('wall_partition');
      const shear = byType('wall_shear'), core = byType('wall_core');
      for (const w of env.concat(part)) if (w.role !== 'non_structural') errs.push(`${w.id} 非结构墙被标记为结构`);
      for (const w of shear.concat(core)) if (w.role !== 'structural') errs.push(`${w.id} 结构墙被标记为非结构`);
      // 全量角色一致性：结构类必须是 structural、竖向交通类必须是 circulation，
      // 非结构类不得标成 structural（防止只改角色绕过结构身份判定）
      const structuralTypes = new Set(['foundation', 'column', 'beam_x', 'beam_y', 'beam_secondary',
        'slab', 'core_floor', 'wall_shear', 'wall_core']);
      const circulationTypes = new Set(['stair_step', 'stair_riser', 'stair_stringer', 'stair_stringer_splice', 'stair_landing', 'lift_shaft_wall', 'lift_door', 'lift_car']);
      for (const c of model.components) {
        if (structuralTypes.has(c.type) && c.role !== 'structural') errs.push(`${c.id} ${c.type} 应为结构构件`);
        if (circulationTypes.has(c.type) && c.role !== 'circulation') errs.push(`${c.id} ${c.type} 应为交通构件`);
        if (!structuralTypes.has(c.type) && c.role === 'structural') errs.push(`${c.id} ${c.type} 不应标为结构构件`);
      }
      // 结构身份不能由厚度推断：最薄的结构墙也必须厚于最厚的隔墙
      const minThk = arr => Math.min(...arr.map(w => Math.min(w.size[0], w.size[1])));
      const maxThk = arr => Math.max(...arr.map(w => Math.min(w.size[0], w.size[1])));
      const structuralMin = Math.min(minThk(shear), minThk(core));
      const partitionMax = maxThk(part);
      if (!(structuralMin > partitionMax)) errs.push(`结构墙最小厚度 ${structuralMin} 未明显大于隔墙最大厚度 ${partitionMax}`);
      add('G1-SYSTEM-TAGGING', 'G', '体系标记完整、结构/非结构角色一致、身份不靠厚度推断', errs.length === 0,
        errs.length ? errs.slice(0, 4).join('; ') : `结构墙最薄 ${structuralMin} > 隔墙最厚 ${partitionMax}，角色标记自洽`);
    })();

    const passed = checks.filter(c => c.pass).length;
    return {
      checks,
      summary: {
        total: checks.length, passed, failed: checks.length - passed,
        byGroup: ['A', 'B', 'C', 'D', 'E', 'F', 'G'].reduce((acc, g2) => {
          const list = checks.filter(c => c.group === g2);
          acc[g2] = { total: list.length, passed: list.filter(c => c.pass).length };
          return acc;
        }, {}),
        ok: passed === checks.length
      }
    };
  }

  const api = { run };
  ARCHKB.checks02 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);