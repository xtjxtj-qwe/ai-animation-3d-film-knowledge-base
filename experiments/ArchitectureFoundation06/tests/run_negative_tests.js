'use strict';
/* ARCH-18 负向测试：真实变异模型/参数，并断言目标分组的检查由通过变为失败。
 * 判定方式：先取基线检查结果，再变异后重跑；只有目标组中出现 ok:true -> ok:false
 * 的检查才算“被检出”。不写死 PASS，不伪造通过结果。
 */
const {
  P, M, groupOf, runResult,
  cloneModel, hashModel, mutate, shift, removeRel, addRel,
  writeJson, writeLog
} = require('./helpers.js');

const cases = [];
// add(id, scenario, groups, desc, make)：make() 返回已变异且重算哈希的模型
const add = (id, scenario, groups, desc, make) => cases.push({ id, scenario, groups, desc, make });

const plain = (scenario, fn) => () => mutate(M.build.bind(null), scenario, fn);

/* 配置变异：先记录原值，构建后恢复；返回模型带 _restore。 */
function withConfig(scenario, setup, fn) {
  const restore = setup(P);
  try {
    const m = M.build({ scenario });
    const c = cloneModel(m);
    if (fn) fn(c, P);
    const out = hashModel(c);
    out._restore = restore;
    return out;
  } catch (e) {
    restore();
    throw e;
  }
}

/* 1. 防水层缺失 */
add('NEG-01', 'FULL', ['WP'], '删除底板与外墙全部 WP_A 防水层构件', plain('FULL', m => {
  m.components = m.components.filter(c => !(c.group === 'waterproof' && c.system === 'wp_A' &&
    (c.type === 'wp_membrane' || c.type === 'wp_coating')));
  m.byId = new Map(m.components.map(c => [c.id, c]));
}));

/* 2. 防水层顺序错误：保护层与防水层层次颠倒 */
add('NEG-02', 'WP_A', ['WP'], '底板防水层与保护层 layer_index 颠倒', plain('WP_A', m => {
  const mem = m.byId.get('WP_A_MEM_SLAB'), prot = m.byId.get('WP_A_PROT_SLAB');
  if (mem && prot) { const t = mem.attrs.layer_index; mem.attrs.layer_index = prot.attrs.layer_index; prot.attrs.layer_index = t; }
}));

/* 3. 防水层不连续 */
add('NEG-03', 'FULL', ['WP'], '删除全部 wp_continuous 连续性关系', plain('FULL', m => {
  removeRel(m, 'wp_continuous');
}));

/* 4. 外墙与底板错位 */
add('NEG-04', 'FULL', ['ST'], '外墙 WALL_EXT_1 水平错位 600mm', plain('FULL', m => {
  shift(m.byId.get('WALL_EXT_1'), 600, 0, 0);
}));

/* 5. 回填土进入地下室内部 */
add('NEG-05', 'BACKFILL_DURING', ['BF'], '西侧回填层整体平移进入地下室内部', plain('BACKFILL_DURING', m => {
  const bf = m.byId.get('BACKFILL_1_W');
  if (bf) shift(bf, (bf.bbox.max[0] - bf.bbox.min[0]) + 1200, 0, 0);
}));

/* 6. 穿墙管道与套管错位 */
add('NEG-06', 'NODE_PIPE', ['NT'], '穿墙管道偏离套管中心 800mm', plain('NODE_PIPE', m => {
  shift(m.byId.get('NODE_PIPE_BODY'), 800, 0, 0);
}));

/* 7. 施工阶段顺序错误 */
add('NEG-07', 'FULL', ['SG', 'OV'], '配置中 S07 与 S08 施工阶段互换（倒序）', () => withConfig('FULL', p => {
  const orig = p.stages.slice();
  const i = p.stages.findIndex(s => s.id === 'S07');
  const j = p.stages.findIndex(s => s.id === 'S08');
  if (i >= 0 && j >= 0) { const t = p.stages[i]; p.stages[i] = p.stages[j]; p.stages[j] = t; }
  return () => { p.stages = orig; };
}));

