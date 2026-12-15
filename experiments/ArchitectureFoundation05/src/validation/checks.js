/* ArchitectureFoundation05 / ARCH-17 structural, spatial and procedural checks.
 *
 * 分组（共 50 项）：
 *   OV 5  概论与分类/传力路径        SH 8  浅基础体系
 *   DP 7  深基础与桩基础             SG 6  地层/土体/地下水
 *   RB 6  构造/垫层/钢筋/模板        CS 6  施工流程与阶段变化
 *   SS 6  基础与上部结构空间连接     PG 6  程序化生成/配置/哈希
 *
 * 原则：只检查真实几何/关系/阶段数据；AABB 通过 ≠ 规范符合性 ≠ 承载力满足。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const P = ARCHKB.foundationParams || require('../../config/foundation.js');
  const MB = () => (typeof require === 'function' ? require('../core/model.js') : ARCHKB.model05);
  const SIM = () => (typeof require === 'function' ? require('../core/simulation.js') : ARCHKB.simulation05);
  const TOL = units.TOL_MM;

  const b = c => ({ x0: c.bbox.min[0], x1: c.bbox.max[0], y0: c.bbox.min[1], y1: c.bbox.max[1], z0: c.bbox.min[2], z1: c.bbox.max[2] });
  const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  const overlapVol = (A, B) => {
    const x = ov(A.x0, A.x1, B.x0, B.x1), y = ov(A.y0, A.y1, B.y0, B.y1), z = ov(A.z0, A.z1, B.z0, B.z1);
    return x > TOL && y > TOL && z > TOL ? x * y * z : 0;
  };
  const insideXY = (inner, outer, tol = TOL) =>
    inner.x0 >= outer.x0 - tol && inner.x1 <= outer.x1 + tol && inner.y0 >= outer.y0 - tol && inner.y1 <= outer.y1 + tol;
  const centerIn = (c, box, tol = TOL) =>
    c.center[0] >= box.x0 - tol && c.center[0] <= box.x1 + tol && c.center[1] >= box.y0 - tol && c.center[1] <= box.y1 + tol;
  const byType = (m, t) => m.components.filter(c => c.type === t);
  const relOf = (m, kind) => m.relations.filter(r => r.kind === kind);
  const layerAt = z => P.soil.layers.find(L => z <= L.top + TOL && z >= L.bottom - TOL) || null;
  const hasRel = (m, kind, from, to) => m.relations.some(r => r.kind === kind && r.from === from && r.to === to);
  const chk = (id, group, name, fn) => ({ id, group, name, fn });

  /* ================= OV：概论、分类与传力路径 ================= */
  const OV = [
    chk('OV1', 'OV', '上部结构—基础—地基关系链完整（柱/墙→基础→垫层/桩/土层）', m => {
      const e = [];
      const upper = relOf(m, 'column_on_foundation').length + relOf(m, 'wall_on_raft').length + relOf(m, 'wall_on_strip').length;
      if (upper === 0) e.push('缺上部结构—基础连接关系');
      const fndTypes = ['foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft', 'box_base_slab', 'pile_cap'];
      if (!m.components.some(c => fndTypes.includes(c.type))) e.push('缺基础构件');
      const ground = relOf(m, 'cushion_on_soil').length + relOf(m, 'pile_penetrates_layer').length;
      if (ground === 0) e.push('缺基础—地基/土层关系');
      return e;
    }),
    chk('OV2', 'OV', '基础埋置关系：基础位于室外地坪以下且埋深为正', m => {
      const e = [];
      const fndTypes = ['foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft', 'box_base_slab', 'pile_cap'];
      const fnds = m.components.filter(c => fndTypes.includes(c.type));
      if (!fnds.length) e.push('无基础实体');
      for (const f of fnds) {
        if (!(f.bbox.min[2] < P.site.ground_z - TOL)) e.push(`${f.id} 基础底未低于地坪`);
        if (!(f.bbox.max[2] < P.site.ground_z + TOL)) e.push(`${f.id} 基础顶未处于地坪以下（埋置关系异常）`);
      }
      return e;
    }),
    chk('OV3', 'OV', '基础类型分类完整：浅基础五类 + 桩基础，桩含预制/灌注两类', m => {
      const e = [];
      const ids = P.types.map(x => x.id);
      for (const t of ['isolated', 'strip', 'combined', 'raft', 'box', 'pile']) if (!ids.includes(t)) e.push(`分类缺 ${t}`);
      if (P.types.filter(x => x.family === 'shallow').length < 5) e.push('浅基础类型不足 5 类');
      if (!P.types.some(x => x.family === 'deep' && x.id === 'pile')) e.push('缺深基础/桩基础分类');
      if (!P.pileTypes.some(x => x.id === 'precast') || !P.pileTypes.some(x => x.id === 'cast_in_place')) e.push('桩分类缺预制桩/灌注桩');
      if (m.scenario === 'TYPES') {
        const req = [['isolated', 'foundation_isolated_step'], ['strip', 'foundation_strip'], ['combined', 'foundation_combined'],
          ['raft', 'foundation_raft'], ['box', 'box_base_slab'], ['pile', 'pile_cap']];
        for (const [name, type] of req) if (!byType(m, type).length) e.push(`对比场景缺 ${name} 代表构件 ${type}`);
      }
      return e;
    }),
    chk('OV4', 'OV', '传力路径与关系端点有效（柱有基础、构件/土层引用均存在）', m => {
      const e = [];
      const cols = byType(m, 'column');
      for (const c of cols) {
        const r = m.relations.find(x => x.kind === 'column_on_foundation' && x.from === c.id);
        if (!r) e.push(`${c.id} 缺柱—基础关系`);
      }
      const SOIL_KINDS = new Set(['cushion_on_soil', 'groundwater_in_layer', 'pile_penetrates_layer']);
      const layerKeys = new Set(P.soil.layers.map(L => L.key));
      for (const r of m.relations) {
        if (!m.byId.has(r.from)) e.push(`${r.kind} 起点 ${r.from} 不存在`);
        if (SOIL_KINDS.has(r.kind)) {
          if (!layerKeys.has(r.to)) e.push(`${r.kind} 土层 ${r.to} 不存在`);
        } else if (!m.byId.has(r.to)) e.push(`${r.kind} 终点 ${r.to} 不存在`);
      }
      return e;
    }),
    chk('OV5', 'OV', '教学假设与真实性边界标记完整', m => {
      const e = [];
      for (const c of m.components) {
        if (c.attrs.teaching_assumption !== true) e.push(`${c.id} 缺 teaching_assumption`);
        if (c.attrs.validated === true || c.attrs.engineering_validated === true) e.push(`${c.id} 越级声明工程验证`);
        if (c.type === 'soil_layer' && (!c.attrs.visual_only || !c.attrs.assumed)) e.push(`${c.id} 土层缺视觉/假设标记`);
      }
      if (m.meta.grading_ceiling !== 'STRUCTURE_VALIDATED') e.push(`等级上限 ${m.meta.grading_ceiling}`);
      return e;
    })
  ];

  /* ================= SH：浅基础体系 ================= */
  const SH = [
    chk('SH1', 'SH', '类型对比场景生成五类浅基础与桩基础代表', m => {
      const e = [];
      const t = MB().build({ scenario: 'TYPES' });
      for (const type of ['foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft', 'box_base_slab', 'pile_cap'])
        if (!byType(t, type).length) e.push(`缺 ${type}`);
      if (byType(t, 'box_wall').length < 4) e.push('箱形基础墙数不足');
      return e;
    }),
    chk('SH2', 'SH', '独立基础阶梯几何、垫层与柱脚关系', m => {
      const a = m.scenario === 'A' ? m : MB().build({ scenario: 'A' });
      const e = [];
      const s1 = byType(a, 'foundation_isolated_step').filter(c => c.attrs.step === 1);
      if (s1.length !== 12) e.push(`STEP1 数量 ${s1.length} ≠ 12`);
      for (const f1 of s1) {
        const f2 = a.byId.get(f1.id.replace(/STEP1$/, 'STEP2'));
        if (!f2) { e.push(`${f1.id} 缺上阶`); continue; }
        if (!insideXY(b(f2), b(f1))) e.push(`${f2.id} 未落在下阶内`);
        if (Math.abs(f2.bbox.min[2] - f1.bbox.max[2]) > TOL) e.push(`${f2.id} 未与下阶顶面接触`);
        if (!(f1.size[0] > f2.size[0] && f1.size[1] > f2.size[1])) e.push(`${f1.id} 上阶未收小`);
        if (!hasRel(a, 'foundation_on_cushion', f1.id, f1.id.replace(/STEP1$/, 'CUSHION'))) e.push(`${f1.id} 缺垫层关系`);
        const cr = relOf(a, 'column_on_foundation').filter(r => r.to === f2.id);
        if (cr.length !== 1) e.push(`${f2.id} 柱脚关系数 ${cr.length} ≠ 1`);
      }
      return e;
    }),
    chk('SH3', 'SH', '墙下条形基础连续、垫层承托并与墙对齐', m => {
      const t = m.scenario === 'TYPES' ? m : MB().build({ scenario: 'TYPES' });
      const e = [];
      const st = t.byId.get('T-STR-STRIP'), wall = t.byId.get('T-STR-WALL'), cu = t.byId.get('T-STR-STRIP-CUSHION');
      if (!st || !wall || !cu) return ['缺条形基础/墙/垫层'];
      if (!(st.size[0] >= 6000)) e.push(`条形基础长度 ${st.size[0]} 过短`);
      if (!insideXY(b(st), b(cu))) e.push('条形基础未落在垫层上');
      if (Math.abs(cu.bbox.max[2] - st.bbox.min[2]) > TOL) e.push('垫层顶与条基底未接触');
      if (Math.abs(wall.bbox.min[2] - st.bbox.max[2]) > TOL) e.push('墙底与条基顶未接触');
      if (wall.bbox.min[0] < st.bbox.min[0] - TOL || wall.bbox.max[0] > st.bbox.max[0] + TOL) e.push('墙未落在条基长度范围内');
      if (!hasRel(t, 'wall_on_strip', wall.id, st.id)) e.push('缺 wall_on_strip 关系');
      return e;
    }),
    chk('SH4', 'SH', '双柱联合基础共用底板并真实支承两根柱', m => {
      const t = m.scenario === 'TYPES' ? m : MB().build({ scenario: 'TYPES' });
      const e = [];
      const ft = t.byId.get('T-COM-COM-FOOTING');
      if (!ft) return ['缺联合基础'];
      const cr = relOf(t, 'column_on_foundation').filter(r => r.to === ft.id);
      if (cr.length !== 2) e.push(`联合基础支承柱数 ${cr.length} ≠ 2`);
      const cs = cr.map(r => t.byId.get(r.from)).filter(Boolean);
      for (const c of cs) {
        if (!centerIn(c, b(ft))) e.push(`${c.id} 中心不在联合基础内`);
        if (Math.abs(c.bbox.min[2] - ft.bbox.max[2]) > TOL) e.push(`${c.id} 柱底未接触基础顶`);
      }
      if (cs.length === 2 && Math.abs(cs[0].center[0] - cs[1].center[0]) < 2000) e.push('双柱间距过小');
      if (!hasRel(t, 'foundation_on_cushion', ft.id, 'T-COM-COM-CUSHION')) e.push('缺联合基础垫层关系');
      return e;
    }),
    chk('SH5', 'SH', '筏板边界覆盖全部墙体且墙底与筏板顶接触', m => {
      const bld = m.scenario === 'B' ? m : MB().build({ scenario: 'B' });
      const e = [];
      const raft = bld.byId.get('B-RAFT');
      if (!raft) return ['缺筏板'];
      const walls = byType(bld, 'shear_wall');
      if (walls.length < 9) e.push(`剪力墙墙肢 ${walls.length} < 9`);
      for (const w of walls) {
        if (!insideXY(b(w), b(raft))) e.push(`${w.id} 越出筏板边界`);
      }
      const wr = relOf(bld, 'wall_on_raft');
      if (wr.length !== 3) e.push(`首层墙—筏板关系 ${wr.length} ≠ 3`);
      for (const r of wr) {
        const w = bld.byId.get(r.from), rr = bld.byId.get(r.to);
        if (!w || !rr || Math.abs(w.bbox.min[2] - rr.bbox.max[2]) > TOL) e.push(`${r.from} 墙底未接筏板顶`);
      }
      if (!hasRel(bld, 'foundation_on_cushion', raft.id, 'B-RAFT-CUSHION')) e.push('筏板缺垫层关系');
      return e;
    }),
    chk('SH6', 'SH', '箱形基础由底板、顶板、外墙、内墙围成真实箱体（非实心块）', m => {
      const t = m.scenario === 'TYPES' ? m : MB().build({ scenario: 'TYPES' });
      const e = [];
      const base = t.byId.get('T-BOX-BOX-BASE'), top = t.byId.get('T-BOX-BOX-TOP');
      const walls = byType(t, 'box_wall');
      if (!base || !top) return ['缺箱形基础底板/顶板'];
      if (walls.length < 5) e.push(`箱壁数量 ${walls.length} < 5（含内墙）`);
      for (const w of walls) {
        if (Math.abs(w.bbox.min[2] - base.bbox.max[2]) > TOL) e.push(`${w.id} 未坐落在底板上`);
        if (Math.abs(top.bbox.min[2] - w.bbox.max[2]) > TOL) e.push(`${w.id} 顶未接触顶板底`);
      }
      const v = t.spaces.find(s => s.kind === 'box_void');
      if (!v) return e.concat('缺 box_void 空间记录');
      const vBox = { x0: v.x0, x1: v.x1, y0: v.y0, y1: v.y1, z0: v.z0, z1: v.z1 };
      const vVol = (v.x1 - v.x0) * (v.y1 - v.y0) * (v.z1 - v.z0);
      let solid = 0;
      for (const c of t.components) {
        if (c.group !== 'structure') continue;
        solid += overlapVol(vBox, b(c));
      }
      if (solid / vVol > 0.15) e.push(`箱体内部实体占比 ${(solid / vVol * 100).toFixed(1)}% > 15%（疑似实心块）`);
      return e;
    }),
    chk('SH7', 'SH', '基础梁与相邻独立基础端面接触、数量与标高一致', m => {
      const a = m.scenario === 'A' ? m : MB().build({ scenario: 'A' });
      const e = [];
      const beams = byType(a, 'foundation_beam');
      if (beams.length !== 17) e.push(`基础梁数量 ${beams.length} ≠ 17`);
      for (const bm of beams) {
        const rs = relOf(a, 'foundation_beam_connects').filter(r => r.from === bm.id);
        if (rs.length !== 2) { e.push(`${bm.id} 连接数 ${rs.length} ≠ 2`); continue; }
        for (const r of rs) {
          const f = a.byId.get(r.to);
          if (!f) { e.push(`${bm.id} 目标 ${r.to} 缺失`); continue; }
          if (Math.abs(f.bbox.max[2] - bm.bbox.max[2]) > TOL) e.push(`${bm.id} 顶标高与 ${f.id} 不一致`);
          const g = bm.attrs.axis === 'x'
            ? Math.min(Math.abs(bm.bbox.min[0] - f.bbox.max[0]), Math.abs(bm.bbox.max[0] - f.bbox.min[0]))
            : Math.min(Math.abs(bm.bbox.min[1] - f.bbox.max[1]), Math.abs(bm.bbox.max[1] - f.bbox.min[1]));
          if (g > TOL) e.push(`${bm.id} 与 ${f.id} 端面间隙 ${g.toFixed(1)}`);
        }
      }
      return e;
    }),
    chk('SH8', 'SH', '六类基础几何签名互不相同（类型对比不是复制）', m => {
      const t = m.scenario === 'TYPES' ? m : MB().build({ scenario: 'TYPES' });
      const e = [];
      const prefix = { isolated: 'T-ISO', strip: 'T-STR', combined: 'T-COM', raft: 'T-RAF', box: 'T-BOX', pile: 'T-PILE' };
      const sigs = [];
      for (const [k, pre] of Object.entries(prefix)) {
        const cs = t.components.filter(c => c.id.startsWith(pre + '-') && c.group === 'structure');
        if (!cs.length) { e.push(`${k} 无构件`); continue; }
        sigs.push(k + ':' + cs.map(c => `${c.type}:${Math.round(c.volume_mm3 / 1e6)}`).join('|'));
      }
      if (new Set(sigs).size !== 6) e.push('六类基础几何签名未全部区分');
      return e;
    })
  ];

  /* ================= DP：深基础与桩基础 ================= */
  const DP = [
    chk('DP1', 'DP', '桩型分类（预制/灌注）与说明完整', m => {
      const e = [];
      const ids = P.pileTypes.map(x => x.id);
      if (!ids.includes('precast') || !ids.includes('cast_in_place')) e.push('桩型分类不完整');
      for (const p of byType(m, 'pile')) {
        if (!ids.includes(p.attrs.pile_type)) e.push(`${p.id} 桩型 ${p.attrs.pile_type} 未分类`);
        if (!p.attrs.pile_type_label) e.push(`${p.id} 缺桩型中文标签`);
        if (!p.attrs.note || !p.attrs.note.includes('示意')) e.push(`${p.id} 缺示意说明`);
      }
      return e;
    }),
    chk('DP2', 'DP', '桩径、桩长、桩顶/桩底标高与几何尺寸一致', m => {
      const e = [];
      for (const p of byType(m, 'pile')) {
        const d = p.attrs.diameter_mm, len = p.attrs.length_mm;
        if (Math.abs(p.size[0] - d) > TOL || Math.abs(p.size[1] - d) > TOL) e.push(`${p.id} 桩径与截面不符`);
        if (Math.abs(p.size[2] - len) > TOL) e.push(`${p.id} 桩长 ${p.size[2]} ≠ ${len}`);
        if (Math.abs(p.attrs.top_z - p.bbox.max[2]) > TOL) e.push(`${p.id} 桩顶标高不符`);
        if (Math.abs(p.attrs.bottom_z - p.bbox.min[2]) > TOL) e.push(`${p.id} 桩底标高不符`);
        if (Math.abs((p.attrs.top_z - p.attrs.bottom_z) - len) > TOL) e.push(`${p.id} 顶底高差 ≠ 桩长`);
        if (!(d >= 300 && len >= 3000)) e.push(`${p.id} 尺寸量级异常`);
      }
      return e;
    }),
    chk('DP3', 'DP', '四桩承台桩距 ≥ 3d 且群桩关于承台中心对称', m => {
      const c = m.scenario === 'C' ? m : MB().build({ scenario: 'C' });
      const e = [];
      for (const cap of byType(c, 'pile_cap')) {
        const piles = relOf(c, 'pile_in_cap').filter(r => r.to === cap.id).map(r => c.byId.get(r.from)).filter(Boolean);
        if (piles.length !== 4) { e.push(`${cap.id} 桩数 ${piles.length} ≠ 4`); continue; }
        for (let i = 0; i < piles.length; i++) for (let j = i + 1; j < piles.length; j++) {
          const d = Math.hypot(piles[i].center[0] - piles[j].center[0], piles[i].center[1] - piles[j].center[1]);
          const ratio = d / piles[i].attrs.diameter_mm;
          if (d < 3 * piles[i].attrs.diameter_mm - TOL) e.push(`${piles[i].id}↔${piles[j].id} 桩距 ${ratio.toFixed(2)}d < 3d`);
        }
        const mx = piles.reduce((s, p) => s + p.center[0], 0) / 4, my = piles.reduce((s, p) => s + p.center[1], 0) / 4;
        if (Math.abs(mx - cap.center[0]) > TOL || Math.abs(my - cap.center[1]) > TOL) e.push(`${cap.id} 群桩重心未与承台中心重合`);
      }
      return e;
    }),
    chk('DP4', 'DP', '桩与承台真实几何连接：桩顶嵌入承台、平面位于承台内', m => {
      const e = [];
      for (const r of relOf(m, 'pile_in_cap')) {
        const p = m.byId.get(r.from), cap = m.byId.get(r.to);
        if (!p || !cap) { e.push(`${r.id} 引用缺失`); continue; }
        if (!centerIn(p, b(cap))) e.push(`${p.id} 桩中心不在承台平面内`);
        const embed = p.bbox.max[2] - cap.bbox.min[2];
        if (embed < 50 - TOL) e.push(`${p.id} 桩顶嵌入 ${embed.toFixed(1)} < 50mm`);
        if (p.bbox.max[2] > cap.bbox.max[2] + TOL) e.push(`${p.id} 桩顶穿出承台顶`);
        const d = { x: ov(p.bbox.min[0], p.bbox.max[0], cap.bbox.min[0], cap.bbox.max[0]), y: ov(p.bbox.min[1], p.bbox.max[1], cap.bbox.min[1], cap.bbox.max[1]) };
        if (d.x <= 0 || d.y <= 0) e.push(`${p.id} 与承台无平面重叠`);
      }
      return e;
    }),
    chk('DP5', 'DP', '单桩/多桩承台/群桩完整性：每桩恰属一个承台，每承台 ≥ 2 桩', m => {
      const e = [];
      const piles = byType(m, 'pile'), caps = byType(m, 'pile_cap');
      if (m.scenario === 'C') {
        if (caps.length !== 4) e.push(`C 承台数 ${caps.length} ≠ 4`);
        if (piles.length !== 16) e.push(`C 桩数 ${piles.length} ≠ 16`);
      }
      for (const p of piles) {
        const n = relOf(m, 'pile_in_cap').filter(r => r.from === p.id).length;
        if (n !== 1) e.push(`${p.id} 所属承台关系数 ${n} ≠ 1`);
      }
      for (const cap of caps) {
        const n = relOf(m, 'pile_in_cap').filter(r => r.to === cap.id).length;
        if (n < 2) e.push(`${cap.id} 桩数 ${n} < 2（多桩承台要求）`);
      }
      return e;
    }),
    chk('DP6', 'DP', '桩端进入持力层且不超出土层底界', m => {
      const e = [];
      const topBearing = Math.min(...P.soil.layers.filter(L => L.bearing).map(L => L.top));
      const bottom = Math.min(...P.soil.layers.map(L => L.bottom));
      for (const p of byType(m, 'pile')) {
        if (!(p.bbox.min[2] <= topBearing + TOL)) e.push(`${p.id} 桩端 ${p.bbox.min[2]} 未进入持力层顶 ${topBearing}`);
        if (p.bbox.min[2] < bottom - TOL) e.push(`${p.id} 桩端超出土层底界 ${bottom}`);
      }
      return e;
    }),
    chk('DP7', 'DP', '桩—承台—柱与桩顶主筋传力链完整', m => {
      const e = [];
      for (const cap of byType(m, 'pile_cap')) {
        const cr = relOf(m, 'column_on_foundation').filter(r => r.to === cap.id);
        if (cr.length !== 1) { e.push(`${cap.id} 柱—承台关系数 ${cr.length} ≠ 1`); continue; }
        const col = m.byId.get(cr[0].from);
        if (!col) { e.push(`${cap.id} 柱缺失`); continue; }
        if (Math.abs(col.bbox.min[2] - cap.bbox.max[2]) > TOL) e.push(`${cap.id} 柱底未接承台顶`);
        if (Math.abs(col.center[0] - cap.center[0]) > TOL || Math.abs(col.center[1] - cap.center[1]) > TOL) e.push(`${cap.id} 柱未与承台对中`);
        const piles = relOf(m, 'pile_in_cap').filter(r => r.to === cap.id);
        if (piles.length < 2) e.push(`${cap.id} 支承桩不足`);
        const dw = byType(m, 'pile_dowel').filter(d => d.attrs.host_cap === cap.id);
        if (dw.length < piles.length * 2) e.push(`${cap.id} 桩顶主筋示意数量不足`);
        for (const d of dw) {
          if (!(d.attrs.into_cap_mm >= 50 - TOL)) e.push(`${d.id} 入承台长度不足`);
          if (!centerIn(d, b(cap))) e.push(`${d.id} 未伸入承台平面内`);
        }
      }
      return e;
    })
  ];

  /* ================= SG：地层、土体与地下水 ================= */
  const SG = [
    chk('SG1', 'SG', '土层分层自上而下连续无缺口，D 场景基坑形成真实空洞', m => {
      const e = [];
      const Ls = P.soil.layers;
      if (Ls.length < 4) e.push('土层数不足 4');
      if (Ls[0].top !== P.site.ground_z) e.push('首层顶不等于地坪');
      for (let i = 0; i < Ls.length; i++) {
        if (!(Ls[i].top > Ls[i].bottom)) e.push(`${Ls[i].key} 厚度非正`);
        if (i > 0 && Math.abs(Ls[i].top - Ls[i - 1].bottom) > TOL) e.push(`${Ls[i - 1].key} 与 ${Ls[i].key} 之间存在缺口/重叠`);
      }
      const d = m.scenario === 'D' ? m : MB().build({ scenario: 'D' });
      const pit = P.soil.pit_d;
      const covers = z => d.components.some(c => c.type === 'soil_layer' && z >= c.bbox.min[2] - TOL && z <= c.bbox.max[2] + TOL &&
        pit.x0 > c.bbox.min[0] && pit.x0 < c.bbox.max[0] && pit.y0 > c.bbox.min[1] && pit.y0 < c.bbox.max[1]);
      const cx = (pit.x0 + pit.x1) / 2, cy = (pit.y0 + pit.y1) / 2;
      const inComp = (c, z) => cx >= c.bbox.min[0] && cx <= c.bbox.max[0] && cy >= c.bbox.min[1] && cy <= c.bbox.max[1] && z >= c.bbox.min[2] && z <= c.bbox.max[2];
      if (d.components.some(c => c.type === 'soil_layer' && inComp(c, -3000))) e.push('D 基坑内部 z=-3000 仍被土体占据（未形成坑洞）');
      if (!d.components.some(c => c.type === 'soil_layer' && inComp(c, -10000))) e.push('D 坑底以下 z=-10000 缺土层');
      if (covers(0)) e.push('D 基坑顶部不应被土体覆盖');
      return e;
    }),
    chk('SG2', 'SG', '地下水位标高与土层归属一致', m => {
      const e = [];
      const gw = byType(m, 'groundwater');
      if (!gw.length) return e; // A/B 场景不显示土层，不要求地下水位对象
      const gz = P.soil.groundwater_z;
      for (const g of gw) {
        if (Math.abs(g.attrs.level_mm - gz) > TOL) e.push(`${g.id} 水位 ${g.attrs.level_mm} ≠ 配置 ${gz}`);
        if (Math.abs(g.bbox.max[2] - gz) > TOL) e.push(`${g.id} 顶面标高与水位不符`);
      }
      const L = layerAt(gz);
      if (!L) e.push('配置水位不在任何土层内');
      else {
        const r = relOf(m, 'groundwater_in_layer')[0];
        if (!r || r.to !== L.key) e.push(`地下水位土层关系 ${r && r.to} ≠ ${L.key}`);
        if (r && Math.abs(r.level_mm - gz) > TOL) e.push('水位关系标高不一致');
      }
      return e;
    }),
    chk('SG3', 'SG', '基坑边界位于场地内且与配置尺寸一致', m => {
      const e = [];
      const mm = m.scenario === 'TYPES' ? MB().build({ scenario: 'D' }) : m;
      const bs = byType(mm, 'pit_boundary');
      if (bs.length < 4) return ['基坑边界不完整'];
      const site = { x0: P.site.x0, x1: P.site.x1, y0: P.site.y0, y1: P.site.y1 };
      for (const c of bs) if (c.bbox.min[0] < site.x0 - TOL || c.bbox.max[0] > site.x1 + TOL || c.bbox.min[1] < site.y0 - TOL || c.bbox.max[1] > site.y1 + TOL)
        e.push(`${c.id} 越出场地`);
      if (mm.scenario === 'D') {
        const pit = P.soil.pit_d, ex = mm.byId.get('D-PIT-SOIL');
        if (!ex) e.push('D 缺基坑土体对象');
        else {
          if (Math.abs(ex.bbox.min[0] - pit.x0) > TOL || Math.abs(ex.bbox.max[0] - pit.x1) > TOL ||
            Math.abs(ex.bbox.min[1] - pit.y0) > TOL || Math.abs(ex.bbox.max[1] - pit.y1) > TOL || Math.abs(ex.bbox.min[2] - pit.bottom) > TOL)
            e.push('D 基坑开挖范围与配置不一致');
        }
      }
      return e;
    }),
    chk('SG4', 'SG', '垫层底面落在持力土层（含 D 坑底持力层）', m => {
      const e = [];
      for (const c of byType(m, 'foundation_cushion')) {
        const L = layerAt(c.bbox.min[2]);
        if (!L) e.push(`${c.id} 垫层底 ${c.bbox.min[2]} 不在任何土层内`);
        else if (!L.bearing) e.push(`${c.id} 垫层底落在非持力层 ${L.key}`);
        const hostId = c.attrs.host;
        if (!hasRel(m, 'foundation_on_cushion', hostId, c.id)) e.push(`${c.id} 缺基础—垫层关系`);
        const sr = m.relations.find(r => r.kind === 'cushion_on_soil' && r.from === c.id);
        if (!sr || (L && sr.to !== L.key)) e.push(`${c.id} 持力层关系不符`);
      }
      const d = m.scenario === 'D' ? m : MB().build({ scenario: 'D' });
      for (const c of byType(d, 'foundation_cushion')) {
        if (Math.abs(c.bbox.min[2] - P.soil.pit_d.bottom) > TOL) e.push(`${c.id} 垫层底未落在 D 坑底`);
      }
      return e;
    }),
    chk('SG5', 'SG', '桩身穿越多个土层并穿越地下水位线', m => {
      const e = [];
      const piles = byType(m, 'pile');
      if (!piles.length) return e;
      const gz = P.soil.groundwater_z;
      const crossed = new Set(relOf(m, 'pile_penetrates_layer').map(r => r.to));
      for (const need of ['soft_clay', 'bearing_sand', 'weathered_rock']) if (!crossed.has(need)) e.push(`无桩穿越 ${need}`);
      if (crossed.size < 4) e.push(`穿越土层种类 ${crossed.size} < 4`);
      const gwHit = piles.some(p => p.bbox.min[2] < gz && p.bbox.max[2] > gz);
      if (!gwHit) e.push('桩身未穿越地下水位');
      for (const p of piles) {
        const rels = relOf(m, 'pile_penetrates_layer').filter(r => r.from === p.id);
        if (rels.length < 3) e.push(`${p.id} 穿越土层关系不足 3 层`);
      }
      return e;
    }),
    chk('SG6', 'SG', '土层颜色/厚度声明为视觉示意参数而非勘察数据', m => {
      const e = [];
      if (!P.soil.note.includes('示意') || !P.soil.note.includes('不代表真实勘察')) e.push('配置缺土层示意声明');
      for (const L of m.soil.layers) if (!L.visual_only || !L.assumed) e.push(`soil.layers ${L.key} 缺 visual_only/assumed`);
      for (const c of byType(m, 'soil_layer')) {
        if (!c.attrs.visual_only || !c.attrs.assumed) e.push(`${c.id} 缺 visual_only/assumed`);
        if (!c.attrs.note || (!c.attrs.note.includes('示意') && !c.attrs.note.includes('假设'))) e.push(`${c.id} 缺示意说明`);
      }
      return e;
    })
  ];

  /* ================= RB：基础构造、垫层、钢筋与模板 ================= */
  const RB = [
    chk('RB1', 'RB', '垫层厚度、外伸尺寸与基础底面接触关系', m => {
      const e = [];
      for (const c of byType(m, 'foundation_cushion')) {
        const host = m.byId.get(c.attrs.host);
        if (!host) { e.push(`${c.id} 宿主缺失`); continue; }
        if (Math.abs(c.size[2] - P.cushion_mm) > TOL) e.push(`${c.id} 厚度 ${c.size[2]} ≠ ${P.cushion_mm}`);
        if (Math.abs(c.bbox.max[2] - host.bbox.min[2]) > TOL) e.push(`${c.id} 顶面未接宿主底面`);
        const ovh = P.cushion_overhang_mm;
        if (c.bbox.min[0] > host.bbox.min[0] - ovh + TOL || c.bbox.max[0] < host.bbox.max[0] + ovh - TOL ||
          c.bbox.min[1] > host.bbox.min[1] - ovh + TOL || c.bbox.max[1] < host.bbox.max[1] + ovh - TOL)
          e.push(`${c.id} 外伸不足 ${ovh}`);
      }
      return e;
    }),
    chk('RB2', 'RB', '钢筋位于混凝土保护层内（四侧/底或顶 ≥ cover）', m => {
      const e = [];
      const cover = P.cover_mm;
      for (const r of byType(m, 'rebar')) {
        const host = m.byId.get(r.attrs.host);
        if (!host) { e.push(`${r.id} 宿主缺失`); continue; }
        if (Math.abs(r.attrs.cover_mm - cover) > TOL) e.push(`${r.id} cover 参数 ${r.attrs.cover_mm} ≠ ${cover}`);
        const mx = r.bbox.min[0] - host.bbox.min[0], Mx = host.bbox.max[0] - r.bbox.max[0];
        const my = r.bbox.min[1] - host.bbox.min[1], My = host.bbox.max[1] - r.bbox.max[1];
        const mz0 = r.bbox.min[2] - host.bbox.min[2], mz1 = host.bbox.max[2] - r.bbox.max[2];
        if (mx < cover - TOL || Mx < cover - TOL || my < cover - TOL || My < cover - TOL) e.push(`${r.id} 侧向保护层不足`);
        if (mz0 < cover - TOL || mz1 < cover - TOL) e.push(`${r.id} 上下保护层不足`);
      }
      return e;
    }),
    chk('RB3', 'RB', '柱插筋锚入基础并真实伸入上部柱截面内', m => {
      const e = [];
      const ds = byType(m, 'column_dowel');
      if (!ds.length) return e;
      for (const d of ds) {
        const host = m.byId.get(d.attrs.host), col = m.byId.get(d.attrs.host_column);
        if (!host) { e.push(`${d.id} 宿主基础缺失`); continue; }
        if (!col) { e.push(`${d.id} 未关联上部柱`); continue; }
        if (d.bbox.min[2] < host.bbox.min[2] + P.cover_mm - TOL) e.push(`${d.id} 插筋底进入保护层`);
        if (!(d.bbox.max[2] > host.bbox.max[2] + 200)) e.push(`${d.id} 未充分伸入柱内`);
        if (!centerIn(d, b(col))) e.push(`${d.id} 平面未落在柱截面内`);
        if (!hasRel(m, 'dowel_anchored_in', d.id, host.id)) e.push(`${d.id} 缺锚入基础关系`);
        if (!hasRel(m, 'dowel_into_column', d.id, col.id)) e.push(`${d.id} 缺伸入柱关系`);
      }
      return e;
    }),
    chk('RB4', 'RB', '模板位于混凝土外侧、留安装间隙且每宿主四侧齐全', m => {
      const e = [];
      const fws = byType(m, 'formwork');
      const byHost = {};
      for (const f of fws) {
        const host = m.byId.get(f.attrs.host);
        if (!host) { e.push(`${f.id} 宿主缺失`); continue; }
        (byHost[host.id] = byHost[host.id] || []).push(f);
        if (Math.abs(f.size[0] - P.formwork_thickness_mm) > TOL && Math.abs(f.size[1] - P.formwork_thickness_mm) > TOL) e.push(`${f.id} 模板厚度不符`);
        if (overlapVol(b(f), b(host)) > 0) e.push(`${f.id} 与混凝土实体穿插`);
        if (!hasRel(m, 'formwork_surrounds', f.id, host.id)) e.push(`${f.id} 缺模板包围关系`);
      }
      for (const [hid, arr] of Object.entries(byHost)) {
        const sides = new Set(arr.map(x => x.attrs.side));
        if (sides.size !== 4) e.push(`${hid} 模板侧数 ${sides.size} ≠ 4`);
      }
      return e;
    }),
    chk('RB5', 'RB', '独立/条形/筏板钢筋示意齐全，并声明为抽样教学示意', m => {
      const e = [];
      const t = m.scenario === 'TYPES' ? m : MB().build({ scenario: 'TYPES' });
      const hostTypes = new Set(byType(t, 'rebar').map(r => (t.byId.get(r.attrs.host) || { type: '' }).type));
      for (const need of ['foundation_isolated_step', 'foundation_strip', 'foundation_raft']) if (!hostTypes.has(need)) e.push(`缺 ${need} 钢筋示意`);
      const c = MB().build({ scenario: 'C' });
      if (!byType(c, 'rebar').some(r => (c.byId.get(r.attrs.host) || {}).type === 'pile_cap')) e.push('缺桩承台钢筋示意');
      for (const r of byType(m, 'rebar')) {
        if (r.attrs.sampled !== true) e.push(`${r.id} 未声明 sampled`);
        if (!r.attrs.note || !r.attrs.note.includes('示意')) e.push(`${r.id} 缺示意说明`);
        if (/满足规范|符合规范|已通过工程设计/.test(r.attrs.note || '')) e.push(`${r.id} 越级声明规范符合`);
      }
      return e;
    }),
    chk('RB6', 'RB', '钢筋教学参数边界：直径/间距/视觉加粗与抽样上限有明确来源为假设', m => {
      const e = [];
      const rb = P.rebar_sample;
      if (!rb.note.includes('假设') && !rb.note.includes('教学')) e.push('缺钢筋参数假设声明');
      if (rb.bar_visual_thickness_mm !== 60) e.push('视觉加粗参数漂移');
      if (rb.max_bars_per_dir > 8) e.push('抽样钢筋数量上限被突破');
      const rs = byType(m, 'rebar');
      if (!rs.length) e.push('无钢筋示意对象');
      for (const r of rs) {
        if (r.attrs.bar_diameter_nominal_mm !== rb.footing_diameter_mm) e.push(`${r.id} 名义直径与假设表不一致`);
        if (r.size[0] < 0.5 || r.size[1] < 0.5 || r.size[2] < 0.5) e.push(`${r.id} 非法薄片尺寸`);
      }
      return e;
    })
  ];

  /* ================= CS：施工流程与阶段变化 ================= */
  const CS = [
    chk('CS1', 'CS', '浅基础与桩基础各含 10 个有序施工阶段', m => {
      const e = [];
      for (const key of ['shallow', 'pile']) {
        const seq = P.construction.stages[key];
        if (seq.length !== 10) e.push(`${key} 阶段数 ${seq.length} ≠ 10`);
        if (seq[0] !== 'site_prep' || seq[seq.length - 1] !== 'backfill') e.push(`${key} 起止阶段不符`);
        if (new Set(seq).size !== seq.length) e.push(`${key} 阶段重复`);
        for (const s of seq) if (!P.construction.labels[s]) e.push(`${key} 阶段 ${s} 缺标签`);
      }
      if (!P.construction.stages.pile.includes('pile_install')) e.push('桩基础缺成桩阶段');
      if (!P.construction.stages.shallow.includes('excavation')) e.push('浅基础缺开挖阶段');
      return e;
    }),
    chk('CS2', 'CS', '章节阶段时间窗单调连续且覆盖完整章节', m => {
      const e = [];
      for (const ch of P.timeline.chapters) {
        if (!ch.stage_frames) continue;
        const len = ch.end - ch.start;
        const sf = ch.stage_frames;
        if (sf.length !== 10) { e.push(`${ch.id} 时间窗 ${sf.length} ≠ 10`); continue; }
        if (sf[0][0] !== 0) e.push(`${ch.id} 首窗未从 0 开始`);
        for (let i = 0; i < sf.length; i++) {
          if (!(sf[i][1] > sf[i][0])) e.push(`${ch.id} 窗 ${i} 非正`);
          if (i > 0 && sf[i][0] !== sf[i - 1][1]) e.push(`${ch.id} 窗 ${i} 不连续/重叠`);
        }
        if (sf[sf.length - 1][1] > len) e.push(`${ch.id} 末窗越出章节`);
        if (!(ch.super_start < ch.super_end && ch.super_end <= len)) e.push(`${ch.id} 上部结构时间窗非法`);
      }
      return e;
    }),
    chk('CS3', 'CS', '施工依赖满足基本施工逻辑（验槽→垫层→钢筋→模板→混凝土→养护→回填）', m => {
      const e = [];
      for (const key of ['shallow', 'pile']) {
        const seq = P.construction.stages[key], deps = P.construction.dependencies[key];
        out: for (const [stage, ds] of deps) {
          if (!seq.includes(stage)) { e.push(`${key} 依赖阶段 ${stage} 不在序列`); continue; }
          for (const d of ds) if (!ds.length || seq.indexOf(d) >= seq.indexOf(stage)) e.push(`${key} ${d} 未早于 ${stage}`);
        }
        const order = ['cushion', 'rebar', 'formwork', 'concrete', 'curing_strip', 'backfill'];
        for (let i = 0; i < order.length - 1; i++) if (seq.indexOf(order[i]) >= seq.indexOf(order[i + 1])) e.push(`${key} ${order[i]} 未早于 ${order[i + 1]}`);
        if (key === 'shallow' && seq.indexOf('inspection') >= seq.indexOf('cushion')) e.push('shallow 验槽未早于垫层');
        if (key === 'pile' && seq.indexOf('pile_test') >= seq.indexOf('cushion')) e.push('pile 桩检未早于垫层');
      }
      return e;
    }),
    chk('CS4', 'CS', '施工过程对象状态真实变化（开挖缩小、钢筋出现、混凝土增高、模板进退、回填增长、落位偏移归零）', m => {
      const e = [];
      const a = m.scenario === 'A' ? m : MB().build({ scenario: 'A' }), c = MB().build({ scenario: 'C' });
      const sa = f => SIM().computeStateMap(a, f).states;
      const sc = f => SIM().computeStateMap(c, f).states;
      const pit0 = sa(12).get('A-PIT-SOIL'), pitMid = sa(20).get('A-PIT-SOIL'), pitAfter = sa(30).get('A-PIT-SOIL');
      if (!pit0.visible || Math.abs(pit0.scaleY - 1) > 0.01) e.push('开挖前 pit_soil 非满高');
      if (!(pitMid.visible && pitMid.scaleY < 0.7 && pitMid.scaleY > 0.3)) e.push(`开挖中 pit_soil 未收缩 (${pitMid.scaleY.toFixed(2)})`);
      if (pitAfter.visible) e.push('开挖后 pit_soil 未移除');
      const rbCount = f => Array.from(sa(f).entries()).filter(([id, s]) => a.byId.get(id).type === 'rebar' && s.visible).length;
      if (!(rbCount(58) > rbCount(44))) e.push(`钢筋可见数未增长 ${rbCount(44)}→${rbCount(58)}`);
      const conStart = sa(70).get('A-11-ISO-STEP1'), conEnd = sa(84).get('A-11-ISO-STEP1');
      if (!(conStart.visible && conStart.scaleY < 0.3)) e.push(`混凝土浇筑前期高度异常 ${conStart.scaleY}`);
      if (!(conEnd.visible && Math.abs(conEnd.scaleY - 1) < 0.01)) e.push('混凝土浇筑完成后未满高');
      if (!sa(60).get('A-11-ISO-FW-W').visible) e.push('模板阶段模板未出现');
      if (sa(93).get('A-11-ISO-FW-W').visible) e.push('拆模后模板未移除');
      const bf = sa(97).get('A-BACKFILL-S');
      if (!(bf.visible && bf.scaleY > 0.3 && bf.scaleY < 0.8)) e.push(`回填高度异常 ${bf.scaleY}`);
      if (!sa(80).get('A-11-COL').visible) e.push('上部柱未在结构阶段出现');
      if (!(sa(74).get('A-11-COL').offset_mm[2] > 100)) e.push('柱未产生落位位移（仍为静态瞬现）');
      if (Math.abs(sa(107).get('A-11-COL').offset_mm[2]) > 1) e.push('柱最终未落位到零偏移');
      const p1 = c.byId.get('C-1-PILE-1');
      const ps1 = sc(194).get(p1.id), ps2 = sc(206).get(p1.id);
      if (!(ps1.offset_mm[2] > 100)) e.push('C 桩沉桩未产生竖向位移');
      if (Math.abs(ps2.offset_mm[2]) > 1) e.push('C 桩最终未落位');
      return e;
    }),
    chk('CS5', 'CS', 'A/B/C 施工对象与阶段差异明确（桩基础有成桩/桩检）', m => {
      const e = [];
      for (const s of ['A', 'B', 'C']) {
        const mm = MB().build({ scenario: s });
        for (const type of ['soil_excavation', 'soil_backfill', 'formwork', 'rebar']) if (!byType(mm, type).length) e.push(`${s} 缺 ${type}`);
        const concTypes = ['foundation_isolated_step', 'foundation_raft', 'pile_cap'];
        if (!mm.components.some(c => concTypes.includes(c.type))) e.push(`${s} 缺现浇混凝土基础构件`);
      }
      if (!byType(MB().build({ scenario: 'C' }), 'pile').length) e.push('C 缺桩');
      if (P.construction.stages.pile.includes('excavation') || P.construction.stages.shallow.includes('pile_install')) e.push('两类工艺阶段未区分');
      return e;
    }),
    chk('CS6', 'CS', '回填与上部结构时间不早于基础混凝土/拆模阶段', m => {
      const e = [];
      for (const ch of P.timeline.chapters) {
        if (!ch.stage_frames) continue;
        const sf = ch.stage_frames;
        const concStart = sf[7][0], concEnd = sf[7][1], cureStart = sf[8][0], backStart = sf[9][0];
        if (!(backStart >= concEnd && backStart >= cureStart)) e.push(`${ch.id} 回填早于混凝土/养护结束`);
        if (!(ch.super_start >= concStart)) e.push(`${ch.id} 上部结构早于基础混凝土开始`);
        if (!(ch.super_end >= concEnd)) e.push(`${ch.id} 上部结构未给基础混凝土留出时间`);
      }
      return e;
    })
  ];

  /* ================= SS：基础与上部结构空间连接 ================= */
  const SS = [
    chk('SS1', 'SS', '柱与基础平面关系正确：柱底接触基础顶、柱截面落在基础内、独立/桩承台对中', m => {
      const e = [];
      const rels = relOf(m, 'column_on_foundation');
      if (!rels.length && !byType(m, 'column').length) return e; // 剪力墙 B 场景无柱
      if (!rels.length) e.push('无柱—基础关系');
      for (const r of rels) {
        const col = m.byId.get(r.from), foot = m.byId.get(r.to);
        if (!col || !foot) { e.push(`${r.id} 端点缺失`); continue; }
        const gap = col.bbox.min[2] - foot.bbox.max[2];
        if (Math.abs(gap) > TOL) e.push(`${col.id} 柱底与 ${foot.id} 顶间隙 ${gap.toFixed(1)}`);
        if (!insideXY(b(col), b(foot))) e.push(`${col.id} 柱截面越出基础`);
        if (['foundation_isolated_step', 'pile_cap'].includes(foot.type)) {
          if (Math.abs(col.center[0] - foot.center[0]) > TOL || Math.abs(col.center[1] - foot.center[1]) > TOL) e.push(`${col.id} 未与 ${foot.id} 对中`);
        }
      }
      return e;
    }),
    chk('SS2', 'SS', '墙体与筏板/条形基础对应连续，上下层墙对齐', m => {
      const e = [];
      const rels = [...relOf(m, 'wall_on_raft'), ...relOf(m, 'wall_on_strip')];
      for (const r of rels) {
        const w = m.byId.get(r.from), host = m.byId.get(r.to);
        if (!w || !host) { e.push(`${r.id} 端点缺失`); continue; }
        if (Math.abs(w.bbox.min[2] - host.bbox.max[2]) > TOL) e.push(`${w.id} 墙底未接触 ${host.id} 顶`);
        if (!insideXY(b(w), b(host))) e.push(`${w.id} 越出 ${host.id} 平面`);
      }
      for (const r of relOf(m, 'wall_on_wall')) {
        const up = m.byId.get(r.from), lo = m.byId.get(r.to);
        if (!up || !lo) { e.push(`${r.id} 端点缺失`); continue; }
        const gap = up.bbox.min[2] - lo.bbox.max[2];
        if (!(Math.abs(gap) <= TOL || Math.abs(gap - P.raftB.slab_t) <= TOL)) e.push(`${up.id} 与下层墙之间断开 gap=${gap.toFixed(1)}`);
        if (Math.abs(up.center[0] - lo.center[0]) > TOL || Math.abs(up.center[1] - lo.center[1]) > TOL) e.push(`${up.id} 与下层墙平面错位`);
      }
      return e;
    }),
    chk('SS3', 'SS', '桩—承台—柱几何连接完整（无仅靠近不接触）', m => {
      const e = [];
      for (const cap of byType(m, 'pile_cap')) {
        const piles = relOf(m, 'pile_in_cap').filter(r => r.to === cap.id).map(r => m.byId.get(r.from)).filter(Boolean);
        if (piles.length < 2) e.push(`${cap.id} 支承桩 < 2`);
        for (const p of piles) {
          if (p.bbox.max[2] <= cap.bbox.min[2]) e.push(`${p.id} 与承台仅靠近未嵌入`);
          if (!centerIn(p, b(cap))) e.push(`${p.id} 未落在承台内`);
        }
        const cr = relOf(m, 'column_on_foundation').filter(r => r.to === cap.id);
        if (cr.length !== 1) e.push(`${cap.id} 柱—承台关系异常`);
      }
      return e;
    }),
    chk('SS4', 'SS', '基础支承链完整：独立/条基/联合/筏板/箱形→垫层，桩承台→桩，无悬空', m => {
      const e = [];
      const fTypes = ['foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft', 'box_base_slab', 'pile_cap'];
      for (const c of m.components.filter(c => fTypes.includes(c.type))) {
        if (c.type === 'pile_cap') {
          const n = relOf(m, 'pile_in_cap').filter(r => r.to === c.id).length;
          if (n < 2) e.push(`${c.id} 无桩支承`);
        } else if (c.type === 'foundation_isolated_step' && c.attrs.step === 2) {
          continue; // 上阶由 foundation_step_stack 支承，下阶承担垫层关系
        } else if (!m.relations.some(r => r.kind === 'foundation_on_cushion' && r.from === c.id)) {
          e.push(`${c.id} 缺垫层支承`);
        }
      }
      for (const cu of byType(m, 'foundation_cushion')) {
        if (!m.relations.some(r => r.kind === 'cushion_on_soil' && r.from === cu.id)) e.push(`${cu.id} 缺土层支承关系`);
      }
      for (const f2 of byType(m, 'foundation_isolated_step').filter(c => c.attrs.step === 2)) {
        if (!hasRel(m, 'foundation_step_stack', f2.id, f2.id.replace(/STEP2$/, 'STEP1'))) e.push(`${f2.id} 缺下阶支承关系`);
      }
      return e;
    }),
    chk('SS5', 'SS', '基础与土体空间关系正确：浅基础不穿土、D 基础位于坑内、桩与土体为穿越关系', m => {
      const e = [];
      if (m.scenario === 'A' || m.scenario === 'B' || m.scenario === 'D') {
        const fTypes = ['foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft', 'box_base_slab', 'box_top_slab', 'box_wall', 'foundation_cushion'];
        for (const c of m.components.filter(c => fTypes.includes(c.type))) {
          for (const soil of byType(m, 'soil_layer')) {
            if (overlapVol(b(c), b(soil)) > 0) e.push(`${c.id} 与 ${soil.id} 土体穿插`);
          }
        }
        if (m.scenario === 'D') {
          const pit = P.soil.pit_d;
          for (const c of m.components.filter(c => c.type === 'foundation_isolated_step' || c.type === 'foundation_cushion')) {
            if (c.bbox.min[0] < pit.x0 || c.bbox.max[0] > pit.x1 || c.bbox.min[1] < pit.y0 || c.bbox.max[1] > pit.y1) e.push(`${c.id} 越出基坑范围`);
          }
        }
      }
      if (m.scenario === 'C' || m.scenario === 'TYPES') {
        for (const p of byType(m, 'pile')) {
          if (!relOf(m, 'pile_penetrates_layer').some(r => r.from === p.id)) e.push(`${p.id} 缺穿越土层关系`);
        }
      }
      return e;
    }),
    chk('SS6', 'SS', '同一模型包含地面以上结构与地面以下基础（连续剖切范围成立）', m => {
      const e = [];
      const sc = m.components.filter(c => c.group === 'structure' && ['column', 'beam', 'slab', 'shear_wall', 'wall', 'foundation_isolated_step', 'foundation_strip',
        'foundation_combined', 'foundation_raft', 'box_base_slab', 'pile_cap', 'pile'].includes(c.type));
      const zmax = Math.max(...sc.map(c => c.bbox.max[2])), zmin = Math.min(...sc.map(c => c.bbox.min[2]));
      if (!(zmax > 0)) e.push(`模型无地面以上结构 zmax=${zmax}`);
      if (!(zmin < -500)) e.push(`模型无地面以下基础 zmin=${zmin}`);
      return e;
    })
  ];

  /* ================= PG：程序化生成、配置与哈希 ================= */
  const PG = [
    chk('PG1', 'PG', '五类综合场景均可自动生成且身份哈希互不相同', m => {
      const e = [];
      const hs = [];
      for (const s of ['A', 'B', 'C', 'D', 'TYPES']) {
        const mm = MB().build({ scenario: s });
        if (!(mm.components.length > 0 && mm.relations.length > 0)) e.push(`${s} 生成空模型`);
        hs.push(mm.hash);
      }
      if (new Set(hs).size !== 5) e.push('五场景几何哈希未全部区分');
      return e;
    }),
    chk('PG2', 'PG', '基础尺寸由配置驱动（独立/筏板/桩/坑参数一致）', m => {
      const e = [];
      const A = MB().build({ scenario: 'A' }), B = MB().build({ scenario: 'B' }), C = MB().build({ scenario: 'C' }), D = MB().build({ scenario: 'D' });
      const a1 = A.byId.get('A-11-ISO-STEP1'), a2 = A.byId.get('A-11-ISO-STEP2');
      if (Math.abs(a1.size[0] - P.frameA.isolated.bottom_size) > TOL) e.push('A 独立基础下阶尺寸不符');
      if (Math.abs(a2.size[0] - P.frameA.isolated.step2_size) > TOL) e.push('A 独立基础上阶尺寸不符');
      if (byType(A, 'column').length !== 12) e.push('A 柱数 ≠ 12');
      const raft = B.byId.get('B-RAFT');
      if (Math.abs(raft.size[2] - (P.raftB.raft.top - P.raftB.raft.bottom)) > TOL) e.push('B 筏板厚度不符');
      if (Math.abs(raft.size[0] - (P.raftB.raft.x1 - P.raftB.raft.x0)) > TOL) e.push('B 筏板长度不符');
      const caps = byType(C, 'pile_cap');
      if (caps.length !== 4 || caps.some(c => Math.abs(c.size[0] - P.pileC.cap.size) > TOL)) e.push('C 承台数量/尺寸不符');
      const piles = byType(C, 'pile');
      if (piles.length !== 16 || piles.some(p => p.attrs.diameter_mm !== P.pileC.pile.diameter || p.attrs.length_mm !== P.pileC.pile.length)) e.push('C 桩数量/参数不符');
      const ex = D.byId.get('D-PIT-SOIL');
      if (Math.abs(ex.bbox.min[2] - P.soil.pit_d.bottom) > TOL) e.push('D 坑深不符');
      if (!MB().validateParams({}).ok) e.push('默认配置未通过参数合理性校验');
      return e;
    }),
    chk('PG3', 'PG', '柱网/墙线与基础布置关系正确（A 轴网、B 墙线、C/D 柱位、TYPES 六站）', m => {
      const e = [];
      const A = m.scenario === 'A' ? m : MB().build({ scenario: 'A' });
      for (const x of P.frameA.x_cols) for (const y of P.frameA.y_rows) {
        const ix = P.frameA.x_cols.indexOf(x) + 1, iy = P.frameA.y_rows.indexOf(y) + 1;
        const f = A.byId.get(`A-${ix}${iy}-ISO-STEP2`), c = A.byId.get(`A-${ix}${iy}-COL`);
        if (!f || Math.abs(f.center[0] - x) > TOL || Math.abs(f.center[1] - y) > TOL) e.push(`A 轴网 (${x},${y}) 缺基础或未对位`);
        if (!c || Math.abs(c.center[0] - x) > TOL || Math.abs(c.center[1] - y) > TOL) e.push(`A 轴网 (${x},${y}) 缺柱或未对位`);
      }
      const B = MB().build({ scenario: 'B' });
      for (const y of P.raftB.wall_y) {
        const w = B.components.find(c => c.type === 'shear_wall' && c.attrs.storey === 1 && Math.abs(c.center[1] - y) <= TOL);
        if (!w) e.push(`B 墙线 y=${y} 缺首层墙`);
      }
      const C = MB().build({ scenario: 'C' });
      for (const [x, y] of P.pileC.cols) if (!byType(C, 'pile_cap').some(c => Math.abs(c.center[0] - x) <= TOL && Math.abs(c.center[1] - y) <= TOL)) e.push(`C 柱位 (${x},${y}) 缺承台`);
      const D = MB().build({ scenario: 'D' });
      for (const [x, y] of P.pitD.cols) if (!D.components.some(c => c.type === 'foundation_isolated_step' && c.attrs.step === 2 && Math.abs(c.center[0] - x) <= TOL && Math.abs(c.center[1] - y) <= TOL)) e.push(`D 柱位 (${x},${y}) 缺基础`);
      const T = MB().build({ scenario: 'TYPES' });
      for (const id of ['T-ISO-ISO-STEP1', 'T-STR-STRIP', 'T-COM-COM-FOOTING', 'T-RAF-RAFT', 'T-BOX-BOX-BASE', 'T-PILE-CAP']) if (!T.byId.has(id)) e.push(`TYPES 缺站点代表 ${id}`);
      return e;
    }),
    chk('PG4', 'PG', '确定性生成与双哈希敏感性（同参同哈希、改几何/关系即变）', m => {
      const e = [];
      const a1 = MB().build({ scenario: 'A' }), a2 = MB().build({ scenario: 'A' }), b = MB().build({ scenario: 'B' });
      if (a1.hash !== a2.hash || a1.hashFull !== a2.hashFull) e.push('同参重复生成哈希不一致');
      if (a1.hash === b.hash) e.push('不同场景几何哈希碰撞');
      const tamper = Object.assign({}, a1, { components: a1.components.map(c => c.id === 'A-11-ISO-STEP1' ? Object.assign({}, c, { bbox: { min: [c.bbox.min[0], c.bbox.min[1], c.bbox.min[2]], max: [c.bbox.max[0] + 100, c.bbox.max[1], c.bbox.max[2]] } }) : c) });
      if (MB().hashGeometryOf(tamper) === a1.hash) e.push('几何篡改未改变 hash');
      const rt = Object.assign({}, a1, { relations: a1.relations.map((r, i) => i === 0 ? Object.assign({}, r, { kind: 'tampered' }) : r) });
      if (MB().hashFullOf(rt) === a1.hashFull) e.push('关系篡改未改变 hashFull');
      if (MB().hashGeometryOf(rt) !== a1.hash) e.push('关系篡改不应改变几何 hash');
      return e;
    }),
    chk('PG5', 'PG', '非法参数负向校验：桩距/桩长/水位/筏厚/保护层/阶梯尺寸均被拒绝', m => {
      const e = [];
      const cases = [
        [{ pileSpacingRatio: 2 }, '桩距'], [{ pileLength: -100 }, '桩长'], [{ groundwaterZ: 100 }, '水位'],
        [{ raftThickness: 100 }, '筏厚'], [{ cover: 10 }, '保护层'], [{ stepSizes: [2000, 3000] }, '下阶大于上阶']
      ];
      for (const [q, tag] of cases) {
        const r = MB().validateParams(q);
        if (r.ok || !r.errors.length) e.push(`${tag} 非法参数未被拒绝`);
      }
      return e;
    }),
    chk('PG6', 'PG', '模型结构字段、尺寸/体积/中心/ID 唯一性与关系主题完整', m => {
      const e = [];
      if (!m.components.length) return ['空模型'];
      if (new Set(m.components.map(c => c.id)).size !== m.components.length) e.push('构件 ID 重复');
      if (new Set(m.relations.map(r => r.id)).size !== m.relations.length) e.push('关系 ID 重复');
      for (const c of m.components) {
        for (const k of ['id', 'type', 'group', 'system', 'role', 'bbox', 'size', 'center', 'z_range', 'volume_mm3', 'attrs']) if (c[k] === undefined) e.push(`${c.id} 缺字段 ${k}`);
        const sx = c.bbox.max[0] - c.bbox.min[0], sy = c.bbox.max[1] - c.bbox.min[1], sz = c.bbox.max[2] - c.bbox.min[2];
        if (Math.abs(sx - c.size[0]) > TOL || Math.abs(sy - c.size[1]) > TOL || Math.abs(sz - c.size[2]) > TOL) e.push(`${c.id} size 与 bbox 不一致`);
        if (Math.abs(c.volume_mm3 - sx * sy * sz) > 1) e.push(`${c.id} volume 与尺寸不一致`);
        if (Math.abs(c.center[0] - (c.bbox.min[0] + c.bbox.max[0]) / 2) > 0.02) e.push(`${c.id} center 与 bbox 不一致`);
        if (c.z_range[0] !== c.bbox.min[2] || c.z_range[1] !== c.bbox.max[2]) e.push(`${c.id} z_range 不一致`);
      }
      if (m.summary.components !== m.components.length || m.summary.relations !== m.relations.length) e.push('summary 计数不一致');
      if (m.hash !== MB().hashGeometryOf(m) || m.hashFull !== MB().hashFullOf(m)) e.push('模型哈希与重算不一致');
      return e;
    })
  ];

  const CHECKS = [...OV, ...SH, ...DP, ...SG, ...RB, ...CS, ...SS, ...PG];

  function run(model, filterGroup) {
    const results = [];
    for (const c of CHECKS) {
      if (filterGroup && c.group !== filterGroup) continue;
      let errors;
      try { errors = c.fn(model) || []; } catch (err) { errors = [`异常: ${err.message}`]; }
      results.push({ id: c.id, group: c.group, name: c.name, ok: errors.length === 0, errors });
    }
    const passed = results.filter(r => r.ok).length;
    const byGroup = {};
    for (const r of results) {
      byGroup[r.group] = byGroup[r.group] || { passed: 0, total: 0 };
      byGroup[r.group].total++; if (r.ok) byGroup[r.group].passed++;
    }
    return { ok: passed === results.length, summary: { total: results.length, passed, failed: results.length - passed, byGroup }, results };
  }

  const api = { run, CHECKS };
  ARCHKB.checks05 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);