// ArchitectureFoundation02 / 楼梯几何修正前后对比图（STAGE17-FIX）。
//
// 不是渲染，而是**按模型数据投影**的立面示意：从当前模型与 Stage 17 归档版本（63421d1）
// 的 src/core/model.js 各建一次模型，把某一层第一跑的楼梯构件按 x–z 投影画成矩形。
// 这样能直接看出“每级是从楼面堆到顶部的实体块”与“踏面板/踢面板/梯段板”的差别。
//
// 输出：
//   renders/compare/stair_before.svg / stair_after.svg
//   renders/compare/stair_before_after.png（用同一个 CDP 截图管线拍 HTML）
//   validation/stair_compare.json（两版的关键尺寸与构件数）
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { EXP_DIR, REPO_ROOT, startSession, sleep } from './browser_harness.mjs';

const require = createRequire(import.meta.url);
const LEGACY_REV = '63421d1f02744f2c66014ac9196cbc464fe82f76';
const LEGACY_SRC = path.join(EXP_DIR, 'src', 'core', '_legacy_model.js');

/* 1. 取归档版本的 model.js（放到同深度目录，保证它内部的相对 require 仍然有效） */
const rel = path.relative(REPO_ROOT, path.join(EXP_DIR, 'src', 'core', 'model.js')).split(path.sep).join('/');
const legacyCode = execFileSync('git', ['show', `${LEGACY_REV}:${rel}`], { cwd: REPO_ROOT, encoding: 'utf8' });
fs.writeFileSync(LEGACY_SRC, legacyCode);

let before, after;
try {
  before = require(LEGACY_SRC).build();
  after = require(path.join(EXP_DIR, 'src', 'core', 'model.js')).build();
} finally {
  /* 2. 临时副本用完即删（不留在仓库里冒充第二份核心代码） */
  try { fs.unlinkSync(LEGACY_SRC); } catch { /* ignore */ }
}

const STOREY = 2;
const s = after.params.storeys[STOREY - 1];
const z0 = s.z0;

/* 3. 取第一跑 + 中间平台的构件（y 带取 A 跑所在的那一条） */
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
  stair_step_before: '#c47a4a',
  stair_step: '#e8b978', stair_riser: '#c98a4e', stair_waist: '#a9713c', stair_landing: '#d8a45f'
};

const X0 = after.params.stair.well.x0 - 150, X1 = after.params.core.x1 + 40;
const Z0 = z0 - 260, Z1 = z0 + 2150;
const PX = 900 / (X1 - X0), PZ = 420 / (Z1 - Z0);
const px = x => ((x - X0) * PX).toFixed(1);
const pz = z => (420 - (z - Z0) * PZ).toFixed(1);
const w = x0 => ((x0) * PX).toFixed(1);
const h = z => ((z) * PZ).toFixed(1);

function svg(parts, title, sub, legacy) {
  const rects = parts.map(c => {
    const col = legacy ? COLORS.stair_step_before : (COLORS[c.type] || '#999');
    const x = px(c.bbox.min[0]), y = pz(c.bbox.max[2]);
    const ww = w(c.bbox.max[0] - c.bbox.min[0]), hh = h(c.bbox.max[2] - c.bbox.min[2]);
    const stroke = legacy ? 'none' : 'rgba(60,35,15,.55)';
    return `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${col}" stroke="${stroke}" stroke-width="0.7"><title>${c.id} ${c.size.map(v => Math.round(v)).join('×')}</title></rect>`;
  }).join('');
  const grid = [0, 1, 2, 3, 4, 5, 6].map(i => {
    const z = z0 + i * 300;
    return `<line x1="0" y1="${pz(z)}" x2="900" y2="${pz(z)}" stroke="rgba(255,255,255,.08)" stroke-width="1"/>
      <text x="6" y="${(+pz(z) - 4).toFixed(1)}" fill="rgba(230,235,240,.55)" font-size="10">${i === 0 ? z0 : '+' + (i * 300)}</text>`;
  }).join('');
  const marks = [[0, '楼层平台 ±0', 700], [1800, '末级踏面 +1800', 470], [1950, '中间平台 +1950', 700]].map(([dz, label, lx]) => {
    const y = pz(z0 + dz);
    return `<line x1="0" y1="${y}" x2="900" y2="${y}" stroke="rgba(255,180,90,.45)" stroke-dasharray="4 3" stroke-width="1"/>
      <text x="${lx}" y="${(+y - 5).toFixed(1)}" fill="rgba(255,200,140,.85)" font-size="11">${label}（相对本层）</text>`;
  }).join('');
  return `<svg viewBox="0 0 900 470" width="900" height="470" xmlns="http://www.w3.org/2000/svg" style="background:#101820;border-radius:8px">
    <text x="10" y="18" fill="#e8eef4" font-size="15" font-weight="600">${title}</text>
    <text x="10" y="36" fill="rgba(210,220,230,.75)" font-size="11">${sub}</text>
    <g transform="translate(0,44)">${grid}${rects}${marks}</g>
  </svg>`;
}

