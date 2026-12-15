// ArchitectureFoundation02 / 楼梯梯段支承结构修正前后对比图（STAGE17-FIX3）。
//
// 不是渲染，而是**按模型数据投影**的三视图：
//   平面（x–y）看踏面/梯梁的平面占位、两侧梁带与内侧拼接板；
//   侧面（x–z）看踏面标高、梯梁锯齿、段间拼接板与平台衔接；
//   三维（轴测）看锯齿形梯梁链 + 拼接板接缝处的位置关系。
//
// 对比基线：上一轮 STAGE17-FIX2 的提交（7b96c9a2，两侧锯齿形梯梁、段间仅靠端面接触）——
// 这是被复审判定“相邻段只有几何端面接触、没有明确结构连接构造”的那一版；
// 当前版本在每处接缝增加内侧拼接板（方案 B）。
//
// 输出：
//   renders/compare/{stair_plan_before,stair_plan_after,stair_elev_before,stair_elev_after,
//                    stair_iso_before,stair_iso_after}.svg
//   renders/compare/stair_before_after.png（同一 CDP 管线截图 HTML）
//   validation/stair_compare.json
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { EXP_DIR, REPO_ROOT, startSession, sleep } from './browser_harness.mjs';

const require = createRequire(import.meta.url);
const LEGACY_REV = '7b96c9a23647b5e3f5d993e678378a72dada023b';
const LEGACY_SRC = path.join(EXP_DIR, 'src', 'core', '_legacy_model.js');
const LEGACY_CFG = path.join(EXP_DIR, 'config', '_legacy_demo.js');

/* 1. 取基线版本的 model.js + config（都要取，否则旧模型会用新参数，构造对不上） */
const rel = p => path.relative(REPO_ROOT, p).split(path.sep).join('/');
const git = p => execFileSync('git', ['show', `${LEGACY_REV}:${rel(p)}`], { cwd: REPO_ROOT, encoding: 'utf8' });
const legacyCode = git(path.join(EXP_DIR, 'src', 'core', 'model.js'))
  .replace("require('../../config/demo.js')", "require('../../config/_legacy_demo.js')");
fs.writeFileSync(LEGACY_SRC, legacyCode);
fs.writeFileSync(LEGACY_CFG, git(path.join(EXP_DIR, 'config', 'demo.js')));

let before, after;
try {
  /* 两个版本都要用各自的 config：模型在加载期读取 ARCHKB.demoParams 作为默认参数，
     所以每次加载前必须清掉上一版留下的缓存，否则旧配置会串到新模型上。 */
  globalThis.ARCHKB = globalThis.ARCHKB || {};
  delete globalThis.ARCHKB.demoParams;
  before = require(LEGACY_SRC).build();
  delete globalThis.ARCHKB.demoParams;
  const curPath = path.join(EXP_DIR, 'src', 'core', 'model.js');
  delete require.cache[require.resolve(curPath)];
  after = require(curPath).build();
} finally {
  try { fs.unlinkSync(LEGACY_SRC); } catch { /* ignore */ }
  try { fs.unlinkSync(LEGACY_CFG); } catch { /* ignore */ }
}

const STOREY = 2;
const s = after.params.storeys[STOREY - 1];
const z0 = s.z0;

/* 2. 取第一跑 + 中间平台的楼梯构件（y 带 = A 跑所在的那一条） */
function partsOf(model) {
  const ay0 = model.params.stair.well.y0, ay1 = ay0 + model.params.stair.flight_width;
  return model.components.filter(c => {
    if (String(c.type).indexOf('stair_') !== 0) return false;
    if (c.level !== s.level_below) return false;
    return c.bbox.min[1] >= ay0 - 1 && c.bbox.max[1] <= ay1 + 1;
  }).concat([model.byId.get(`STAIR-${STOREY}-MID`)].filter(Boolean));
}

const A = partsOf(before), B = partsOf(after);

const COLORS = {
  legacy_step: '#c47a4a',
  stair_step: '#e8b978', stair_riser: '#c98a4e', stair_stringer: '#7d5a35',
  stair_stringer_splice: '#3f7f8f', stair_waist: '#8d5a2e', stair_landing: '#d8a45f'
};
const colorOf = (c, legacy) => (legacy ? (COLORS[c.type] || COLORS.legacy_step) : (COLORS[c.type] || '#999'));

