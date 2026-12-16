import React from 'react';
import { registerRoot, Composition, useCurrentFrame, AbsoluteFill } from 'remotion';
declare const require: any;
const Model = require('../core/model19.js');
const Sim = require('../core/simulation19.js');

const FPS = 30, FRAMES = 360;
const CHAPTERS = [
  { id: 'A', label: 'A 普通梁板式楼盖', sub: '柱 → 边梁/主梁 → 次梁 → 楼板 → 面层', color: '#d18a2e' },
  { id: 'C', label: 'C 肋梁 / 井字梁 / 密肋楼盖', sub: '柱 → 边界梁 → 肋梁 → 面板', color: '#d99a45' },
  { id: 'E', label: 'E 压型钢板组合楼板', sub: '钢柱 → 钢梁 → 压型钢板与肋 → 栓钉 → 混凝土叠合层', color: '#2f6ea8' }
];
const COLORS: Record<string, string> = { column: '#7d8a99', main_beam: '#d18a2e', secondary_beam: '#e3ac4a', edge_beam: '#b36b2d', slab: '#b8c7d6', screed: '#d9d0b8', rib: '#d99a45', steel_column: '#3c5a7a', steel_beam: '#2f6ea8', steel_deck: '#6f90aa', deck_rib: '#86a7bf', shear_stud: '#e0503c', concrete_topping: '#cfcfc8' };
const SIN_E = Math.sin(35 * Math.PI / 180), COS_E = Math.cos(35 * Math.PI / 180);
const models: Record<string, any> = {};
CHAPTERS.forEach(c => { models[c.id] = Model.build(c.id, 'standard'); });