/* 8. 参数异常导致几何失效 */
add('NEG-08', 'FULL', ['ST', 'OV'], '配置底板底高于底板顶（负厚度几何失效）', () => withConfig('FULL', p => {
  const orig = p.basement.slab_bottom;
  p.basement.slab_bottom = p.basement.slab_top + 50;
  return () => { p.basement.slab_bottom = orig; };
}));

/* 9. 外墙与顶板错位 */
add('NEG-09', 'FULL', ['ST'], '顶板 SLAB_ROOF 水平错位 500mm', plain('FULL', m => {
  shift(m.byId.get('SLAB_ROOF'), 500, 0, 0);
}));

/* 10. 地下水位与参数不一致 */
add('NEG-10', 'FULL', ['EX'], '地下水位标高被篡改且水位面几何未同步', plain('FULL', m => {
  const gw = m.byId.get('GW_PLANE');
  if (gw) { gw.attrs.level_mm = -5000; shift(gw, 0, 0, -3000); }
}));

/* 11. 基坑与地下室位置关系错误 */
add('NEG-11', 'FULL', ['EX'], '基坑开挖对象移出配置边界', plain('FULL', m => {
  shift(m.byId.get('SOIL_EXCAVATION'), -5000, -4000, 0);
}));

/* 12. 回填土与肥槽关系缺失 */
add('NEG-12', 'BACKFILL_AFTER', ['BF'], '删除全部 backfills 回填—肥槽关系', plain('BACKFILL_AFTER', m => {
  removeRel(m, 'backfills');
}));

/* 13. 止水翼环与套管错位 */
add('NEG-13', 'NODE_PIPE', ['NT'], '止水翼环偏离套管 600mm', plain('NODE_PIPE', m => {
  shift(m.byId.get('NODE_PIPE_RING'), 600, 0, 0);
}));

/* 14. 防水保护层关系缺失 */
add('NEG-14', 'WP_B', ['WP'], '删除全部 wp_protected_by 保护层关系', plain('WP_B', m => {
  removeRel(m, 'wp_protected_by');
}));

/* 15. 顶板防水层整体缺失 */
add('NEG-15', 'FULL', ['WP'], '删除顶板防水层与顶板保护层', plain('FULL', m => {
  m.components = m.components.filter(c => c.id !== 'WP_A_MEM_ROOF' && c.id !== 'WP_A_PROT_ROOF');
  m.byId = new Map(m.components.map(c => [c.id, c]));
}));

/* 16. 顶板保护层单独缺失 */
add('NEG-16', 'WP_A', ['WP'], '仅删除顶板防水保护层，保留防水层', plain('WP_A', m => {
  m.components = m.components.filter(c => c.id !== 'WP_A_PROT_ROOF');
  m.byId = new Map(m.components.map(c => [c.id, c]));
}));

/* 17. 管根附加防水/收头缺失 */
add('NEG-17', 'NODE_PIPE', ['WP', 'NT'], '删除四个管根附加防水与收头构件', plain('NODE_PIPE', m => {
  m.components = m.components.filter(c => !/^NODE_PIPE_WP_ROOT_/.test(c.id));
  m.byId = new Map(m.components.map(c => [c.id, c]));
}));

/* 18. 用翼环冒充防水连续 */
add('NEG-18', 'NODE_PIPE', ['WP', 'NT'], '删除管根 wp_continuous 并伪造翼环—套管防水连续关系', plain('NODE_PIPE', m => {
  removeRel(m, 'wp_continuous');
  addRel(m, 'R_FAKE_RING_WP', 'wp_continuous', 'NODE_PIPE_RING', 'NODE_PIPE_SLEEVE', '错误：翼环止水不等于防水连续');
}));

