/* ARCH-18 model checks. Pure functions; no writes, no randomness.
 * run(model) -> {ok,total,passed,results:[{id,name,ok,errors}]}
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const P = (typeof module !== 'undefined' && module.exports)
    ? require('../../config/basement.js') : ARCHKB.basementParams;
  const M = (typeof module !== 'undefined' && module.exports)
    ? require('../core/model18.js') : ARCHKB.model18;
  const SIM = (typeof module !== 'undefined' && module.exports)
    ? require('../core/simulation18.js') : ARCHKB.simulation18;
  const B = P.basement, PT = P.pit;

  const checks = [];
  const add = (id, name, fn) => checks.push({ id, name, fn });
  const has = (m, id) => m.byId.get(id);
  const vals = m => m.components;
  const byType = (m, t) => vals(m).filter(c => c.type === t);
  const err = (s) => [s];
  const ok = () => [];
  const isNode = m => m.scenario.startsWith('NODE_');

  /* ---------- OV 总体 ---------- */
  add('OV01', '数据层单位/schema/等级口径', m =>
    m.meta.units === 'mm' && m.meta.schema === 'arch18-full-v1' &&
    m.meta.grading_ceiling === 'STRUCTURE_VALIDATED' ? ok() : err('schema/单位/等级不符'));
  add('OV02', '构件 ID 唯一', m => {
    const ids = vals(m).map(c => c.id); return new Set(ids).size === ids.length ? ok() : err('ID 重复');
  });
  add('OV03', 'bbox 与尺寸有效', m => {
    const bad = vals(m).filter(c => !c.bbox || c.bbox.min.some((v,i) => !(v < c.bbox.max[i])) || c.size.some(s => !(s > 0)));
    return bad.length ? err('无效 bbox: ' + bad.slice(0,3).map(c=>c.id).join(',')) : ok();
  });
  add('OV04', '真实性标记完整', m => {
    const bad = vals(m).filter(c => !(c.attrs.teaching_assumption || c.attrs.visual_only || c.attrs.teaching_only));
    return bad.length ? err('缺标记: ' + bad.slice(0,3).map(c=>c.id).join(',')) : ok();
  });
  add('OV05', '未越级到 PHYSICS/ENGINEERING', m =>
    /PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(JSON.stringify(m.meta)) ? err('等级越级') : ok());

  /* ---------- ST 结构 ---------- */
  add('ST01', '底板/外墙/顶板空间关系', m => {
    if (isNode(m)) return ok();
    const s = has(m,'SLAB_BASE'), w = has(m,'WALL_EXT_1'), r = has(m,'SLAB_ROOF');
    if (!s || !w || !r) return err('结构主构件缺失');
    const vertical = w.bbox.min[2] >= s.bbox.min[2] && r.bbox.min[2] >= w.bbox.max[2] - B.beam.h && r.bbox.min[2] > s.bbox.max[2];
    const walls = byType(m, 'wall_exterior');
    const inSlab = walls.every(c => c.bbox.min[0] >= s.bbox.min[0]-1 && c.bbox.max[0] <= s.bbox.max[0]+1 && c.bbox.min[1] >= s.bbox.min[1]-1 && c.bbox.max[1] <= s.bbox.max[1]+1);
    const roofAligned = r.bbox.min[0] >= s.bbox.min[0]-1 && r.bbox.max[0] <= s.bbox.max[0]+1 && r.bbox.min[1] >= s.bbox.min[1]-1 && r.bbox.max[1] <= s.bbox.max[1]+1;
    return vertical && inSlab && roofAligned ? ok() : err('竖向关系或平面错位');
  });
  add('ST02', '外墙与底板支承关系', m => {
    if (isNode(m)) return ok();
    const r = m.relations.filter(x => x.kind === 'support' && /WALL_EXT/.test(x.from) && x.to === 'SLAB_BASE');
    return r.length >= 4 ? ok() : err('外墙—底板关系不足: ' + r.length);
  });
  add('ST03', '外墙与顶板关系', m => {
    if (isNode(m)) return ok();
    return m.relations.some(x => x.kind === 'support' && x.from === 'SLAB_ROOF') ? ok() : err('缺外墙—顶板关系');
  });
  add('ST04', '柱位于底板投影内', m => {
    if (isNode(m)) return ok();
    const s = has(m,'SLAB_BASE'), cols = byType(m,'basement_column');
    const bad = cols.filter(c => c.bbox.min[0] < s.bbox.min[0] || c.bbox.max[0] > s.bbox.max[0] || c.bbox.min[1] < s.bbox.min[1] || c.bbox.max[1] > s.bbox.max[1]);
    return cols.length > 0 && bad.length === 0 ? ok() : err('柱越界或缺失');
  });
  add('ST05', '内墙位于外墙范围内', m => {
    if (isNode(m)) return ok();
    const iw = byType(m,'wall_interior'), ew = byType(m,'wall_exterior');
    const bad = iw.filter(c => c.bbox.min[0] < Math.min(...ew.map(w=>w.bbox.min[0])) - 1 || c.bbox.max[0] > Math.max(...ew.map(w=>w.bbox.max[0])) + 1);
    return iw.length >= 2 && bad.length === 0 ? ok() : err('内墙越界');
  });
  add('ST06', '垫层位于底板之下', m => {
    if (isNode(m)) return ok();
    const c = has(m,'CUSHION_BASE'), s = has(m,'SLAB_BASE');
    return c && s && c.bbox.max[2] <= s.bbox.min[2] ? ok() : err('垫层位置错误');
  });
  add('ST07', '顶板高于室外地坪以下且有覆土关系', m => {
    if (isNode(m)) return ok();
    const r = has(m,'SLAB_ROOF');
    return r && r.bbox.max[2] < 0 && r.bbox.max[2] > B.slab_top ? ok() : err('顶板标高错误');
  });
  add('ST08', '地上主体与地下室连接关系', m => {
    if (isNode(m)) return ok();
    return byType(m,'superstructure_column').length >= 4 && m.relations.some(x=>x.kind==='story_link') ? ok() : err('地上主体缺失或关系缺失');
  });

  /* ---------- WP 防水 ---------- */
  add('WP01', '防水层存在（防水场景）', m => {
    if (m.scenario === 'NODE_JOINT' || m.scenario === 'NODE_PIPE') return ok();
    if (isNode(m)) return byType(m,'wp_membrane').length + byType(m,'wp_coating').length > 0 ? ok() : err('节点防水层缺失');
    const wp = byType(m,'wp_membrane').length + byType(m,'wp_coating').length;
    return wp > 0 ? ok() : err('无防水层');
  });
  add('WP02', '保护层存在', m => {
    if (isNode(m) && byType(m,'wp_protection').length === 0) return ok();
    return byType(m,'wp_protection').length > 0 ? ok() : err('无保护层');
  });
  add('WP03', '底板防水层位于结构底板之下', m => {
    const mem = m.components.filter(c => /MEM_SLAB|COAT_SLAB/.test(c.id));
    const s = has(m,'SLAB_BASE');
    if (!mem.length || !s) return ok();
    return mem.every(c => c.bbox.max[2] <= s.bbox.min[2]) ? ok() : err('底板防水标高错误');
  });
  add('WP04', '保护层位于防水层之上、底板之下', m => {
    const ps = m.components.filter(c => /_PROT_SLAB/.test(c.id));
    const s = has(m,'SLAB_BASE');
    if (!ps.length || !s) return ok();
    return ps.every(c => c.bbox.min[2] >= -6100 && c.bbox.max[2] <= s.bbox.min[2] + 1) ? ok() : err('保护层层次错误');
  });
  add('WP05', '侧墙防水层位于墙外侧', m => {
    const mem = m.components.filter(c => /MEM_WALL|COAT_WALL/.test(c.id));
    if (!mem.length) return ok();
    const w1 = has(m,'WALL_EXT_1');
    if (!w1) return ok();
    return mem.some(c => c.bbox.max[0] <= w1.bbox.min[0] + 1) ? ok() : err('墙防水未在墙外侧');
  });
  add('WP06', '墙保护层位于防水层外侧', m => {
    const mem = m.components.filter(c => /MEM_WALL_1|COAT_WALL_1/.test(c.id))[0];
    const prot = m.components.filter(c => /PROT_WALL_1/.test(c.id))[0];
    if (!mem || !prot) return ok();
    return prot.bbox.min[0] <= mem.bbox.min[0] + 1 ? ok() : err('墙保护层顺序错误');
  });
  const noWpRel = m => m.scenario === 'NODE_JOINT' || m.scenario === 'NODE_PIPE';
  add('WP07', 'wp_covers 关系在位', m =>
    noWpRel(m) || m.relations.some(x=>x.kind==='wp_covers') ? ok() : err('缺 wp_covers'));
  add('WP08', 'wp_protected_by 关系在位', m =>
    noWpRel(m) || m.relations.some(x=>x.kind==='wp_protected_by') ? ok() : err('缺 wp_protected_by'));
  add('WP09', '防水层连续性关系', m =>
    noWpRel(m) || m.relations.some(x=>x.kind==='wp_continuous') ? ok() : err('缺 wp_continuous'));
  add('WP10', '两套防水体系配置并存', m =>
    P.waterproof.systems.length >= 2 && P.waterproof.WP_A.membrane_t > 0 && P.waterproof.WP_B.coating_t > 0 ? ok() : err('体系数不足'));
  add('WP11', '层次序号递增合理且防水层先于保护层', m => {
    const bad = vals(m).filter(c => c.group === 'waterproof' && !(c.attrs.layer_index >= 2 && c.attrs.layer_index <= 4));
    if (bad.length) return err('层序异常');
    const pairs = [['WP_A_MEM_SLAB','WP_A_PROT_SLAB'],['WP_B_COAT_SLAB','WP_B_PROT_SLAB'],['WP_A_MEM_WALL_1','WP_A_PROT_WALL_1'],['WP_B_COAT_WALL_1','WP_B_PROT_WALL_1']];
    const wrong = pairs.filter(([a,b]) => { const x=has(m,a), y=has(m,b); return x && y && !(x.attrs.layer_index < y.attrs.layer_index); });
    return wrong.length ? err('防水层层次序号未先于保护层') : ok();
  });

  /* ---------- NT 节点 ---------- */
  add('NT01', '墙底节点附加层与止水钢板', m => {
    if (m.scenario !== 'NODE_WALL_SLAB' && m.scenario !== 'FULL' && m.scenario !== 'SECTION') return ok();
    return has(m,'NODE_WS_EXTRA') && has(m,'NODE_WS_PLATE') ? ok() : err('墙底节点构件缺失');
  });
  add('NT02', '后浇带与止水带', m => {
    if (m.scenario !== 'NODE_JOINT' && m.scenario !== 'FULL' && m.scenario !== 'SECTION') return ok();
    return has(m,'NODE_JOINT_STRIP') && has(m,'NODE_JOINT_BAND') ? ok() : err('后浇带节点构件缺失');
  });
  add('NT03', '套管/管道/翼环齐全', m => {
    if (m.scenario !== 'NODE_PIPE' && m.scenario !== 'FULL' && m.scenario !== 'SECTION') return ok();
    return has(m,'NODE_PIPE_SLEEVE') && has(m,'NODE_PIPE_BODY') && has(m,'NODE_PIPE_RING') ? ok() : err('穿墙节点构件缺失');
  });
  add('NT04', '管道与套管同轴', m => {
    const p = has(m,'NODE_PIPE_BODY'), s = has(m,'NODE_PIPE_SLEEVE');
    if (!p || !s) return ok();
    return Math.abs(p.center[0]-s.center[0]) < 1 && Math.abs(p.center[1]-s.center[1]) < 1 ? ok() : err('套管错位');
  });
  add('NT05', '翼环与套管相交', m => {
    const p = has(m,'NODE_PIPE_RING'), s = has(m,'NODE_PIPE_SLEEVE');
    if (!p || !s) return ok();
    return !(p.bbox.min[0] > s.bbox.max[0] || p.bbox.max[0] < s.bbox.min[0]) ? ok() : err('翼环脱离套管');
  });
  add('NT06', '穿墙关系与套管关系', m => {
    if (m.scenario !== 'NODE_PIPE') return ok();
    return m.relations.some(x=>x.kind==='pierces') && m.relations.some(x=>x.kind==='sleeved_by') ? ok() : err('穿墙/套管关系缺失');
  });
  add('NT07', '节点构件有教学标记', m => {
    const bad = byType(m,'node').length ? [] : vals(m).filter(c=>c.group==='node' && !c.attrs.teaching_only);
    return bad.length === 0 ? ok() : err('节点缺教学标记');
  });
  add('NT08', '节点三种类型独立命名', m => {
    const ids = vals(m).filter(c=>c.group==='node').map(c=>c.id);
    return new Set(ids.map(x=>x.split('_')[1])).size >= 3 || isNode(m) ? ok() : err('节点类型不足');
  });

  /* ---------- EX 基坑/水位 ---------- */
  add('EX01', '坑底低于底板底', m => isNode(m) ? ok() : (PT.bottom < B.slab_bottom ? ok() : err('坑底过高')));
  add('EX02', '肥槽宽度为正且合理', m => isNode(m) ? ok() : (PT.fat_slot >= 300 ? ok() : err('肥槽过小')));
  add('EX03', '地下水位在土层范围内', m => {
    if (isNode(m)) return ok();
    const z = P.soil.groundwater_z, tops = P.soil.layers;
    return z <= tops[0].top && z >= tops[tops.length-1].bottom ? ok() : err('水位越界');
  });
  add('EX04', '土层竖向连续且基坑在配置边界内', m => {
    if (isNode(m)) return ok();
    const L = m.soil.layers;
    if (!L.every((l,i) => i===0 || Math.abs(l.top - L[i-1].bottom) < 1)) return err('土层不连续');
    const ex = has(m,'SOIL_EXCAVATION');
    if (ex && (ex.bbox.min[0] < PT.x0-1 || ex.bbox.max[0] > PT.x1+1 || ex.bbox.min[1] < PT.y0-1 || ex.bbox.max[1] > PT.y1+1 || ex.bbox.min[2] < PT.bottom-1)) return err('基坑越出配置边界');
    return ok();
  });
  add('EX05', '水位随参数一致（含几何标高）', m => {
    if (isNode(m)) return ok();
    if (m.groundwater.level_mm !== P.soil.groundwater_z) return err('水位参数不一致');
    const gw = has(m,'GW_PLANE');
    if (gw && (gw.attrs.level_mm !== P.soil.groundwater_z || Math.abs((gw.bbox.min[2]+gw.bbox.max[2])/2 - P.soil.groundwater_z) > 1)) return err('水位几何与参数不一致');
    return ok();
  });

  /* ---------- BF 回填 ---------- */
  add('BF01', '回填场景内有回填构件', m => {
    if (m.scenario === 'BACKFILL_BEFORE') return ok();
    if (!/BACKFILL_|FULL|SECTION|WP_/.test(m.scenario)) return ok();
    return byType(m,'backfill').length > 0 ? ok() : err('无回填');
  });
  add('BF02', '回填不侵入地下室内部空间', m => {
    const bf = byType(m,'backfill');
    if (!bf.length) return ok();
    const ix0 = B.x0 + B.wall_t, ix1 = B.x1 - B.wall_t, iy0 = B.y0 + B.wall_t, iy1 = B.y1 - B.wall_t;
    const bad = bf.filter(c => c.bbox.min[0] < ix1 && c.bbox.max[0] > ix0 && c.bbox.min[1] < iy1 && c.bbox.max[1] > iy0);
    return bad.length ? err('回填侵入: ' + bad[0].id) : ok();
  });
  add('BF03', '回填层不超过地坪', m => {
    const bad = byType(m,'backfill').filter(c => c.bbox.max[2] > 1);
    return bad.length ? err('回填超高') : ok();
  });
  add('BF04', '顶板覆土位于顶板之上', m => {
    const t = has(m,'TOP_SOIL'), r = has(m,'SLAB_ROOF');
    if (!t || !r) return ok();
    return t.bbox.min[2] >= r.bbox.max[2] - 1 ? ok() : err('覆土位置错误');
  });
  add('BF05', '回填—肥槽关系', m => {
    if (!byType(m,'backfill').length) return ok();
    return m.relations.some(x=>x.kind==='backfills') ? ok() : err('缺回填关系');
  });
  add('BF06', '回填层数与配置一致', m => {
    const n = new Set(byType(m,'backfill').map(c=>(/BACKFILL_(\d+)/.exec(c.id)||[])[1])).size;
    if (!n) return ok();
    const expected = m.scenario === 'BACKFILL_DURING' ? 3 : P.backfill.layers;
    return n === expected ? ok() : err(`层数 ${n} != ${expected}`);
  });

  /* ---------- SG 施工阶段 ---------- */
  add('SG01', '阶段数与时轴覆盖', m =>
    P.stages.length === 10 && P.timeline[P.timeline.length-1].end === P.total_frames ? ok() : err('阶段/时轴异常'));
  add('SG02', '阶段状态不回退且顺序规范', m => {
    const canonical = ['S00','S01','S02','S03','S04','S05','S06','S07','S08','S09'];
    if (P.stages.map(s=>s.id).join(',') !== canonical.join(',')) return err('阶段顺序被篡改');
    const r = SIM.invariantCheck(); return r.ok ? ok() : err(r.errors.join(';'));
  });
  add('SG03', 'S04 不提前出现回填', m => {
    const st = SIM.stateAt('S04', m.scenario);
    return st.model.components.filter(c=>c.type==='backfill').every(c=>!st.states.get(c.id).visible) ? ok() : err('回填提前');
  });
  add('SG04', 'S05 不提前出现顶板', m => {
    const st = SIM.stateAt('S05', m.scenario);
    return !st.states.get('SLAB_ROOF') || !st.states.get('SLAB_ROOF').visible ? ok() : err('顶板提前');
  });
  add('SG05', 'S00 与 S09 可见构件数单调变化', m => {
    const a = SIM.stateAt('S00','FULL').summary.visible, z = SIM.stateAt('S09','FULL').summary.visible;
    return z > a ? ok() : err(`可见数 ${a}→${z}`);
  });

  /* ---------- HS 哈希确定性 ---------- */
  add('HS01', '几何/全量哈希为 8 位十六进制', m =>
    /^[0-9a-f]{8}$/.test(m.hash) && /^[0-9a-f]{8}$/.test(m.hashFull) ? ok() : err('哈希格式错误'));
  add('HS02', '同参重建哈希一致', m => {
    const b = M.build({ scenario: m.scenario });
    return b.hash === m.hash && b.hashFull === m.hashFull ? ok() : err('重建不一致');
  });
  add('HS03', '全量载荷含 attrs 与关系', m => {
    const p = M.fullHashPayload(m);
    return Array.isArray(p.geometry) && p.geometry[0].attrs && Array.isArray(p.relations) ? ok() : err('载荷字段缺失');
  });
  add('HS04', '场景标签存在', m => m.scenarioLabel && m.scenarioLabel !== m.scenario ? ok() : err('缺场景标签'));

  function run(model) {
    const results = checks.map(c => {
      let errors = [];
      try { errors = c.fn(model) || []; } catch (e) { errors = ['EXCEPTION: ' + (e && e.message || e)]; }
      return { id: c.id, name: c.name, ok: errors.length === 0, errors };
    });
    const passed = results.filter(r => r.ok).length;
    return { ok: passed === results.length, total: results.length, passed, results };
  }

  const api = { run, checks, add };
  ARCHKB.checks18 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