/* 4. 关键尺寸（用于 JSON 与图注） */
const beforeStepHeights = A.filter(c => c.type === 'stair_step').map(c => c.size[2]);
const afterTread = B.filter(c => c.type === 'stair_step');
const facts = {
  generated_by: 'tests/stair_compare.mjs',
  legacy_rev: LEGACY_REV,
  storey: STOREY,
  before: {
    model_hash: before.hash,
    stair_components_in_flight: A.length,
    step_heights_mm: beforeStepHeights,
    step_volume_m3: +(A.filter(c => c.type === 'stair_step').reduce((a, c) => a + c.volume_mm3, 0) / 1e9).toFixed(3)
  },
  after: {
    model_hash: after.hash,
    stair_components_in_flight: B.length,
    tread_heights_mm: [...new Set(afterTread.map(c => c.size[2]))],
    tread_volume_m3: +(afterTread.reduce((a, c) => a + c.volume_mm3, 0) / 1e9).toFixed(3),
    by_type: B.reduce((acc, c) => { acc[c.type] = (acc[c.type] || 0) + 1; return acc; }, {})
  }
};
fs.mkdirSync(path.join(EXP_DIR, 'renders', 'compare'), { recursive: true });
fs.writeFileSync(path.join(EXP_DIR, 'validation', 'stair_compare.json'), JSON.stringify(facts, null, 2) + '\n');

const svgBefore = svg(A, `修正前 · 每级 = 楼面到该级顶部的实体块（最高 ${Math.max(...beforeStepHeights)} mm）`,
  `模型 ${before.hash}：第一跑 12 个 stair_step 构件，高度 150…1800 mm 递增，无踢面板/梯段板`, true);
const svgAfter = svg(B, '修正后 · 踏面板 60 + 踢面板 90 + 梯段板 120（每级独立）',
  `模型 ${after.hash}：每级 = 踏面 280×1200×60 + 踢面 30×1200×90 + 梯段板 250×1200×120`, false);

const html = `<!doctype html><html><head><meta charset="utf-8"><title>STAIR17-FIX</title>
<style>body{margin:0;background:#0b0f14;color:#e8eef4;font-family:"Microsoft YaHei",system-ui,sans-serif}
.wrap{padding:18px 20px}.h{font-size:20px;font-weight:700;margin:0 0 4px}.s{font-size:12px;color:#9fb0c0;margin-bottom:14px}
.pair{display:flex;gap:16px}figure{margin:0}figcaption{font-size:11px;color:#93a4b4;margin-top:6px}</style></head>
<body><div class="wrap">
<div class="h">Stage 17 STAGE17-FIX · 楼梯几何修正前后（S${STOREY} 第一跑 + 中间平台，x–z 立面投影）</div>
<div class="s">同一份模型数据投影：修正前每级是从楼层标高堆到该级顶部的实体块；修正后拆为踏面板 / 踢面板 / 梯段板，平台板厚 = 踢面高（边缘即第 13 级踢面）。</div>
<div class="pair"><figure>${svgBefore}<figcaption>before · ${before.hash} · ${A.length} 个构件</figcaption></figure>
<figure>${svgAfter}<figcaption>after · ${after.hash} · ${B.length} 个构件</figcaption></figure></div>
</div><script>window.__ready=true;</script></body></html>`;

const CMP = path.join(EXP_DIR, 'renders', 'compare');
fs.writeFileSync(path.join(CMP, 'stair_before.svg'), svgBefore);
fs.writeFileSync(path.join(CMP, 'stair_after.svg'), svgAfter);
fs.writeFileSync(path.join(CMP, 'stair_before_after.html'), html);

/* 5. 截图（复用同一 CDP 管线，viewport 加宽以并排放两张） */
const sess = await startSession({ debugPort: 9407, viewport: [1880, 648] });
try {
  await sess.navigate(sess.sceneUrl(path.relative(REPO_ROOT, path.join(CMP, 'stair_before_after.html')).split(path.sep).join('/')));
  await sess.waitReady(30000);
  await sleep(400);
  await sess.shot(path.join(CMP, 'stair_before_after.png'));
  if (sess.pageErrors.length) throw new Error('page errors: ' + sess.pageErrors.slice(0, 3).join(' | '));
} finally {
  await sess.close();
}

console.log(`STAIR-COMPARE before ${before.hash} steps=${beforeStepHeights.length} max=${Math.max(...beforeStepHeights)}mm | after ${after.hash} treads=${afterTread.length} thickness=${facts.after.tread_heights_mm.join('/')}mm`);
console.log('WROTE renders/compare/stair_before_after.png + validation/stair_compare.json');