/* ---------- 平面投影（x–y） ---------- */
const pX0 = after.params.stair.well.x0 - 400, pX1 = after.params.core.x1 + 200;
const pY0 = after.params.stair.well.y0 - 400, pY1 = after.params.stair.well.y1 + 400;
const PW = 900, PH = 400;
const pS = Math.min((PW - 60) / (pX1 - pX0), (PH - 60) / (pY1 - pY0));
const mx = x => (30 + (x - pX0) * pS).toFixed(1);
const my = y => (30 + (pY1 - y) * pS).toFixed(1);   // y 向上

function svgPlan(parts, title, sub, legacy) {
  const rects = parts.filter(c => c.type !== 'stair_riser').map(c => {
    const x = mx(c.bbox.min[0]), y = my(c.bbox.max[1]);
    const ww = ((c.bbox.max[0] - c.bbox.min[0]) * pS).toFixed(1);
    const hh = ((c.bbox.max[1] - c.bbox.min[1]) * pS).toFixed(1);
    const op = (c.type === 'stair_stringer' || c.type === 'stair_waist') ? 1 : 0.55;
    /* 拼接板在平面只占 12 mm 宽（≈1.4 px），加描边让"接缝处有一块板"可见，尺寸仍按真实值标注 */
    const stroke = c.type === 'stair_stringer_splice' ? '#8fe3f0' : 'rgba(30,20,10,.45)';
    const sw2 = c.type === 'stair_stringer_splice' ? 1.6 : 0.6;
    return `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${colorOf(c, legacy)}" fill-opacity="${op}" stroke="${stroke}" stroke-width="${sw2}"><title>${c.id} ${c.size.map(v => Math.round(v)).join('×')}</title></rect>`;
  }).join('');
  return `<svg viewBox="0 0 ${PW} ${PH}" width="${PW}" height="${PH}" xmlns="http://www.w3.org/2000/svg" style="background:#101820;border-radius:8px">
    <text x="10" y="18" fill="#e8eef4" font-size="15" font-weight="600">${title}</text>
    <text x="10" y="34" fill="rgba(210,220,230,.75)" font-size="11">${sub}</text>
    <g transform="translate(0,28)">${rects}
      <text x="${mx(after.params.stair.well.x0)}" y="${my(after.params.stair.well.y0) - 6}" fill="rgba(200,215,230,.6)" font-size="10">A 跑（+x 上行）</text>
    </g></svg>`;
}

/* ---------- 侧面投影（x–z） ---------- */
const X0 = after.params.stair.well.x0 - 150, X1 = after.params.core.x1 + 40;
const Z0 = z0 - 260, Z1 = z0 + 2150;
const EW = 900, EH = 420;
const PX = EW / (X1 - X0), PZ = EH / (Z1 - Z0);
const px = x => ((x - X0) * PX).toFixed(1);
const pz = z => (EH - (z - Z0) * PZ).toFixed(1);
const w = v => (v * PX).toFixed(1);
const h = v => (v * PZ).toFixed(1);

