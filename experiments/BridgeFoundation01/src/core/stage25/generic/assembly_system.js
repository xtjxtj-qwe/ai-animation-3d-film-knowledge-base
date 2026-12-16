/* Stage 25 通用模块 GEN-ASM-01：构件装配系统（跨桥梁 / 机械 / 建筑可复用）。
 * 表达：构件唯一标识、父子层级、装配位置、局部坐标系/局部位置、世界坐标、连接端点、连接类型、连接约束、装配顺序、拆解顺序、装配状态。
 * 不依赖桥梁语义：任何具有唯一 ID 与中心坐标的构件集合都可调用。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const TOL = U.TOL_MM;

  const CONSTRAINT_KINDS = ['coincident', 'fixed_offset', 'planar_contact', 'parent_child'];
  const CONNECTION_TYPES = ['bearing_seat', 'bolted', 'welded', 'anchor', 'surface_contact', 'parent_child', 'dowel', 'hinge'];
  const MODES = ['assembled', 'exploded', 'sequence'];

  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vlen(a) { return Math.hypot(a[0], a[1], a[2]); }
  function vs(v, s) { return [v[0] * s, v[1] * s, v[2] * s]; }
  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function ease(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function createAssembly(spec) {
    if (!spec || !spec.assembly_id) throw new Error('createAssembly 需要 assembly_id');
    const now = new Date(0).toISOString();
    return {
      schema: 'generic-assembly-v1',
      assembly_id: spec.assembly_id,
      name: spec.name || spec.assembly_id,
      kind: spec.kind || 'generic',
      created_at: now,
      nodes: copy(spec.nodes || []),
      connections: copy(spec.connections || []),
      assembly_order: (spec.assembly_order || []).slice(),
      disassembly_order: (spec.disassembly_order || []).slice(),
      directions: (spec.directions || ['assemble', 'disassemble']).slice(),
      state_model: spec.state_model || {
        states: ['separated', 'assembling', 'assembled', 'disassembling'],
        default_state: 'assembled',
        sequence_parameter: 'progress ∈ [0,1]：0=分离状态，1=完成装配；拆解方向相反'
      },
      note: spec.note || ''
    };
  }

  function nodeMap(asm) {
    const m = new Map();
    for (const n of asm.nodes) m.set(n.node_id, n);
    return m;
  }

  /* 从节点世界坐标 + 父子关系推导局部位置。 */
  function deriveLocalPositions(asm) {
    const m = nodeMap(asm);
    for (const n of asm.nodes) {
      if (n.parent_id) {
        const p = m.get(n.parent_id);
        if (!p) throw new Error('父节点不存在: ' + n.parent_id);
        n.local_position_mm = vsub(n.world_position_mm, p.world_position_mm);
      } else {
        n.local_position_mm = n.world_position_mm.slice();
      }
      n.local_frame = n.local_frame || { origin: n.local_position_mm.slice(), axes: { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }, note: '教学：局部坐标系与父节点轴对齐（无旋转）' };
      n.world_frame = n.world_frame || { origin: n.world_position_mm.slice(), axes: { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } };
    }
    return asm;
  }

  function hasCycle(asm, m) {
    for (const n of asm.nodes) {
      let cur = n, steps = 0;
      while (cur && cur.parent_id) {
        if (++steps > asm.nodes.length) return true;
        cur = m.get(cur.parent_id);
      }
    }
    return false;
  }

  function validateAssembly(asm, components) {
    const errors = [];
    if (!asm || !asm.assembly_id) errors.push('assembly_id_missing');
    if (!Array.isArray(asm.nodes) || !asm.nodes.length) errors.push('nodes_empty');
    if (!Array.isArray(asm.connections) || !asm.connections.length) errors.push('connections_empty');
    const compIds = new Set((components || []).map(c => c.id));
    const m = nodeMap(asm);
    if (m.size !== asm.nodes.length) errors.push('node_id_duplicate');
    for (const n of asm.nodes) {
      if (!n.node_id) errors.push('node_id_missing');
      if (components && !compIds.has(n.node_id)) errors.push('node_component_missing:' + n.node_id);
      if (!Array.isArray(n.world_position_mm) || n.world_position_mm.length !== 3 || n.world_position_mm.some(v => !Number.isFinite(v))) errors.push('world_position_invalid:' + n.node_id);
      if (!Array.isArray(n.local_position_mm) || n.local_position_mm.length !== 3 || n.local_position_mm.some(v => !Number.isFinite(v))) errors.push('local_position_invalid:' + n.node_id);
      if (!n.local_frame || !n.local_frame.axes) errors.push('local_frame_missing:' + n.node_id);
      if (!n.world_frame || !n.world_frame.axes) errors.push('world_frame_missing:' + n.node_id);
      if (n.parent_id && !m.has(n.parent_id)) errors.push('parent_missing:' + n.parent_id);
      if (n.parent_id === n.node_id) errors.push('self_parent:' + n.node_id);
      if (!Array.isArray(n.explode_vector_mm) || n.explode_vector_mm.length !== 3 || n.explode_vector_mm.some(v => !Number.isFinite(v))) errors.push('explode_vector_invalid:' + n.node_id);
      if (n.parent_id && Array.isArray(n.explode_vector_mm) && vlen(n.explode_vector_mm) < 1e-6) errors.push('explode_vector_zero:' + n.node_id);
    }
    if (hasCycle(asm, m)) errors.push('parent_cycle');
    /* 局部/世界坐标一致性：world = parent.world + local */
    if (!errors.some(e => e.startsWith('local_position') || e.startsWith('world_position'))) {
      for (const n of asm.nodes) {
        const expected = n.parent_id ? vadd(m.get(n.parent_id).world_position_mm, n.local_position_mm) : n.local_position_mm;
        if (vlen(vsub(expected, n.world_position_mm)) > TOL) errors.push('local_world_mismatch:' + n.node_id);
      }
    }
    /* 连接关系 */
    const cids = new Set();
    for (const c of (asm.connections || [])) {
      if (!c.connection_id) errors.push('connection_id_missing');
      if (cids.has(c.connection_id)) errors.push('connection_id_duplicate:' + c.connection_id);
      cids.add(c.connection_id);
      if (!m.has(c.from_node)) errors.push('connection_from_missing:' + c.connection_id);
      if (!m.has(c.to_node)) errors.push('connection_to_missing:' + c.connection_id);
      if (c.from_node === c.to_node) errors.push('connection_self:' + c.connection_id);
      if (!CONNECTION_TYPES.includes(c.connection_type)) errors.push('connection_type_unknown:' + c.connection_id);
      if (!c.constraint || !CONSTRAINT_KINDS.includes(c.constraint.kind)) errors.push('constraint_kind_unknown:' + c.connection_id);
      if (!Array.isArray(c.from_point_mm) || c.from_point_mm.length !== 3 || c.from_point_mm.some(v => !Number.isFinite(v))) errors.push('from_point_invalid:' + c.connection_id);
      if (!Array.isArray(c.to_point_mm) || c.to_point_mm.length !== 3 || c.to_point_mm.some(v => !Number.isFinite(v))) errors.push('to_point_invalid:' + c.connection_id);
    }
    /* 装配顺序：覆盖全部节点、无重复、父先子后 */
    const ord = asm.assembly_order || [];
    if (ord.length !== asm.nodes.length || new Set(ord).size !== asm.nodes.length) errors.push('assembly_order_coverage');
    for (const id of ord) if (!m.has(id)) errors.push('assembly_order_unknown:' + id);
    const pos = new Map(ord.map((id, i) => [id, i]));
    for (const n of asm.nodes) if (n.parent_id && pos.has(n.parent_id) && pos.has(n.node_id) && pos.get(n.parent_id) > pos.get(n.node_id)) errors.push('assembly_order_parent_after_child:' + n.node_id);
    /* 拆解顺序：必须为装配顺序严格逆序，且子先父后 */
    const dis = asm.disassembly_order || [];
    if (dis.length !== ord.length || dis.some((id, i) => id !== ord[ord.length - 1 - i])) errors.push('disassembly_order_not_reverse');
    /* 装配状态（assembled）下约束满足 */
    const constraintResult = checkConstraints(asm, {});
    if (!constraintResult.ok) for (const v of constraintResult.violations) errors.push('constraint_violated:' + v.connection_id + ':' + v.distance_mm);
    if (!Array.isArray(asm.directions) || !asm.directions.includes('assemble') || !asm.directions.includes('disassemble')) errors.push('directions_incomplete');
    if (!asm.state_model || !Array.isArray(asm.state_model.states) || asm.state_model.states.length < 3) errors.push('state_model_incomplete');
    return { ok: errors.length === 0, errors, stats: { nodes: asm.nodes.length, connections: (asm.connections || []).length, order: ord.length, roots: asm.nodes.filter(n => !n.parent_id).length, max_depth: maxDepth(asm, m) } };
  }

  function maxDepth(asm, m) {
    let d = 0;
    for (const n of asm.nodes) { let c = 0, cur = n; while (cur && cur.parent_id && m.has(cur.parent_id)) { cur = m.get(cur.parent_id); c++; } if (c > d) d = c; }
    return d;
  }

  function checkConstraints(asm, offsets) {
    offsets = offsets || {};
    const m = nodeMap(asm);
    const violations = [];
    for (const c of (asm.connections || [])) {
      const a = m.get(c.from_node), b = m.get(c.to_node);
      if (!a || !b) continue;
      const oa = offsets[c.from_node] || [0, 0, 0];
      const ob = offsets[c.to_node] || [0, 0, 0];
      const pa = vadd(c.from_point_mm, oa), pb = vadd(c.to_point_mm, ob);
      const d = vlen(vsub(pb, pa));
      const tol = (c.constraint.tolerance_mm != null ? c.constraint.tolerance_mm : TOL) + 1e-9;
      let ok = true;
      if (c.constraint.kind === 'coincident' || c.constraint.kind === 'planar_contact') ok = d <= tol;
      else if (c.constraint.kind === 'fixed_offset') {
        const off = c.constraint.offset_mm || [0, 0, 0];
        ok = vlen(vsub(vsub(pb, pa), off)) <= tol;
      } else if (c.constraint.kind === 'parent_child') {
        const local = vsub(b.world_position_mm, a.world_position_mm);
        ok = vlen(vsub(local, c.constraint.local_offset_mm || vsub(c.to_point_mm, c.from_point_mm))) <= tol && vlen(vsub(ob, oa)) <= tol;
      }
      if (!ok) violations.push({ connection_id: c.connection_id, distance_mm: Number(d.toFixed(4)), tolerance_mm: tol, kind: c.constraint.kind });
    }
    return { ok: violations.length === 0, violations, checked: (asm.connections || []).length };
  }

  /* 装配状态计算：返回各节点偏移与状态标签（确定性）。 */
  function setAssemblyState(asm, state) {
    state = state || {};
    const mode = state.mode || 'assembled';
    const progress = state.progress == null ? 1 : Number(state.progress);
    const direction = state.direction || 'assemble';
    if (!MODES.includes(mode)) throw new Error('未知装配状态 mode: ' + mode);
    if (!Number.isFinite(progress) || progress < 0 || progress > 1) throw new Error('progress 必须在 [0,1]');
    if (!['assemble', 'disassemble'].includes(direction)) throw new Error('未知方向: ' + direction);
    const offsets = {};
    const order = direction === 'assemble' ? asm.assembly_order : asm.disassembly_order;
    const n = asm.nodes.length;
    let assembled = 0;
    for (const node of asm.nodes) {
      const ev = node.explode_vector_mm || [0, 0, 0];
      if (mode === 'assembled') offsets[node.node_id] = [0, 0, 0];
      else if (mode === 'exploded') offsets[node.node_id] = ev.slice();
      else {
        const idx = order.indexOf(node.node_id);
        const p = clamp01(progress * n - idx);
        const f = direction === 'assemble' ? (1 - ease(p)) : ease(p);
        offsets[node.node_id] = vs(ev, f);
      }
      if (vlen(offsets[node.node_id]) < 1e-6) assembled++;
    }
    const label = mode === 'assembled' ? 'assembled' : mode === 'exploded' ? 'separated' : (progress >= 1 ? 'assembled' : progress <= 0 ? 'separated' : (direction === 'assemble' ? 'assembling' : 'disassembling'));
    return { mode, direction, progress, offsets, state_label: label, assembled_count: assembled, total: n };
  }

  const api = { CONSTRAINT_KINDS, CONNECTION_TYPES, MODES, createAssembly, deriveLocalPositions, validateAssembly, checkConstraints, setAssemblyState, nodeMap, maxDepth };
  if (global.BRIDGEPARAMS25) global.BRIDGEPARAMS25.generic = Object.assign(global.BRIDGEPARAMS25.generic || {}, { assembly_system: api });
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);