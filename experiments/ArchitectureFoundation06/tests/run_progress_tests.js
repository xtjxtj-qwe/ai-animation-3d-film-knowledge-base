'use strict';
/* ARCH-18 阶段内进度采样测试：证明构件尺寸/位置/显隐随 progress 变化，
 * 顺序不倒退，确定性可重复；不依赖相机、镜头或字幕。 */
const { M, P, SIM, writeJson, writeLog } = require('./helpers.js');

const results = [];
const samples = {};
const add = (id, desc, ok, detail, evidence) => {
  results.push({ id, description: desc, ok: !!ok, detail, evidence: evidence || null });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${desc} :: ${detail}`);
};
const S = (stage, p, scenario) => SIM.stateAtProgress(stage, p, scenario || 'FULL');
const state = (stage, p, id, scenario) => {
  const st = S(stage, p, scenario);
  return st.states.get(id) || null;
};
const val = (stage, p, id, scenario) => {
  const s = state(stage, p, id, scenario);
  if (!s) return { visible: false, scaleY: 0 };
  return { visible: s.visible === true, scaleY: Number((s.scaleY == null ? 1 : s.scaleY).toFixed(4)),
    offset_mm: s.offset_mm, opacity: Number(s.opacity.toFixed(4)) };
};
const progressGrid = [0, 0.25, 0.5, 0.75, 1];
for (const stage of ['S00','S02','S03','S04','S05','S06','S07','S08','S09']) {
  samples[stage] = {};
  for (const p of progressGrid) {
    const r = S(stage, p, 'FULL');
    samples[stage][String(p)] = {
      summary: r.summary,
      pick: Object.fromEntries([
        'SOIL_fill_PIT','SOIL_EXCAVATION','CUSHION_BASE','WP_A_MEM_SLAB','WP_A_PROT_SLAB',
        'SLAB_BASE','WALL_EXT_1','SLAB_ROOF','WP_A_MEM_ROOF','WP_A_PROT_ROOF',
        'BACKFILL_1_W','BACKFILL_5_W','TOP_SOIL','GROUND_RESTORE'
      ].map(id => [id, val(stage, p, id)]))
    };
  }
}

/* 1. 确定性 */
{
  const a = JSON.stringify([...S('S05',0.5,'FULL').states.entries()]);
  const b = JSON.stringify([...S('S05',0.5,'FULL').states.entries()]);
  add('PG-01', '同一 stage+progress 重复调用状态完全一致', a === b,
    `S05@0.5 chars=${a.length} deterministic=${a === b}`);
}

/* 2. 土体开挖：坑内土体退场，坑空间形成，坑外保留 */
{
  const pitIds = M.build({ scenario: 'FULL' }).components
    .filter(c => c.attrs && c.attrs.region === 'pit_removable').map(c => c.id);
  const remain = p => pitIds.reduce((n,id) => n + val('S00',p,id).scaleY, 0);
  const seq = progressGrid.map(remain);
  const outside = val('S00',1,'SOIL_fill_OUT_W');
  const voidSeq = progressGrid.map(p => val('S00',p,'SOIL_EXCAVATION'));
  const ok = seq.every((v,i) => i===0 || v <= seq[i-1]) && seq[0] > seq[seq.length-1] &&
    outside.visible && outside.scaleY === 1 &&
    voidSeq[0].visible === false && voidSeq[4].visible === true && voidSeq[4].scaleY === 1;
  add('PG-02', 'S00 开挖前/中/后：坑内土体逐步退场、坑外土保留、基坑空间形成', ok,
    `残留=${seq.map(v=>v.toFixed(2)).join('→')} 坑空间=${voidSeq.map(v=>v.scaleY).join('→')} 坑外=${outside.visible}/${outside.scaleY}`,
    { pit_remaining: seq, void_scale: voidSeq.map(v=>v.scaleY), outside });
}

/* 3. 结构构件在阶段内真实长高 */
{
  const cases = [['S02','CUSHION_BASE'],['S04','SLAB_BASE'],['S05','WALL_EXT_1'],['S06','SLAB_ROOF']];
  const rows = cases.map(([st,id]) => ({ stage: st, id, seq: progressGrid.map(p => val(st,p,id)) }));
  const ok = rows.every(r => r.seq[0].visible === false && r.seq[4].scaleY === 1 &&
    r.seq.every((v,i) => i===0 || v.scaleY >= r.seq[i-1].scaleY) &&
    new Set(r.seq.map(v=>v.scaleY)).size >= 4);
  add('PG-03', '垫层/底板/外墙/顶板在各自阶段内按 progress 连续生长', ok,
    rows.map(r=>`${r.stage}/${r.id}:${r.seq.map(v=>v.scaleY).join(',')}`).join(' | '), rows);
}

/* 4. 防水层次顺序 */
{
  const slab = ['WP_A_MEM_SLAB','WP_A_PROT_SLAB'].map(id => ({ id, seq: progressGrid.map(p => val('S03',p,id)) }));
  const roof = ['WP_A_MEM_ROOF','WP_A_PROT_ROOF'].map(id => ({ id, seq: progressGrid.map(p => val('S07',p,id)) }));
  const wpB = ['WP_B_LEVEL_SLAB','WP_B_MEM_SLAB','WP_B_PROT_SLAB'].map(id => ({ id, seq: progressGrid.map(p => val('S03',p,id,'WP_B')) }));
  const firstVisible = row => row.seq.findIndex(v => v.visible);
  const firstFull = row => row.seq.findIndex(v => v.visible && v.scaleY >= 1);
  const ok = firstVisible(slab[0]) < firstVisible(slab[1]) &&
    firstVisible(roof[0]) < firstVisible(roof[1]) &&
    firstFull(wpB[0]) < firstFull(wpB[1]) && firstFull(wpB[1]) < firstFull(wpB[2]);
  add('PG-04', '底板防水→保护层、顶板防水→保护层、WP_B 找平→涂层→保护层顺序正确', ok,
    `slab=${slab.map(firstVisible)} roof=${roof.map(firstVisible)} wpB(full)=${wpB.map(firstFull)}`,
    { slab, roof, wpB });
}

/* 5. 回填顺序与前置条件 */
{
  const before = S('S07',1,'FULL');
  const early = before.model.components.filter(c=>c.type==='backfill')
    .some(c => (before.states.get(c.id)||{}).visible);
  const low = progressGrid.map(p => val('S08',p,'BACKFILL_1_W'));
  const high = progressGrid.map(p => val('S08',p,'BACKFILL_5_W'));
  const ok = !early && low[0].visible === false && high[0].visible === false &&
    high[3].visible === false && low[4].scaleY === 1 && high[4].scaleY === 1;
  add('PG-05', '回填不早于防水与保护层，且 S08 内下层先于上层完成', ok,
    `S07回填=${early} 下层=${low.map(v=>v.scaleY).join(',')} 上层=${high.map(v=>v.scaleY).join(',')}`,
    { early_backfill: early, low, high });
}

/* 5b. 土体退场完成后才允许回填 */
{
  const pitIds = M.build({ scenario: 'FULL' }).components
    .filter(c => c.attrs && c.attrs.region === 'pit_removable').map(c => c.id);
  const removed = pitIds.filter(id => !val('S00',1,id).visible);
  const voidFinal = val('S00',1,'SOIL_EXCAVATION');
  const wpDone = val('S07',1,'WP_A_MEM_ROOF');
  const protDone = val('S07',1,'WP_A_PROT_ROOF');
  const st7 = S('S07',1,'FULL');
  const earlyBackfill = st7.model.components.some(c => c.type === 'backfill' && (st7.states.get(c.id)||{}).visible);
  const ok = removed.length >= 3 && voidFinal.visible && voidFinal.scaleY === 1 &&
    wpDone.visible && protDone.visible && !earlyBackfill;
  add('PG-06', '回填开始前坑内土体退场、基坑空间形成且防水分层完成', ok,
    `退场=${removed.length}/${pitIds.length} 坑空间=${voidFinal.scaleY} S07顶板防水=${wpDone.visible}/${protDone.visible} S07回填=${earlyBackfill}`,
    { removed, pitIds, voidFinal, wpDone, protDone, earlyBackfill });
}

/* 6. 顶板不早于外墙、覆土最后 */
{
  const wallAtS05 = val('S05',1,'WALL_EXT_1');
  const roofAtS05 = val('S05',1,'SLAB_ROOF');
  const roofAtS06 = val('S06',1,'SLAB_ROOF');
  const topAtS08 = val('S08',1,'TOP_SOIL');
  const topAtS09 = val('S09',1,'TOP_SOIL');
  const groundSeq = progressGrid.map(p => val('S09',p,'GROUND_RESTORE'));
  const ok = wallAtS05.visible && wallAtS05.scaleY === 1 && !roofAtS05.visible &&
    roofAtS06.visible && !topAtS08.visible && topAtS09.visible &&
    groundSeq[2].visible === false && groundSeq[4].visible === true;
  add('PG-07', '外墙先于顶板、覆土与地面恢复在回填完成后按顺序出现', ok,
    `S05墙=${wallAtS05.scaleY} S05顶=${roofAtS05.visible} S06顶=${roofAtS06.scaleY} S08覆土=${topAtS08.visible} S09覆土=${topAtS09.scaleY} 地面=${groundSeq.map(v=>v.visible)}`,
    { wallAtS05, roofAtS05, roofAtS06, topAtS08, topAtS09, groundSeq });
}

const passed = results.filter(r => r.ok).length;
const payload = {
  generated_by: 'tests/run_progress_tests.js', generated_at: new Date().toISOString(),
  stage: 'ARCH-18', revision: 'ARCH-18-FIX-01',
  method: 'progress=0/0.25/0.5/0.75/1 采样真实 stateAtProgress 状态；不读取相机或字幕',
  summary: { total: results.length, passed, failed: results.length - passed, ok: passed === results.length },
  progress_grid: progressGrid, results, samples
};
writeJson('progress_state_tests.json', payload);
writeLog('progress_tests.log', `[${new Date().toISOString()}] ${passed}/${results.length} ok=${passed === results.length}`);
console.log(`SUMMARY progress tests ${passed}/${results.length}`);
if (passed !== results.length) process.exit(1);