function svgElev(parts, title, sub, legacy) {
  const rects = parts.map(c => {
    const x = px(c.bbox.min[0]), y = pz(c.bbox.max[2]);
    const ww = w(c.bbox.max[0] - c.bbox.min[0]), hh = h(c.bbox.max[2] - c.bbox.min[2]);
    const stroke = legacy ? 'none' : 'rgba(60,35,15,.55)';
    return `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${colorOf(c, legacy)}" stroke="${stroke}" stroke-width="0.7"><title>${c.id} ${c.size.map(v => Math.round(v)).join('×')}</title></rect>`;
  }).join('');
  const grid = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const z = z0 + i * 300;
    return `<line x1="0" y1="${pz(z)}" x2="${EW}" y2="${pz(z)}" stroke="rgba(255,255,255,.08)" stroke-width="1"/>
      <text x="6" y="${(+pz(z) - 4).toFixed(1)}" fill="rgba(230,235,240,.55)" font-size="10">${i === 0 ? z0 : '+' + (i * 300)}</text>`;
  }).join('');
  const marks = [[0, '楼层平台 ±0', 640], [1800, '末级踏面 +1800', 430], [1950, '中间平台 +1950', 640]].map(([dz, label, lx]) => {
    const y = pz(z0 + dz);
    return `<line x1="0" y1="${y}" x2="${EW}" y2="${y}" stroke="rgba(255,180,90,.45)" stroke-dasharray="4 3" stroke-width="1"/>
      <text x="${lx}" y="${(+y - 5).toFixed(1)}" fill="rgba(255,200,140,.85)" font-size="11">${label}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${EW} ${EH + 2}" width="${EW}" height="${EH + 2}" xmlns="http://www.w3.org/2000/svg" style="background:#101820;border-radius:8px">
    <text x="10" y="18" fill="#e8eef4" font-size="15" font-weight="600">${title}</text>
    <text x="10" y="34" fill="rgba(210,220,230,.75)" font-size="11">${sub}</text>
    <g transform="translate(0,22)">${grid}${rects}${marks}</g></svg>`;
}

/* ---------- 轴测投影（三维） ---------- */
const IW = 900, IH = 520;
function isoPoints(parts) {
  const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  const raw = (x, y, z) => [(x - y) * C30, (x + y) * S30 - z];
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const c of parts) {
    for (const xx of [c.bbox.min[0], c.bbox.max[0]]) for (const yy of [c.bbox.min[1], c.bbox.max[1]]) for (const zz of [c.bbox.min[2], c.bbox.max[2]]) {
      const [u, v] = raw(xx, yy, zz);
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
  }
  const K = Math.min((IW - 80) / (maxU - minU), (IH - 80) / (maxV - minV));
  const su = u => 40 + (u - minU) * K;
  const sv = v => 50 + (v - minV) * K;
  return (x, y, z) => { const [u, v] = raw(x, y, z); return [su(u), sv(v)]; };
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

function svgIso(parts, title, sub, legacy) {
  const P = isoPoints(parts);
  const order = parts.slice().sort((a, b) => (a.center[0] + a.center[1] + a.center[2]) - (b.center[0] + b.center[1] + b.center[2]));
  const polys = [];
  for (const c of order) {
    const [x0, x1] = [c.bbox.min[0], c.bbox.max[0]];
    const [y0, y1] = [c.bbox.min[1], c.bbox.max[1]];
    const [z0c, z1c] = [c.bbox.min[2], c.bbox.max[2]];
    const base = colorOf(c, legacy);
    const face = (pts, fill) => polys.push(`<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" stroke="rgba(20,14,8,.5)" stroke-width="0.5"/>`);
    // 顶面
    face([P(x0, y0, z1c), P(x1, y0, z1c), P(x1, y1, z1c), P(x0, y1, z1c)], shade(base, 1.12));
    // +x 面（朝向观者右侧）
    face([P(x1, y0, z0c), P(x1, y1, z0c), P(x1, y1, z1c), P(x1, y0, z1c)], shade(base, 0.72));
    // +y 面
    face([P(x0, y1, z0c), P(x1, y1, z0c), P(x1, y1, z1c), P(x0, y1, z1c)], shade(base, 0.9));
  }
  return `<svg viewBox="0 0 ${IW} ${IH}" width="${IW}" height="${IH}" xmlns="http://www.w3.org/2000/svg" style="background:#101820;border-radius:8px">
    <text x="10" y="18" fill="#e8eef4" font-size="15" font-weight="600">${title}</text>
    <text x="10" y="34" fill="rgba(210,220,230,.75)" font-size="11">${sub}</text>
    <g>${polys.join('')}</g></svg>`;
}

/* ---------- 关键尺寸 ---------- */
const beforeTypes = A.reduce((acc, c) => { acc[c.type] = (acc[c.type] || 0) + 1; return acc; }, {});
const afterTypes = B.reduce((acc, c) => { acc[c.type] = (acc[c.type] || 0) + 1; return acc; }, {});
const beforeStepHeights = A.filter(c => c.type === 'stair_step').map(c => c.size[2]);
const afterTread = B.filter(c => c.type === 'stair_step');
const afterStringer = B.filter(c => c.type === 'stair_stringer');
const beforeSplice = A.filter(c => c.type === 'stair_stringer_splice');
const afterSplice = B.filter(c => c.type === 'stair_stringer_splice');

const facts = {
  generated_by: 'tests/stair_compare.mjs',
  legacy_rev: LEGACY_REV,
  legacy_note: '上一轮 STAGE17-FIX2：两侧锯齿形梯梁，12 段各自独立，段间只有几何端面接触，模型中没有连接构件',
  storey: STOREY,
  views: ['plan x–y', 'elevation x–z', 'axonometrie xyz'],
  before: {
    model_hash: before.hash,
    stair_components_in_flight: A.length,
    by_type: beforeTypes,
    step_heights_mm: beforeStepHeights,
    splice_components: beforeSplice.length,
    waist_thickness_mm: +[...new Set(A.filter(c => c.type === 'stair_waist').map(c => c.size[2]))].join('/'),
    support_chain: '锯齿梁链：段间仅靠竖直接缝的几何端面接触（150×150），连接只体现在关系表标签里，模型中没有连接构造',
    step_volume_m3: +(A.filter(c => c.type === 'stair_step').reduce((a, c) => a + c.volume_mm3, 0) / 1e9).toFixed(3)
  },
  after: {
    model_hash: after.hash,
    stair_components_in_flight: B.length,
    by_type: afterTypes,
    tread_heights_mm: [...new Set(afterTread.map(c => c.size[2]))],
    stringer_sections_mm: [...new Set(afterStringer.map(c => `${c.size[1]}×${c.size[2]}`))],
    stringer_segments_per_side: afterStringer.length / 2,
    stringer_joint_overlap_mm: afterStringer.length ? afterStringer[0].size[2] - after.params.stair.riser : null,
    splice_components: afterSplice.length,
    splice_size_mm: afterSplice.length ? afterSplice[0].size.map(v => Math.round(v)) : null,
    splice_cover_mm: afterSplice.length ? afterSplice[0].size[0] / 2 : null,
    splice_note: '每处接缝一块内侧拼接板（贴梁内侧腹板面，零体积面接触），单侧跨接 100 mm、竖向覆盖 150 mm',
    support_chain: '两侧锯齿形梯梁 12 段 + 11 处内侧拼接板/侧：段间由真实存在的板件跨接，路径首尾抵平台（教学级连接，非工程节点）',
    tread_volume_m3: +(afterTread.reduce((a, c) => a + c.volume_mm3, 0) / 1e9).toFixed(3)
  }
};
fs.mkdirSync(path.join(EXP_DIR, 'renders', 'compare'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stair_compare.json'), JSON.stringify(facts, null, 2) + '\n');

/* ---------- 六个视图 ---------- */
const views = {
  before_plan: svgPlan(A, '修正前 · 平面（x–y）', `模型 ${before.hash}：两侧 150 宽梯梁带贯通，但接缝处没有任何连接板件（只有段端面）`, true),
  after_plan: svgPlan(B, '修正后 · 平面（x–y）', `模型 ${after.hash}：每处接缝多出内侧拼接板（青色细条，200 长 × 12 厚），跨接相邻两段`, false),
  before_elev: svgElev(A, '修正前 · 侧面（x–z）锯齿梁链（段间无连接件）', `模型 ${before.hash}：梁顶=踏面底，段与段只在竖直接缝处贴面（150×150），模型里没有跨接构件`, true),
  after_elev: svgElev(B, '修正后 · 侧面（x–z）锯齿梁链 + 内侧拼接板', `模型 ${after.hash}：接缝两侧各 100 mm 由拼接板（青色）跨接，竖向覆盖 150 mm 重叠区`, false),
  before_iso: svgIso(A, '修正前 · 三维轴测', `模型 ${before.hash}：梁链连续但接缝只有端面接触，连接构造成分仅存在于关系表`, true),
  after_iso: svgIso(B, '修正后 · 三维轴测', `模型 ${after.hash}：接缝处出现真实板件（青色），与两侧梁段腹板面接触`, false)
};

const CMP = path.join(EXP_DIR, 'renders', 'compare');

/* ---------- 接缝局部三维（去掉踏面/踢面，露出接缝区） ---------- */
/* 整跑轴测里拼接板几乎被踏面与梁体盖住（它本来就在梁内侧腹板面上），
   所以补一张只留梯梁与连接件的局部三维：看"接缝两端到底有没有东西跨过去"。 */
const tX0 = after.params.stair.flights.x0 + 3 * after.params.stair.tread - 260;
const tX1 = after.params.stair.flights.x0 + 6 * after.params.stair.tread + 260;
const jointSubset = model => model.components.filter(c =>
  (c.type === 'stair_stringer' || c.type === 'stair_stringer_splice') &&
  c.level === s.level_below && c.bbox.min[1] >= after.params.stair.well.y0 - 1 &&
  c.bbox.max[1] <= after.params.stair.well.y0 + after.params.stair.flight_width + 1 &&
  c.bbox.min[0] >= tX0 - 1 && c.bbox.max[0] <= tX1 + 1);

const jA = jointSubset(before), jB = jointSubset(after);
views.before_joint = svgIso(jA, '修正前 · 接缝局部三维（仅两侧梯梁段）',
  `模型 ${before.hash}：梁段端面相接，接缝里没有任何跨接件`, true);
views.after_joint = svgIso(jB, '修正后 · 接缝局部三维（梯梁段 + 拼接板）',
  `模型 ${after.hash}：每处接缝一块青色拼接板跨接两侧梁段（贴内侧腹板面）`, false);

for (const [k, v] of Object.entries(views)) fs.writeFileSync(path.join(CMP, `stair_${k}.svg`), v);

const html = `<!doctype html><html><head><meta charset="utf-8"><title>STAIR17-FIX3</title>
<style>body{margin:0;background:#0b0f14;color:#e8eef4;font-family:"Microsoft YaHei",system-ui,sans-serif}
.wrap{padding:16px 18px 28px}.h{font-size:20px;font-weight:700;margin:0 0 4px}.s{font-size:12px;color:#9fb0c0;margin-bottom:12px}
.row{display:flex;gap:14px;margin-bottom:12px}figure{margin:0}figcaption{font-size:11px;color:#93a4b4;margin-top:4px}
.k{display:flex;gap:22px;font-size:12px;color:#c8d4e0;margin:2px 0 12px}
.k b{color:#ffcf8a}</style></head>
<body><div class="wrap">
<div class="h">Stage 17 STAGE17-FIX3 · 梯梁段间连接构造（S${STOREY} 第一跑 + 中间平台）</div>
<div class="s">三次投影取自同一份模型数据：平面看接缝处是否出现跨接板件、侧面看拼接板覆盖范围、轴测看板与两侧梁段的接触位置。修正前 = 分段锯齿梁、段间仅端面接触（${before.hash}），修正后 = 分段锯齿梁 + 内侧拼接板（${after.hash}）。</div>
<div class="k"><span>修正前拼接板：<b>${beforeSplice.length} 块/跑</b></span>
<span>修正后拼接板：<b>${afterSplice.length} 块/跑（两侧 × 11 处接缝）</b></span>
<span>单侧跨接：<b>${facts.after.splice_cover_mm} mm</b></span>
<span>竖向覆盖：<b>${facts.after.stringer_joint_overlap_mm} mm</b></span>
<span>构件数：<b>${A.length} → ${B.length}</b></span></div>
<div class="row"><figure>${views.before_plan}<figcaption>before · 平面</figcaption></figure><figure>${views.after_plan}<figcaption>after · 平面</figcaption></figure></div>
<div class="row"><figure>${views.before_elev}<figcaption>before · 侧面</figcaption></figure><figure>${views.after_elev}<figcaption>after · 侧面</figcaption></figure></div>
<div class="row"><figure>${views.before_iso}<figcaption>before · 三维轴测（整跑）</figcaption></figure><figure>${views.after_iso}<figcaption>after · 三维轴测（整跑）</figcaption></figure></div>
<div class="row"><figure>${views.before_joint}<figcaption>before · 接缝局部三维</figcaption></figure><figure>${views.after_joint}<figcaption>after · 接缝局部三维</figcaption></figure></div>
</div><script>window.__ready=true;</script></body></html>`;
fs.writeFileSync(path.join(CMP, 'stair_before_after.html'), html);

/* ---------- 截图 ---------- */
const sess = await startSession({ debugPort: 9407, viewport: [1860, 2060] });
try {
  await sess.navigate(sess.sceneUrl(path.relative(REPO_ROOT, path.join(CMP, 'stair_before_after.html')).split(path.sep).join('/')));
  await sess.waitReady(30000);
  await sleep(400);
  await sess.shot(path.join(CMP, 'stair_before_after.png'));
  if (sess.pageErrors.length) throw new Error('page errors: ' + sess.pageErrors.slice(0, 3).join(' | '));
} finally {
  await sess.close();
}

console.log(`STAIR-COMPARE before ${before.hash} splice=${beforeSplice.length} | after ${after.hash} splice=${afterSplice.length} sections=${facts.after.stringer_sections_mm.join(',')}`);
console.log('WROTE renders/compare/stair_{plan,elev,iso}_{before,after}.svg + stair_before_after.png + validation/stair_compare.json');