/* 19. WP_B 墙面找平层不完整 */
add('NEG-19', 'WP_B', ['WP'], '将 WP_B 西墙找平层缩短为局部块', plain('WP_B', m => {
  const level = m.byId.get('WP_B_LEVEL_WALL_3');
  if (level) level.bbox.max[2] = P.waterproof.wall_bottom + 500;
}));

/* 20. 坑内可开挖土体缺失 */
add('NEG-20', 'FULL', ['EX'], '删除 SOIL_fill_PIT 坑内土体构件', plain('FULL', m => {
  m.components = m.components.filter(c => c.id !== 'SOIL_fill_PIT');
  m.byId = new Map(m.components.map(c => [c.id, c]));
}));

const baseCache = {};
function base(scenario) {
  if (!baseCache[scenario]) baseCache[scenario] = runResult(M.build({ scenario }));
  return baseCache[scenario];
}

const results = [];
for (const c of cases) {
  let mut = null;
  try {
    const b = base(c.scenario);
    const baselineTargetFailures = b.results
      .filter(x => c.groups.includes(groupOf(x.id)) && (x.status || (x.ok === true ? 'PASS' : 'FAIL')) === 'FAIL')
      .map(x => x.id);
    mut = c.make();
    const after = runResult(mut);
    const flipped = b.results
      .filter(x => (x.status || (x.ok === true ? 'PASS' : 'FAIL')) === 'PASS')
      .map(x => ({ id: x.id, group: groupOf(x.id) }))
      .filter(x => {
        const now = after.results.find(y => y.id === x.id);
        return now && (now.status || (now.ok === true ? 'PASS' : 'FAIL')) === 'FAIL';
      })
      .map(x => x.id);
    const targetFlipped = flipped.filter(id => c.groups.includes(groupOf(id)));
    const detected = targetFlipped.length > 0;
    const pass = detected && baselineTargetFailures.length === 0;
    const reason = baselineTargetFailures.length
      ? '基线目标组已存在失败，无法判定变异是否被检出'
      : detected ? '' : '变异后目标检查组未出现新增失败';
    results.push({
      id: c.id, scenario: c.scenario, target_groups: c.groups, description: c.desc,
      pass, detected, flipped_checks: flipped, target_flipped_checks: targetFlipped,
      baseline_target_failures: baselineTargetFailures,
      errors: reason ? [reason] : [],
      detail: `base ${b.passed}/${b.total} -> mutated ${after.passed}/${after.total}`,
      mutated_hash: mut.hash, mutated_hash_full: mut.hashFull
    });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${c.id} [${c.groups.join('/')}] ${c.desc} :: ${reason || targetFlipped.join(',')}`);
  } catch (err) {
    results.push({
      id: c.id, scenario: c.scenario, target_groups: c.groups, description: c.desc,
      pass: false, detected: false, flipped_checks: [], target_flipped_checks: [],
      baseline_target_failures: [], errors: ['执行异常: ' + (err && err.message || err)], detail: ''
    });
    console.log(`FAIL ${c.id} 执行异常 :: ${err && err.message || err}`);
  } finally {
    if (mut && typeof mut._restore === 'function') {
      try { mut._restore(); } catch (_) { /* 恢复失败由后续检查暴露 */ }
    }
  }
}

const passed = results.filter(r => r.pass).length;
const payload = {
  generated_by: 'tests/run_negative_tests.js',
  generated_at: new Date().toISOString(),
  stage: 'ARCH-18',
  method: '基线检查 -> 真实变异 -> 重跑检查 -> 断言目标分组出现新增失败',
  summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  group_counts: results.reduce((a, r) => {
    for (const g of r.target_groups) a[g] = (a[g] || 0) + 1;
    return a;
  }, {}),
  results
};
writeJson('negative_test_results.json', payload);
writeLog('negative_tests.log', `[${new Date().toISOString()}] ${passed}/${results.length} ok=${passed === results.length}`);
console.log(`SUMMARY negative tests ${passed}/${results.length}`);
if (passed !== results.length) process.exit(1);
