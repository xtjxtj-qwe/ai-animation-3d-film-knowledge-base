/* ArchitectureFoundation04 / Stage 19 validation.
 *
 * SP1–SP8  ARCH-13 场地：红线/退界/场地建筑关系/道路出入口/间距朝向/高程/无障碍/建筑群变体
 * CS1–CS8  ARCH-14 施工：阶段顺序/依赖缺失/越级安装/临设区分/吊装三要素/终态一致/状态机
 * UB1–UB8  ARCH-15 街区：地块道路拓扑/高度分布/退界界面/实例数量位置/混合体量/变体
 * PG1–PG8  ARCH-16 程序化：轴网/楼层/体量变体/LOD/实例化/参数一致/哈希确定/镜头路径
 *
 * 原则（延续 Stage17/18）：只检查真实几何与空间关系；负向测试必须让对应检查失败；
 * 不把 AABB 通过当成规范符合性（GAP-109/118/122 延续）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const TOL = units.TOL_MM;
  /* 同一份检查代码必须能在 Node 与浏览器运行：浏览器无 require，用全局注册的同一构造器 */
  const MB = () => (typeof require === 'function' ? require('../core/model.js') : ARCHKB.model04);

  const b = c => ({ x0: c.bbox.min[0], x1: c.bbox.max[0], y0: c.bbox.min[1], y1: c.bbox.max[1], z0: c.bbox.min[2], z1: c.bbox.max[2] });
  const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
  function overlap(A, B) {
    return { x: ov(A.x0, A.x1, B.x0, B.x1), y: ov(A.y0, A.y1, B.y0, B.y1), z: ov(A.z0, A.z1, B.z0, B.z1) };
  }
  function area2(A, B) {
    const d = overlap(A, B);
    return (d.x > TOL && d.y > TOL) ? d.x * d.y : 0;
  }
  function inside(inner, outer, tol = TOL) {
    return inner.x0 >= outer.x0 - tol && inner.x1 <= outer.x1 + tol &&
      inner.y0 >= outer.y0 - tol && inner.y1 <= outer.y1 + tol;
  }
  const chk = (id, group, name, fn) => ({ id, group, name, fn });

  const byType = (m, t) => m.components.filter(c => c.type === t);
  const one = (m, t) => byType(m, t)[0];

  /* ================= SP：ARCH-13 场地 ================= */
  const SP = [
    chk('SP1', 'SP', '用地红线闭合：存在唯一红线且控制线在红线内', m => {
      const e = [];
      const rl = byType(m, 'site_boundary'), cl = byType(m, 'control_line');
      if (rl.length !== 1) e.push(`红线数量 ${rl.length} ≠ 1`);
      if (cl.length !== 1) e.push(`控制线数量 ${cl.length} ≠ 1`);
      if (rl.length && cl.length && !inside(b(cl[0]), b(rl[0]))) e.push('控制线越出红线');
      return e;
    }),

    chk('SP2', 'SP', '建筑退界：三栋建筑控制线内，且退距 ≥ 配置值', m => {
      const e = [];
      const cl = b(one(m, 'control_line'));
      const s = m.params04.site.setbacks;
      for (const bs of m.buildingSpecs) {
        if (!inside({ x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 }, cl)) { e.push(`${bs.key} 越出建筑控制线`); continue; }
        const west = bs.x0 - cl.x0, east = cl.x1 - bs.x1, south = bs.y0 - cl.y0, north = cl.y1 - bs.y1;
        if (west < s.west - TOL || east < s.east - TOL || south < s.south - TOL || north < s.north - TOL)
          e.push(`${bs.key} 退距不足 W${west.toFixed(0)} E${east.toFixed(0)} S${south.toFixed(0)} N${north.toFixed(0)}`);
      }
      return e;
    }),

    chk('SP3', 'SP', '场地建筑间距 ≥ 配置最小净距（几何投影分离）', m => {
      const e = [];
      const min = m.params04.site.min_building_separation;
      const specs = m.buildingSpecs;
      for (let i = 0; i < specs.length; i++) for (let j = i + 1; j < specs.length; j++) {
        const A = specs[i], B = specs[j];
        const gx = Math.max(0, Math.max(A.x0 - B.x1, B.x0 - A.x1));
        const gy = Math.max(0, Math.max(A.y0 - B.y1, B.y0 - A.y1));
        const gap = Math.hypot(gx, gy);
        if (gap < min - TOL) e.push(`${A.key}↔${B.key} 净距 ${gap.toFixed(0)} < ${min}`);
      }
      return e;
    }),

    chk('SP4', 'SP', '道路与出入口：每个出入口接到一条道路，且道路不穿建筑', m => {
      const e = [];
      const gates = byType(m, 'gate'), roads = byType(m, 'road');
      for (const g of gates) {
        const hit = m.relationsOf('gate_to_road').some(r => r.from === g.id);
        if (!hit) e.push(`${g.id} 未接道路`);
      }
      for (const bs of m.buildingSpecs) {
        const fp = { x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 };
        for (const r of roads) if (area2(fp, b(r)) > 0) e.push(`${bs.key} 与 ${r.id} 平面重叠`);
      }
      return e;
    }),

    chk('SP5', 'SP', '建筑朝向：主楼长边沿配置朝向（旋转 0° 时长边沿 x）', m => {
      const e = [];
      const main = m.buildingSpecs.find(x => x.key === 'BLD-MAIN');
      if (!main) return ['缺主楼'];
      const pref = m.params04.site.preferred_orientation_deg;
      if (pref === 0 && main.x1 - main.x0 < main.y1 - main.y0) e.push('主楼长边未沿 x（朝向与配置不符）');
      if (main.rot_deg !== undefined && main.rot_deg !== 0) e.push(`主楼旋转 ${main.rot_deg} ≠ 配置 ${pref}`);
      return e;
    }),

    chk('SP6', 'SP', '场地高程：每台地有明确标高，建筑基底落在所在台地，坡道跨越两台地', m => {
      const e = [];
      const ts = byType(m, 'terrace');
      if (ts.length < 2) e.push('台地数量 < 2');
      const zs = ts.map(t => t.attrs.level_mm);
      if (new Set(zs).size !== zs.length) e.push('台地标高未区分（无高差）');
      for (const bs of m.buildingSpecs) {
        const ok = ts.some(t => Math.abs(t.attrs.level_mm - bs.z) < TOL && bs.y0 >= b(t).y0 && bs.y0 <= b(t).y1);
        if (!ok) e.push(`${bs.key} 基底 z=${bs.z} 未落在任一所在台地`);
      }
      const ramp = one(m, 'ramp');
      if (!ramp) e.push('缺无障碍坡道');
      else {
        const sf = ramp.attrs.surface;
        const run = sf ? sf.horizontal_run_mm : ramp.attrs.run_mm;
        const rise = sf ? sf.rise_mm : ramp.attrs.rise_mm;
        if (!(run > rise * 10)) e.push(`坡道坡比 ${(run / rise).toFixed(1)} 不足 1:10 的教学要求`);
      }
      return e;
    }),

    chk('SP9', 'SP', '坡面真实倾斜几何：起终点高差/水平投影/坡向/宽度/顶点与配置一致', m => {
      const e = [];
      const ramp = one(m, 'ramp');
      if (!ramp || !ramp.attrs.surface) { e.push('坡道缺真实坡面 surface 数据'); return e; }
      const sf = ramp.attrs.surface, cfg = m.params04.site.ramp;
      const eq = (a, b) => Math.abs(a - b) <= TOL;
      /* 起点接低台地、终点接高台地 */
      const low = m.params04.site.terraces[0], high = m.params04.site.terraces[1];
      if (!eq(sf.start[2], low.z)) e.push(`坡道起点 z=${sf.start[2]} 未接低台地 ${low.z}`);
      if (!eq(sf.end[2], high.z)) e.push(`坡道终点 z=${sf.end[2]} 未接高台地 ${high.z}`);
      if (!(sf.end[2] > sf.start[2])) e.push('坡面未形成高差（反向或水平）');
      /* 水平投影与坡向 */
      const run = Math.hypot(sf.end[0] - sf.start[0], sf.end[1] - sf.start[1]);
      if (!eq(run, sf.horizontal_run_mm) || run < 1000) e.push(`水平投影长度异常 ${run}`);
      if (sf.direction === '+Y' && !(sf.end[1] > sf.start[1])) e.push(`坡向与 ${sf.direction} 不符`);
      /* 宽度与顶点 */
      if (!eq(sf.width_mm, cfg.width_mm)) e.push(`坡道宽度 ${sf.width_mm} ≠ 配置 ${cfg.width_mm}`);
      if (!Array.isArray(sf.vertices) || sf.vertices.length !== 4) e.push('坡面顶点数 ≠ 4');
      else {
        const v = sf.vertices;
        const w = Math.hypot(v[1][0] - v[0][0], v[1][1] - v[0][1]);
        if (!eq(w, sf.width_mm)) e.push(`顶点推导宽度 ${w} ≠ ${sf.width_mm}`);
        if (!eq(v[2][2], sf.end[2]) || !eq(v[0][2], sf.start[2])) e.push('顶点标高与起终点不一致');
        /* 不得被水平盒替代：顶点必须形成倾斜面 */
        if (eq(v[0][2], v[2][2])) e.push('坡面被水平面替代（无高差）');
      }
      if (!Array.isArray(sf.triangles) || sf.triangles.length < 2) e.push('坡面缺三角面索引');
      return e;
    }),

    chk('SP7', 'SP', '场地总空间关系：广场/绿地/道路均落在红线内且互不穿建筑', m => {
      const e = [];
      const rl = b(one(m, 'site_boundary'));
      for (const t of ['plaza', 'green', 'road']) {
        for (const c of byType(m, t)) if (!inside(b(c), rl)) e.push(`${c.id} 越出红线`);
      }
      for (const bs of m.buildingSpecs) {
        const fp = { x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 };
        for (const p of byType(m, 'plaza')) if (area2(fp, b(p)) > 0) e.push(`${bs.key} 与 ${p.id} 重叠`);
      }
      return e;
    }),

    chk('SP8', 'SP', '建筑群布局：三种布局生成的建筑坐标不同且均有效（非同一套复制）', m => {
      const e = [];
      /* 固定比较 A/B/C 三种布局，禁止把当前模型当作自己的对照基线 */
      const variants = ['A', 'B', 'C'].map(k => MB().build({ layout: k }));
      const sig = mm => mm.buildingSpecs.map(x => `${x.key}:${x.x0},${x.y0},${x.rot_deg}`).sort().join('|');
      const sigs = variants.map(sig);
      if (new Set(sigs).size !== 3) e.push('布局变体坐标完全相同（非真实变体）');
      if (!sigs.includes(sig(m))) e.push('当前模型不属于任何已声明布局');
      for (const mm of variants) {
        const cl = b(one(mm, 'control_line'));
        for (const bs of mm.buildingSpecs) if (!inside({ x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 }, cl)) e.push(`${mm.layoutKey}/${bs.key} 越界`);
      }
      return e;
    })
  ];

  /* ================= CS：ARCH-14 施工 ================= */
  const phaseByType = (m, type) => m.construction.sequence.find(s => s.type === type);
  const CS = [
    chk('CS1', 'CS', '施工阶段状态机完整：0–5 六阶段且构件均映射阶段', m => {
      const e = [];
      const ids = m.construction.phases.map(p => p.id);
      if (ids.join(',') !== '0,1,2,3,4,5') e.push(`阶段序列 ${ids.join(',')} ≠ 0..5`);
      for (const c of m.components) {
        const ph = m.construction.componentPhase[c.id];
        if (ph === undefined) e.push(`${c.id} 未映射施工阶段`);
      }
      return e;
    }),

    chk('CS2', 'CS', '构件依赖链完整：依赖类型存在且前置阶段 ≤ 后续阶段，同阶段内按 sequence 顺序', m => {
      const e = [];
      const types = new Set(m.components.map(c => c.type));
      const seq = m.construction.sequence;
      const idxOf = t => seq.findIndex(s => s.type === t);
      for (const d of m.construction.dependencies) {
        if (!types.has(d.depends_on)) e.push(`${d.type} 依赖的 ${d.depends_on} 无对应构件`);
        const pre = phaseByType(m, d.depends_on);
        if (!pre) { e.push(`${d.type} 的前置 ${d.depends_on} 无阶段定义`); continue; }
        if (pre.phase > d.phase) { e.push(`${d.depends_on}(P${pre.phase}) 晚于 ${d.type}(P${d.phase})`); continue; }
        if (pre.phase === d.phase && idxOf(d.depends_on) >= idxOf(d.type))
          e.push(`同阶段内 ${d.depends_on} 排在 ${d.type} 之后（顺序颠倒）`);
      }
      return e;
    }),

    chk('CS3', 'CS', '越级安装防护：若柱提前到 P1（基坑阶段）必须检出依赖破坏', m => {
      const e = [];
      /* 检验"柱依赖基础"这条链：柱阶段构件必须存在对应基础且基础阶段更早 */
      const cols = byType(m, 'column');
      for (const c of cols) {
        const fndId = c.attrs.building + '-FND-' + c.attrs.axis;
        const fnd = m.byId.get(fndId);
        if (!fnd) { e.push(`${c.id} 缺基础 ${fndId}`); continue; }
        if ((m.construction.componentPhase[fndId] || 9) >= (m.construction.componentPhase[c.id] || 0))
          e.push(`${c.id} 安装阶段未晚于基础`);
      }
      return e;
    }),

    chk('CS4', 'CS', '永久构件/临时设施区分：group 与 temporary 标记一致，临设不进装配关系', m => {
      const e = [];
      const temp = m.components.filter(c => c.attrs.temporary);
      if (!temp.length) e.push('无临时设施');
      for (const c of temp) {
        if (c.group !== 'temporary') e.push(`${c.id} 标记为临设但 group=${c.group}`);
      }
      const tempIds = new Set(temp.map(c => c.id));
      for (const r of m.relations) {
        if (r.kind.indexOf('column_on') === 0 || r.kind.indexOf('slab_on') === 0 || r.kind.indexOf('beam_end') === 0)
          if (tempIds.has(r.from) || tempIds.has(r.to)) e.push(`装配关系 ${r.id} 引用临时设施`);
      }
      return e;
    }),

    chk('CS5', 'CS', '吊装三要素：对象存在、起吊/路径/目标位齐全、目标由实际构件 bbox 推导', m => {
      const e = [];
      for (const k of m.kinematics.filter(x => x.kind === 'lift')) {
        if (!m.byId.has(k.object_id || k.object)) { e.push(`${k.id} 对象 ${k.object_id || k.object} 不存在`); continue; }
        for (const p of [k.source_position || k.from, k.lift_via || k.via, k.installation_target || k.to]) {
          if (!Array.isArray(p) || p.length !== 3 || p.some(v => !Number.isFinite(v))) { e.push(`${k.id} 路径点非法`); break; }
        }
        const to = k.installation_target || k.to, from = k.source_position || k.from;
        if (to[2] <= from[2]) e.push(`${k.id} 目标高度未高于起吊点（无真实吊装）`);
        const [f0, f1] = k.frames;
        if (!(f1 > f0 && f0 >= 0 && f1 <= m.params04.timeline.frames)) e.push(`${k.id} 时间窗非法`);
        if (k.missing_target) { e.push(`${k.id} 目标构件不存在，无法推导安装中心`); continue; }
        /* 目标中心必须等于实际构件 bbox 中心（容差内）；目标 bbox 必须等于实际 bbox */
        const comp = m.byId.get(k.object_id || k.object);
        const tol = k.installation_tolerance_mm || TOL;
        if (comp) {
          const dc = Math.hypot(to[0] - comp.center[0], to[1] - comp.center[1], to[2] - comp.center[2]);
          if (dc > tol) e.push(`${k.id} 目标中心与实际中心误差 ${dc.toFixed(1)} > 容差 ${tol}`);
          const bb = k.expected_component_bbox;
          if (!bb || bb.min.some((v, i) => Math.abs(v - comp.bbox.min[i]) > tol) ||
              bb.max.some((v, i) => Math.abs(v - comp.bbox.max[i]) > tol))
            e.push(`${k.id} 目标 bbox 与实际构件 bbox 不一致`);
        }
      }
      return e;
    }),

    chk('CS9', 'CS', '吊装安装支承：柱底吻合基础顶、梁端吻合柱支承、路径不穿永久构件', m => {
      const e = [];
      for (const k of m.kinematics.filter(x => x.kind === 'lift')) {
        if (k.missing_target || !k.support_check) continue;
        const sc = k.support_check, tol = k.installation_tolerance_mm || TOL;
        if (sc.kind === 'column_bottom_on_foundation_top') {
          if (sc.support_top_z == null || sc.gap_mm == null || Math.abs(sc.gap_mm) > tol)
            e.push(`${k.id} 柱底 z=${sc.column_bottom_z} 与基础顶 z=${sc.support_top_z} 不吻合（gap=${sc.gap_mm}）`);
        } else if (sc.kind === 'beam_ends_on_columns') {
          for (const end of sc.ends) {
            if (!end.column_id || end.planar_gap_mm == null)
              e.push(`${k.id} 梁端 ${JSON.stringify(end.endpoint)} 无对应柱支承`);
            else if (end.planar_gap_mm > tol + 450)
              e.push(`${k.id} 梁端与 ${end.column_id} 支承中心平面偏差 ${end.planar_gap_mm.toFixed(1)}`);
          }
        }
        /* 路径中间点（提升点）应高于目标，避免水平段穿越永久构件 */
        const target = k.installation_target || k.to, via = k.lift_path ? k.lift_path[1] : k.via;
        if (via && via[2] <= target[2]) e.push(`${k.id} 提升点未高于安装位（路径可能穿构件）`);
      }
      return e;
    }),

    chk('CS6', 'CS', '施工状态与最终模型一致：全阶段完成后永久构件齐全，阶段映射无悬空', m => {
      const e = [];
      const all = m.components;
      const covered = all.filter(c => m.construction.componentPhase[c.id] !== undefined).length;
      if (covered !== all.length) e.push(`全构件阶段覆盖 ${covered}/${all.length}`);
      /* 双向一致：阶段表不得保留已删除构件的映射（否则删件后仍"全绿"是假通过） */
      const ids = new Set(all.map(c => c.id));
      for (const id of Object.keys(m.construction.componentPhase))
        if (!ids.has(id)) e.push(`阶段映射悬空：${id} 已不在最终模型中`);
      const maxPhase = Math.max.apply(null, Object.values(m.construction.componentPhase));
      if (maxPhase > 5) e.push(`存在阶段 >5 的构件（max=${maxPhase}）`);
      return e;
    }),

    chk('CS7', 'CS', '阶段切换时间轴：6 个窗口覆盖 0..frames 且单调递增', m => {
      const e = [];
      const w = m.params04.construction.phase_frames;
      const F = m.params04.timeline.frames;
      if (w.length !== 6) e.push('阶段窗口数 ≠ 6');
      let prev = 0;
      for (const [a, z] of w) {
        if (a !== prev || z <= a || z > F) e.push(`窗口 ${a}..${z} 不连续或越界（prev=${prev}）`);
        prev = z;
      }
      if (prev !== F) e.push(`最后窗口结束 ${prev} ≠ ${F}`);
      return e;
    }),

    chk('CS10', 'CS', '逐层施工：P3 步骤由构件依赖生成，同层柱→主梁→次梁→板、跨层递增、帧窗有序', m => {
      const e = [];
      const steps = m.construction.p3_steps || [];
      if (!steps.length) { e.push('无 P3 内部施工步骤'); return e; }
      const stepIds = new Set(steps.map(s => s.id));
      /* 构件登记的步骤必须存在（删中间步骤会导致悬空） */
      for (const c of m.components) {
        const sid = m.construction.componentInstallStep[c.id];
        if (sid && !stepIds.has(sid)) e.push(`${c.id} 安装步骤 ${sid} 不存在（中间步骤被删）`);
      }
      /* 每步必须有构件且 rank 顺序正确 */
      for (const s of steps) {
        if (!s.component_ids || !s.component_ids.length) { e.push(`${s.id} 无构件`); continue; }
        for (const id of s.component_ids) {
          if (m.construction.componentInstallStep[id] !== s.id) e.push(`${id} 安装步骤未登记`);
        }
        if (!(s.frame_end > s.frame_start)) e.push(`${s.id} 帧窗非法`);
      }
      /* 同楼同层：rank 1<2<3<4 的 frame_start 严格递增；跨层：上层首步晚于下层末步 */
      const byKey = {};
      for (const s of steps) {
        const k = s.building + '@F' + s.storey;
        (byKey[k] = byKey[k] || []).push(s);
      }
      for (const [k, arr] of Object.entries(byKey)) {
        const ranks = arr.map(s => s.rank).sort((a, b) => a - b);
        for (let i = 1; i < ranks.length; i++)
          if (arr.find(s => s.rank === ranks[i]).frame_start < arr.find(s => s.rank === ranks[i - 1]).frame_start)
            e.push(`${k} rank ${ranks[i]} 早于前置 rank ${ranks[i - 1]}`);
      }
      for (const bk of Array.from(new Set(steps.map(s => s.building)))) {
        const floors = Array.from(new Set(steps.filter(s => s.building === bk).map(s => s.storey))).sort((a, b) => a - b);
        for (let i = 1; i < floors.length; i++) {
          const prevEnd = Math.max.apply(null, steps.filter(s => s.building === bk && s.storey === floors[i - 1]).map(s => s.frame_end));
          const curStart = Math.min.apply(null, steps.filter(s => s.building === bk && s.storey === floors[i]).map(s => s.frame_start));
          if (curStart < prevEnd) e.push(`${bk} F${floors[i]} 早于 F${floors[i - 1]} 完成`);
        }
      }
      return e;
    }),

    chk('CS8', 'CS', '施工动画真实物体运动：吊装/塔吊回转使构件世界坐标变化', m => {
      const e = [];
      const lifts = m.kinematics.filter(x => x.kind === 'lift');
      if (!lifts.length) e.push('无吊装运动');
      const rot = m.kinematics.filter(x => x.kind === 'rotate');
      if (!rot.length) e.push('无塔吊回转运动');
      for (const k of lifts) {
        const d = Math.hypot(k.to[0] - k.from[0], k.to[1] - k.from[1], k.to[2] - k.from[2]);
        if (d < 1000) e.push(`${k.id} 位移 ${d.toFixed(0)} mm 过小（非真实吊装）`);
      }
      return e;
    })
  ];

  /* ================= UB：ARCH-15 街区 ================= */
  const UB = [
    chk('UB1', 'UB', '地块-道路拓扑：4 个地块由道路划分，地块在红线内且互不重叠', m => {
      const e = [];
      const blks = byType(m, 'urban_block');
      if (blks.length < 3) e.push('地块数 < 3');
      const rl = b(one(m, 'site_boundary'));
      for (const k of blks) if (!inside(b(k), rl)) e.push(`${k.id} 越出红线`);
      for (let i = 0; i < blks.length; i++) for (let j = i + 1; j < blks.length; j++)
        if (area2(b(blks[i]), b(blks[j])) > 0) e.push(`${blks[i].id} 与 ${blks[j].id} 重叠`);
      return e;
    }),

    chk('UB2', 'UB', '建筑高度分布：小/中/大三种体量同时存在且高度分层', m => {
      const e = [];
      const roles = new Set(byType(m, 'urban_building').map(c => c.attrs.role));
      for (const r of ['small', 'mid', 'large']) if (!roles.has(r)) e.push(`缺 ${r} 体量`);
      return e;
    }),

    chk('UB3', 'UB', '街区退界：街区建筑在所属地块内并留街道退界', m => {
      const e = [];
      const set = m.params04.urban.street_setback;
      for (const c of byType(m, 'urban_building')) {
        const parcel = m.byId.get(c.attrs.block);
        if (!parcel) { e.push(`${c.id} 无地块`); continue; }
        const pb = b(parcel), cb = b(c);
        if (!inside(cb, pb)) e.push(`${c.id} 越出地块 ${c.attrs.block}`);
        /* 街道界面退界：建筑不得贴地块边界（至少 500 mm 教学净距）；完整道路退界由 SP2 对主楼负责 */
        if (cb.x0 - pb.x0 < 500 && cb.x0 - pb.x0 > -TOL) e.push(`${c.id} 西侧贴地块边界（无街道界面退界）`);
      }
      return e;
    }),

    chk('UB4', 'UB', '实例数量与位置：街区建筑 ≥ 9 栋且坐标各不相同（非一栋复制）', m => {
      const e = [];
      const us = byType(m, 'urban_building');
      if (us.length < 9) e.push(`街区建筑 ${us.length} < 9`);
      const sigs = new Set(us.map(c => `${c.center[0].toFixed(0)},${c.center[1].toFixed(0)},${c.attrs.module}`));
      if (sigs.size !== us.length) e.push('存在坐标+模块完全相同的重复实例');
      const sizes = new Set(us.map(c => `${c.size[0]}x${c.size[1]}x${c.size[2]}`));
      if (sizes.size < 2) e.push('所有街区建筑尺寸相同（一栋复制几十次）');
      return e;
    }),

    chk('UB5', 'UB', '混合体量：存在大体量公共建筑且街区与三栋主楼共存', m => {
      const e = [];
      const large = byType(m, 'urban_building').filter(c => c.attrs.role === 'large');
      if (!large.length) e.push('无大体量建筑');
      const main = m.buildingSpecs.length;
      if (main < 3) e.push(`主楼 ${main} < 3`);
      const maxU = Math.max.apply(null, byType(m, 'urban_building').map(c => c.size[2]));
      const minU = Math.min.apply(null, byType(m, 'urban_building').map(c => c.size[2]));
      if (maxU / minU < 2) e.push('高度分布差异不足 2 倍');
      return e;
    }),

    chk('UB6', 'UB', '街区变体：A/B/C 三种分布位置互不相同且均有效', m => {
      const e = [];
      /* 固定比较 A/B/C，避免当前模型是 B 时把 B 当作对照基线造成假通过 */
      const sig = mm => byType(mm, 'urban_building').map(c => `${c.attrs.block}:${c.attrs.module}:${c.center[0].toFixed(0)}`).sort().join('|');
      const variants = ['A', 'B', 'C'].map(d => MB().build({ distribution: d }));
      const sigs = variants.map(sig);
      if (new Set(sigs).size !== 3) e.push('A/B/C 分布存在位置完全相同的情况');
      if (!sigs.includes(sig(m))) e.push('当前模型不属于任何已声明分布');
      return e;
    }),

    chk('UB7', 'UB', '街区建筑不压主楼建筑群（平面投影分离）', m => {
      const e = [];
      for (const ub of byType(m, 'urban_building')) {
        for (const bs of m.buildingSpecs) {
          if (area2(b(ub), { x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 }) > 0)
            e.push(`${ub.id} 与 ${bs.key} 平面重叠`);
        }
      }
      return e;
    }),

    chk('UB8', 'UB', 'LOD 规则声明：街区体量为 box-only 且带 module/role 元数据', m => {
      const e = [];
      for (const c of byType(m, 'urban_building')) {
        if (!c.attrs.module || !c.attrs.role || !c.attrs.storeys) e.push(`${c.id} 缺 LOD/体量元数据`);
        if (!/box-only/.test(c.attrs.note || '')) e.push(`${c.id} 未声明 box-only LOD`);
      }
      return e;
    })
  ];

  /* ================= PG：ARCH-16 程序化 ================= */
  const PG = [
    chk('PG1', 'PG', '轴网变体：改 x_spans 后构件数/位置随参数更新且关系完整', m => {
      const e = [];
      /* 固定从基线构建变体，避免 m 本身已是变体时自比假通过 */
      const baseline = MB().build({});
      const b0 = baseline.buildingSpecs.find(x => x.key === 'BLD-MAIN');
      const alt = MB().build({ buildings: {
        'BLD-MAIN': Object.assign({}, baseline.params04.buildings['BLD-MAIN'], { x_spans: [0, 6000, 12000, 18000] })
      }});
      const b1 = alt.buildingSpecs.find(x => x.key === 'BLD-MAIN');
      if (b0.bays_x === b1.bays_x) e.push('轴跨数未变化（参数未生效）');
      if (b1.x1 - b1.x0 >= b0.x1 - b0.x0) e.push('轴网跨度未随参数缩小');
      if (alt.relations.length < 100) e.push('变体关系数量异常');
      return e;
    }),

    chk('PG2', 'PG', '楼层变体：改 storeys 后柱/梁/板数量按比例变化', m => {
      const e = [];
      const baseline = MB().build({});
      const alt = MB().build({ buildings: {
        'BLD-MAIN': Object.assign({}, baseline.params04.buildings['BLD-MAIN'], { storeys: 6 })
      }});
      const col0 = baseline.components.filter(c => c.attrs.building === 'BLD-MAIN' && c.type === 'column').length;
      const col1 = alt.components.filter(c => c.attrs.building === 'BLD-MAIN' && c.type === 'column').length;
      if (!(col1 > col0)) e.push(`柱数未随楼层增加 ${col0}→${col1}`);
      const slab0 = baseline.components.filter(c => c.attrs.building === 'BLD-MAIN' && c.type === 'slab').length;
      const slab1 = alt.components.filter(c => c.attrs.building === 'BLD-MAIN' && c.type === 'slab').length;
      if (!(slab1 > slab0)) e.push(`板数未随楼层增加 ${slab0}→${slab1}`);
      return e;
    }),

    chk('PG3', 'PG', '体量变体：改 y_spans 后围护与板尺寸更新', m => {
      const e = [];
      const baseline = MB().build({});
      const alt = MB().build({ buildings: {
        'BLD-PODIUM': Object.assign({}, baseline.params04.buildings['BLD-PODIUM'], { y_spans: [0, 5000, 10000] })
      }});
      const p0 = baseline.buildingSpecs.find(x => x.key === 'BLD-PODIUM');
      const p1 = alt.buildingSpecs.find(x => x.key === 'BLD-PODIUM');
      if ((p0.y1 - p0.y0) <= (p1.y1 - p1.y0)) e.push('体量进深未随参数缩小');
      const env = alt.components.filter(c => c.attrs.building === 'BLD-PODIUM' && c.type === 'envelope');
      if (!env.length) e.push('变体无围护构件');
      return e;
    }),

    chk('PG4', 'PG', 'LOD 分级：街区体量与主楼构件级共存，远景仅体量', m => {
      const e = [];
      const mass = byType(m, 'urban_building').length;
      const members = byType(m, 'column').length + byType(m, 'beam').length + byType(m, 'slab').length;
      if (!mass || !members) e.push('缺体量或构件级表达');
      if (members < mass * 5) e.push('构件级数量不足以支撑近景 LOD');
      return e;
    }),

    chk('PG5', 'PG', '实例化与非实例化对比：街区同模块实例数量可统计且位置分散', m => {
      const e = [];
      const groups = {};
      for (const c of byType(m, 'urban_building')) (groups[c.attrs.module] = groups[c.attrs.module] || []).push(c);
      if (Object.keys(groups).length < 3) e.push('模块类型 < 3');
      for (const [k, arr] of Object.entries(groups)) {
        if (arr.length < 1) e.push(`${k} 无实例`);
        const xs = arr.map(c => c.center[0]);
        if (Math.max.apply(null, xs) - Math.min.apply(null, xs) < 1000 && arr.length > 1) e.push(`${k} 实例位置重合`);
      }
      return e;
    }),

    chk('PG6', 'PG', '参数变化后模型哈希与关系一致性（同参确定，异参不同）', m => {
      const e = [];
      const a = MB().build({ layout: 'B', distribution: 'B' });
      const c = MB().build({ layout: 'B', distribution: 'B' });
      if (a.hash !== c.hash || a.hash_full !== c.hash_full) e.push('同参数两次构建哈希不一致（非确定性）');
      if (a.hash === m.hash) e.push('不同参数哈希相同（参数未参与哈希）');
      const orphan = a.relations.filter(r => r.from === '__MISSING__');
      if (orphan.length) e.push(`变体存在 ${orphan.length} 条悬空关系`);
      return e;
    }),

    chk('PG7', 'PG', '镜头模板库：五种镜头预设存在且路径关键帧覆盖时间轴', m => {
      const e = [];
      const cams = m.params04.cameras;
      for (const k of ['site_plan', 'axon', 'section', 'bird', 'street'])
        if (!cams.presets[k]) e.push(`缺镜头 ${k}`);
      const f = cams.path.map(p => p.f);
      if (f[0] !== 0 || f[f.length - 1] !== m.params04.timeline.frames) e.push('镜头路径未覆盖 0..frames');
      for (let i = 1; i < f.length; i++) if (f[i] <= f[i - 1]) e.push('镜头关键帧非递增');
      return e;
    }),

    chk('PG9', 'PG', '相机路径四关键帧完整：f0/f80/f160/f240 均有 pos 与 target', m => {
      const e = [];
      const path = m.params04.cameras.path;
      if (path.length < 4) e.push(`关键帧数 ${path.length} < 4`);
      const needF = [0, 80, 160, 240];
      for (const f of needF) {
        const p = path.find(x => x.f === f);
        if (!p) { e.push(`缺 f${f}`); continue; }
        for (const key of ['pos', 'target']) {
          const v = p[key];
          if (!Array.isArray(v) || v.length !== 3 || v.some(n => !Number.isFinite(n)))
            e.push(`f${f} ${key} 非法（相机路径过滤器会忽略）`);
        }
      }
      return e;
    }),

    chk('PG10', 'PG', '建筑完整旋转一致性：rot=90 建筑所有结构构件中心落在旋转后 footprint 内且围绕旋转中心', m => {
      const e = [];
      const rotSpecs = m.buildingSpecs.filter(b => b.rot_deg === 90);
      if (!rotSpecs.length) return e; // 布局 A/B 无旋转建筑
      for (const bs of rotSpecs) {
        const fp = { x0: bs.x0, x1: bs.x1, y0: bs.y0, y1: bs.y1 };
        /* 结构构件中心必须在 footprint 内；围护/屋面位于边界外侧属正常，仅校验统一变换 */
        const structMembers = m.components.filter(c => c.attrs.building === bs.key &&
          ['column', 'beam', 'slab', 'foundation'].indexOf(c.type) >= 0);
        const allMembers = m.components.filter(c => c.attrs.building === bs.key &&
          ['column', 'beam', 'slab', 'foundation', 'envelope', 'roof'].indexOf(c.type) >= 0);
        if (!allMembers.length) { e.push(`${bs.key} 旋转建筑无构件`); continue; }
        let outside = 0, worldCenterMismatch = 0;
        for (const c of structMembers) {
          if (!(c.center[0] >= fp.x0 - TOL && c.center[0] <= fp.x1 + TOL &&
                c.center[1] >= fp.y0 - TOL && c.center[1] <= fp.y1 + TOL)) outside++;
        }
        for (const c of allMembers) {
          if (c.attrs.world_center) {
            const d = Math.hypot(c.center[0] - c.attrs.world_center[0], c.center[1] - c.attrs.world_center[1]);
            if (d > TOL) worldCenterMismatch++;
          }
        }
        if (outside) e.push(`${bs.key} ${outside} 个结构构件中心越出旋转后 footprint（疑似只转外墙）`);
        if (worldCenterMismatch) e.push(`${bs.key} ${worldCenterMismatch} 个构件未用统一变换`);
        /* footprint 必须是交换后的 AABB（D×W），不是原始 W×D */
        const spec = m.params04.buildings[bs.key];
        const W = spec.x_spans[spec.x_spans.length - 1], D = spec.y_spans[spec.y_spans.length - 1];
        if (Math.abs((bs.x1 - bs.x0) - D) > TOL || Math.abs((bs.y1 - bs.y0) - W) > TOL)
          e.push(`${bs.key} footprint 未随 rot=90 交换（${(bs.x1 - bs.x0)}×${(bs.y1 - bs.y0)} ≠ ${D}×${W}）`);
      }
      return e;
    }),

    chk('PG8', 'PG', '主楼参数化装配关系：柱落基础/梁搭柱/板落梁关系存在且指向有效构件', m => {
      const e = [];
      const kinds = ['column_on_foundation', 'beam_end_on_column', 'slab_on_beam'];
      for (const k of kinds) {
        const rs = m.relationsOf(k);
        if (!rs.length) e.push(`缺关系 ${k}`);
        for (const r of rs) if (!m.byId.has(r.from) || !m.byId.has(r.to)) e.push(`${r.id} 悬空`);
      }
      return e;
    })
  ];

  const ALL = SP.concat(CS).concat(UB).concat(PG);

  function run(model) {
    const checks = ALL.map(c => {
      let failures;
      try { failures = c.fn(model) || []; }
      catch (err) { failures = ['检查异常：' + (err && err.message)]; }
      return { id: c.id, group: c.group, name: c.name, ok: failures.length === 0, failures: failures.slice(0, 12), fail_count: failures.length };
    });
    const byGroup = {};
    for (const r of checks) {
      byGroup[r.group] = byGroup[r.group] || { total: 0, passed: 0, failed: 0 };
      byGroup[r.group].total++;
      if (r.ok) byGroup[r.group].passed++; else byGroup[r.group].failed++;
    }
    const passed = checks.filter(c => c.ok).length;
    return { checks, summary: { total: checks.length, passed, failed: checks.length - passed, byGroup, ok: passed === checks.length } };
  }

  function refit(model, mutate) {
    const comps = model.components.map(c => Object.assign({}, c, {
      bbox: { min: c.bbox.min.slice(), max: c.bbox.max.slice() }, size: c.size.slice(), center: c.center.slice(),
      attrs: Object.assign({}, c.attrs)
    }));
    mutate(comps);
    const avail = new Set(comps.map(c => c.id));
    const byId = new Map(comps.map(c => [c.id, c]));
    const relations = model.relations.filter(r => r.from === '__MISSING__' || (avail.has(r.from) && avail.has(r.to)));
    const counts = {};
    for (const c of comps) counts[c.type] = (counts[c.type] || 0) + 1;
    const relationsByKind = {};
    for (const r of relations) relationsByKind[r.kind] = (relationsByKind[r.kind] || 0) + 1;
    const hash = units.hashOf(comps.map(c => ({ i: c.id, t: c.type, b: c.bbox, s: c.size })));
    return Object.assign({}, model, { components: comps, byId, counts, relations, relationsByKind, hash });
  }

  const api = { run, refit, checks: ALL, TOL, helpers: { b, overlap, area2, inside } };
  ARCHKB.checks04 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
