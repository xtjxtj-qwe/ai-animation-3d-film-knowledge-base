/* ARCH-18 model checks. Pure functions; no writes, no randomness.
 * run(model) -> { ok,total,passed,failed,not_applicable,results:[{id,name,status,ok,errors}] }
 * Status is PASS / FAIL / NOT_APPLICABLE. NOT_APPLICABLE never counts as passed.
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
  const add = (id, name, fn, applies) => checks.push({ id, name, fn, applies });
  const has = (m, id) => m.byId.get(id);
  const vals = m => m.components;
  const byType = (m, t) => vals(m).filter(c => c.type === t);
  const err = s => [s];
  const ok = () => [];
  const isNode = m => m.scenario.startsWith('NODE_');
  const system = m => (m.scenario === 'WP_B' ? 'WP_B' : 'WP_A');
  const structural = m => !isNode(m);
  const slabWp = m => !isNode(m) || m.scenario === 'NODE_WALL_SLAB';
  const wallWp = m => !isNode(m) || m.scenario === 'NODE_WALL_SLAB';
  const roofWp = m => !isNode(m);
  const pipeScene = m => m.scenario === 'NODE_PIPE' || m.scenario === 'FULL' || m.scenario === 'SECTION';
  const backfillScene = m => m.scenario.startsWith('BACKFILL_') || m.scenario === 'FULL' || m.scenario === 'SECTION' || m.scenario.startsWith('WP_');
  const hasBackfill = m => backfillScene(m) && m.scenario !== 'BACKFILL_BEFORE';
  const required = (m, ids, what) => {
    const missing = ids.filter(id => !has(m, id));
    return missing.length ? err(`${what}必需构件缺失: ${missing.join(',')}`) : ok();
  };
  const hasRel = (m, kind, from, to) => m.relations.some(r =>
    r.kind === kind && (!from || r.from === from) && (!to || r.to === to));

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
    const need = required(m, ['SLAB_BASE','WALL_EXT_1','SLAB_ROOF'], '结构');
    if (need.length) return need;
    const s = has(m,'SLAB_BASE'), w = has(m,'WALL_EXT_1'), r = has(m,'SLAB_ROOF');
    const vertical = w.bbox.min[2] >= s.bbox.min[2] && r.bbox.min[2] >= w.bbox.max[2] - B.beam.h && r.bbox.min[2] > s.bbox.max[2];
    const walls = byType(m, 'wall_exterior');
    const inSlab = walls.every(c => c.bbox.min[0] >= s.bbox.min[0]-1 && c.bbox.max[0] <= s.bbox.max[0]+1 && c.bbox.min[1] >= s.bbox.min[1]-1 && c.bbox.max[1] <= s.bbox.max[1]+1);
    const roofAligned = r.bbox.min[0] >= s.bbox.min[0]-1 && r.bbox.max[0] <= s.bbox.max[0]+1 && r.bbox.min[1] >= s.bbox.min[1]-1 && r.bbox.max[1] <= s.bbox.max[1]+1;
    return vertical && inSlab && roofAligned ? ok() : err('竖向关系或平面错位');
  }, structural);
  add('ST02', '外墙与底板支承关系', m => {
    const r = m.relations.filter(x => x.kind === 'support' && /WALL_EXT/.test(x.from) && x.to === 'SLAB_BASE');
    return r.length >= 4 ? ok() : err('外墙—底板关系不足: ' + r.length);
  }, structural);
  add('ST03', '外墙与顶板关系', m =>
    hasRel(m, 'support', 'SLAB_ROOF') ? ok() : err('缺外墙—顶板关系'), structural);
  add('ST04', '柱位于底板投影内', m => {
    const need = required(m, ['SLAB_BASE'], '结构'); if (need.length) return need;
    const s = has(m,'SLAB_BASE'), cols = byType(m,'basement_column');
    const bad = cols.filter(c => c.bbox.min[0] < s.bbox.min[0] || c.bbox.max[0] > s.bbox.max[0] || c.bbox.min[1] < s.bbox.min[1] || c.bbox.max[1] > s.bbox.max[1]);
    return cols.length > 0 && bad.length === 0 ? ok() : err('柱越界或缺失');
  }, structural);
  add('ST05', '内墙位于外墙范围内', m => {
    const iw = byType(m,'wall_interior'), ew = byType(m,'wall_exterior');
    if (iw.length < 2 || ew.length < 4) return err('内墙/外墙数量不足');
    const bad = iw.filter(c => c.bbox.min[0] < Math.min(...ew.map(w=>w.bbox.min[0])) - 1 || c.bbox.max[0] > Math.max(...ew.map(w=>w.bbox.max[0])) + 1);
    return bad.length === 0 ? ok() : err('内墙越界');
  }, structural);
  add('ST06', '垫层位于底板之下', m => {
    const need = required(m, ['CUSHION_BASE','SLAB_BASE'], '结构'); if (need.length) return need;
    const c = has(m,'CUSHION_BASE'), s = has(m,'SLAB_BASE');
    return c.bbox.max[2] <= s.bbox.min[2] ? ok() : err('垫层位置错误');
  }, structural);
  add('ST07', '顶板低于地坪且有覆土关系', m => {
    const need = required(m, ['SLAB_ROOF'], '结构'); if (need.length) return need;
    const r = has(m,'SLAB_ROOF');
    return r.bbox.max[2] < 0 && r.bbox.max[2] > B.slab_top ? ok() : err('顶板标高错误');
  }, structural);
  add('ST08', '地上主体与地下室连接关系', m =>
    byType(m,'superstructure_column').length >= 4 && hasRel(m, 'story_link') ? ok() : err('地上主体或关系缺失'), structural);

  /* ---------- WP 防水 ---------- */
  add('WP01', '防水层存在且为必需构件', m => {
    if (m.scenario === 'NODE_JOINT') return ok();
    const id = m.scenario === 'NODE_PIPE' ? 'NODE_PIPE_WP_WALL'
      : m.scenario === 'NODE_WALL_SLAB' ? 'WP_A_MEM_WALL_1' : `${system(m)}_MEM_SLAB`;
    const need = required(m, [id], '防水层'); if (need.length) return need;
    return byType(m,'wp_membrane').length + byType(m,'wp_coating').length > 0 ? ok() : err('无防水层');
  }, m => m.scenario !== 'NODE_JOINT');
  add('WP02', '保护层存在', m =>
    byType(m,'wp_protection').length > 0 ? ok() : err('必需保护层缺失'), roofWp);
  add('WP03', '底板防水层位于结构底板之下', m => {
    const id = `${system(m)}_MEM_SLAB`;
    const need = required(m, [id,'SLAB_BASE'], '底板防水'); if (need.length) return need;
    return has(m,id).bbox.max[2] <= has(m,'SLAB_BASE').bbox.min[2] ? ok() : err('底板防水标高错误');
  }, slabWp);
  add('WP04', '保护层位于防水层之上、底板之下', m => {
    const s = system(m), memId = `${s}_MEM_SLAB`, protId = `${s}_PROT_SLAB`;
    const need = required(m, [memId,protId,'SLAB_BASE'], '底板防水保护层'); if (need.length) return need;
    const p = has(m,protId), mem = has(m,memId), slab = has(m,'SLAB_BASE');
    return p.bbox.min[2] >= mem.bbox.max[2] - 1 && p.bbox.max[2] <= slab.bbox.min[2] + 1 ? ok() : err('保护层层次错误');
  }, roofWp);
  add('WP05', '侧墙防水层位于墙外侧', m => {
    const id = `${system(m)}_MEM_WALL_1`;
    const need = required(m, [id,'WALL_EXT_1'], '侧墙防水'); if (need.length) return need;
    const mem = has(m,id), w = has(m,'WALL_EXT_1');
    return mem.bbox.max[0] <= w.bbox.min[0] + 1 ? ok() : err('墙防水未在墙外侧');
  }, wallWp);
  add('WP06', '墙保护层位于防水层外侧', m => {
    const s = system(m), memId = `${s}_MEM_WALL_1`, protId = `${s}_PROT_WALL_1`;
    const need = required(m, [memId,protId], '墙防水保护层'); if (need.length) return need;
    return has(m,protId).bbox.min[0] <= has(m,memId).bbox.min[0] + 1 ? ok() : err('墙保护层顺序错误');
  }, roofWp);
  add('WP07', 'wp_covers 关系在位', m =>
    m.relations.some(x=>x.kind==='wp_covers') ? ok() : err('缺 wp_covers'), m => m.scenario !== 'NODE_JOINT');
  add('WP08', 'wp_protected_by 关系在位', m =>
    m.relations.some(x=>x.kind==='wp_protected_by') ? ok() : err('缺 wp_protected_by'),
  m => m.scenario !== 'NODE_JOINT' && m.scenario !== 'NODE_PIPE');
  add('WP09', 'wp_continuous 关系在位', m =>
    m.relations.some(x=>x.kind==='wp_continuous') ? ok() : err('缺 wp_continuous'), m => m.scenario !== 'NODE_JOINT');
  add('WP10', '两套防水体系配置并存', m =>
    P.waterproof.systems.length >= 2 && P.waterproof.WP_A.membrane_t > 0 && P.waterproof.WP_B.coating_t > 0 ? ok() : err('体系数不足'));
  add('WP11', '层次序号递增且防水层先于保护层', m => {
    const bad = vals(m).filter(c => c.group === 'waterproof' && !(c.attrs.layer_index >= 2 && c.attrs.layer_index <= 4));
    if (bad.length) return err('层序异常: ' + bad.slice(0,3).map(c=>c.id).join(','));
    const s = system(m), pairs = [];
    if (s === 'WP_B') pairs.push(['WP_B_LEVEL_SLAB','WP_B_MEM_SLAB'],['WP_B_LEVEL_ROOF','WP_B_MEM_ROOF']);
    pairs.push([`${s}_MEM_SLAB`,`${s}_PROT_SLAB`], [`${s}_MEM_ROOF`,`${s}_PROT_ROOF`],
      [`${s}_MEM_WALL_1`,`${s}_PROT_WALL_1`]);
    const need = required(m, pairs.flat(), '防水叠层'); if (need.length) return need;
    const wrong = pairs.filter(([a,b]) => !(has(m,a).attrs.layer_index < has(m,b).attrs.layer_index));
    return wrong.length ? err('防水层层次序号未先于保护层') : ok();
  }, roofWp);
  add('WP12', '顶板防水层/保护层齐备且在覆土之下', m => {
    const s = system(m), memId = `${s}_MEM_ROOF`, protId = `${s}_PROT_ROOF`;
    const ids = [memId, protId, 'SLAB_ROOF'];
    if (s === 'WP_B') ids.push(`${s}_LEVEL_ROOF`);
    const need = required(m, ids, '顶板防水'); if (need.length) return need;
    const roof = has(m,'SLAB_ROOF'), mem = has(m,memId), prot = has(m,protId);
    const geom = mem.bbox.min[2] >= roof.bbox.max[2] - 1 && prot.bbox.min[2] >= mem.bbox.max[2] - 1;
    const soil = has(m,'TOP_SOIL');
    const soilOk = !soil || soil.bbox.min[2] >= prot.bbox.max[2] - 1;
    if (s === 'WP_B') {
      const lv = has(m,'WP_B_LEVEL_ROOF');
      return geom && soilOk && lv.bbox.min[2] >= roof.bbox.max[2] - 1 && mem.bbox.min[2] >= lv.bbox.max[2] - 1 ? ok() : err('顶板找平/防水/保护层顺序错误');
    }
    return geom && soilOk ? ok() : err('顶板防水层次错误');
  }, roofWp);
  add('WP13', 'WP_B 墙面找平层为四面完整层', m => {
    const ids = [1,2,3,4].map(i => `WP_B_LEVEL_WALL_${i}`);
    const need = required(m, ids, 'WP_B 墙面找平层'); if (need.length) return need;
    const bad = ids.filter(id => {
      const c = has(m,id);
      return Math.abs(c.bbox.min[2] - P.waterproof.wall_bottom) > 1 ||
        Math.abs(c.bbox.max[2] - P.waterproof.wall_top) > 1 ||
        Math.abs((c.bbox.max[0]-c.bbox.min[0]) * (c.bbox.max[1]-c.bbox.min[1])) < 1;
    });
    return bad.length ? err('找平层未覆盖完整墙面: ' + bad.join(',')) : ok();
  }, m => m.scenario === 'WP_B');
  add('WP14', '穿墙管根大面防水、附加层与收头关系完整', m => {
    const ids = ['NODE_PIPE_WP_WALL','NODE_PIPE_WP_ROOT_W','NODE_PIPE_WP_ROOT_E','NODE_PIPE_WP_ROOT_S','NODE_PIPE_WP_ROOT_N','NODE_PIPE_RING','NODE_PIPE_SLEEVE'];
    const need = required(m, ids, '穿墙防水节点'); if (need.length) return need;
    const continuous = ids.slice(1,5).every(id => hasRel(m,'wp_continuous','NODE_PIPE_WP_WALL',id));
    const misuse = m.relations.some(r => r.kind === 'wp_continuous' &&
      (r.from === 'NODE_PIPE_RING' || r.to === 'NODE_PIPE_RING' || r.from === 'NODE_PIPE_SLEEVE'));
    return continuous && hasRel(m,'waterstops','NODE_PIPE_RING','NODE_PIPE_SLEEVE') && !misuse
      ? ok() : err('管根防水连续关系缺失或被翼环冒充');
  }, pipeScene);

  /* ---------- NT 节点 ---------- */
  add('NT01', '墙底节点附加层与止水钢板', m => {
    const need = required(m, ['NODE_WS_EXTRA','NODE_WS_PLATE'], '墙底节点'); if (need.length) return need;
    return hasRel(m,'joint_at','NODE_WS_PLATE') ? ok() : err('缺节点定位关系');
  }, m => m.scenario === 'NODE_WALL_SLAB' || m.scenario === 'FULL' || m.scenario === 'SECTION');
  add('NT02', '后浇带与止水带', m => {
    const need = required(m, ['NODE_JOINT_STRIP','NODE_JOINT_BAND'], '后浇带节点'); if (need.length) return need;
    return hasRel(m,'joint_at') ? ok() : err('缺节点定位关系');
  }, m => m.scenario === 'NODE_JOINT' || m.scenario === 'FULL' || m.scenario === 'SECTION');
  add('NT03', '套管/管道/翼环齐全', m =>
    required(m, ['NODE_PIPE_SLEEVE','NODE_PIPE_BODY','NODE_PIPE_RING'], '穿墙节点'), pipeScene);
  add('NT04', '管道与套管同轴', m => {
    const need = required(m, ['NODE_PIPE_BODY','NODE_PIPE_SLEEVE'], '穿墙节点'); if (need.length) return need;
    const p = has(m,'NODE_PIPE_BODY'), s = has(m,'NODE_PIPE_SLEEVE');
    return Math.abs(p.center[0]-s.center[0]) < 1 && Math.abs(p.center[1]-s.center[1]) < 1 ? ok() : err('套管错位');
  }, pipeScene);
  add('NT05', '翼环与套管相交', m => {
    const need = required(m, ['NODE_PIPE_RING','NODE_PIPE_SLEEVE'], '穿墙节点'); if (need.length) return need;
    const p = has(m,'NODE_PIPE_RING'), s = has(m,'NODE_PIPE_SLEEVE');
    return !(p.bbox.min[0] > s.bbox.max[0] || p.bbox.max[0] < s.bbox.min[0]) ? ok() : err('翼环脱离套管');
  }, pipeScene);
  add('NT06', 'pierces / sleeved_by 穿墙关系完整', m =>
    hasRel(m,'pierces') && hasRel(m,'sleeved_by') ? ok() : err('穿墙/套管关系缺失'), pipeScene);
  add('NT07', '节点构件带教学标记', m => {
    const bad = byType(m,'node').filter(c => !(c.attrs.teaching_only || c.attrs.teaching_assumption || c.attrs.visual_only));
    return bad.length === 0 ? ok() : err('节点缺教学标记');
  });
  add('NT08', '三类节点独立命名且可追踪', m => {
    const ids = vals(m).map(c=>c.id).join('|');
    return /NODE_WS_/.test(ids) && /NODE_JOINT_/.test(ids) && /NODE_PIPE_/.test(ids) ? ok() : err('节点类型不足');
  }, structural);
  add('NT09', '翼环止水关系不得冒充防水连续', m => {
    const misuse = m.relations.filter(r => r.kind === 'wp_continuous' &&
      (r.from === 'NODE_PIPE_RING' || r.to === 'NODE_PIPE_RING' || r.from === 'NODE_PIPE_SLEEVE'));
    return misuse.length === 0 && hasRel(m,'waterstops','NODE_PIPE_RING','NODE_PIPE_SLEEVE')
      ? ok() : err('翼环关系语义错误');
  }, pipeScene);

  /* ---------- EX 基坑/水位 ---------- */
  add('EX01', '坑底低于底板底', m => PT.bottom < B.slab_bottom ? ok() : err('坑底过高'), structural);
  add('EX02', '肥槽宽度为正且合理', m => PT.fat_slot >= 300 ? ok() : err('肥槽过小'), structural);
  add('EX03', '地下水位在土层范围内', m => {
    const z = P.soil.groundwater_z, L = P.soil.layers;
    return z <= L[0].top && z >= L[L.length-1].bottom ? ok() : err('水位越界');
  }, structural);
  add('EX04', '土层竖向连续且坑内外土体均建模', m => {
    const L = m.soil.layers;
    if (!L.every((l,i) => i===0 || Math.abs(l.top - L[i-1].bottom) < 1)) return err('土层不连续');
    const ids = [];
    for (const layer of L) ids.push(`SOIL_${layer.key}_PIT`, `SOIL_${layer.key}_OUT_W`, `SOIL_${layer.key}_OUT_E`, `SOIL_${layer.key}_OUT_S`, `SOIL_${layer.key}_OUT_N`);
    const need = required(m, ids.concat(['SOIL_EXCAVATION']), '开挖土体'); if (need.length) return need;
    const ex = has(m,'SOIL_EXCAVATION');
    return !(ex.bbox.min[0] < PT.x0-1 || ex.bbox.max[0] > PT.x1+1 || ex.bbox.min[1] < PT.y0-1 || ex.bbox.max[1] > PT.y1+1 || ex.bbox.min[2] < PT.bottom-1)
      ? ok() : err('基坑越出配置边界');
  }, structural);
  add('EX05', '水位随参数一致（含几何标高）', m => {
    if (m.groundwater.level_mm !== P.soil.groundwater_z) return err('水位参数不一致');
    const need = required(m, ['GW_PLANE'], '地下水位'); if (need.length) return need;
    const gw = has(m,'GW_PLANE');
    return gw.attrs.level_mm === P.soil.groundwater_z && Math.abs((gw.bbox.min[2]+gw.bbox.max[2])/2 - P.soil.groundwater_z) <= 1
      ? ok() : err('水位几何与参数不一致');
  }, structural);

  /* ---------- BF 回填 ---------- */
  add('BF01', '回填场景内有/无回填构件符合场景定义', m => {
    const n = byType(m,'backfill').length;
    if (m.scenario === 'BACKFILL_BEFORE') return n === 0 ? ok() : err('回填前不应有回填构件');
    return n > 0 ? ok() : err('无回填构件');
  }, backfillScene);
  add('BF02', '回填不侵入地下室内部空间', m => {
    const bf = byType(m,'backfill');
    const need = required(m, ['BACKFILL_1_W'], '回填'); if (need.length) return need;
    const ix0 = B.x0 + B.wall_t, ix1 = B.x1 - B.wall_t, iy0 = B.y0 + B.wall_t, iy1 = B.y1 - B.wall_t;
    const bad = bf.filter(c => c.bbox.min[0] < ix1 && c.bbox.max[0] > ix0 && c.bbox.min[1] < iy1 && c.bbox.max[1] > iy0);
    return bad.length ? err('回填侵入: ' + bad[0].id) : ok();
  }, hasBackfill);
  add('BF03', '回填层不超过地坪', m => {
    const bad = byType(m,'backfill').filter(c => c.bbox.max[2] > 1);
    return bad.length ? err('回填超高') : ok();
  }, hasBackfill);
  add('BF04', '顶板覆土位于顶板防水保护层之上', m => {
    const s = system(m);
    const need = required(m, ['TOP_SOIL','SLAB_ROOF',`${s}_PROT_ROOF`], '顶板覆土'); if (need.length) return need;
    const t = has(m,'TOP_SOIL'), r = has(m,'SLAB_ROOF'), prot = has(m,`${s}_PROT_ROOF`);
    return t.bbox.min[2] >= prot.bbox.max[2] - 1 && t.bbox.min[2] >= r.bbox.max[2] - 1 ? ok() : err('覆土位置错误');
  }, m => m.scenario === 'BACKFILL_AFTER' || m.scenario === 'FULL' || m.scenario === 'SECTION' || m.scenario.startsWith('WP_'));
  add('BF05', 'backfills 回填—肥槽关系', m =>
    hasRel(m,'backfills') ? ok() : err('缺回填关系'), hasBackfill);
  add('BF06', '回填层数与配置一致', m => {
    const n = new Set(byType(m,'backfill').map(c=>(/BACKFILL_(\d+)/.exec(c.id)||[])[1])).size;
    const expected = m.scenario === 'BACKFILL_DURING' ? 3 : P.backfill.layers;
    return n === expected ? ok() : err(`层数 ${n} != ${expected}`);
  }, m => backfillScene(m) && m.scenario !== 'BACKFILL_BEFORE');

  /* ---------- SG 施工阶段 ---------- */
  add('SG01', '阶段数与时轴覆盖', m =>
    P.stages.length === 10 && P.timeline[P.timeline.length-1].end === P.total_frames ? ok() : err('阶段/时轴异常'));
  add('SG02', '阶段状态不回退且顺序规范', m => {
    const canonical = ['S00','S01','S02','S03','S04','S05','S06','S07','S08','S09'];
    if (P.stages.map(s=>s.id).join(',') !== canonical.join(',')) return err('阶段顺序被篡改');
    const r = SIM.invariantCheck(); return r.ok ? ok() : err(r.errors.join(';'));
  });
  add('SG03', 'S04 不提前出现回填', m => {
    const st = SIM.stateAtProgress('S04', 1, m.scenario);
    return st.model.components.filter(c=>c.type==='backfill').every(c=>!(st.states.get(c.id)||{}).visible) ? ok() : err('回填提前');
  });
  add('SG04', 'S05 不提前出现顶板', m => {
    const st = SIM.stateAtProgress('S05', 1, m.scenario);
    const roof = st.states.get('SLAB_ROOF');
    return !roof || !roof.visible ? ok() : err('顶板提前');
  });
  add('SG05', 'S00 与 S09 可见构件数单调变化', m => {
    const a = SIM.stateAtProgress('S00',0,'FULL').summary.visible, z = SIM.stateAtProgress('S09',1,'FULL').summary.visible;
    return z > a ? ok() : err(`可见数 ${a}→${z}`);
  });
  add('SG06', '阶段内进度采样：尺寸/位置/显隐单调且确定性', m => {
    const samples = [0,0.25,0.5,0.75,1];
    const read = (stage, id, p) => (SIM.stateAtProgress(stage,p,'FULL').states.get(id) || {});
    const cases = [
      ['S00','SOIL_fill_PIT','decreasing'], ['S00','SOIL_EXCAVATION','increasing'],
      ['S02','CUSHION_BASE','increasing'], ['S03','WP_A_MEM_SLAB','increasing'],
      ['S04','SLAB_BASE','increasing'], ['S05','WALL_EXT_1','increasing'],
      ['S06','SLAB_ROOF','increasing'], ['S07','WP_A_MEM_ROOF','increasing'],
      ['S08','BACKFILL_5_W','increasing'], ['S09','TOP_SOIL','increasing']
    ];
    const problems = [];
    for (const [stage,id,dir] of cases) {
      const seq = samples.map(p => {
        const s = read(stage,id,p);
        return s && s.visible ? Number((s.scaleY == null ? 1 : s.scaleY).toFixed(6)) : 0;
      });
      const mono = dir === 'increasing'
        ? seq.every((v,i) => i===0 || v >= seq[i-1])
        : seq.every((v,i) => i===0 || v <= seq[i-1]);
      if (!mono) problems.push(`${stage}/${id}:${seq.join(',')}`);
      const again = read(stage,id,0.5);
      const first = read(stage,id,0.5);
      if (JSON.stringify(again) !== JSON.stringify(first)) problems.push(`${stage}/${id} 不确定`);
    }
    return problems.length ? err(problems.join(';')) : ok();
  });
  add('SG07', '构件顺序：防水先于回填、外墙先于顶板、覆土最后', m => {
    const at = (stage,p) => SIM.stateAtProgress(stage,p,'FULL');
    const s05 = at('S05',1), s06 = at('S06',1), s07 = at('S07',1), s08 = at('S08',1), s09 = at('S09',1);
    const vis = (st,id) => (st.states.get(id)||{}).visible === true;
    const problems = [];
    if (!vis(s05,'WALL_EXT_1') || vis(s05,'SLAB_ROOF')) problems.push('外墙/顶板顺序');
    if (!vis(s06,'SLAB_ROOF')) problems.push('顶板未形成');
    if (!vis(s07,'WP_A_MEM_ROOF') || !vis(s07,'WP_A_PROT_ROOF')) problems.push('顶板防水未完成');
    if (s07.model.components.some(c=>c.type==='backfill' && vis(s07,c.id))) problems.push('回填早于防水');
    if (!vis(s08,'BACKFILL_5_W')) problems.push('回填未完成');
    if (vis(s08,'TOP_SOIL') || !vis(s09,'TOP_SOIL')) problems.push('覆土顺序');
    return problems.length ? err(problems.join(';')) : ok();
  }, structural);
  add('SG08', '开挖前/中/后土体与基坑空间真实变化', m => {
    const a = SIM.stateAtProgress('S00',0,'FULL'), mid = SIM.stateAtProgress('S00',0.5,'FULL'), z = SIM.stateAtProgress('S00',1,'FULL');
    const pitIds = a.model.components.filter(c=>c.attrs && c.attrs.region === 'pit_removable').map(c=>c.id);
    const remain = st => pitIds.reduce((n,id)=>n+Number((st.states.get(id)||{}).scaleY||0),0);
    const r0 = remain(a), r1 = remain(mid), r2 = remain(z);
    const voidScale = st => Number((st.states.get('SOIL_EXCAVATION')||{}).scaleY||0);
    return (r0 > r1 && r1 > r2 && voidScale(a) === 0 && voidScale(mid) > 0 && voidScale(z) === 1)
      ? ok() : err(`土体残留 ${r0.toFixed(2)}→${r1.toFixed(2)}→${r2.toFixed(2)} 坑空间 ${voidScale(a)}→${voidScale(mid)}→${voidScale(z)}`);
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
      const applicable = c.applies ? !!c.applies(model) : true;
      if (!applicable) return { id: c.id, name: c.name, status: 'NOT_APPLICABLE', ok: true, errors: [] };
      let errors = [];
      try { errors = c.fn(model) || []; } catch (e) { errors = ['EXCEPTION: ' + (e && e.message || e)]; }
      const status = errors.length ? 'FAIL' : 'PASS';
      return { id: c.id, name: c.name, status, ok: status !== 'FAIL', errors };
    });
    const passed = results.filter(r => r.status === 'PASS').length;
    const failed = results.filter(r => r.status === 'FAIL').length;
    const notApplicable = results.filter(r => r.status === 'NOT_APPLICABLE').length;
    const total = passed + failed;
    return { ok: failed === 0 && total > 0, total, passed, failed,
      not_applicable: notApplicable, results,
      summary: { applicable: total, passed, not_applicable: notApplicable, failed } };
  }

  const api = { run, checks, add };
  ARCHKB.checks18 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
