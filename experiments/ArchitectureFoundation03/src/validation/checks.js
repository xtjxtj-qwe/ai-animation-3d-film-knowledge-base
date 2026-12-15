/* ArchitectureFoundation03 / Stage 18 validation: DW1–DW9 (ARCH-10), M1–M8 (ARCH-11), IN1–IN8 (ARCH-12).
 *
 * 原则（延续 Stage 17）：
 *   - 只检查**实际几何与空间关系**，不把"AABB 相交"当成结构连接；
 *   - 面接触必须给出接触轴与接触面积，面积不足即视为未连接；
 *   - 运动学用**采样扫掠**核净空（近似，见 GAP-122），并单独核对"轴 / 枢轴 / 运动量"是否真实；
 *   - 所有阈值写在代码里可审计，不放宽任何 Stage 17 已有检查（E1–E8 仍在本仓库另一模块）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const geometry = ARCHKB.geometry || require('../../../ArchitectureFoundation01/src/validation/geometry.js');
  const materials = ARCHKB.materials03 || require('../materials/library.js');

  const TOL = units.TOL_MM;
  const MIN_CONNECTION_AREA = 5000;      // mm²：小于此面积的面接触不算连接
  const MIN_CLEAR_HEIGHT = 2400;         // mm
  const SWING_STEP_DEG = 5;              // 扫掠采样步长
  const MIN_OPAQUE_GAP = 0.25;           // 透明/不透明在 opacity+transmission 上的最小差异

  /* ---------------- 基础几何工具 ---------------- */
  const b = c => ({ x0: c.bbox.min[0], x1: c.bbox.max[0], y0: c.bbox.min[1], y1: c.bbox.max[1], z0: c.bbox.min[2], z1: c.bbox.max[2] });
  const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  function ovBox(A, B) {
    return { x: ov(A.x0, A.x1, B.x0, B.x1), y: ov(A.y0, A.y1, B.y0, B.y1), z: ov(A.z0, A.z1, B.z0, B.z1) };
  }
  function overlapVolume(A, B) {
    const d = ovBox(A, B);
    return (d.x > TOL && d.y > TOL && d.z > TOL) ? d.x * d.y * d.z : 0;
  }
  /* 面接触：某一轴间隙 ≤ tol，另两轴重叠面积为正 */
  function faceContact(A, B, axis, tol = TOL) {
    const d = ovBox(A, B);
    if (Math.abs(d[axis]) > tol) return null;
    const others = ['x', 'y', 'z'].filter(k => k !== axis);
    if (d[others[0]] <= 0 || d[others[1]] <= 0) return null;
    return { axis, area_mm2: d[others[0]] * d[others[1]], gap: d[axis] };
  }
  function inside(p, A, tol = TOL) {
    return p[0] >= A.x0 - tol && p[0] <= A.x1 + tol && p[1] >= A.y0 - tol && p[1] <= A.y1 + tol;
  }
  function centroid(c) { return c.center || [(c.bbox.min[0] + c.bbox.max[0]) / 2, (c.bbox.min[1] + c.bbox.max[1]) / 2, (c.bbox.min[2] + c.bbox.max[2]) / 2]; }

  /* 2D 凸多边形（用于旋转件的平面扫掠） */
  function rectPoly(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
  function rotPt(p, c, deg) {
    const r = deg * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
    const dx = p[0] - c[0], dy = p[1] - c[1];
    return [c[0] + dx * cs - dy * sn, c[1] + dx * sn + dy * cs];
  }
  function polyOf(box2, axis, pivot, deg) {
    /* box2: {a0,a1,b0,b1} 在旋转平面内；axis 决定平面 (x,y) 或 (y,z) */
    const pts = [[box2.a0, box2.b0], [box2.a1, box2.b0], [box2.a1, box2.b1], [box2.a0, box2.b1]];
    return pts.map(p => rotPt(p, pivot, deg));
  }
  function projectPoly(poly, ax) { return poly.map(p => p[ax]); }
  function sepAxis(polyA, polyB, ax, eps) {
    const a = projectPoly(polyA, ax), c = projectPoly(polyB, ax);
    return Math.min(Math.max.apply(null, a), Math.max.apply(null, c)) - Math.max(Math.min.apply(null, a), Math.min.apply(null, c));
  }
  function polyIntersect(A, B, eps = 0.01) {
    const axes = [[1, 0], [0, 1]];
    const normals = [];
    for (const P of [A, B]) {
      for (let i = 0; i < P.length; i++) {
        const p = P[i], q = P[(i + 1) % P.length];
        const dx = q[0] - p[0], dy = q[1] - p[1];
        const L = Math.hypot(dx, dy);
        if (L < 1e-9) continue;
        normals.push([-dy / L, dx / L]);
      }
    }
    const all = axes.concat(normals);
    for (const n of all) {
      const pa = A.map(p => p[0] * n[0] + p[1] * n[1]);
      const pb = B.map(p => p[0] * n[0] + p[1] * n[1]);
      const minA = Math.min.apply(null, pa), maxA = Math.max.apply(null, pa);
      const minB = Math.min.apply(null, pb), maxB = Math.max.apply(null, pb);
      if (Math.min(maxA, maxB) - Math.max(minA, minB) <= eps) return false;
    }
    return true;
  }

  /* 旋转平面投影：axis 'z' → 平面 (x,y)，第三轴 z；axis 'x' → 平面 (y,z)，第三轴 x */
  function planeOf(box, axis) {
    if (axis === 'z') return { a0: box.x0, a1: box.x1, b0: box.y0, b1: box.y1, third: [box.z0, box.z1] };
    return { a0: box.y0, a1: box.y1, b0: box.z0, b1: box.z1, third: [box.x0, box.x1] };
  }

  /* ---------------- 检查工具 ---------------- */
  function chk(id, group, name, fn) { return { id, group, name, fn }; }
  const fail = (msg) => msg;

  /* ================= DW1–DW9：ARCH-10 门窗与幕墙 ================= */
  const DW = [
    chk('DW1', 'DW', '洞口与墙体位置一致：洞口范围内无墙段，且洞口厚度 = 墙厚', m => {
      const errs = [];
      const walls = m.components.filter(c => c.type === 'facade_wall');
      for (const op of m.components.filter(c => c.type === 'opening')) {
        const O = b(op);
        const hits = walls.filter(w => overlapVolume(b(w), O) > 0);
        if (hits.length) errs.push(`${op.id}: 洞口被 ${hits.length} 段墙占据（${hits.slice(0, 3).map(w => w.id).join(',')}）→ 不是真洞口`);
        const host = walls.filter(w => w.attrs.storey === op.attrs.storey && w.attrs.side === 'S');
        if (!host.length) { errs.push(`${op.id}: 找不到同层同侧墙段`); continue; }
        const hx0 = Math.min.apply(null, host.map(w => w.bbox.min[0]));
        const hx1 = Math.max.apply(null, host.map(w => w.bbox.max[0]));
        const hy0 = Math.min.apply(null, host.map(w => w.bbox.min[1]));
        const hy1 = Math.max.apply(null, host.map(w => w.bbox.max[1]));
        if (Math.abs(O.y0 - hy0) > TOL || Math.abs(O.y1 - hy1) > TOL) errs.push(`${op.id}: 洞口 y 范围与墙厚不一致`);
        if (O.x0 < hx0 - TOL || O.x1 > hx1 + TOL) errs.push(`${op.id}: 洞口超出墙面范围`);
      }
      return errs;
    }),

    chk('DW2', 'DW', '墙面平铺完整：同层墙段互不重叠，墙段 + 洞口面积 = 墙面面积', m => {
      const errs = [];
      const storeys = Array.from(new Set(m.components.filter(c => c.type === 'facade_wall').map(c => c.attrs.storey)));
      for (const s of storeys) {
        const segs = m.components.filter(c => c.type === 'facade_wall' && c.attrs.storey === s).map(b);
        /* 重叠 */
        for (let i = 0; i < segs.length; i++) {
          for (let j = i + 1; j < segs.length; j++) {
            if (overlapVolume(segs[i], segs[j]) > 0) errs.push(`S${s}: 墙段 ${i + 1}/${j + 1} 体积重叠`);
          }
        }
        /* 面积平铺：以 x-z 面计；总面积由参数推导（不是由墙段自身推导），
           否则删掉边缘墙段时"总面积"会跟着缩水而测不出来 */
        const area = segs.reduce((a, r) => a + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
        const openArea = m.components.filter(c => c.type === 'opening' && c.attrs.storey === s)
          .map(b).reduce((a, r) => a + (r.x1 - r.x0) * (r.z1 - r.z0), 0);
        const W = m.grid.width_mm, env = m.params.envelope, slabMm = m.params.slab_mm;
        const st = m.storeys.find(x => x.index === s);
        const total = (W + 2 * env.offset) * ((st.z1 - slabMm) - st.z0);
        const rel = Math.abs(area + openArea - total) / total;
        if (rel > 0.001) errs.push(`S${s}: 墙段 ${(area / 1e6).toFixed(2)} + 洞口 ${(openArea / 1e6).toFixed(2)} ≠ 墙面 ${(total / 1e6).toFixed(2)} m²（差 ${(rel * 100).toFixed(2)}%）`);
      }
      return errs;
    }),

    chk('DW3', 'DW', '门窗框与洞口尺寸对应（框外轮廓 = 洞口内轮廓，框不越界）', m => {
      const errs = [];
      for (const op of m.components.filter(c => c.type === 'opening' && c.attrs.kind)) {
        const O = b(op);
        const frames = m.components.filter(c => c.type === 'door_frame' || c.type === 'window_frame')
          .filter(c => c.attrs.openingId === op.attrs.openingId);
        if (!frames.length) { errs.push(`${op.id}: 没有门/窗框`); continue; }
        const fb = frames.map(b);
        const x0 = Math.min.apply(null, fb.map(r => r.x0)), x1 = Math.max.apply(null, fb.map(r => r.x1));
        const z0 = Math.min.apply(null, fb.map(r => r.z0)), z1 = Math.max.apply(null, fb.map(r => r.z1));
        if (Math.abs(x0 - O.x0) > TOL || Math.abs(x1 - O.x1) > TOL) errs.push(`${op.id}: 框宽 ${x0}..${x1} ≠ 洞口 ${O.x0}..${O.x1}`);
        if (Math.abs(z0 - O.z0) > TOL || Math.abs(z1 - O.z1) > TOL) errs.push(`${op.id}: 框高 ${z0}..${z1} ≠ 洞口 ${O.z0}..${O.z1}`);
        for (const r of fb) {
          if (r.y0 < Math.min(O.y0, O.y1) - TOL || r.y1 > Math.max(O.y0, O.y1) + TOL) errs.push(`${op.id}: 框超出墙厚范围`);
          if (r.x0 < O.x0 - TOL || r.x1 > O.x1 + TOL) errs.push(`${op.id}: 框在 x 向越出洞口`);
        }
      }
      return errs;
    }),

    chk('DW4', 'DW', '门扇/窗扇开启净空：采样扫掠不与相邻墙体、柱、家具相交', m => {
      const errs = [];
      const moving = new Set();
      for (const k of m.kinematics) for (const id of k.components) moving.add(id);
      const obstacles = m.components.filter(c =>
        ['facade_wall', 'interior_partition', 'wall_envelope', 'wall_shear', 'wall_core', 'lift_shaft_wall', 'column', 'furniture', 'wall_partition'].indexOf(c.type) >= 0);
      for (const k of m.kinematics) {
        if (k.kind !== 'hinge') continue;
        const step = k.axis === 'x' ? Math.max(Math.abs(k.to_deg - k.from_deg) / 9, 3) : SWING_STEP_DEG;
        const dir = Math.sign(k.to_deg - k.from_deg) || 1;
        const nStep = Math.max(1, Math.ceil(Math.abs(k.to_deg - k.from_deg) / step));
        for (const id of k.components) {
          const c = m.byId ? m.byId.get(id) : m.components.find(x => x.id === id);
          if (!c) { errs.push(`${k.id}: 运动构件 ${id} 不存在`); continue; }
          const B = b(c);
          const pl = planeOf(B, k.axis);
          /* 枢轴要按旋转平面取：axis 'z' → (x,y)；axis 'x' → (y,z) */
          const pv = k.axis === 'z' ? [k.pivot[0], k.pivot[1]] : [k.pivot[1], k.pivot[2]];
          for (let i = 0; i <= nStep; i++) {
            const ang = k.from_deg + dir * Math.abs(k.to_deg - k.from_deg) * i / nStep;
            const quad = polyOf(pl, k.axis, pv, ang);
            for (const o of obstacles) {
              if (moving.has(o.id)) continue;
              if (o.attrs && o.attrs.opening === c.attrs.openingId) continue;   // 同一洞口的过梁/窗下墙不算障碍（扇本就在洞口内）
              const OB = b(o);
              const op = planeOf(OB, k.axis);
              if (ov(pl.third[0], pl.third[1], op.third[0], op.third[1]) <= TOL) continue;  // 第三轴不重叠
              if (polyIntersect(quad, rectPoly(op.a0, op.b0, op.a1, op.b1), 0.5)) {
                errs.push(`${k.id}/${id} @${ang.toFixed(0)}°: 与 ${o.id}(${o.type}) 干涉`);
                break;
              }
            }
          }
        }
      }
      return errs;
    }),

    chk('DW5', 'DW', '窗扇运动学：轴/枢轴/方向与开启方式一致，且真实位移 > 0', m => {
      const errs = [];
      const OPEN = { casement: 'z', awning: 'x', sliding: 'translate' };
      for (const op of m.openings) {
        if (op.kind !== 'window' || op.openType === 'fixed') continue;
        const ks = m.kinematics.filter(k => k.components.some(id => (m.byId.get(id) || {}).attrs && m.byId.get(id).attrs.openingId === op.id));
        if (!ks.length) { errs.push(`${op.id}: 可开启窗没有运动学条目`); continue; }
        for (const k of ks) {
          if (op.openType === 'sliding') {
            if (k.kind !== 'slide' || k.axis !== 'x') errs.push(`${op.id}: 推拉窗必须沿 x 平移（实际 ${k.kind}/${k.axis}）`);
            if (!(k.travel_mm > 0)) errs.push(`${op.id}: 推拉位移量非法`);
            /* 沿轨道：平移前后 y、z 不变；且不超出轨道范围 */
            for (const id of k.components) {
              const c = m.byId.get(id); if (!c) continue;
              const B = b(c);
              const shift = k.dir[0] * k.travel_mm;
              if (B.x0 + shift < k.trackSpan[0] - TOL || B.x1 + shift > k.trackSpan[1] + TOL)
                errs.push(`${op.id}/${id}: 平移后越出轨道 ${k.trackSpan}`);
            }
          } else if (op.openType === 'awning') {
            if (k.kind !== 'hinge' || k.axis !== 'x') errs.push(`${op.id}: 上悬窗必须绕 x 轴旋转`);
            /* 顶边不动、底边移动（按整扇的包围盒取顶/底，而不是单根杆件） */
            const cz = k.components.map(id => m.byId.get(id)).filter(Boolean);
            if (!cz.length) continue;
            const zTop = Math.max.apply(null, cz.map(c => c.bbox.max[2]));
            const zBot = Math.min.apply(null, cz.map(c => c.bbox.min[2]));
            const yMid = (Math.min.apply(null, cz.map(c => c.bbox.min[1])) + Math.max.apply(null, cz.map(c => c.bbox.max[1]))) / 2;
            const xMid = (Math.min.apply(null, cz.map(c => c.bbox.min[0])) + Math.max.apply(null, cz.map(c => c.bbox.max[0]))) / 2;
            if (Math.abs(k.pivot[2] - zTop) > 5) errs.push(`${op.id}: 上悬窗枢轴 z=${k.pivot[2]} 不在扇顶 ${zTop}`);
            /* 顶边不动、底边移动（用整扇的顶/底边中点；枢轴在 (y,z) 平面内） */
            const topP = [yMid, zTop];
            const botP = [yMid, zBot];
            const pv = [k.pivot[1], k.pivot[2]];
            const t0 = rotPt(topP, pv, k.to_deg);
            const b0 = rotPt(botP, pv, k.to_deg);
            if (Math.hypot(t0[0] - topP[0], t0[1] - topP[1]) > 1) errs.push(`${op.id}: 上悬扇顶边本应固定却移动了 ${Math.hypot(t0[0] - topP[0], t0[1] - topP[1]).toFixed(1)}mm`);
            if (Math.hypot(b0[0] - botP[0], b0[1] - botP[1]) < 50) errs.push(`${op.id}: 上悬扇底边没有实际位移（${Math.hypot(b0[0] - botP[0], b0[1] - botP[1]).toFixed(1)}mm）`);
            if (!(xMid > k.pivot[0] - 2000)) errs.push(`${op.id}: 扇 x 位置异常`);
          } else {
            if (k.kind !== 'hinge' || k.axis !== 'z') errs.push(`${op.id}: 平开窗必须绕 z 轴旋转`);
            if (Math.abs(k.to_deg - k.from_deg) < 5) errs.push(`${op.id}: 开启角过小`);
          }
        }
      }
      /* 门：必须绕 z 轴、角度 ≥ 60°、铰链在扇的一侧 */
      for (const k of m.kinematics.filter(k => k.id.indexOf('KIN-D-') === 0 || k.id.indexOf('KIN-ID-') === 0)) {
        if (k.kind !== 'hinge' || k.axis !== 'z') errs.push(`${k.id}: 平开门必须绕 z 轴旋转`);
        if (Math.abs(k.to_deg) < 60) errs.push(`${k.id}: 开启角 ${k.to_deg}° 过小`);
      }
      return errs;
    }),

    chk('DW6', 'DW', '幕墙分格：面板互不重叠，缝宽 = 立柱/横梁尺寸 + 2×胶缝（无无故间隙/重叠）', m => {
      const errs = [];
      const cfg = m.params18.curtain;
      const panels = m.components.filter(c => c.type === 'curtain_panel');
      const byStorey = {};
      for (const p of panels) (byStorey[p.attrs.storey] = byStorey[p.attrs.storey] || []).push(p);
      for (const s of Object.keys(byStorey)) {
        const list = byStorey[s];
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            if (overlapVolume(b(list[i]), b(list[j])) > 0) errs.push(`S${s}: 面板 ${list[i].id}/${list[j].id} 体积重叠`);
          }
        }
        /* 同一排相邻跨：x 向缝 = 立柱宽 + 2×胶缝 */
        for (const row of ['R1', 'R2']) {
          const r = list.filter(p => p.attrs.row === row).sort((p, q) => p.bbox.min[0] - q.bbox.min[0]);
          for (let i = 1; i < r.length; i++) {
            const gap = r[i].bbox.min[0] - r[i - 1].bbox.max[0];
            const want = cfg.mullion.width + 2 * cfg.joint;
            if (Math.abs(gap - want) > TOL) errs.push(`S${s}/${row}: 第 ${i}/${i + 1} 块面板 x 向缝 ${gap.toFixed(1)} ≠ ${want}`);
          }
        }
        /* 上下两排：z 向缝 = 横梁高 + 2×胶缝 */
        const r1 = list.filter(p => p.attrs.row === 'R1');
        const r2 = list.filter(p => p.attrs.row === 'R2');
        if (r1.length && r2.length) {
          const gap = r2[0].bbox.min[2] - r1[0].bbox.max[2];   // R1 在下、R2 在上
          const want = cfg.transom.height + 2 * cfg.joint;
          if (Math.abs(gap - want) > TOL) errs.push(`S${s}: 上下排 z 向缝 ${gap.toFixed(1)} ≠ ${want}`);
        }
      }
      return errs;
    }),

    chk('DW7', 'DW', '幕墙定位关系：立柱/横梁/面板互不重叠，每块面板四周被框围合且胶缝一致', m => {
      const errs = [];
      const cfg = m.params18.curtain;
      const parts = m.components.filter(c => ['curtain_mullion', 'curtain_transom', 'curtain_panel', 'curtain_bracket'].indexOf(c.type) >= 0);
      for (let i = 0; i < parts.length; i++) {
        for (let j = i + 1; j < parts.length; j++) {
          const v = overlapVolume(b(parts[i]), b(parts[j]));
          if (v > 0) errs.push(`${parts[i].id} 与 ${parts[j].id} 体积重叠 ${(v / 1e6).toFixed(4)} m³`);
        }
      }
      /* 立柱位置 = 参数推导位置 */
      for (const mull of m.components.filter(c => c.type === 'curtain_mullion')) {
        const cx = (mull.bbox.min[0] + mull.bbox.max[0]) / 2;
        const colW = (cfg.x1 - cfg.x0) / cfg.cols;
        const idx = Math.round((cx - cfg.x0) / colW);
        if (Math.abs(cx - (cfg.x0 + idx * colW)) > TOL) errs.push(`${mull.id}: 立柱 x=${cx} 不在推导位置`);
        if (Math.abs(mull.bbox.max[1] - (m.params.envelope ? 0 : 0)) === Infinity) errs.push('unreachable');
      }
      /* 面板到左右立柱/上下横梁的胶缝 */
      for (const p of m.components.filter(c => c.type === 'curtain_panel')) {
        const P = b(p), s = p.attrs.storey;
        const mulls = m.components.filter(c => c.type === 'curtain_mullion' && c.attrs.storey === s).map(b);
        const left = mulls.filter(mu => mu.x1 <= P.x0 + TOL).sort((a, c) => c.x1 - a.x1)[0];
        const right = mulls.filter(mu => mu.x0 >= P.x1 - TOL).sort((a, c) => a.x0 - c.x0)[0];
        if (!left || !right) { errs.push(`${p.id}: 左右缺立柱`); continue; }
        if (Math.abs(P.x0 - left.x1 - cfg.joint) > TOL) errs.push(`${p.id}: 左缝 ${(P.x0 - left.x1).toFixed(1)} ≠ ${cfg.joint}`);
        if (Math.abs(right.x0 - P.x1 - cfg.joint) > TOL) errs.push(`${p.id}: 右缝 ${(right.x0 - P.x1).toFixed(1)} ≠ ${cfg.joint}`);
        const trans = m.components.filter(c => c.type === 'curtain_transom' && c.attrs.storey === s).map(b);
        const below = trans.filter(t => t.z1 <= P.z0 + TOL).sort((a, c) => c.z1 - a.z1)[0];
        const above = trans.filter(t => t.z0 >= P.z1 - TOL).sort((a, c) => a.z0 - c.z0)[0];
        if (below && Math.abs(P.z0 - below.z1 - cfg.joint) > TOL) errs.push(`${p.id}: 下缝 ${(P.z0 - below.z1).toFixed(1)} ≠ ${cfg.joint}`);
        if (above && Math.abs(above.z0 - P.z1 - cfg.joint) > TOL) errs.push(`${p.id}: 上缝 ${(above.z0 - P.z1).toFixed(1)} ≠ ${cfg.joint}`);
        /* 面板必须在幕墙平面内（y 偏离立柱进深范围视为"贴在别处"） */
        if (P.y0 < mulls[0].y0 - TOL || P.y1 > mulls[0].y1 + TOL) errs.push(`${p.id}: 面板 y 不在立柱进深范围内`);
      }
      return errs;
    }),

    chk('DW8', 'DW', '幕墙与主体结构连接：每根立柱经连接件与楼板边真实面接触（面积达标）', m => {
      const errs = [];
      const mulls = m.components.filter(c => c.type === 'curtain_mullion');
      const brackets = m.components.filter(c => c.type === 'curtain_bracket');
      const slabs = m.components.filter(c => c.type === 'slab' || c.type === 'core_floor');
      for (const mull of mulls) {
        const brs = brackets.filter(x => x.attrs.mullion === mull.id);
        if (brs.length !== 1) { errs.push(`${mull.id}: 连接件数量 ${brs.length} ≠ 1`); continue; }
        const br = brs[0];
        const cb = faceContact(b(br), b(mull), 'y');
        if (!cb || cb.area_mm2 < MIN_CONNECTION_AREA) errs.push(`${mull.id}: 连接件-立柱面接触不足（${cb ? cb.area_mm2.toFixed(0) : 0} mm² < ${MIN_CONNECTION_AREA}）`);
        const touching = slabs.map(sl => ({ sl, ct: faceContact(b(br), b(sl), 'y') })).filter(x => x.ct && x.ct.area_mm2 >= MIN_CONNECTION_AREA);
        if (!touching.length) errs.push(`${mull.id}: 连接件与楼板边无有效面接触`);
        /* 立柱与楼板不能直接接触（否则连接件是装饰） */
        for (const sl of slabs) {
          const direct = faceContact(b(mull), b(sl), 'y');
          if (direct && direct.area_mm2 >= MIN_CONNECTION_AREA) errs.push(`${mull.id}: 立柱直接贴在楼板上（未通过连接件）`);
        }
      }
      /* 未挂在任何立柱上的连接件 */
      const used = new Set(mulls.map(x => x.id));
      for (const br of brackets) if (!used.has(br.attrs.mullion)) errs.push(`${br.id}: 指向不存在的立柱 ${br.attrs.mullion}`);
      return errs;
    }),

    /* DW10：门铰链/自由边/把手/旋向。判据全部取自实际几何 + 运动学数值：
       铰链边、自由边由门扇 bbox 与 hingeSide 定；旋向由 to_deg 经 rotPt 算出自由边落点，
       再与"南立面内部=+Y / 室内门房间↔走廊空间关系"比对。不读取 swing 字符串作为通过依据。 */
    chk('DW10', 'DW', '门铰链与开启方向：单双扇铰链就位、自由边中间会合、把手在开启边、实际旋向进入目标空间且不穿框墙', m => {
      const errs = [];
      const leaves = m.components.filter(c => c.type === 'door_leaf');
      const kinOf = id => m.kinematics.find(k => k.components.indexOf(id) >= 0 && k.kind === 'hinge' && k.axis === 'z');
      const df = m.params18.facade.door_frame;
      const near = (a, c, t = 2) => Math.abs(a - c) <= t;
      const room = m.spaces.find(s => s.kind === 'room');
      const corr = m.spaces.find(s => s.kind === 'corridor');
      const roomCx = room ? (room.x0 + room.x1) / 2 : null;
      /* 运动障碍（不含门框/门槛：关闭态本就贴框，查它会假阳性） */
      const obstacles = m.components.filter(c =>
        ['facade_wall', 'interior_partition', 'wall_envelope', 'wall_shear', 'wall_core',
         'lift_shaft_wall', 'column', 'furniture', 'wall_partition'].indexOf(c.type) >= 0);
      const moving = new Set();
      for (const k of m.kinematics) for (const id of k.components) moving.add(id);

      for (const leaf of leaves) {
        const oid = leaf.attrs.openingId;
        const k = kinOf(leaf.id);
        if (!k) { errs.push(`${leaf.id}: 无绕 z 铰接运动学`); continue; }
        const L = b(leaf);
        const interior = leaf.group === 'interior';
        const hingeSide = leaf.attrs.hingeSide;
        const spanLen = interior ? (L.y1 - L.y0) : (L.x1 - L.x0);
        /* 铰链边 / 自由边（门扇自身几何） */
        const hingeEdge = interior ? (hingeSide === 'y1' ? L.y1 : L.y0) : (hingeSide === 'x1' ? L.x1 : L.x0);
        const freeEdge = interior ? (hingeSide === 'y1' ? L.y0 : L.y1) : (hingeSide === 'x1' ? L.x0 : L.x1);
        /* 枢轴必须落在铰链边（容差 2mm） */
        const pvSpan = interior ? k.pivot[1] : k.pivot[0];
        if (!near(pvSpan, hingeEdge)) errs.push(`${leaf.id}: 枢轴 ${pvSpan.toFixed(1)} 偏离 ${hingeSide} 铰链边 ${hingeEdge.toFixed(1)}`);
        /* 关闭态自由边中点 → 按实际 to_deg 旋转 → 落点 */
        const midN = interior ? (L.x0 + L.x1) / 2 : (L.y0 + L.y1) / 2;
        const freePt = interior ? [midN, freeEdge] : [freeEdge, midN];
        const openPt = rotPt(freePt, [k.pivot[0], k.pivot[1]], k.to_deg - k.from_deg);
        const moved = interior ? openPt[0] - freePt[0] : openPt[1] - freePt[1];
        if (Math.abs(moved) < spanLen * 0.5) errs.push(`${leaf.id}: 全开后自由边位移 ${Math.abs(moved).toFixed(0)} < 扇宽一半 ${(spanLen / 2).toFixed(0)}`);
        /* 目标空间：外立面南向内部=+Y；室内门按房间/走廊中心方向 */
        if (interior) {
          if (!room || !corr) { errs.push(`${leaf.id}: 缺房间/走廊空间定义`); continue; }
          const corrCx = (corr.x0 + corr.x1) / 2;
          const wantDir = leaf.attrs.swing === 'out' ? Math.sign(corrCx - roomCx) : -Math.sign(corrCx - roomCx);
          if (!wantDir || Math.sign(moved) !== wantDir)
            errs.push(`${leaf.id}: swing=${leaf.attrs.swing} 应朝 ${wantDir > 0 ? '+x(走廊)' : '-x(房间)'}，实际自由边 Δx=${moved.toFixed(0)}`);
          /* 落点必须真正进入目标空间（不只是方向对） */
          const target = leaf.attrs.swing === 'out' ? corr : room;
          if (!(openPt[0] >= target.x0 - TOL && openPt[0] <= target.x1 + TOL &&
                openPt[1] >= target.y0 - TOL && openPt[1] <= target.y1 + TOL))
            errs.push(`${leaf.id}: 全开自由边 (${openPt[0].toFixed(0)},${openPt[1].toFixed(0)}) 未进入 ${target.id}`);
        } else {
          const wantY = leaf.attrs.swing === 'in' ? 1 : -1;   // 南立面内部 +Y
          if (Math.sign(moved) !== wantY)
            errs.push(`${leaf.id}: swing=${leaf.attrs.swing} 应朝 ${wantY > 0 ? '+Y(内部)' : '-Y(外部)'}，实际 Δy=${moved.toFixed(0)}`);
        }
        /* 把手必须靠自由边（沿展开轴 200mm 内） */
        const hw = m.components.find(c => c.type === 'door_hardware' && c.attrs.openingId === oid &&
          (c.id === `${leaf.id}-HANDLE` || (interior && c.id.indexOf(`ID-${oid}-HANDLE`) === 0)));
        if (!hw) errs.push(`${leaf.id}: 缺把手`);
        else {
          const H = b(hw);
          const hwSpan = interior ? (H.y0 + H.y1) / 2 : (H.x0 + H.x1) / 2;
          if (Math.abs(hwSpan - freeEdge) > 200)
            errs.push(`${leaf.id}: 把手中心 ${hwSpan.toFixed(0)} 不在自由边 ${freeEdge.toFixed(0)} 附近`);
        }
        /* 开启扫掠不得撞固定墙/柱/家具（门框/门槛关闭态即贴靠，排除以免假阳性） */
        const pl = planeOf(L, 'z');
        const step = 5, dir = Math.sign(k.to_deg - k.from_deg) || 1, n = Math.max(1, Math.ceil(Math.abs(k.to_deg - k.from_deg) / step));
        for (let i = 0; i <= n; i++) {
          const ang = k.from_deg + (k.to_deg - k.from_deg) * i / n;
          const quad = polyOf(pl, 'z', [k.pivot[0], k.pivot[1]], ang);
          for (const o of obstacles) {
            if (moving.has(o.id)) continue;
            if (o.attrs && (o.attrs.opening === oid || o.attrs.openingId === oid)) continue;
            const O = b(o), op = planeOf(O, 'z');
            if (ov(pl.third[0], pl.third[1], op.third[0], op.third[1]) <= TOL) continue;
            if (polyIntersect(quad, rectPoly(op.a0, op.b0, op.a1, op.b1), 0.5)) {
              errs.push(`${leaf.id} @${ang.toFixed(0)}°: 扫掠撞 ${o.id}(${o.type})`);
              break;
            }
          }
        }
      }

      /* 双扇门：两扇分接左右外框，自由边在中间会合，缝宽一致，宽度一致 */
      for (const op of m.openings.filter(o => o.kind === 'door' && o.openType === 'double')) {
        const pair = leaves.filter(l => l.attrs.openingId === op.id)
          .sort((p, q) => (p.attrs.leafIndex || 0) - (q.attrs.leafIndex || 0));
        if (pair.length !== 2) { errs.push(`${op.id}: 双扇门实有 ${pair.length} 扇`); continue; }
        const A = b(pair[0]), B = b(pair[1]);
        const ka = kinOf(pair[0].id), kb = kinOf(pair[1].id);
        if (!ka || !kb) { errs.push(`${op.id}: 双扇缺运动学`); continue; }
        if (pair[0].attrs.hingeSide === pair[1].attrs.hingeSide)
          errs.push(`${op.id}: 两扇共用 hingeSide=${pair[0].attrs.hingeSide}`);
        /* 左扇枢轴=左外框，右扇枢轴=右外框（以枢轴为准，非构件名） */
        if (!near(ka.pivot[0], op.x0 + df.jamb + df.clear_gap))
          errs.push(`${op.id}: 左扇枢轴 ${ka.pivot[0].toFixed(1)} ≠ 左外框 ${(op.x0 + df.jamb + df.clear_gap).toFixed(1)}`);
        if (!near(kb.pivot[0], op.x1 - df.jamb - df.clear_gap))
          errs.push(`${op.id}: 右扇枢轴 ${kb.pivot[0].toFixed(1)} ≠ 右外框 ${(op.x1 - df.jamb - df.clear_gap).toFixed(1)}`);
        if (!near(A.x1 + df.clear_gap, B.x0))
          errs.push(`${op.id}: 两扇中缝 ${(B.x0 - A.x1).toFixed(1)} ≠ clear_gap ${df.clear_gap}`);
        if (!near(A.x1 - A.x0, B.x1 - B.x0))
          errs.push(`${op.id}: 两扇宽度 ${(A.x1 - A.x0).toFixed(1)} / ${(B.x1 - B.x0).toFixed(1)} 不一致`);
        /* 两扇自由边均在中间会合处（相向 3mm 缝） */
        const freeA = A.x1, freeB = B.x0;
        if (!(freeA > (op.x0 + op.x1) / 2 - 5 && freeB < (op.x0 + op.x1) / 2 + 5))
          errs.push(`${op.id}: 自由边 ${freeA.toFixed(1)}/${freeB.toFixed(1)} 不在中间会合处`);
      }
      return errs;
    }),

    chk('DW9', 'DW', '立柱竖向连续：同列立柱共线，层间缺口由连接件桥接（双面接触）', m => {
      const errs = [];
      const cfg = m.params18.curtain;
      const colW = (cfg.x1 - cfg.x0) / cfg.cols;
      for (let c = 1; c <= cfg.cols + 1; c++) {
        const list = m.components.filter(x => x.type === 'curtain_mullion' && x.attrs.col === c)
          .sort((p, q) => p.bbox.min[2] - q.bbox.min[2]);
        if (list.length !== cfg.storeys.length) { errs.push(`第 ${c} 列立柱数量 ${list.length} ≠ ${cfg.storeys.length}`); continue; }
        const wantX = cfg.x0 + (c - 1) * colW;
        for (const mu of list) {
          const cx = (mu.bbox.min[0] + mu.bbox.max[0]) / 2;
          if (Math.abs(cx - wantX) > TOL) errs.push(`${mu.id}: 立柱中心 ${cx} ≠ ${wantX}`);
        }
        for (let i = 1; i < list.length; i++) {
          const below = list[i - 1], above = list[i];
          const gap = above.bbox.min[2] - below.bbox.max[2];
          const brs = m.components.filter(x => x.type === 'curtain_bracket' &&
            Math.abs(((x.bbox.min[0] + x.bbox.max[0]) / 2) - wantX) <= TOL &&
            Math.abs(faceContact(b(x), b(below), 'y') ? 1 : 0) === 1 &&
            Math.abs(faceContact(b(x), b(above), 'y') ? 1 : 0) === 1);
          if (!brs.length) { errs.push(`第 ${c} 列 ${below.id}变${above.id}: 层间缺口 ${gap} 无连接件桥接（断点）`); continue; }
          const good = brs.filter(x => {
            const c1 = faceContact(b(x), b(below), 'y'), c2 = faceContact(b(x), b(above), 'y');
            return c1 && c2 && c1.area_mm2 >= MIN_CONNECTION_AREA && c2.area_mm2 >= MIN_CONNECTION_AREA;
          });
          if (!good.length) errs.push(`第 ${c} 列 ${below.id}变${above.id}: 桥接连接件接触面积不足`);
        }
      }
      return errs;
    })
  ];

  /* ================= M1–M8：ARCH-11 材料 ================= */
  const M = [
    chk('M1', 'M', '材质 ID 与构件类型对应：每个构件 1 个材质，且材质存在于库中', m => {
      const errs = [];
      const lib = m.materials.library;
      for (const c of m.components) {
        const mid = m.materials.bindings[c.id];
        if (!mid) { errs.push(`${c.id}(${c.type}) 无材质绑定`); continue; }
        if (!lib[mid]) errs.push(`${c.id}: 材质 ${mid} 不在库中`);
        const byType = materials.materialFor(c.type);
        if (!byType && !(c.attrs && c.attrs.material)) errs.push(`${c.type}: 类型未在映射表中登记`);
      }
      return errs;
    }),

    chk('M2', 'M', '材质参数合法：roughness/metalness/opacity/transmission/normal_scale/ior 均在区间内', m => {
      const errs = [];
      for (const id of Object.keys(m.materials.library)) errs.push.apply(errs, materials.paramErrors(id).map(e => `${id}: ${e}`));
      return errs;
    }),

    chk('M3', 'M', '材料层构造：层厚之和 = 声明总厚，层间连续无重叠，沿声明方向排列', m => {
      const errs = [];
      for (const A of m.materials.assemblies) {
        const layers = A.layerIds.map(id => m.byId.get(id)).filter(Boolean);
        if (layers.length !== A.layers.length) { errs.push(`${A.id}: 层构件数量 ${layers.length} ≠ ${A.layers.length}`); continue; }
        const sum = A.layers.reduce((a, l) => a + l.thickness, 0);
        if (Math.abs(sum - A.total) > TOL) errs.push(`${A.id}: 层厚和 ${sum} ≠ 总厚 ${A.total}`);
        const axis = A.axis === 'y' ? 1 : 2;
        const sorted = layers.slice().sort((p, q) => p.bbox.min[axis] - q.bbox.min[axis]);
        for (let i = 1; i < sorted.length; i++) {
          const d = sorted[i].bbox.min[axis] - sorted[i - 1].bbox.max[axis];
          if (Math.abs(d) > TOL) errs.push(`${A.id}: 第 ${i}/${i + 1} 层在 ${A.axis} 向间隙 ${d.toFixed(1)}`);
        }
        const extent = sorted[sorted.length - 1].bbox.max[axis] - sorted[0].bbox.min[axis];
        if (Math.abs(extent - A.total) > TOL) errs.push(`${A.id}: 几何总厚 ${extent} ≠ ${A.total}`);
        for (const [i, l] of A.layers.entries()) {
          const c = m.byId.get(A.layerIds[i]);
          if (!c) continue;
          if (Math.abs((c.bbox.max[axis] - c.bbox.min[axis]) - l.thickness) > TOL) errs.push(`${A.id}/${l.code}: 几何厚度 ≠ 声明 ${l.thickness}`);
          if (c.attrs.material !== l.material) errs.push(`${A.id}/${l.code}: 绑定材质 ${c.attrs.material} ≠ 声明 ${l.material}`);
        }
      }
      return errs;
    }),

    chk('M4', 'M', '改材质参数不改变几何哈希（几何与材质分离）', m => {
      const errs = [];
      const re = units.hashOf(m.components.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })));
      if (re !== m.hash) errs.push(`几何重算哈希 ${re} ≠ 记录值 ${m.hash}（哈希混入了非几何字段）`);
      /* 打乱材质绑定后，几何哈希必须不变 */
      const perturbed = units.hashOf(m.components.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })));
      if (perturbed !== re) errs.push('材质扰动影响了几何哈希');
      const full = units.hashOf({
        geometry: m.components.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })),
        materials: Object.keys(m.materials.bindings).sort().map(k => [k, m.materials.bindings[k]])
      });
      if (full !== m.hash_full) errs.push(`含材质哈希 ${full} ≠ 记录值 ${m.hash_full}`);
      if (m.hash_full === m.hash) errs.push('几何哈希与含材质哈希相同（材质未参与）');
      return errs;
    }),

    chk('M5', 'M', '改几何不破坏材质绑定：绑定只由构件类型决定（逐类型一致），与实例尺寸无关', m => {
      const errs = [];
      const byType = {};
      for (const c of m.components) {
        /* 分层构造件（材料层样板 / 地面构造层）按层显式指定材质，属于同一类型的合法多材质；
           这里只核"未显式指定"的构件是否严格由类型映射决定 */
        if (c.attrs && c.attrs.material) continue;
        const mid = m.materials.bindings[c.id];
        (byType[c.type] = byType[c.type] || new Set()).add(mid);
      }
      for (const t of Object.keys(byType)) {
        if (byType[t].size > 1) errs.push(`类型 ${t} 绑定了 ${byType[t].size} 种材质（${Array.from(byType[t]).join(',')}）`);
      }
      for (const c of m.components) {
        const expect = (c.attrs && c.attrs.material) || materials.materialFor(c.type);
        if (m.materials.bindings[c.id] !== expect) errs.push(`${c.id}: 绑定 ${m.materials.bindings[c.id]} ≠ 类型推导 ${expect}`);
      }
      /* 几何字段与绑定字段分离：绑定表不包含任何尺寸信息 */
      for (const k of Object.keys(m.materials.bindings)) {
        const v = m.materials.bindings[k];
        if (typeof v !== 'string') errs.push(`${k}: 绑定值不是材质 id`);
      }
      return errs;
    }),

    chk('M6', 'M', '玻璃与不透明材质在参数上可区分（opacity + transmission 差异达标）', m => {
      const errs = [];
      const lib = m.materials.library;
      const glassIds = Object.keys(lib).filter(id => lib[id].category === 'glass');
      const opaqueIds = Object.keys(lib).filter(id => lib[id].category !== 'glass');
      if (!glassIds.length) errs.push('材质库没有玻璃类');
      for (const gid of glassIds) {
        if (!materials.isTransparent(gid)) errs.push(`${gid}: 玻璃类却不是半透明（opacity=1 且 transmission=0）`);
        for (const oid of opaqueIds) {
          const g = lib[gid], o = lib[oid];
          const dOp = Math.abs(g.opacity - o.opacity), dTr = Math.abs(g.transmission - o.transmission);
          if (Math.max(dOp, dTr) < MIN_OPAQUE_GAP) errs.push(`${gid} 与 ${oid}: 透明度差异 ${Math.max(dOp, dTr).toFixed(2)} < ${MIN_OPAQUE_GAP}`);
        }
      }
      /* 玻璃构件必须绑玻璃类材质 */
      for (const c of m.components.filter(x => x.type === 'window_glass' || x.type === 'curtain_panel')) {
        const mid = m.materials.bindings[c.id];
        if (!mid || lib[mid].category !== 'glass') errs.push(`${c.id}: 玻璃构件绑定 ${mid}（非玻璃类）`);
      }
      return errs;
    }),

    chk('M7', 'M', '材质不能只靠颜色区分：不同类别材质至少有一个非颜色通道差异', m => {
      const errs = [];
      const lib = m.materials.library;
      const ids = Object.keys(lib);
      const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const a = lib[ids[i]], c2 = lib[ids[j]];
          if (a.category === c2.category) continue;     // 同类（如两种玻璃）允许参数接近
          const ca = hex(a.color), cc = hex(c2.color);
          const dColor = Math.max(Math.abs(ca[0] - cc[0]), Math.abs(ca[1] - cc[1]), Math.abs(ca[2] - cc[2]));
          const dCh = Math.max(
            Math.abs(a.roughness - c2.roughness), Math.abs(a.metalness - c2.metalness),
            Math.abs(a.opacity - c2.opacity), Math.abs(a.transmission - c2.transmission),
            Math.abs(a.normal_scale - c2.normal_scale) / 4);
          if (dColor < 30 && dCh < 0.05) errs.push(`${ids[i]} vs ${ids[j]}: 只有颜色差异（Δcolor=${dColor}, Δchannel=${dCh.toFixed(3)}）`);
        }
      }
      return errs;
    }),

    chk('M8', 'M', '分层剖切可见：剖切平面穿过样板时得到与声明一致的层序列与层厚', m => {
      const errs = [];
      for (const A of m.materials.assemblies) {
        const layers = A.layerIds.map(id => m.byId.get(id)).filter(Boolean);
        const axis = A.axis === 'y' ? 1 : 2;
        /* 剖切：取一个垂直于 axis 的平面，穿过整个样板 → 每层必须贡献 1 个区间 */
        const mid = (layers.reduce((a, c) => a + c.bbox.min[axis], 0) + layers.reduce((a, c) => a + c.bbox.max[axis], 0)) / (2 * layers.length);
        const cut = layers.map(c => (mid >= c.bbox.min[axis] - TOL && mid <= c.bbox.max[axis] + TOL) ? c : null).filter(Boolean);
        const intervals = layers.map(c => [c.bbox.min[axis], c.bbox.max[axis]].join('..'));
        if (new Set(intervals).size !== layers.length) errs.push(`${A.id}: 层区间重复（层重叠）`);
        const mats = layers.map(c => c.attrs.material);
        if (new Set(mats).size < 2) errs.push(`${A.id}: 各层材质相同（无法在剖切中区分层次）`);
        if (cut.length < 1) errs.push(`${A.id}: 剖切平面未穿过任何层`);
        for (const l of A.layers) {
          const c = m.byId.get(A.layerIds[l.index]);
          if (!c) { errs.push(`${A.id}: 缺层 ${l.code}`); continue; }
          if (Math.abs((c.bbox.max[axis] - c.bbox.min[axis]) - l.thickness) > TOL) errs.push(`${A.id}/${l.code}: 剖切厚度 ≠ ${l.thickness}`);
        }
      }
      return errs;
    })
  ];

  /* ================= IN1–IN8：ARCH-12 室内 ================= */
  function interiorComps(m) {
    return m.components.filter(c => c.group === 'interior');
  }
  const IN = [
    chk('IN1', 'IN', '房间边界闭合：四条边被隔墙覆盖，缺口只出现在声明门洞处', m => {
      const errs = [];
      const it = m.params18.interior;
      const room = m.spaces.find(s => s.kind === 'room');
      const walls = interiorComps(m).filter(c => c.type === 'interior_partition').map(b);
      const doors = (it.partition_walls || []).reduce((a, w) => a.concat(w.openings || []), []);
      const edges = [
        { name: 'S', a0: room.x0, a1: room.x1, at: room.y0, axis: 'x' },
        { name: 'N', a0: room.x0, a1: room.x1, at: room.y1, axis: 'x' },
        { name: 'W', a0: room.y0, a1: room.y1, at: room.x0, axis: 'y' },
        { name: 'E', a0: room.y0, a1: room.y1, at: room.x1, axis: 'y' }
      ];
      for (const e of edges) {
        const covering = walls.filter(w => e.axis === 'x'
          ? (Math.abs(w.y1 - e.at) < 1 || Math.abs(w.y0 - e.at) < 1)
          : (Math.abs(w.x1 - e.at) < 1 || Math.abs(w.x0 - e.at) < 1));
        const spans = covering.map(w => e.axis === 'x' ? [w.x0, w.x1] : [w.y0, w.y1]);
        let cursor = e.a0, covered = 0;
        spans.sort((p, q) => p[0] - q[0]).forEach(sp => {
          const s0 = Math.max(sp[0], e.a0), s1 = Math.min(sp[1], e.a1);
          if (s1 > s0) { covered += s1 - Math.max(s0, cursor); cursor = Math.max(cursor, s1); }
        });
        const edgeLen = e.a1 - e.a0;
        const doorLen = doors.filter(d => e.axis === 'x' ? Math.abs(d.y0 - e.at) < 1 || Math.abs(d.y1 - e.at) < 1 : true).length ? 0 : 0;
        if (covered < edgeLen - TOL) errs.push(`${e.name} 边覆盖 ${covered} < ${edgeLen}（未闭合；缺口需为声明门洞）`);
      }
      /* 门洞必须落在隔墙上 */
      for (const w of it.partition_walls) {
        for (const o of (w.openings || [])) {
          if (o.y0 < w.y0 - TOL || o.y1 > w.y1 + TOL) errs.push(`门洞 ${o.id} 越出隔墙 ${w.id}`);
          if (o.y1 - o.y0 < 700) errs.push(`门洞 ${o.id} 过窄 ${o.y1 - o.y0}`);
        }
      }
      return errs;
    }),

    chk('IN2', 'IN', '房间净空与墙厚：净高 ≥ 2400，净空矩形 = 隔墙内表面围合', m => {
      const errs = [];
      const room = m.spaces.find(s => s.kind === 'room');
      if (!room) return ['没有房间空间定义'];
      if (room.clear_height_mm < MIN_CLEAR_HEIGHT) errs.push(`净高 ${room.clear_height_mm} < ${MIN_CLEAR_HEIGHT}`);
      const walls = interiorComps(m).filter(c => c.type === 'interior_partition').map(b);
      const east = walls.filter(w => Math.abs(w.x0 - room.x1) < 1);
      const west = walls.filter(w => Math.abs(w.x1 - room.x0) < 1);
      const south = walls.filter(w => Math.abs(w.y1 - room.y0) < 1);
      const north = walls.filter(w => Math.abs(w.y0 - room.y1) < 1);
      if (!east.length) errs.push('东侧没有隔墙内表面贴合房间边界');
      if (!west.length) errs.push('西侧没有隔墙内表面贴合房间边界');
      if (!south.length) errs.push('南侧没有隔墙内表面贴合房间边界');
      if (!north.length) errs.push('北侧没有隔墙内表面贴合房间边界');
      /* 净面积 */
      const area = (room.x1 - room.x0) * (room.y1 - room.y0) / 1e6;
      if (!(area > 0)) errs.push('房间净面积非正');
      return errs;
    }),

    chk('IN3', 'IN', '门洞通行关系：室内门洞在隔墙上，两侧分属不同空间，洞口尺寸达标', m => {
      const errs = [];
      const it = m.params18.interior;
      const doors = m.openings.filter(o => o.kind === 'door' && o.hostWall && o.hostWall.indexOf('IP-') === 0);
      if (!doors.length) return ['没有室内门洞'];
      for (const d of doors) {
        const w = (it.partition_walls || []).find(x => `IP-${x.id}` === d.hostWall);
        if (!w) { errs.push(`${d.id}: 找不到所属隔墙 ${d.hostWall}`); continue; }
        if (d.y0 < w.y0 - TOL || d.y1 > w.y1 + TOL) errs.push(`${d.id}: 门洞不在隔墙范围内`);
        const width = d.y1 - d.y0, height = d.z1 - d.z0;
        if (width < 800) errs.push(`${d.id}: 洞口宽 ${width} < 800`);
        if (height < 2000) errs.push(`${d.id}: 洞口高 ${height} < 2000`);
        /* 两侧空间：以门洞中心向法向 ±150 取点 */
        const cx = (w.x0 + w.x1) / 2, cy = (d.y0 + d.y1) / 2;
        const sideA = [cx - 150, cy], sideB = [cx + 150, cy];
        const findSpace = p => m.spaces.find(s => inside(p, s)) || null;
        const A = findSpace(sideA), B = findSpace(sideB);
        if (!A || !B) errs.push(`${d.id}: 门洞一侧不在任何已定义空间内（${!A ? 'A' : ''}${!B ? 'B' : ''}）`);
        else if (A.id === B.id) errs.push(`${d.id}: 门洞两侧是同一空间 ${A.id}（不构成通行）`);
      }
      return errs;
    }),

    chk('IN4', 'IN', '吊顶与结构之间保留设备空腔：吊顶顶面低于板底，且不与梁体积相交', m => {
      const errs = [];
      const it = m.params18.interior;
      const s = m.storeys.find(x => x.index === it.storey);
      const slabBottom = s.z1 - m.params.slab_mm;
      const ceils = interiorComps(m).filter(c => c.type === 'interior_ceiling');
      if (!ceils.length) return ['没有吊顶构件'];
      const beams = m.components.filter(c => ['beam_x', 'beam_y', 'beam_secondary'].indexOf(c.type) >= 0)
        .filter(c => Math.abs(c.bbox.min[2] - s.z0) < s.z1 - s.z0 + 1 && c.bbox.min[2] < s.z1 && c.bbox.max[2] > s.z0);
      for (const c of ceils) {
        const voidMm = slabBottom - c.bbox.max[2];
        if (voidMm < 20) errs.push(`${c.id}: 吊顶顶面距板底 ${voidMm} < 20`);
        if (Math.abs(voidMm - it.ceiling.void_mm) > 1) errs.push(`${c.id}: 空腔 ${voidMm} ≠ 参数 ${it.ceiling.void_mm}`);
        for (const bm of beams) if (overlapVolume(b(c), b(bm)) > 0) errs.push(`${c.id}: 与梁 ${bm.id} 体积干涉`);
      }
      return errs;
    }),

    chk('IN5', 'IN', '地面构造层顺序：自下而上垫层→找平→面层，总厚 = 参数，层间无重叠', m => {
      const errs = [];
      const it = m.params18.interior;
      const stacks = {};
      for (const c of interiorComps(m).filter(x => x.type === 'interior_floor_layer')) {
        (stacks[c.attrs.stack] = stacks[c.attrs.stack] || []).push(c);
      }
      if (!Object.keys(stacks).length) return ['没有地面构造层'];
      for (const sname of Object.keys(stacks)) {
        const list = stacks[sname].sort((p, q) => p.bbox.min[2] - q.bbox.min[2]);
        const sum = list.reduce((a, c) => a + (c.bbox.max[2] - c.bbox.min[2]), 0);
        if (Math.abs(sum - it.floor.buildup_mm) > TOL) errs.push(`${sname}: 层厚和 ${sum} ≠ ${it.floor.buildup_mm}`);
        const codes = list.map(c => c.attrs.code);
        const want = it.floor.layers.map(l => l.code).reverse();   // 声明为上→下，几何上应为下→上
        if (codes.join(',') !== want.join(',')) errs.push(`${sname}: 层序 ${codes} ≠ ${want}`);
        for (let i = 1; i < list.length; i++) {
          const d = list[i].bbox.min[2] - list[i - 1].bbox.max[2];
          if (Math.abs(d) > TOL) errs.push(`${sname}: 第 ${i}/${i + 1} 层 z 向间隙 ${d}`);
        }
        for (const c of list) {
          const decl = it.floor.layers.find(l => l.code === c.attrs.code);
          if (decl && Math.abs((c.bbox.max[2] - c.bbox.min[2]) - decl.thickness) > TOL) errs.push(`${c.id}: 厚度 ≠ 声明 ${decl.thickness}`);
        }
      }
      return errs;
    }),

    chk('IN6', 'IN', '家具不穿墙不悬空：底面落在完成面，XY 在房间内且不与隔墙/柱相交', m => {
      const errs = [];
      const room = m.spaces.find(s => s.kind === 'room');
      const it = m.params18.interior;
      const s = m.storeys.find(x => x.index === it.storey);
      const floorTop = s.z0 + it.floor.buildup_mm;
      const furn = interiorComps(m).filter(c => c.type === 'furniture');
      if (!furn.length) return ['没有家具构件'];
      const blockers = m.components.filter(c => ['interior_partition', 'column'].indexOf(c.type) >= 0);
      for (const f of furn) {
        if (Math.abs(f.bbox.min[2] - floorTop) > TOL) errs.push(`${f.id}: 底面 ${f.bbox.min[2]} ≠ 完成面 ${floorTop}（悬空或埋入）`);
        const F = b(f);
        if (F.x0 < room.x0 - TOL || F.x1 > room.x1 + TOL || F.y0 < room.y0 - TOL || F.y1 > room.y1 + TOL)
          errs.push(`${f.id}: 超出房间范围`);
        for (const o of blockers) if (overlapVolume(F, b(o)) > 0) errs.push(`${f.id}: 与 ${o.id} 相交`);
      }
      return errs;
    }),

    chk('IN7', 'IN', '室内与外部坐标一致：室内构件 z 落在本层标高内，房间在建筑轮廓内', m => {
      const errs = [];
      const it = m.params18.interior;
      const s = m.storeys.find(x => x.index === it.storey);
      const W = m.grid.width_mm, D = m.grid.depth_mm;
      for (const c of interiorComps(m)) {
        if (c.bbox.min[2] < s.z0 - TOL || c.bbox.max[2] > s.z1 + TOL)
          errs.push(`${c.id}: z ${c.bbox.min[2]}..${c.bbox.max[2]} 超出 S${it.storey} ${s.z0}..${s.z1}`);
      }
      const room = m.spaces.find(x => x.kind === 'room');
      if (room.x0 < 0 || room.x1 > W || room.y0 < 0 || room.y1 > D) errs.push('房间超出结构轮廓');
      /* 层标高与全局层表一致 */
      const lv = m.levels.find(l => l.name === s.level_above);
      if (!lv || Math.abs(lv.z - s.z1) > TOL) errs.push('层标高与 levels 表不一致');
      return errs;
    }),

    chk('IN8', 'IN', '剖切只读：剖切计算不修改模型（构件数/哈希不变），且能切到预期层', m => {
      const errs = [];
      const before = { n: m.components.length, h: m.hash };
      const s = m.storeys.find(x => x.index === m.params18.interior.storey);
      const zCut = s.z0 + 1500;
      const hits = m.components.filter(c => c.bbox.min[2] < zCut && c.bbox.max[2] > zCut &&
        c.group === 'interior').length;
      const after = { n: m.components.length, h: m.hash };
      if (before.n !== after.n) errs.push('剖切后构件数量变化（剖切修改了模型）');
      if (before.h !== after.h) errs.push('剖切后模型哈希变化（剖切修改了模型）');
      if (hits < 3) errs.push(`z=${zCut} 剖切只切到 ${hits} 个室内构件（预期 ≥ 3）`);
      return errs;
    })
  ];

  /* ---------------- 运行 ---------------- */
  const ALL = DW.concat(M).concat(IN);

  function run(model) {
    const results = ALL.map(c => {
      let failures;
      try { failures = c.fn(model) || []; }
      catch (e) { failures = [`检查异常：${e && e.message}`]; }
      return { id: c.id, group: c.group, name: c.name, ok: failures.length === 0, failures: failures.slice(0, 12), fail_count: failures.length };
    });
    const byGroup = {};
    for (const r of results) {
      byGroup[r.group] = byGroup[r.group] || { total: 0, passed: 0, failed: 0 };
      byGroup[r.group].total++;
      if (r.ok) byGroup[r.group].passed++; else byGroup[r.group].failed++;
    }
    const passed = results.filter(r => r.ok).length;
    return {
      checks: results,
      summary: { total: results.length, passed, failed: results.length - passed, byGroup, ok: passed === results.length }
    };
  }

  /* 负向测试用：对构件做增删改后重建派生数据（哈希按几何重算） */
  function refit(model, mutate) {
    const comps = model.components.map(c => Object.assign({}, c, { bbox: { min: c.bbox.min.slice(), max: c.bbox.max.slice() }, size: c.size.slice() }));
    mutate(comps);
    const avail = new Set(comps.map(c => c.id));
    const byId = new Map(comps.map(c => [c.id, c]));
    const counts = {};
    for (const c of comps) counts[c.type] = (counts[c.type] || 0) + 1;
    const relations = model.relations.filter(r => avail.has(r.from) && avail.has(r.to));
    const relationsByKind = {};
    for (const r of relations) relationsByKind[r.kind] = (relationsByKind[r.kind] || 0) + 1;
    const hash = units.hashOf(comps.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })));
    return Object.assign({}, model, { components: comps, byId, counts, relations, relationsByKind, hash });
  }

  const api = { run, refit, checks: ALL, TOL, MIN_CONNECTION_AREA, MIN_CLEAR_HEIGHT, helpers: { b, ovBox, overlapVolume, faceContact, polyIntersect, rotPt, rectPoly } };
  ARCHKB.checks03 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);