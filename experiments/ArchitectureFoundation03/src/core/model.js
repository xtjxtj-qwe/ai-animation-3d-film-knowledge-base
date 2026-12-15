/* ArchitectureFoundation03 / Stage 18 model builder.
 *
 * 结构：
 *   基底 = Stage 17 的六层建筑（直接调用 experiments/ArchitectureFoundation02/src/core/model.js，
 *          不复制它的建模代码；只在 Stage 18 需要"替换围护"的位置移除对应外墙整片）
 *   ARCH-10 = 南立面带真洞口的参数化外墙（pier/spandrel/lintel）+ 门族 + 窗族 + 北立面幕墙
 *   ARCH-11 = 材料库绑定（type → material）+ 三组材料层样板（assembly_layer）
 *   ARCH-12 = F2 一间会议室（四道隔墙 + 门洞）+ 吊顶 + 地面分层 + 家具
 *
 * 几何内核仍是 Stage 16 的 AABB（units/grid/geometry 未改一行）。
 * 洞口之所以能是"真洞口"，是因为墙由墙段拼出来（pier/spandrel/lintel），而不是在墙上挖洞。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const geometry = ARCHKB.geometry || require('../../../ArchitectureFoundation01/src/validation/geometry.js');
  const params03 = ARCHKB.demoParams03 || require('../../config/demo.js');
  const materials = ARCHKB.materials03 || require('../materials/library.js');
  const baseModel = ARCHKB.model02 || require('../../../ArchitectureFoundation02/src/core/model.js');

  const TOL = units.TOL_MM;

  /* ---------- 构件工具 ---------- */
  function mk(id, type, group, level, system, role, x0, x1, y0, y1, z0, z1, attrs) {
    const bbox = { min: [x0, y0, z0], max: [x1, y1, z1] };
    const size = [x1 - x0, y1 - y0, z1 - z0];
    return {
      id, type, group, level, system, role, bbox, size,
      center: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
      z_range: [z0, z1],
      volume_mm3: size[0] * size[1] * size[2],
      attrs: attrs || {}
    };
  }

  /* 把一面墙（沿 axis 方向）按洞口切成墙段：pier（洞口之间的整高段）
     + spandrel（洞口下方）+ lintel（洞口上方）。返回的是真实几何，洞口是真空腔。 */
  function wallSegments(rect, axis, z0, z1, openings) {
    const segs = [];
    const a0 = axis === 'x' ? rect.x0 : rect.y0;
    const a1 = axis === 'x' ? rect.x1 : rect.y1;
    const sorted = openings.slice().sort((p, q) => p.a0 - q.a0);
    let cursor = a0;
    for (const op of sorted) {
      if (op.a0 > cursor + TOL) segs.push({ role: 'pier', a0: cursor, a1: op.a0, b0: z0, b1: z1 });
      if (op.b0 > z0 + TOL) segs.push({ role: 'spandrel', a0: op.a0, a1: op.a1, b0: z0, b1: op.b0, opening: op.id });
      if (op.b1 < z1 - TOL) segs.push({ role: 'lintel', a0: op.a0, a1: op.a1, b0: op.b1, b1: z1, opening: op.id });
      cursor = Math.max(cursor, op.a1);
    }
    if (a1 > cursor + TOL) segs.push({ role: 'pier', a0: cursor, a1, b0: z0, b1: z1 });
    return segs.map(sg => ({
      role: sg.role,
      opening: sg.opening,
      box: axis === 'x'
        ? { x0: sg.a0, x1: sg.a1, y0: rect.y0, y1: rect.y1, z0: sg.b0, z1: sg.b1 }
        : { x0: rect.x0, x1: rect.x1, y0: sg.a0, y1: sg.a1, z0: sg.b0, z1: sg.b1 }
    }));
  }

  function build(rawParams) {
    const P = (params03 && params03.meta) ? params03 : require('../../config/demo.js');
    const cfg = Object.assign({}, P);
    const override = rawParams || {};
    const facadeCfg = Object.assign({}, cfg.facade, override.facade || {});
    const curtainCfg = Object.assign({}, cfg.curtain, override.curtain || {});
    const interiorCfg = Object.assign({}, cfg.interior, override.interior || {});

    /* ---------- 1. 基底（Stage 17） ---------- */
    const base = baseModel.build(override.base || {});
    const bp = base.params;
    const slab = bp.slab_mm;
    const storeys = bp.storeys;
    const g = base.grid;
    const W = g.width_mm, D = g.depth_mm;
    const envT = bp.envelope.thickness, envO = bp.envelope.offset;

    /* 被 Stage 18 取代的整片外墙：南墙（F1–F3）换成带洞口墙，北墙（F2–F5）换成幕墙 */
    const replaced = [];
    for (const s of storeys) {
      if (facadeCfg.storeys.indexOf(s.index) >= 0) replaced.push(`WAL-ENV-S${s.index}-S`);
      if (curtainCfg.storeys.indexOf(s.index) >= 0) replaced.push(`WAL-ENV-S${s.index}-N`);
    }
    const kept = base.components.filter(c => replaced.indexOf(c.id) < 0);

    const comps = kept.slice();
    const relations = base.relations.slice();
    const push = c => { comps.push(c); return c; };
    const rel = (id, kind, from, to, plane, note, extra) => relations.push(Object.assign({
      id, kind, from, to, plane, tolerance_mm: TOL, note
    }, extra || {}));

    const storeyOf = idx => storeys.find(s => s.index === idx);
    /* 某点所在板块（用于把"隔墙落在楼板上"的关系指到真实板构件 id） */
    const bayOf = (x, y) => (g.bays.find(b => x >= b.x0 - TOL && x <= b.x1 + TOL && y >= b.y0 - TOL && y <= b.y1 + TOL) || {}).id;
    const openings = [];   // 洞口表（供 DW1/DW3/DW5 与门扇扫掠使用）
    const kinematics = []; // 运动学条目（真实旋转/平移，供 DW4/DW6/DW8 使用）

    /* ---------- 2. ARCH-10：南立面带洞口外墙 ---------- */
    const wallY0 = -envO - envT, wallY1 = -envO;
    const facadeStoreys = facadeCfg.storeys;
    for (const idx of facadeStoreys) {
      const s = storeyOf(idx);
      if (!s) continue;
      const z0 = s.z0, z1 = s.z1 - slab;
      const sched = (facadeCfg.schedules[idx] || []).map(op => ({
        id: op.id, kind: op.kind, type: op.type,
        a0: op.x0, a1: op.x1,
        b0: z0 + op.z_offset, b1: z0 + op.z_offset + op.height,
        cfg: op
      })).sort((p, q) => p.a0 - q.a0);

      const segs = wallSegments({ x0: -envO, x1: W + envO, y0: wallY0, y1: wallY1 }, 'x', z0, z1, sched);
      segs.forEach((sg, i) => {
        push(mk(`FAC-S${idx}-${sg.role.toUpperCase()}-${i + 1}`, 'facade_wall', 'envelope', s.level_above,
          'ENVELOPE', 'non_structural', sg.box.x0, sg.box.x1, sg.box.y0, sg.box.y1, sg.box.z0, sg.box.z1,
          { side: 'S', storey: idx, role: sg.role, opening: sg.opening || null,
            note: `南立面墙段（${sg.role}），由洞口表切分；洞口为真实空腔` }));
      });

      for (const op of sched) {
        /* 洞口：声明 + 真实空腔（墙段绕开它） */
        push(mk(`OPEN-${op.id}`, 'opening', 'envelope', s.level_above, 'ENVELOPE', 'void',
          op.a0, op.a1, wallY0, wallY1, op.b0, op.b1,
          { openingId: op.id, kind: op.kind, openType: op.type, storey: idx, hostWall: `FAC-S${idx}`,
            note: '洞口（空腔标记）：墙体在此处被墙段绕开，不是贴片' }));
        openings.push({ id: op.id, kind: op.kind, openType: op.type, storey: idx,
          x0: op.a0, x1: op.a1, y0: wallY0, y1: wallY1, z0: op.b0, z1: op.b1,
          wallAxis: 'x', hostWall: `FAC-S${idx}`, cfg: op.cfg });

        if (op.kind === 'door') {
          buildDoor({ op, storey: s, idx, wall: { y0: wallY0, y1: wallY1, axis: 'x' }, push, rel, kinematics, openings });
        } else {
          buildWindow({ op, storey: s, idx, wall: { y0: wallY0, y1: wallY1 }, push, rel, kinematics });
        }
      }
    }

    /* ---------- 门族 ---------- */
    function buildDoor({ op, storey, idx, wall, push, rel, kinematics, openings }) {
      const df = facadeCfg.door_frame;
      const gap = df.clear_gap;
      const x0 = op.a0, x1 = op.a1, zb0 = op.b0, zb1 = op.b1;
      const yIn = wall.y0 + 5, yOut = wall.y0 + 5 + df.depth;   // 框在墙外侧一半深度内
      const isDouble = op.type === 'double';
      const clearW = (x1 - x0) - 2 * df.jamb - 2 * gap;
      const leafH = (zb1 - zb0) - df.head - gap;
      const prefix = `D-${op.id}`;

      /* 框：两根竖梃 + 上框（门无下框，与地面相接） */
      push(mk(`${prefix}-JAMB-L`, 'door_frame', 'envelope', storey.level_above, 'ENVELOPE', 'non_structural',
        x0, x0 + df.jamb, yIn, yOut, zb0, zb1, { openingId: op.id, part: 'jamb' }));
      push(mk(`${prefix}-JAMB-R`, 'door_frame', 'envelope', storey.level_above, 'ENVELOPE', 'non_structural',
        x1 - df.jamb, x1, yIn, yOut, zb0, zb1, { openingId: op.id, part: 'jamb' }));
      push(mk(`${prefix}-HEAD`, 'door_frame', 'envelope', storey.level_above, 'ENVELOPE', 'non_structural',
        x0 + df.jamb, x1 - df.jamb, yIn, yOut, zb1 - df.head, zb1, { openingId: op.id, part: 'head' }));
      rel(`REL-${prefix}-FRAME`, 'door_frame_in_opening', `${prefix}-JAMB-L`, `OPEN-${op.id}`, 'z',
        '门框竖梃与洞口上下对齐（框外轮廓 = 洞口内轮廓）');

      /* 扇：双扇各一半。左扇铰链固定在左外框（x0 侧），右扇铰链固定在右外框（x1 侧）；
         单扇按配置 hinge。两扇的 hingeSide / pivot / dirSign 彼此独立，自由边在中间会合。 */
      const leafW = isDouble ? (clearW - gap) / 2 : clearW;
      const leaves = isDouble ? 2 : 1;
      const swing = op.cfg.swing || 'in';
      const singleHinge = op.cfg.hinge || 'x0';
      for (let i = 0; i < leaves; i++) {
        const lx0 = x0 + df.jamb + gap + i * (leafW + gap);
        const hingeSide = isDouble ? (i === 0 ? 'x0' : 'x1') : singleHinge;
        const freeSide = hingeSide === 'x0' ? 'x1' : 'x0';
        const id = `${prefix}-LEAF-${i + 1}`;
        push(mk(id, 'door_leaf', 'envelope', storey.level_above, 'ENVELOPE', 'movable',
          lx0, lx0 + leafW, yIn + 20, yIn + 20 + df.leaf, zb0 + gap, zb0 + gap + leafH,
          { openingId: op.id, leafIndex: i + 1, hingeSide, freeSide, swing, isDouble,
            note: '门扇（真实旋转件，绕本扇铰链竖轴 z 旋转）' }));
        /* 把手贴扇面，靠近本扇自由边（双扇即中间会合边） */
        const hx0 = (hingeSide === 'x1') ? lx0 + 60 : lx0 + leafW - 60 - df.handle.l;
        push(mk(`${id}-HANDLE`, 'door_hardware', 'envelope', storey.level_above, 'ENVELOPE', 'non_structural',
          hx0, hx0 + df.handle.l, yIn + 20 + df.leaf, yIn + 20 + df.leaf + df.handle.w,
          zb0 + 1000, zb0 + 1000 + df.handle.h,
          { openingId: op.id, kind: 'lever_handle', hingeSide, freeSide,
            note: '把手（贴扇面，距自由边内 60）' }));

        /* 运动学：绕本扇铰链竖轴旋转。坐标约定：南立面建筑内部 = +Y，外部 = −Y。
           门扇沿 x 展开，dirX = (x0 铰链 ? +1 : −1)；右手绕 +z 旋转 deg 时自由边 Δy ≈ dirX·sin(deg)·leafW。
           故 in（进 +Y）要求 deg 与 dirX 同号，out（进 −Y）要求反号：
             to_deg = door_deg × dirX × (swing==='in' ? +1 : −1)
           该式对左/右铰链、单/双扇统一成立，不写死任何一樘门。 */
        const hingeX = (hingeSide === 'x1') ? lx0 + leafW : lx0;
        const dirX = (hingeSide === 'x0') ? 1 : -1;
        const swingSign = (swing === 'in') ? 1 : -1;
        kinematics.push({
          id: `KIN-${id}`, kind: 'hinge', axis: 'z',
          pivot: [hingeX, yIn + 20 + df.leaf / 2],
          from_deg: 0, to_deg: facadeCfg.motion.door_deg * dirX * swingSign,
          components: [id, `${id}-HANDLE`],
          openingId: op.id, leafIndex: i + 1, hingeSide, freeSide, swing, isDouble, dirX,
          hingeCoord: hingeX, freeEdgeCoord: hingeX + dirX * leafW, normalAxis: 'y',
          targetDir: swingSign, targetSpace: swing === 'in' ? 'interior' : 'exterior',
          hostWall: `FAC-S${idx}`,
          t0: cfg.timeline.door_open[0], t1: cfg.timeline.door_open[1],
          note: `门扇绕 ${hingeSide} 铰链竖轴旋转（${swing === 'in' ? '内开→+Y' : '外开→−Y'}）`
        });
      }
      push(mk(`${prefix}-THRESHOLD`, 'door_threshold', 'envelope', storey.level_above, 'ENVELOPE', 'non_structural',
        x0 + df.jamb, x1 - df.jamb, yIn, yOut, zb0, zb0 + 20, { openingId: op.id }));
      rel(`REL-${prefix}-LEAF`, 'door_leaf_in_frame', `${prefix}-LEAF-1`, `${prefix}-JAMB-L`, 'x',
        '门扇挂在门框上（铰链侧与竖梃接触）');
    }

    /* ---------- 窗族 ---------- */
    function buildWindow({ op, storey, idx, wall, push, rel, kinematics }) {
      const wf = facadeCfg.window_frame;
      const x0 = op.a0, x1 = op.a1, zb0 = op.b0, zb1 = op.b1;
      const yIn = wall.y0 + 5, yOut = yIn + wf.depth;
      const prefix = `W-${op.id}`;
      const lv = storey.level_above;

      push(mk(`${prefix}-JAMB-L`, 'window_frame', 'envelope', lv, 'ENVELOPE', 'non_structural',
        x0, x0 + wf.jamb, yIn, yOut, zb0, zb1, { openingId: op.id, part: 'jamb' }));
      push(mk(`${prefix}-JAMB-R`, 'window_frame', 'envelope', lv, 'ENVELOPE', 'non_structural',
        x1 - wf.jamb, x1, yIn, yOut, zb0, zb1, { openingId: op.id, part: 'jamb' }));
      push(mk(`${prefix}-HEAD`, 'window_frame', 'envelope', lv, 'ENVELOPE', 'non_structural',
        x0 + wf.jamb, x1 - wf.jamb, yIn, yOut, zb1 - wf.head, zb1, { openingId: op.id, part: 'head' }));
      push(mk(`${prefix}-SILL`, 'window_frame', 'envelope', lv, 'ENVELOPE', 'non_structural',
        x0 + wf.jamb, x1 - wf.jamb, yIn, yOut, zb0, zb0 + wf.sill, { openingId: op.id, part: 'sill' }));

      const openW = (x1 - x0) - 2 * wf.jamb;
      const openZ0 = zb0 + wf.sill, openZ1 = zb1 - wf.head;
      const openH = openZ1 - openZ0;

      if (op.type === 'fixed') {
        /* 固定窗：只有玻璃，没有可动扇 */
        push(mk(`${prefix}-GLASS`, 'window_glass', 'envelope', lv, 'ENVELOPE', 'non_structural',
          x0 + wf.jamb, x1 - wf.jamb, yIn + 40, yIn + 40 + wf.glass, openZ0, openZ1,
          { openingId: op.id, panes: 1, note: '固定窗玻璃（不可开启）' }));
        rel(`REL-${prefix}-GLASS`, 'glass_in_frame', `${prefix}-GLASS`, `${prefix}-SILL`, 'z', '玻璃置于窗框内');
        return;
      }

      /* 中梃：平开/上悬/推拉都用双扇，中间一根中梃 */
      const mx = (x0 + x1) / 2;
      push(mk(`${prefix}-MULLION`, 'window_mullion', 'envelope', lv, 'ENVELOPE', 'non_structural',
        mx - wf.mullion / 2, mx + wf.mullion / 2, yIn, yOut, openZ0, openZ1, { openingId: op.id }));

      const sashW = (openW - wf.mullion) / 2 - 2 * wf.sash_gap;
      for (let i = 0; i < 2; i++) {
        const sx0 = x0 + wf.jamb + i * (sashW + 2 * wf.sash_gap + wf.mullion) + wf.sash_gap;
        const sx1 = sx0 + sashW;
        const sz0 = openZ0 + wf.sash_gap, sz1 = openZ1 - wf.sash_gap;
        const sid = `${prefix}-SASH-${i + 1}`;
        const ring = wf.sash;
        /* 扇厚 30：推拉窗两扇各占一条道（y 向错开 40），避免滑动后两扇体积重叠 */
        const sashThk = 30;
        const sy0 = yIn + 15 + (op.type === 'sliding' ? i * 40 : 0), sy1 = sy0 + sashThk;
        /* 扇框 = 四根细杆（真实中空，中间放玻璃） */
        push(mk(`${sid}-T`, 'window_sash', 'envelope', lv, 'ENVELOPE', 'movable', sx0, sx1, sy0, sy1, sz1 - ring, sz1, { openingId: op.id, part: 'top' }));
        push(mk(`${sid}-B`, 'window_sash', 'envelope', lv, 'ENVELOPE', 'movable', sx0, sx1, sy0, sy1, sz0, sz0 + ring, { openingId: op.id, part: 'bottom' }));
        push(mk(`${sid}-L`, 'window_sash', 'envelope', lv, 'ENVELOPE', 'movable', sx0, sx0 + ring, sy0, sy1, sz0, sz1, { openingId: op.id, part: 'left' }));
        push(mk(`${sid}-R`, 'window_sash', 'envelope', lv, 'ENVELOPE', 'movable', sx1 - ring, sx1, sy0, sy1, sz0, sz1, { openingId: op.id, part: 'right' }));
        push(mk(`${sid}-GLASS`, 'window_glass', 'envelope', lv, 'ENVELOPE', 'movable',
          sx0 + ring, sx1 - ring, sy0 + 5, sy0 + 5 + wf.glass, sz0 + ring, sz1 - ring,
          { openingId: op.id, sashIndex: i + 1, panes: 1 }));
        const compIds = [`${sid}-T`, `${sid}-B`, `${sid}-L`, `${sid}-R`, `${sid}-GLASS`];

        if (op.type === 'sliding') {
          kinematics.push({
            id: `KIN-${sid}`, kind: 'slide', axis: 'x', dir: [i === 0 ? 1 : -1, 0, 0],
            travel_mm: op.cfg.travel || facadeCfg.motion.slide_mm,
            track_y: (sy0 + sy1) / 2, components: compIds,
            hostWall: `FAC-S${idx}`, trackSpan: [x0 + wf.jamb, x1 - wf.jamb],
            t0: cfg.timeline.casement_open[0], t1: cfg.timeline.casement_open[1],
            note: '推拉扇沿轨道（x 向）平移；轨道 = 窗框内侧'
          });
        } else if (op.type === 'awning') {
          /* 上悬窗：绕顶部水平轴（x 轴）旋转 */
          kinematics.push({
            id: `KIN-${sid}`, kind: 'hinge', axis: 'x',
            pivot: [(sx0 + sx1) / 2, (sy0 + sy1) / 2, sz1],
            from_deg: 0, to_deg: -(op.cfg.open_deg || facadeCfg.motion.awning_deg),
            components: compIds, hostWall: `FAC-S${idx}`,
            t0: cfg.timeline.awning_open[0], t1: cfg.timeline.awning_open[1],
            note: '上悬扇绕顶部水平轴旋转（轴沿 x）'
          });
        } else {
          /* 平开窗：绕竖向轴（z 轴），铰链在外侧扇的外边，向**外**开（-y） */
          const hingeX = (i === 0) ? sx0 : sx1;
          const sign = (i === 0) ? -1 : 1;
          kinematics.push({
            id: `KIN-${sid}`, kind: 'hinge', axis: 'z',
            pivot: [hingeX, (sy0 + sy1) / 2],
            from_deg: 0, to_deg: facadeCfg.motion.casement_deg * sign,
            components: compIds, hostWall: `FAC-S${idx}`,
            t0: cfg.timeline.casement_open[0], t1: cfg.timeline.casement_open[1],
            note: '平开扇绕竖向轴旋转（轴沿 z）'
          });
        }
      }
      rel(`REL-${prefix}-SASH`, 'sash_in_frame', `${prefix}-SASH-1`, `${prefix}-JAMB-L`, 'x', '窗扇挂在窗框上');
    }

    /* ---------- 3. ARCH-10 C：北立面幕墙 ---------- */
    const cw = curtainCfg;
    const cwY0 = D + cw.offset, cwY1 = cwY0 + cw.mullion.depth;
    const colW = (cw.x1 - cw.x0) / cw.cols;
    const mullionX = [];
    for (let i = 0; i <= cw.cols; i++) mullionX.push(cw.x0 + i * colW);

    for (const idx of cw.storeys) {
      const s = storeyOf(idx);
      if (!s) continue;
      const z0 = s.z0, z1 = s.z1 - slab, lv = s.level_above;

      /* 立柱：每层独立一段，上下与楼板带对接（连续性在 DW9 里算） */
      mullionX.forEach((cx, i) => {
        const id = `CWM-S${idx}-${i + 1}`;
        push(mk(id, 'curtain_mullion', 'facade', lv, 'ENVELOPE', 'non_structural',
          cx - cw.mullion.width / 2, cx + cw.mullion.width / 2, cwY0, cwY1, z0, z1,
          { side: 'N', storey: idx, col: i + 1, note: '幕墙立柱（铝型材，层内通高）' }));
        /* 连接件：贴楼板边（y = D）伸到立柱背面（y = cwY0）；z 向跨本层板带并上下各搭接 120 */
        const brZ1 = s.z1 + 120, brZ0 = brZ1 - cw.bracket.height;
        push(mk(`CWB-S${idx}-${i + 1}`, 'curtain_bracket', 'facade', lv, 'ENVELOPE', 'non_structural',
          cx - cw.bracket.width / 2, cx + cw.bracket.width / 2, D, cwY0, brZ0, brZ1,
          { side: 'N', storey: idx, mullion: id, note: '幕墙连接件（与楼板边、立柱背面双面接触）' }));
        rel(`REL-CWB-S${idx}-${i + 1}`, 'bracket_on_slab', `CWB-S${idx}-${i + 1}`,
          `SLB-${s.level_above}-${bayOf(cx, D - 200)}`,
          'y', '连接件贴在楼板边缘（真实接触，不是贴在建筑外皮的一层玻璃）');
        rel(`REL-CWM-S${idx}-${i + 1}`, 'mullion_on_bracket', id, `CWB-S${idx}-${i + 1}`, 'y',
          '立柱背面支承在连接件上');
      });

      /* 横梁：层内三道（底 / 窗台 / 顶），逐跨生成，跨与跨之间与立柱以胶缝相隔 */
      const transomZ = [
        { z: z0, tag: 'BOT' },
        { z: z0 + cw.sill, tag: 'SILL' },
        { z: z1 - cw.transom.height, tag: 'TOP' }
      ];
      transomZ.forEach(t => {
        for (let c = 0; c < cw.cols; c++) {
          const bx0 = mullionX[c] + cw.mullion.width / 2 + cw.joint;
          const bx1 = mullionX[c + 1] - cw.mullion.width / 2 - cw.joint;
          push(mk(`CWT-S${idx}-${t.tag}-${c + 1}`, 'curtain_transom', 'facade', lv, 'ENVELOPE', 'non_structural',
            bx0, bx1, cwY1 - cw.transom.depth, cwY1, t.z, t.z + cw.transom.height,
            { side: 'N', storey: idx, row: t.tag, span: c + 1, note: '幕墙横梁（跨内分段，两端与立柱留胶缝）' }));
        }
      });

      /* 玻璃面板：两排（窗下墙排 + 视窗排） */
      const rows = [
        { z0: z0 + cw.transom.height + cw.joint, z1: z0 + cw.sill - cw.joint, tag: 'R1' },
        { z0: z0 + cw.sill + cw.transom.height + cw.joint, z1: z1 - cw.transom.height - cw.joint, tag: 'R2' }
      ];
      rows.forEach(row => {
        for (let c = 0; c < cw.cols; c++) {
          const px0 = mullionX[c] + cw.mullion.width / 2 + cw.joint;
          const px1 = mullionX[c + 1] - cw.mullion.width / 2 - cw.joint;
          push(mk(`CWP-S${idx}-${row.tag}-${c + 1}`, 'curtain_panel', 'facade', lv, 'ENVELOPE', 'non_structural',
            px0, px1, cwY0 + 50, cwY0 + 50 + cw.panel.thickness, row.z0, row.z1,
            { side: 'N', storey: idx, row: row.tag, span: c + 1, joint_mm: cw.joint,
              note: '玻璃面板（与立柱/横梁保持胶缝，分格由参数推导）' }));
          rel(`REL-CWP-S${idx}-${row.tag}-${c + 1}`, 'panel_in_grid',
            `CWP-S${idx}-${row.tag}-${c + 1}`, `CWM-S${idx}-${c + 1}`, 'x',
            '面板左缘与左侧立柱留设计胶缝；分格位置由立柱/横梁推导');
        }
      });

      /* 面板拆解/复位运动学：沿 y 向平移（非相机运动） */
      rows.forEach(row => {
        for (let c = 0; c < cw.cols; c++) {
          const id = `CWP-S${idx}-${row.tag}-${c + 1}`;
          kinematics.push({
            id: `KIN-${id}`, kind: 'explode', axis: 'y', dir: [0, 1, 0], travel_mm: 900,
            components: [id], hostWall: null,
            t0: cfg.timeline.panel_explode[0], t1: cfg.timeline.panel_explode[1],
            note: '玻璃面板沿法向拆解并复位（物体运动）'
          });
        }
      });
    }

    /* ---------- 4. ARCH-12：室内空间（会议室 + 走廊） ---------- */
    const it = interiorCfg;
    const sIn = storeyOf(it.storey);
    const z0i = sIn.z0, z1i = sIn.z1 - slab;
    const floorTop = z0i + it.floor.buildup_mm;
    const ceilTop = z1i - it.ceiling.void_mm;
    const ceilBot = ceilTop - it.ceiling.panel_mm;
    const lvIn = sIn.level_above;

    /* 隔墙（含门洞），墙高 = 地面完成面 → 吊顶底 */
    const pWalls = [];
    for (const pw of it.partition_walls) {
      const ops = (pw.openings || []).map(o => ({ id: o.id, a0: o.y0, a1: o.y1, b0: floorTop + o.z_offset, b1: floorTop + o.z_offset + o.height, cfg: o }));
      const segs = wallSegments({ x0: pw.x0, x1: pw.x1, y0: pw.y0, y1: pw.y1 }, 'y', floorTop, ceilBot, ops);
      segs.forEach((sg, i) => {
        push(mk(`IP-${pw.id}-${sg.role.toUpperCase()}-${i + 1}`, 'interior_partition', 'interior', lvIn, 'INTERIOR', 'non_structural',
          sg.box.x0, sg.box.x1, sg.box.y0, sg.box.y1, sg.box.z0, sg.box.z1,
          { wall: pw.id, role: sg.role, opening: sg.opening || null,
            note: '室内隔墙段（石膏板轻质隔墙，到吊顶底）' }));
      });
      pWalls.push({ id: pw.id, rect: pw, segs, openings: pw.openings || [] });
      rel(`REL-IP-${pw.id}`, 'partition_on_floor', `IP-${pw.id}-${segs[0].role.toUpperCase()}-1`,
        `SLB-${sIn.level_above}-${bayOf((pw.x0 + pw.x1) / 2, (pw.y0 + pw.y1) / 2)}`, 'z',
        '隔墙落在楼面完成面上（不穿楼板）');

      for (const o of (pw.openings || [])) {
        const zb0 = floorTop + o.z_offset, zb1 = zb0 + o.height;
        const frameW = 60;
        const side = (pw.y1 - pw.y0) < 1 ? 'x' : 'y'; // 沿 x 的墙（薄在 y）→ 门洞在 x 范围
        /* 该墙是沿 y 的（P-E）：洞口在 y 范围 */
        push(mk(`ID-${o.id}-JAMB-A`, 'interior_door_frame', 'interior', lvIn, 'INTERIOR', 'non_structural',
          pw.x0, pw.x1, o.y0, o.y0 + frameW, zb0, zb1, { openingId: o.id, part: 'jamb' }));
        push(mk(`ID-${o.id}-JAMB-B`, 'interior_door_frame', 'interior', lvIn, 'INTERIOR', 'non_structural',
          pw.x0, pw.x1, o.y1 - frameW, o.y1, zb0, zb1, { openingId: o.id, part: 'jamb' }));
        push(mk(`ID-${o.id}-HEAD`, 'interior_door_frame', 'interior', lvIn, 'INTERIOR', 'non_structural',
          pw.x0, pw.x1, o.y0 + frameW, o.y1 - frameW, zb1 - frameW, zb1, { openingId: o.id, part: 'head' }));
        const leafT = 40;
        const lxm = (pw.x0 + pw.x1) / 2 - leafT / 2;
        const leafY0 = o.y0 + frameW + 3, leafY1 = o.y1 - frameW - 3;
        const hingeSide = o.hinge || 'y1';
        /* 门扇在 y 方向铺开，厚度在 x 方向。绕 z 轴旋转后自由边的 x 位移：
           点 (x,y) 绕 pivot(px,py) 转 θ：x' = px + dx·cosθ − dy·sinθ。
           室内门初始 dx≈0，故 Δx ≈ −dy·sinθ，dy = freeY − hingeY。
           - hinge=y1：铰链在 y1 端，自由边在 y0 端 → dy<0 → Δx 与 sinθ 同号（θ>0 → +x）。
           - hinge=y0：dy>0 → Δx 与 sinθ 反号（θ<0 → +x）。
           “+x”是不是走廊，由空间关系判定，不写死在本门坐标上。 */
        const signFree = (hingeSide === 'y1') ? 1 : -1;   // sinθ 取正时自由边朝 +x 的符号
        const roomCx = (it.room.x0 + it.room.x1) / 2;
        const corrCx = (it.corridor.x0 + it.corridor.x1) / 2;
        const corridorDir = Math.sign(corrCx - roomCx) || 1;  // 从房间指向走廊的 x 符号
        const swing = o.swing || 'in';
        /* swing='out'：离开房间、进走廊；swing='in'：进房间。目标 x 方向： */
        const targetDir = (swing === 'out') ? corridorDir : -corridorDir;
        /* 令 sign(Δx)=targetDir：signFree·sign(sinθ)=targetDir → sign(sinθ)=targetDir·signFree */
        const toDeg = facadeCfg.motion.door_deg * targetDir * signFree;
        const freeY = (hingeSide === 'y1') ? leafY0 : leafY1;
        const hingeY = (hingeSide === 'y1') ? leafY1 : leafY0;
        push(mk(`ID-${o.id}-LEAF`, 'door_leaf', 'interior', lvIn, 'INTERIOR', 'movable',
          lxm, lxm + leafT, leafY0, leafY1, zb0 + 3, zb1 - frameW - 3,
          { openingId: o.id, hingeSide, freeSide: hingeSide === 'y1' ? 'y0' : 'y1', swing,
            targetDir, note: '室内门扇（绕铰链竖轴旋转）' }));
        /* 把手在自由边一侧，横向贴扇面（靠近自由边 y 端） */
        const handleY = (hingeSide === 'y1') ? leafY0 + 90 : leafY1 - 90 - 140;
        push(mk(`ID-${o.id}-HANDLE`, 'door_hardware', 'interior', lvIn, 'INTERIOR', 'non_structural',
          lxm - 22, lxm, handleY, handleY + 140, zb0 + 1000, zb0 + 1022,
          { openingId: o.id, kind: 'lever_handle', hingeSide }));
        kinematics.push({
          id: `KIN-ID-${o.id}-LEAF`, kind: 'hinge', axis: 'z',
          pivot: [(pw.x0 + pw.x1) / 2, hingeY],
          from_deg: 0, to_deg: toDeg,
          components: [`ID-${o.id}-LEAF`, `ID-${o.id}-HANDLE`],
          openingId: o.id, leafIndex: 1, hingeSide, freeSide: hingeSide === 'y1' ? 'y0' : 'y1',
          swing, isDouble: false, signFree, corridorDir, targetDir,
          hingeCoord: hingeY, freeEdgeCoord: freeY, normalAxis: 'x',
          hostWall: `IP-${pw.id}`, hostWallId: `IP-${pw.id}`,
          t0: cfg.timeline.door_open[0], t1: cfg.timeline.door_open[1],
          note: `室内门绕 ${hingeSide} 铰链竖轴旋转（${swing === 'out' ? '出房间→走廊' : '进房间'}，方向由空间关系推导）`
        });
        openings.push({ id: o.id, kind: 'door', openType: 'single', storey: it.storey,
          x0: pw.x0, x1: pw.x1, y0: o.y0, y1: o.y1, z0: zb0, z1: zb1,
          wallAxis: side, hostWall: `IP-${pw.id}`, cfg: o });
        rel(`REL-ID-${o.id}-LEAF`, 'door_leaf_in_frame', `ID-${o.id}-LEAF`, `ID-${o.id}-JAMB-A`, 'y',
          '室内门扇挂在门框竖梃上');
      }
    }

    /* 吊顶：会议室 + 走廊各一块（与结构楼板之间留设备空腔） */
    const roomR = it.room, corrR = it.corridor;
    push(mk('CEIL-ROOM', 'interior_ceiling', 'interior', lvIn, 'INTERIOR', 'non_structural',
      roomR.x0 - it.partition.thickness, roomR.x1 + it.partition.thickness,
      roomR.y0 - it.partition.thickness, roomR.y1 + it.partition.thickness, ceilBot, ceilTop,
      { zone: 'room', void_mm: it.ceiling.void_mm, note: '会议室吊顶（距结构板底留设备空腔）' }));
    push(mk('CEIL-CORR', 'interior_ceiling', 'interior', lvIn, 'INTERIOR', 'non_structural',
      corrR.x0, corrR.x1, corrR.y0, corrR.y1, ceilBot, ceilTop,
      { zone: 'corridor', void_mm: it.ceiling.void_mm, note: '走廊吊顶' }));
    rel('REL-CEIL-ROOM', 'ceiling_below_slab', 'CEIL-ROOM',
      `SLB-${sIn.level_above}-${bayOf((roomR.x0 + roomR.x1) / 2, (roomR.y0 + roomR.y1) / 2)}`, 'z',
      '吊顶顶面与楼板底之间保留设备空腔（不接触）', { gap_mm: it.ceiling.void_mm });

    /* 地面构造层：会议室 + 走廊各三层（自下而上 SUB/LEVEL/FINISH） */
    const floorLayers = it.floor.layers; // 声明顺序：自上而下
    function floorStack(prefix, rect) {
      let top = z0i + it.floor.buildup_mm;
      const ids = [];
      floorLayers.forEach((L, i) => {
        const zb1 = top, zb0 = top - L.thickness;
        const id = `${prefix}-L${i + 1}-${L.code}`;
        push(mk(id, 'interior_floor_layer', 'interior', lvIn, 'INTERIOR', 'non_structural',
          rect.x0, rect.x1, rect.y0, rect.y1, zb0, zb1,
          { code: L.code, layerIndex: i, material: L.material, thickness_mm: L.thickness,
            stack: prefix, note: `${L.name}（第 ${i + 1} 层，自上而下）` }));
        ids.push(id);
        top = zb0;
      });
      return ids;
    }
    floorStack('FLR-ROOM', {
      x0: roomR.x0 - it.partition.thickness, x1: roomR.x1 + it.partition.thickness,
      y0: roomR.y0 - it.partition.thickness, y1: roomR.y1 + it.partition.thickness
    });
    floorStack('FLR-CORR', corrR);

    /* 家具：落在楼面完成面（floorTop）上，不悬空、不穿墙 */
    for (const f of it.furniture) {
      push(mk(`FURN-${f.id.replace('FURN-', '')}`, 'furniture', 'interior', lvIn, 'INTERIOR', 'movable',
        f.x0, f.x1, f.y0, f.y1, floorTop, floorTop + f.h,
        { furnitureType: f.type, note: f.note, room: roomR.id }));
      rel(`REL-FURN-${f.id.replace('FURN-', '')}`, 'furniture_on_floor', `FURN-${f.id.replace('FURN-', '')}`,
        'FLR-ROOM-L3-FINISH', 'z', '家具落在面层上（底面 = 完成面标高）');
    }

    /* 房间与空间（供 IN1/IN3/IN7 使用；边界由隔墙实际矩形给出） */
    const spaces = [
      { id: roomR.id, name: roomR.name, kind: 'room', storey: it.storey,
        x0: roomR.x0, x1: roomR.x1, y0: roomR.y0, y1: roomR.y1,
        z0: floorTop, z1: ceilBot, clear_height_mm: ceilBot - floorTop,
        boundaryWalls: pWalls.map(w => w.id) },
      { id: corrR.id, name: corrR.name, kind: 'corridor', storey: it.storey,
        x0: corrR.x0, x1: corrR.x1, y0: corrR.y0, y1: corrR.y1,
        z0: floorTop, z1: ceilBot, clear_height_mm: ceilBot - floorTop, boundaryWalls: ['P-E'] }
    ];

    /* ---------- 5. ARCH-11：材料层样板（建筑外独立展示） ---------- */
    const ms = cfg.material_samples;
    let sampleX = ms.origin.x;
    const assemblies = [];
    for (const A of ms.assemblies) {
      const ids = [];
      let cursor = 0;
      const bx = sampleX, by = ms.origin.y, bz = ms.origin.z;
      A.layers.forEach((L, i) => {
        const id = `MAT-${A.id}-${L.code}`;
        const c0 = cursor, c1 = cursor + L.thickness;
        let box;
        if (A.axis === 'y') {
          box = { x0: bx, x1: bx + 1600, y0: by + c0, y1: by + c1, z0: bz, z1: bz + 2400 };
        } else {
          /* 水平层：direction=down 表示第一层在最上 */
          const top = bz + A.total;
          box = { x0: bx, x1: bx + 1600, y0: by + 3000 + (A.id === 'A-FLOOR' ? 0 : 2600), y1: by + 3000 + 1600 + (A.id === 'A-FLOOR' ? 0 : 2600),
            z0: top - c1, z1: top - c0 };
        }
        push(mk(id, 'assembly_layer', 'material', 'F1', 'MATERIAL', 'non_structural',
          box.x0, box.x1, box.y0, box.y1, box.z0, box.z1,
          { assembly: A.id, code: L.code, layerIndex: i, thickness_mm: L.thickness,
            material: L.material, axis: A.axis, note: `${A.name} · ${L.name}` }));
        ids.push(id);
        cursor = c1;
      });
      assemblies.push({ id: A.id, name: A.name, axis: A.axis, total: A.total, layerIds: ids,
        layers: A.layers.map((L, i) => ({ code: L.code, material: L.material, thickness: L.thickness, index: i })),
        sumThickness: A.layers.reduce((a, L) => a + L.thickness, 0) });
      sampleX += 2400;
    }

    /* ---------- 6. 材质绑定 + 哈希 ---------- */
    const bindings = {};
    for (const c of comps) {
      const explicit = c.attrs && c.attrs.material;
      bindings[c.id] = explicit || materials.materialFor(c.type) || null;
    }

    const byId = new Map(comps.map(c => [c.id, c]));
    const known = new Set(comps.map(c => c.id));
    for (const r of relations) {
      if (!known.has(r.from) || !known.has(r.to)) {
        // 关系指向被替换/不存在的构件 → 交付前必须清掉（B 组式的关系完整性）
        r.__orphan = true;
      }
    }
    const cleanRelations = relations.filter(r => !r.__orphan);

    const counts = {};
    for (const c of comps) counts[c.type] = (counts[c.type] || 0) + 1;
    const relationsByKind = {};
    for (const r of cleanRelations) relationsByKind[r.kind] = (relationsByKind[r.kind] || 0) + 1;

    const bbox = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const c of comps) for (let i = 0; i < 3; i++) {
      bbox.min[i] = Math.min(bbox.min[i], c.bbox.min[i]);
      bbox.max[i] = Math.max(bbox.max[i], c.bbox.max[i]);
    }

    const geometryPayload = comps.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size }));
    const hash = units.hashOf(geometryPayload);
    const hash_full = units.hashOf({
      geometry: geometryPayload,
      materials: Object.keys(bindings).sort().map(k => [k, bindings[k]])
    });

    const model = {
      meta: cfg.meta,
      params: Object.assign({}, bp, {
        stage18: { facade: facadeCfg, curtain: curtainCfg, interior: interiorCfg, material_samples: ms }
      }),
      params18: { facade: facadeCfg, curtain: curtainCfg, interior: interiorCfg, material_samples: ms, timeline: cfg.timeline },
      grid: g, storeys, levels: base.levels,
      components: comps, byId, relations: cleanRelations, counts, relationsByKind,
      bbox, hash, hash_full,
      materials: { library: materials.MATERIALS, typeMap: materials.TYPE_MAP, bindings, limits: materials.LIMITS,
        api: null, assemblies },
      openings, kinematics, spaces,
      replacedBaseWalls: replaced,
      base: { hash: base.hash, components: base.components.length, relations: base.relations.length },
      componentsByType(t) { return comps.filter(c => c.type === t); },
      relationsOf(kind) { return cleanRelations.filter(r => r.kind === kind); },
      materialOf(id) { return bindings[id] || null; }
    };
    return model;
  }

  const api = { build, wallSegments, TOL };
  ARCHKB.model03 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);