function project(x: number, y: number, z: number, scale: number, cx: number, cy: number, cz: number) {
  const u = (x - y) / Math.SQRT2;
  const v = ((x + y) / Math.SQRT2) * SIN_E - z * COS_E;
  return [640 + u * scale, 405 + (v - cy) * scale];
}
function poly(pts: number[][]) { return pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '); }

const Lesson: React.FC = () => {
  const frame = useCurrentFrame();
  const idx = Math.min(2, Math.floor(frame / 120));
  const ch = CHAPTERS[idx];
  const local = frame < 240 ? (frame - idx * 120) / 119 : (frame - 240) / 119;
  const t = Math.max(0, Math.min(1, local));
  const model = models[ch.id];
  // 统一的正交固定相机缩放（仅按完整模型跨度归一化，不随时间/相机运动变化）
  let span = 0, zspan = 0;
  for (const c of model.components) { span = Math.max(span, c.bbox.max[0] - c.bbox.min[0], c.bbox.max[1] - c.bbox.min[1]); zspan = Math.max(zspan, c.bbox.max[2] - c.bbox.min[2]); }
  const scale = Math.min(690 / (span * 1.08), 500 / (zspan * 2.2 + 900));
  let cxm = 0, cym = 0, czm = 0, n = 0;
  for (const c of model.components) { cxm += c.center[0]; cym += c.center[1]; czm += c.center[2]; n++; }
  cxm /= n; cym /= n; czm /= n;
  // 将投影居中到视觉中心
  const centerU = (cxm - cym) / Math.SQRT2, centerV = ((cxm + cym) / Math.SQRT2) * SIN_E - czm * COS_E;
  const cx0 = centerU * scale, cy0 = (centerV * scale) - 25;
  const P = (x: number, y: number, z: number) => {
    const u = (x - y) / Math.SQRT2 * scale;
    const v = (((x + y) / Math.SQRT2) * SIN_E - z * COS_E) * scale;
    return [640 + (u - cx0), 405 + (v - cy0)];
  };
  const states = model.components.map((c: any) => {
    const p = Sim.progressFor(c.type, t, ch.id);
    return { c, p, bb: Sim.animatedBbox(c, p) };
  }).filter((s: any) => s.bb.visible).sort((a: any, b: any) => {
    const RANK: Record<string, number> = { column: 0, steel_column: 0, support_beam: 1, steel_beam: 1, main_beam: 1, secondary_beam: 1, edge_beam: 1, steel_deck: 2, rib: 3, deck_rib: 3, column_capital: 2, drop_panel: 2, shear_stud: 4, slab: 5, precast_hollow_slab: 5, precast_composite_panel: 5, screed: 6, concrete_topping: 6, topping_layer: 6 };
    const ra = RANK[a.c.type] ?? 2, rb = RANK[b.c.type] ?? 2;
    if (ra !== rb) return ra - rb;
    const da = a.bb.center[0] + a.bb.center[1] + a.bb.center[2];
    const db = b.bb.center[0] + b.bb.center[1] + b.bb.center[2];
    return da - db;
  });
  const visible = states.length;
  const activeType = (() => {
    const act = states.filter((s: any) => s.p < 1).map((s: any) => s.c.type);
    return act.length ? [...new Set(act)].join('/') : '完成态（全部构件）';
  })();
  const shapes: any[] = [];
  states.forEach((s: any, i: number) => {
    const { min, max } = s.bb;
    const x0 = min[0], x1 = max[0], y0 = min[1], y1 = max[1], z0 = min[2], z1 = max[2];
    const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
    const xFace = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
    const yFace = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
    const col = COLORS[s.c.type] || '#9aa7b4';
    const op = s.c.category === 'non_structural' ? 0.36 : (s.c.type === 'slab' || s.c.type === 'concrete_topping' ? 0.78 : 0.94);
    shapes.push(
      <g key={s.c.id + '_' + i} opacity={op}>
        <polygon points={poly(yFace)} fill={col} stroke="#101820" strokeWidth={0.7} />
        <polygon points={poly(xFace)} fill={col} stroke="#101820" strokeWidth={0.7} filter="brightness(0.82)" />
        <polygon points={poly(top)} fill={col} stroke="#101820" strokeWidth={0.7} />
      </g>
    );
  });
  const phases = Object.entries(Sim.PHASES[ch.id] || {}) as any[];
  const chapterFrame = frame - idx * 120;
  return (
    <AbsoluteFill style={{ backgroundColor: '#0f141a', color: '#eef3f8', fontFamily: '"Microsoft YaHei","PingFang SC",system-ui,sans-serif' }}>
      <div style={{ position: 'absolute', left: 28, top: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ background: ch.color, color: '#fff', padding: '5px 12px', borderRadius: 6, fontSize: 18, fontWeight: 800 }}>{ch.id}</div>
        <div>
          <div style={{ fontSize: 21, fontWeight: 800 }}>ARCH-19 楼盖体系与楼板类型 · {ch.label}</div>
          <div style={{ fontSize: 12.5, color: '#a9bccd', marginTop: 2 }}>Stage 22 · 固定正交相机 · 真实构件装配状态（非相机/字幕动画）</div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 26, top: 20, textAlign: 'right', fontSize: 11.5, color: '#a9bccd', border: '1px solid rgba(140,180,220,0.40)', background: 'rgba(10,16,23,0.66)', borderRadius: 6, padding: '5px 9px', lineHeight: 1.5 }}>
        <b style={{ color: '#9fe0b0' }}>STRUCTURE_VALIDATED</b> · 教学假设参数<br />非规范/承载力验算依据 · GAP 见 GAPS.md
      </div>
      <div style={{ position: 'absolute', left: 26, top: 100, width: 210, background: 'rgba(10,16,23,0.72)', borderLeft: `4px solid ${ch.color}`, borderRadius: 6, padding: '9px 12px', fontSize: 12.5, lineHeight: 1.75 }}>
        <div style={{ color: '#9fb6ca', fontSize: 11.5, marginBottom: 4 }}>装配阶段进度</div>
        {phases.map(([type, ph]: any) => {
          const p = Math.max(0, Math.min(1, (t - ph[0]) / Math.max(1e-6, ph[1] - ph[0])));
          return <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 82, color: p > 0 && p < 1 ? '#ffcf7a' : '#c7d6e3' }}>{type}</span>
            <div style={{ flex: 1, height: 5, background: '#263544', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${p * 100}%`, height: '100%', background: p >= 1 ? '#6fcf97' : ch.color }} /></div>
            <span style={{ width: 30, textAlign: 'right', color: '#8fa6bb' }}>{Math.round(p * 100)}%</span>
          </div>;
        })}
        <div style={{ marginTop: 8, color: '#c7d6e3' }}>可见构件 <b>{visible}</b> / {model.components.length}</div>
        <div style={{ color: '#c7d6e3' }}>当前：<span style={{ color: '#ffcf7a' }}>{activeType}</span></div>
        <div style={{ color: '#8fa6bb', marginTop: 6 }}>关系 {model.relations.length} · 洞口/void {model.openings.length}<br />hash {model.hash} · {model.variant}</div>
      </div>
      <svg width={1280} height={720} viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>
        <defs><radialGradient id="bg" cx="55%" cy="48%" r="65%"><stop offset="0%" stopColor="#17242f" /><stop offset="100%" stopColor="#0f141a" /></radialGradient></defs>
        <rect x="0" y="0" width="1280" height="720" fill="url(#bg)" />
        {shapes}
      </svg>
      {frame < 34 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', opacity: 1 - Math.max(0, (frame - 20) / 14) }}>
          <div style={{ display: 'inline-block', background: 'rgba(8,13,19,0.80)', border: '1px solid rgba(140,180,220,0.35)', borderRadius: 12, padding: '16px 32px' }}>
            <div style={{ fontSize: 32, fontWeight: 800 }}>楼盖体系与楼板类型</div>
            <div style={{ fontSize: 14, color: '#b9cad9', marginTop: 8 }}>ARCH-19 · 三类体系固定相机装配演示 · 360 帧 / 12 秒 / 30fps</div>
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 26, right: 26, bottom: 34 }}>
        <div style={{ background: 'rgba(8,13,19,0.84)', border: '1px solid rgba(130,170,210,0.28)', borderRadius: 8, padding: '8px 14px', fontSize: 15.5 }}>
          <b>{ch.label}</b>：{ch.sub}　<span style={{ color: '#9fb6ca', fontSize: 12.5 }}>t = {t.toFixed(2)} · 可见 {visible}/{model.components.length} · 当前构件 {activeType}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7, fontSize: 11.5, color: '#8fa6bb' }}>
          {CHAPTERS.map((c, i) => <div key={c.id} style={{ flex: 1, height: 5, background: '#253444', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${i < idx ? 100 : i === idx ? Math.max(0, Math.min(1, chapterFrame / 119)) * 100 : 0}%`, height: '100%', background: c.color }} /></div>)}
          <span style={{ width: 156, textAlign: 'right' }}>帧 {String(frame).padStart(3, '0')} / 359 · 30fps · 12.0s</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
const Root: React.FC = () => <Composition id="FloorSystemLesson" component={Lesson} durationInFrames={FRAMES} fps={FPS} width={1280} height={720} />;
registerRoot(Root);