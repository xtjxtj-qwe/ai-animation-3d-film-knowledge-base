'use strict';
// Deterministic engineering-style SVG drawings for ARCH-17 (readable in repo and embeddable in docs).
const fs = require('node:fs');
const path = require('node:path');
const { EXP_DIR, P } = require('./helpers.js');
const OUT = path.join(EXP_DIR, 'drawings');
fs.mkdirSync(OUT, { recursive: true });

const FONT = "'Microsoft YaHei','PingFang SC','Noto Sans CJK SC',sans-serif";
const HEAD = (w, h, title, sub) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7fafc"/><stop offset="1" stop-color="#eef3f7"/></linearGradient>
  <marker id="arr" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 z" fill="#23445c"/></marker>
  <marker id="arrR" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L8,3 L0,6 z" fill="#c0392b"/></marker>
  <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#7f8c8d" stroke-width="1"/></pattern>
  <pattern id="concrete" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r="1" fill="#9aa5ad"/><path d="M6 7 l3 -3" stroke="#aab3ba" stroke-width="1"/></pattern>
</defs>
<rect width="${w}" height="${h}" fill="url(#bg)"/>
<rect x="22" y="20" width="${w - 44}" height="${h - 40}" rx="10" fill="none" stroke="#c5d1db"/>
<text x="42" y="52" font-family="${FONT}" font-size="24" font-weight="700" fill="#18303f">${title}</text>
<text x="42" y="76" font-family="${FONT}" font-size="13" fill="#5d7384">${sub}</text>
<line x1="42" y1="88" x2="${w - 42}" y2="88" stroke="#d4dee6"/>`;
const FOOT = (w, h, note) => `<text x="42" y="${h - 32}" font-family="${FONT}" font-size="12" fill="#6c7f8d">${note}</text></svg>`;
const T = (x, y, s, size = 13, fill = '#213847', anchor = 'start', weight = '400') => `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" font-weight="${weight}">${s}</text>`;
const R = (x, y, w, h, fill, stroke = '#3b5668', sw = 1.4, rx = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`;
const L = (x1, y1, x2, y2, stroke = '#3b5668', sw = 1.4, dash = '', marker = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${sw}" ${dash ? `stroke-dasharray="${dash}"` : ''} ${marker ? `marker-end="url(#${marker})"` : ''}/>`;
const DIM = (x1, y1, x2, y2, label, offset = 16) => `${L(x1, y1, x2, y2, '#c0392b', 1.1, '', 'arrR')}${T((x1 + x2) / 2, (y1 + y2) / 2 + offset, label, 11, '#a93226', 'middle')}`;
const wrapNote = (w, h, text) => FOOT(w, h, text);

/* ---------- 1. 上部结构—基础—地基关系图 ---------- */
{
  const w = 1240, h = 780, p = [HEAD(w, h, '上部结构—基础—地基：荷载传递与基本概念', 'ARCH-17-01 教学关系图 · 所有尺寸与标高为教学假设，不作为工程设计依据')];
  // left section
  const cx = 330;
  p.push('<g>');
  // sky/soil bands
  p.push(R(70, 110, 520, 560, '#ffffff', '#c5d1db', 1.2, 6));
  p.push(R(70, 458, 520, 212, '#b98d68', 'none', 0, 0, 'opacity="0.38"'));
  p.push(R(70, 514, 520, 156, '#7f8f94', 'none', 0, 0, 'opacity="0.30"'));
  p.push(L(70, 458, 590, 458, '#5d4a34', 2.2));
  p.push(T(84, 450, '室外地坪 ±0.000', 12, '#4d3f2f'));
  p.push(L(70, 500, 590, 500, '#1f8fd0', 2.2, '10 5'));
  p.push(T(456, 494, '地下水位（教学假设 -2.0m）', 11, '#146a9e'));
  // upper structure frame
  const bx = 200, by = 150, bw = 260, cols = [200, 286, 372, 458];
  for (const x of cols) p.push(R(x - 7, 150, 14, 300, '#cfd5da'));
  for (let i = 0; i < 3; i++) { const y = 190 + i * 80; p.push(R(193, y, 272, 10, '#b9c2ca')); }
  p.push(T(cx, 138, '上部结构：将使用荷载传至基础', 13, '#18303f', 'middle', '700'));
  // footing & cushion
  p.push(R(cx - 86, 410, 172, 30, 'url(#concrete)'));
  p.push(R(cx - 56, 386, 112, 24, 'url(#concrete)'));
  p.push(R(cx - 100, 440, 200, 12, '#7d7669'));
  p.push(T(cx, 462, '基础：独立基础 + 基础梁', 12, '#18303f', 'middle'));
  p.push(T(cx, 540, '地基：承受基础传来的全部荷载', 13, '#18303f', 'middle', '700'));
  p.push(T(cx, 562, '持力层（本图：中密黏土，教学假设）', 12, '#3c5060', 'middle'));
  p.push(T(cx, 584, '下卧层 / 软弱土层（需变形验算，本阶段未验证）', 11, '#526575', 'middle'));
  // load arrows
  for (const x of cols) {
    p.push(L(x, 112, x, 146, '#23445c', 2.2, '', 'arr'));
    p.push(L(x, 310, x, 382, '#23445c', 2.0, '', 'arr'));
  }
  p.push(T(160, 114, '恒载・活载・风・地震', 11, '#23445c'));
  p.push(L(cx, 450, cx, 492, '#23445c', 2.4, '', 'arr'));
  p.push(T(348, 480, '基底压力（本阶段未做承载力/沉降计算）', 11, '#23445c'));
  // right conceptual cards
  const rx = 640, rw = 545;
  const cards = [
    ['定义区分', ['地基：承受建筑物全部荷载的土层/岩层（天然或人工处理，不是建筑构件）。', '基础：建筑物最下部的扩大承重构件，属于建筑结构的一部分。', '基础埋置深度 D：室外地坪至基础底面的垂直距离；本图 D = 1.5m（教学假设）。']],
    ['基本传力路径', ['上部结构荷载 → 柱/墙 → 基础 → 垫层扩散 → 持力层 → 下卧层。', '基础通过扩大基底面积降低基底压力；这一“增大面积”不自动等于承载力满足。']],
    ['三个关键界面', ['① 柱/墙与基础：插筋/连接钢筋、支承面接触；② 基础与垫层：100mm 厚 C15 垫层示意；', '③ 垫层与持力层：接触并位于持力层顶面；基础底面与土体接触关系由埋深与开挖区决定。']],
    ['术语与边界', ['持力层：直接支承基础且受力较大的土层；软弱下卧层：位于持力层以下、承载力较低的土层。', '本阶段只验证几何与结构连接（GEOMETRY_VALIDATED / STRUCTURE_VALIDATED）；', '未做地基承载力、沉降、倾斜、抗浮、渗流或规范符合性计算。']]
  ];
  let yy = 112;
  for (const [title, lines] of cards) {
    const hh = 42 + lines.length * 22;
    p.push(R(rx, yy, rw, hh, '#ffffff', '#cfdbe4', 1.2, 8));
    p.push(R(rx, yy, 8, hh, '#2b6cb0', 'none', 0, 2));
    p.push(T(rx + 22, yy + 25, title, 14, '#18303f', 'start', '700'));
    lines.forEach((ln, i) => p.push(T(rx + 22, yy + 47 + i * 22, ln, 12, '#3f5667')));
    yy += hh + 12;
  }
  p.push('</g>');
  p.push(wrapNote(w, h, '资料线索：GB 50007-2011《建筑地基基础设计规范》5.1（基础埋置深度）；仅作概念学习，本图未逐条实现规范条文。'));
  fs.writeFileSync(path.join(OUT, 'overview_upper_foundation_soil.svg'), p.join('\n'));
}

/* ---------- 2. 基础类型对比 ---------- */
{
  const w = 1240, h = 820, p = [HEAD(w, h, '浅基础与桩基础：类型、几何与适用概念', 'ARCH-17-02 / 03 基础类型对比图 · 几何为教学示意，参数均为假设')];
  const cards = [
    ['独立基础', '柱下单独扩大，台阶式/锥形', '单柱、柱网较疏的框架', (x, y) => {
      return R(x + 55, y + 40, 150, 28, 'url(#concrete)') + R(x + 85, y + 22, 90, 18, 'url(#concrete)') + R(x + 124, y - 8, 12, 30, '#cfd5da') + R(x + 47, y + 68, 166, 10, '#7d7669') + DIM(x + 55, y + 92, x + 205, y + 92, '底宽 B（假设）', 14);
    }],
    ['墙下条形基础', '沿墙长连续布置，不是若干独立块', '承重墙、较长连续墙体', (x, y) => {
      return R(x + 25, y + 42, 210, 26, 'url(#concrete)') + R(x + 25, y + 22, 210, 16, 'url(#concrete)') + R(x + 114, y - 12, 22, 34, '#cfd5da') + R(x + 17, y + 68, 226, 10, '#7d7669') + '<text x="' + (x + 130) + '" y="' + (y + 104) + '" font-family="' + FONT + '" font-size="11" fill="#a93226" text-anchor="middle">沿墙长连续（不可中断）</text>';
    }],
    ['双柱联合基础', '一根整底板同时支承两根柱', '柱距较小、两柱单独基础冲突时', (x, y) => {
      return R(x + 36, y + 40, 190, 28, 'url(#concrete)') + R(x + 68, y + 20, 126, 20, 'url(#concrete)') + R(x + 58, y - 8, 12, 28, '#cfd5da') + R(x + 192, y - 8, 12, 28, '#cfd5da') + R(x + 28, y + 68, 206, 10, '#7d7669');
    }],
    ['筏板基础', '整片厚板，可带/不带梁，整体性高', '柱网较密、荷载大、软弱地基上需增大整体刚度', (x, y) => {
      return R(x + 24, y + 30, 212, 34, 'url(#concrete)') + R(x + 50, y - 4, 12, 34, '#cfd5da') + R(x + 114, y - 4, 12, 34, '#cfd5da') + R(x + 190, y - 4, 12, 34, '#cfd5da') + R(x + 16, y + 64, 228, 10, '#7d7669');
    }],
    ['箱形基础', '底板+顶板+外墙/内墙形成空腔', '高层建筑、需较大埋深与整体刚度', (x, y) => {
      return R(x + 36, y + 46, 188, 16, 'url(#concrete)') + R(x + 36, y + 6, 188, 14, 'url(#concrete)') + R(x + 36, y + 20, 14, 26, 'url(#concrete)') + R(x + 210, y + 20, 14, 26, 'url(#concrete)') + R(x + 125, y + 20, 12, 26, 'url(#concrete)') + R(x + 28, y + 62, 204, 10, '#7d7669') + '<rect x="' + (x + 56) + '" y="' + (y + 22) + '" width="64" height="22" fill="#eaf3fb" stroke="#8aa4bb" stroke-dasharray="4 3"/><text x="' + (x + 88) + '" y="' + (y + 37) + '" font-family="' + FONT + '" font-size="10" fill="#2b5f8a" text-anchor="middle">空腔</text>';
    }],
    ['桩基础', '承台 + 群桩，穿过软弱层进入较硬持力层', '浅层土质差、荷载大、需控制沉降时', (x, y) => {
      return R(x + 62, y + 12, 136, 22, 'url(#concrete)') + R(x + 114, y - 12, 32, 24, '#cfd5da') + [82, 112, 146, 176].map(px => R(x + px, y + 34, 12, 66, '#8c969d')).join('') + '<line x="' + (x + 26) + '" y="' + (y + 34) + '" x2="' + (x + 234) + '" y2="' + (y + 34) + '" stroke="#5d4a34" stroke-width="1" stroke-dasharray="4 3"/>' + '<line x="' + (x + 26) + '" y="' + (y + 74) + '" x2="' + (x + 234) + '" y2="' + (y + 74) + '" stroke="#1f8fd0" stroke-width="1.2" stroke-dasharray="6 4"/>' + '<text x="' + (x + 130) + '" y="' + (y + 115) + '" font-family="' + FONT + '" font-size="10" fill="#526575" text-anchor="middle">桩端进入较硬土层/岩层（长径比假设）</text>';
    }]
  ];
  let i = 0;
  for (const [name, geo, use, draw] of cards) {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 42 + col * 392, y = 116 + row * 334;
    p.push(R(x, y, 372, 310, '#ffffff', '#cfdbe4', 1.2, 8));
    p.push(R(x, y, 372, 38, '#e7f0f7', 'none', 0, 8));
    p.push(T(x + 16, y + 25, `${i + 1}. ${name}`, 16, '#18303f', 'start', '700'));
    p.push(`<g transform="translate(${x + 10},${y + 84})">${draw(24, 40)}</g>`);
    p.push(T(x + 18, y + 222, '几何：' + geo, 12, '#334d5e'));
    p.push(T(x + 18, y + 246, '概念适用：' + use, 12, '#334d5e'));
    p.push(T(x + 18, y + 270, '建模要点：真实接触/连接；不得用位置接近伪造连接', 11.5, '#7b4a12'));
    p.push(T(x + 18, y + 290, '验证：50 项结构检查对应覆盖', 11.5, '#2b6cb0'));
    i++;
  }
  p.push(wrapNote(w, h, '资料线索：GB 50007-2011 第 8 章基础形式、JGJ 94-2008 桩基础；所有尺寸、配筋与厚度为教学示意，不宣称满足规范或工程设计要求。'));
  fs.writeFileSync(path.join(OUT, 'shallow_foundation_types.svg'), p.join('\n'));
}

/* ---------- 3. 桩承台节点 ---------- */
{
  const w = 1240, h = 800, p = [HEAD(w, h, '桩承台节点：桩—承台—柱连接与构造概念', 'ARCH-17-03 / 05 示意剖面 · 构造数值为教学示意，锚固与承载力未按规范校核')];
  // soil backdrop
  p.push(R(90, 160, 600, 520, '#b98d68', 'none', 0, 0, 'opacity="0.16"'));
  const cx = 390;
  // cushion
  p.push(R(cx - 220, 420, 440, 16, '#7d7669'));
  p.push(T(cx + 230, 433, '100mm 厚混凝土垫层（示意）', 11, '#4b463e'));
  // cap
  p.push(R(cx - 190, 250, 380, 170, 'url(#concrete)'));
  p.push(T(cx, 300, '桩承台（承台厚 1000mm 假设）', 14, '#18303f', 'middle', '700'));
  // columns
  p.push(R(cx - 40, 120, 80, 130, '#cbd0d6'));
  p.push(T(cx + 54, 150, '上部柱 550×550', 12, '#334d5e'));
  // piles
  const pileX = [cx - 145, cx - 55, cx + 55, cx + 145];
  for (const x of pileX) { p.push(R(x - 24, 420, 48, 300, '#8c969d')); p.push(R(x - 24, 384, 48, 36, '#7b858d')); }
  // rebar mesh in cap
  const mesh = [];
  for (let i = 0; i < 9; i++) mesh.push(L(cx - 165, 274 + i * 16, cx + 165, 274 + i * 16, '#c0392b', 1.2));
  p.push(`<g opacity="0.85">${mesh.join('')}</g>`);
  p.push(T(cx + 180, 280, '承台底/顶钢筋网（抽样示意）', 11, '#a93226'));
  // pile dowels
  for (const x of pileX) for (const dx of [-12, 12]) p.push(L(x + dx, 400, x + dx, 320, '#d35400', 1.8));
  p.push(T(pileX[3] + 20, 360, '桩顶主筋伸入承台（锚固长度未校核）', 11, '#a9530a'));
  // annotations right side
  const rx = 730;
  const notes = [
    ['桩与承台连接', ['桩顶嵌入承台 ≥50mm（大直径桩 ≥100mm，概念线索 JGJ 94-2008）', '本模型：嵌入 100mm（示意），桩顶伸入承台内并与承台轮廓相交。', '桩顶主筋锚入承台长度示意，未按 35d 进行设计校核。']],
    ['承台几何（概念线索）', ['边桩中心至承台边缘 ≥ 桩径 d；桩外边缘至承台边缘 ≥150mm。', '承台厚度 ≥300mm；本模型 1000mm（教学假设）。', '模型：承台 3400×3400，桩径 500，4 桩，桩距 1800mm = 3.6d ≥ 3d。']],
    ['传力路径', ['柱荷载 → 承台（受弯、冲切、剪切）→ 桩顶 → 桩身侧摩阻/端承力 → 持力层。', '本阶段只验证几何连接与空间对位；未做冲切、剪切、承载力、沉降计算。']],
    ['建模常见错误', ['只在地下摆几根圆柱而不建承台、垫层、桩顶连接；', '桩顶悬空或埋入承台过深；', '桩距 <3d 导致桩间土挤出风险被忽略；', '用“位置接近”代替关系/相交检查。']]
  ];
  let yy = 112;
  for (const [t, ls] of notes) {
    const hh = 42 + ls.length * 30;
    p.push(R(rx, yy, 470, hh, '#ffffff', '#cfdbe4', 1.2, 8));
    p.push(R(rx, yy, 8, hh, '#2b6cb0', 'none', 0, 2));
    p.push(T(rx + 22, yy + 25, t, 14, '#18303f', 'start', '700'));
    ls.forEach((ln, i) => p.push(T(rx + 22, yy + 48 + i * 22, ln.length > 34 ? ln.slice(0, 34) + '…' : ln, 12, '#3f5667')));
    yy += hh + 10;
  }
  p.push(wrapNote(w, h, '资料线索：JGJ 94-2008《建筑桩基技术规范》3.3.3、4.2（概念核对）；模型为直桩几何示意，不表达成孔/沉桩工艺、扩底、接桩或完整钢筋笼。'));
  fs.writeFileSync(path.join(OUT, 'pile_cap_detail.svg'), p.join('\n'));
}

/* ---------- 4. 钢筋保护层与插筋 ---------- */
{
  const w = 1240, h = 800, p = [HEAD(w, h, '基础钢筋、保护层与柱插筋：教学示意剖面', 'ARCH-17-05 构造示意 · 直径/间距/锚固均为教学假设，不宣称满足规范或工程设计')];
  const ox = 120, oy = 190;
  // footing outline
  p.push(R(ox + 80, oy + 70, 420, 120, 'url(#concrete)'));
  p.push(R(ox + 180, oy - 10, 220, 80, 'url(#concrete)'));
  p.push(R(ox + 60, oy + 190, 460, 20, '#7d7669'));
  p.push(T(ox + 290, oy + 224, '垫层（100mm）', 12, '#4b463e', 'middle'));
  p.push(T(ox + 290, oy + 56, '独立基础台阶（底 3200 / 上 2200，假设）', 12, '#18303f', 'middle'));
  // bottom rebar grid (section: dots + lines)
  for (let i = 0; i < 7; i++) p.push(L(ox + 100, oy + 166 + i * 4, ox + 480, oy + 166 + i * 4, '#c0392b', 1.4));
  for (let i = 0; i < 6; i++) p.push(L(ox + 110 + i * 70, oy + 82, ox + 110 + i * 70, oy + 182, '#c0392b', 1.3, '4 3'));
  p.push(T(ox + 500, oy + 186, '底筋网格（抽样表示）', 11, '#a93226'));
  // top bars
  for (let i = 0; i < 5; i++) p.push(L(ox + 200, oy + 16, ox + 380, oy + 16, '#c0392b', 1.2));
  p.push(T(ox + 388, oy + 20, '顶部构造筋示意', 11, '#a93226'));
  // column and dowels
  p.push(R(ox + 245, oy - 210, 90, 260, '#cfd5da'));
  p.push(T(ox + 290, oy - 224, '柱（500×500）', 12, '#334d5e', 'middle'));
  for (const dx of [258, 286, 314, 342 - 20]) { p.push(L(ox + dx, oy - 120, ox + dx, oy + 160, '#d35400', 2.2)); p.push(L(ox + dx, oy + 160, ox + dx - 14, oy + 160, '#d35400', 2.2)); }
  p.push(T(ox + 380, oy - 60, '柱插筋：伸入基础并底部弯折（锚固示意）', 11, '#a9530a'));
  // cover annotation
  p.push(L(ox + 80, oy + 92, ox + 110, oy + 92, '#2b6cb0', 1.5, '', 'arr'));
  p.push(T(ox + 40, oy + 96, '保护层 c', 11, '#1e5b92'));
  p.push(T(ox + 40, oy + 112, '（假设 40mm）', 10.5, '#1e5b92'));
  // template/formwork sketch
  p.push(R(ox + 60, oy + 50, 24, 160, '#d98b2b', '#9a5a12', 1.2, 0, 'opacity="0.75"'));
  p.push(R(ox + 496, oy + 50, 24, 160, '#d98b2b', '#9a5a12', 1.2, 0, 'opacity="0.75"'));
  p.push(T(ox + 430, oy + 74, '模板（与混凝土面关系）', 11, '#8a4a0f'));
  // right notes
  const rx = 700, rw = 500;
  const notes = [
    ['组成清单', ['混凝土垫层 → 基础底板 → 基础梁 → 柱插筋 → 底部受力钢筋网 → 顶部构造/温度筋 → 模板 → 预埋件（概念）。']],
    ['教学假设参数（不得当成设计值）', ['保护层 40mm；名义钢筋直径 16mm；视觉加粗 60mm 只是为了在 3D 中可见；', '底/顶钢筋网格每方向 4–8 根抽样，不代表真实配筋数量与间距。', '柱插筋进入柱身 600mm（示意）；底部弯折与锚固长度未按 16G101/22G101 或 GB 50010 校核。']],
    ['空间关系检查', ['钢筋必须位于混凝土轮廓内，且与混凝土表面保持保护层余量；', '模板必须位于混凝土实体外侧（安装位置与实体不相交）；', '柱插筋必须关联上部柱，且与基础有真实几何相交。']],
    ['未验证事项', ['未做钢筋间距/根数/搭接/锚固长度计算；未做混凝土保护层耐久性、裂缝、抗冲切、抗剪承载力验证；', '不可标记为 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。']]
  ];
  let yy = 112;
  for (const [t, ls] of notes) {
    const hh = 42 + ls.length * 24;
    p.push(R(rx, yy, rw, hh, '#ffffff', '#cfdbe4', 1.2, 8));
    p.push(R(rx, yy, 8, hh, '#2b6cb0', 'none', 0, 2));
    p.push(T(rx + 22, yy + 25, t, 14, '#18303f', 'start', '700'));
    ls.forEach((ln, i) => p.push(T(rx + 22, yy + 48 + i * 24, ln.length > 42 ? ln.slice(0, 42) + '…' : ln, 11.5, '#3f5667')));
    yy += hh + 10;
  }
  p.push(wrapNote(w, h, '资料线索：16G101-3 / 22G101-3 柱纵筋在基础中构造、GB 50010 保护层概念；本图未逐条实现图集节点，不构成施工依据。'));
  fs.writeFileSync(path.join(OUT, 'rebar_cover_section.svg'), p.join('\n'));
}

/* ---------- 5. 地层、地下水位与基坑 ---------- */
{
  const w = 1240, h = 820, p = [HEAD(w, h, '地层剖面、地下水位与基坑开挖边界', 'ARCH-17-04 地质分层教学示意 · 土层颜色、厚度与地下水位 -2.0m 均为视觉/教学假设，不是勘察数据')];
  const x0 = 100, x1 = 760, yTop = 160, yBot = 740;
  const zTop = 0, zBot = -22000;
  const yOf = z => yTop + (zTop - z) / (zTop - zBot) * (yBot - yTop);
  const layers = P.soil.layers;
  const cols = ['#b98d68', '#c49a72', '#74858a', '#d8bd8b', '#9da9ac'];
  layers.forEach((L, i) => {
    const ya = yOf(L.top), yb = yOf(L.bottom);
    p.push(R(x0, ya, 660, yb - ya, cols[i], '#6d7f8a', 1));
    p.push(T(x0 + 12, ya + 22, `${L.label}`, 13, '#1d2f3a', 'start', '700'));
    p.push(T(x0 + 12, ya + 40, `${L.top} ~ ${L.bottom} mm（厚 ${(L.top - L.bottom) / 1000}m）${L.bearing ? ' · 持力层' : ''}`, 11.5, '#2e4352'));
  });
  // groundwater
  const gw = yOf(P.soil.groundwater_z);
  p.push(L(x0 - 20, gw, x1 + 20, gw, '#1f8fd0', 2.4, '10 5'));
  p.push(T(x1 - 8, gw - 8, '地下水位 -2000mm（教学假设）', 12, '#11608f', 'end', '700'));
  // pit outline
  const pit = P.soil.pit_d, px0 = x0 + (pit.x0 / P.site.x) * 660, px1 = x0 + (pit.x1 / P.site.x) * 660, pyb = yOf(pit.bottom);
  p.push(`<path d="M${px0},${yTop} L${px0 + 55},${pyb} L${px1 - 55},${pyb} L${px1},${yTop}" fill="none" stroke="#e7b416" stroke-width="3" stroke-dasharray="8 5"/>`);
  p.push(T(px0 + 46, pyb - 12, '基坑开挖边界（底 -7200mm，示意）', 12, '#8a6a05', 'start', '700'));
  // footing and piles
  const fz = -7100, fy = yOf(fz);
  p.push(R(430, fy - 16, 130, 16, 'url(#concrete)'));
  p.push(R(456, fy - 34, 78, 18, 'url(#concrete)'));
  p.push(T(565, fy - 4, '独立基础（坑底）', 11, '#18303f'));
  // pile C to right
  p.push(R(820, yTop + 20, 34, yOf(-17900) - (yTop + 20), '#8c969d'));
  p.push(R(790, yTop + 10, 94, 22, 'url(#concrete)'));
  p.push(T(840, yTop - 4, '桩基穿越 3 层进入风化岩', 11.5, '#18303f', 'middle'));
  p.push(L(884, yTop + 60, 884, yTop + 200, '#23445c', 1.5, '', 'arr'));
  // right explanatory cards
  const rx = 910, rw = 290;
  const boxes = [
    ['地表与土层', '地坪 ±0.000；上部填土 0.8m；中密黏土 2.4m（持力层）；淤泥质软土 3.8m；中密砂 6.5m（持力层）；风化岩 8.5m。'],
    ['持力层选择', '浅基础置于较浅中密黏土；桩基穿过软弱层进入中密砂与风化岩。选择依据是概念，不是本阶段计算结论。'],
    ['地下水与基坑', '水位 -2.0m 低于地坪；基坑底 -7.2m 位于水位以下，真实工程需降水/止水与支护设计——本阶段未验证。'],
    ['建模与真实性', '土层拆成坑周 4 段与坑底以下层，形成真实坑洞；所有土层 attrs.visual_only=true。颜色/厚度为示意，不是勘察数据。']
  ];
  let yy = 112;
  for (const [t, s] of boxes) {
    const lines = []; let cur = '';
    for (const ch of s) { cur += ch; if (cur.length >= 19) { lines.push(cur); cur = ''; } }
    if (cur) lines.push(cur);
    const hh = 38 + lines.length * 20;
    p.push(R(rx, yy, rw, hh, '#ffffff', '#cfdbe4', 1.2, 8));
    p.push(T(rx + 14, yy + 24, t, 13.5, '#18303f', 'start', '700'));
    lines.forEach((ln, i) => p.push(T(rx + 14, yy + 44 + i * 20, ln, 11.2, '#3f5667')));
    yy += hh + 10;
  }
  p.push(wrapNote(w, h, '资料线索：GB 50007-2011 第 5 章基础埋置深度、GB 50202-2018 验收标准；本图未使用任何真实勘察孔数据，仅用于教学空间关系。'));
  fs.writeFileSync(path.join(OUT, 'soil_strata_groundwater.svg'), p.join('\n'));
}

/* ---------- 6. 施工时间轴 ---------- */
{
  const w = 1240, h = 760, p = [HEAD(w, h, '基础施工流程与教学短片时间轴（360 帧 / 30fps / 12s）', 'ARCH-17-06 施工阶段与对象状态变化 · 工期帧数为教学编排，不代表定额工期或施工组织设计')];
  const x0 = 70, x1 = 1180, y0 = 150, laneH = 104, total = P.timeline.frames;
  const xOf = f => x0 + (f / total) * (x1 - x0);
  const palette = ['#8fa6b8', '#5b8db8', '#b98d68', '#6aa57a', '#7d7669', '#c0392b', '#d98b2b', '#8c8f95', '#7b6e9a', '#a58b62', '#2b6cb0', '#c45a3a'];
  P.timeline.chapters.forEach((ch, ci) => {
    const y = y0 + ci * laneH;
    p.push(R(x0, y, x1 - x0, laneH - 22, '#ffffff', '#cfdbe4', 1.1, 6));
    p.push(T(x0 + 6, y - 8, `${ch.id} · ${ch.label}（帧 ${ch.start}–${ch.end}，${((ch.end - ch.start) / 30).toFixed(1)}s）`, 13, '#18303f', 'start', '700'));
    if (ch.stage_frames) {
      const seq = ch.scenario === 'C' ? P.construction.stages.pile : P.construction.stages.shallow;
      ch.stage_frames.forEach(([a, b], i) => {
        const sx = xOf(ch.start + a), ex = xOf(ch.start + b);
        p.push(R(sx + 1, y + 22, Math.max(3, ex - sx - 2), 38, palette[i % palette.length], '#ffffff', 1, 3, 'opacity="0.92"'));
        const label = (P.construction.labels[seq[i]] || seq[i]);
        if (ex - sx > 34) p.push(`<text x="${(sx + ex) / 2}" y="${y + 39}" font-family="${FONT}" font-size="10" fill="#ffffff" text-anchor="middle">${label.slice(0, 4)}</text>`);
        if (ex - sx > 34) p.push(`<text x="${(sx + ex) / 2}" y="${y + 53}" font-family="${FONT}" font-size="9" fill="#eaf2f8" text-anchor="middle">${ch.start + a}-${ch.start + b}</text>`);
      });
      if (ch.super_start != null) {
        const sx = xOf(ch.start + ch.super_start), ex = xOf(ch.start + ch.super_end || ch.end);
        p.push(R(sx, y + 64, ex - sx, 10, '#2b6cb0', 'none', 0, 3));
        p.push(T(sx + 4, y + 73, '上部结构装配', 9.5, '#1e5b92'));
      }
    } else if (ch.cut_sweep) {
      p.push(R(xOf(ch.start) + 2, y + 22, x1 - xOf(ch.start) - 6, 38, '#2b6cb0', '#ffffff', 1, 3, 'opacity="0.85"'));
      p.push(T((xOf(ch.start) + x1) / 2, y + 46, '连续剖切：水平切面下扫 + 竖向切面揭示地层/基坑/基础', 12, '#ffffff', 'middle', '700'));
    } else if (ch.explode_cycle) {
      p.push(R(xOf(ch.start) + 2, y + 22, x1 - xOf(ch.start) - 6, 38, '#7b6e9a', '#ffffff', 1, 3, 'opacity="0.9"'));
      p.push(T((xOf(ch.start) + x1) / 2, y + 46, '爆炸视图循环：土层下沉 / 钢筋上移 / 基础与上部结构分离', 12, '#ffffff', 'middle', '700'));
    }
  });
  // axis
  const ay = y0 + 5 * laneH + 6;
  p.push(L(x0, ay, x1, ay, '#23445c', 1.6));
  for (let f = 0; f <= total; f += 30) {
    p.push(L(xOf(f), ay - 5, xOf(f), ay + 5, '#23445c', 1.2));
    p.push(T(xOf(f), ay + 20, `${f}f / ${(f / 30).toFixed(0)}s`, 10.5, '#4f6475', 'middle'));
  }
  p.push(wrapNote(w, h, '状态驱动来源：src/core/simulation.js（开挖收缩、钢筋揭示、模板滑入/拆除、混凝土自底部长高、回填增长、桩与上部结构落位）。镜头仅辅助解释，不代替对象变化。'));
  fs.writeFileSync(path.join(OUT, 'construction_timeline.svg'), p.join('\n'));
}

console.log('WROTE drawings:', fs.readdirSync(OUT).join(', '));