import React from 'react';
import { registerRoot, Composition, useCurrentFrame, AbsoluteFill } from 'remotion';
declare const require: any;
const Model = require('../core/model.js');
const Sim = require('../core/simulation.js');

const FPS = 30, FRAMES = 360;
const CHAPTERS = [
  { id: 'S', label: 'S 简支T梁桥', sub: '桥台/基础 → 支座 → T梁腹板/翼缘 → 桥面板 → 桥面系', color: '#d18a2e' },
  { id: 'C', label: 'C 连续箱梁桥', sub: '桥台/中墩/基础 → 支座 → 箱梁底板/腹板/横隔板/顶板 → 桥面板 → 桥面系', color: '#2f6ea8' },
  { id: 'P', label: 'P 空腹式拱桥', sub: '桥台 → 主拱圈分段 → 拱上立柱 → 横向联系/腹拱 → 桥面板 → 桥面系', color: '#d99a45' }
];
const COLORS: Record<string, string> = {
  deck_slab: '#b8c7d6', girder_web: '#d18a2e', girder_flange: '#e3ac4a', box_top: '#c7d6e4', box_bottom: '#8e9fb2', box_web: '#2f6ea8',
  diaphragm: '#6f90aa', hollow_slab: '#9fc194', wet_joint: '#918f82', arch_rib_segment: '#d18a2e', spandrel_fill: '#b08968',
  spandrel_column: '#e3ac4a', spandrel_arch_segment: '#d99a45', transverse_brace: '#7f9bb5', bearing: '#e0503c', abutment: '#7d8a99',
  pier: '#66798d', pier_cap: '#7f93a8', foundation: '#566674', barrier: '#c9b18c', sidewalk: '#a6b4bf', median: '#88a06b',
  lane: '#4c6378', approach_road: '#5f7385', riverbed_terrain: '#3a4a58'
};
const SIN_E = Math.sin(35 * Math.PI / 180), COS_E = Math.cos(35 * Math.PI / 180);
const models: Record<string, any> = {};
const countsByScene: Record<string, Record<string, number>> = {};
CHAPTERS.forEach(c => {
  models[c.id] = Model.build(c.id, 'standard');
  const counts: Record<string, number> = {};
  for (const comp of models[c.id].components) counts[comp.type] = (counts[comp.type] || 0) + 1;
  countsByScene[c.id] = counts;
});
function poly(pts: number[][]) { return pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '); }

const Lesson: React.FC = () => {
  const frame = useCurrentFrame();
  const idx = Math.min(2, Math.floor(frame / 120));
  const ch = CHAPTERS[idx];
  const local = frame < 240 ? (frame - idx * 120) / 119 : (frame - 240) / 119;
  const t = Math.max(0, Math.min(1, local));
  const model = models[ch.id];
  const counts = countsByScene[ch.id];
  let spanX = 0, spanY = 0, zspan = 0, zmin = Infinity, zmax = -Infinity;
  for (const c of model.components) {
    spanX = Math.max(spanX, c.bbox.max[0] - c.bbox.min[0]);
    spanY = Math.max(spanY, c.bbox.max[1] - c.bbox.min[1]);
    zmin = Math.min(zmin, c.bbox.min[2]); zmax = Math.max(zmax, c.bbox.max[2]);
  }
  zspan = zmax - zmin;
  const scale = Math.min(860 / (spanX * 0.78 + spanY * 0.3), 470 / (zspan * 1.1 + spanY * 0.35));
  const cx = (model.params.layout.total_bridge_length_mm) / 2, cy = 0, cz = (zmin + zmax) / 2;
  const P = (x: number, y: number, z: number) => {
    const dx = x - cx, dy = y - cy, dz = z - cz;
    const u = (dx - dy) / Math.SQRT2 * scale;
    const v = ((dx + dy) / Math.SQRT2 * SIN_E - dz * COS_E) * scale;
    return [640 + u, 405 + v];
  };
  // 固定正交相机（不随帧变化）；所有构件用真实进度几何绘制
  const seen: Record<string, number> = {};
  const states: any[] = [];
  for (const c of model.components) {
    const i = seen[c.type] || 0; seen[c.type] = i + 1;
    const p = frame < 240 ? Sim.progressFor(c.type, t, ch.id, i, counts[c.type]) : Sim.progressFor(c.type, t, ch.id, i, counts[c.type]);
    const g = Sim.animatedGeometry(c, p);
    if (!g.visible) continue;
    states.push({ c, p, g });
  }
  const RANK: Record<string, number> = { riverbed_terrain: -5, approach_road: -4, foundation: 0, abutment: 0, pier: 1, pier_cap: 1, bearing: 2, arch_rib_segment: 3, spandrel_column: 4, transverse_brace: 4, spandrel_arch_segment: 4, girder_web: 4, box_bottom: 4, box_web: 5, diaphragm: 5, box_top: 6, girder_flange: 6, hollow_slab: 6, wet_joint: 6, deck_slab: 7, spandrel_fill: 6, lane: 8, sidewalk: 8, median: 8, barrier: 8 };
  states.sort((a, b) => (RANK[a.c.type] ?? 3) - (RANK[b.c.type] ?? 3) || (a.c.center[0] + a.c.center[1] + a.c.center[2]) - (b.c.center[0] + b.c.center[1] + b.c.center[2]));
  const shapes: any[] = [];
  states.forEach((s, i) => {
    const { c, g } = s;
    const ry = g.rotation[1] || 0, cos = Math.cos(ry), sin = Math.sin(ry);
    const hx = g.size[0] / 2, hy = g.size[1] / 2, hz = g.size[2] / 2;
    const corner = (sx: number, sy: number, sz: number) => [g.center[0] + sx * hx * cos + sz * hz * sin, g.center[1] + sy * hy, g.center[2] - sx * hx * sin + sz * hz * cos];
    const top = [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1)].map(q => P(q[0], q[1], q[2]));
    const east = [corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1)].map(q => P(q[0], q[1], q[2]));
    const south = [corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1)].map(q => P(q[0], q[1], q[2]));
    const col = COLORS[c.type] || '#9aa7b4';
    const op = c.category === 'non_structural' ? 0.36 : (c.type === 'deck_slab' || c.type === 'box_top' ? 0.78 : 0.94);
    shapes.push(
      <g key={c.id + '_' + i} opacity={op}>
        <polygon points={poly(south)} fill={col} stroke="#101820" strokeWidth={0.65} />
        <polygon points={poly(east)} fill={col} stroke="#101820" strokeWidth={0.65} />
        <polygon points={poly(top)} fill={col} stroke="#101820" strokeWidth={0.65} />
      </g>
    );
  });
  const visible = states.length;
  const activeType = (() => {
    const act = states.filter(s => s.p < 1).map(s => s.c.type);
    return act.length ? [...new Set(act)].join(' / ') : '完成态（全部构件）';
  })();
  const phases = Object.entries(Sim.PHASES[ch.id] || {}).filter(([k]) => k !== '__default') as any[];
  const chapterFrame = frame - idx * 120;
  return (
    <AbsoluteFill style={{ backgroundColor: '#0f141a', color: '#eef3f8', fontFamily: '"Microsoft YaHei","PingFang SC",system-ui,sans-serif' }}>
      <div style={{ position: 'absolute', left: 28, top: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ background: ch.color, color: '#fff', padding: '5px 12px', borderRadius: 6, fontSize: 18, fontWeight: 800 }}>{ch.id}</div>
        <div>
          <div style={{ fontSize: 21, fontWeight: 800 }}>桥梁基础 Stage 23 · {ch.label}</div>
          <div style={{ fontSize: 12.5, color: '#a9bccd', marginTop: 2 }}>BRDG-01~04 · 固定正交相机 · 真实构件出现/生长状态（非相机/字幕动画）</div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 26, top: 20, textAlign: 'right', fontSize: 11.5, color: '#a9bccd', border: '1px solid rgba(140,180,220,0.40)', background: 'rgba(10,16,23,0.66)', borderRadius: 6, padding: '5px 9px', lineHeight: 1.5 }}>
        <b style={{ color: '#9fe0b0' }}>STRUCTURE_VALIDATED</b> · 教学假设参数<br />非规范/承载力验算依据 · GAP-157~164 OPEN
      </div>
      <div style={{ position: 'absolute', left: 26, top: 100, width: 225, background: 'rgba(10,16,23,0.74)', borderLeft: `4px solid ${ch.color}`, borderRadius: 6, padding: '9px 12px', fontSize: 12, lineHeight: 1.7 }}>
        <div style={{ color: '#9fb6ca', fontSize: 11.5, marginBottom: 4 }}>装配阶段进度（构件进度）</div>
        {phases.map(([type, ph]: any) => {
          const p = Math.max(0, Math.min(1, (t - ph[0]) / Math.max(1e-6, ph[1] - ph[0])));
          return <div key={type} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 110, color: p > 0 && p < 1 ? '#ffcf7a' : '#c7d6e3', fontSize: 10.5 }}>{type}</span>
            <div style={{ flex: 1, height: 5, background: '#263544', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${p * 100}%`, height: '100%', background: p >= 1 ? '#6fcf97' : ch.color }} /></div>
            <span style={{ width: 28, textAlign: 'right', color: '#8fa6bb', fontSize: 10 }}>{Math.round(p * 100)}%</span>
          </div>;
        })}
        <div style={{ marginTop: 8, color: '#c7d6e3' }}>可见构件 <b>{visible}</b> / {model.components.length}</div>
        <div style={{ color: '#c7d6e3' }}>当前：<span style={{ color: '#ffcf7a' }}>{activeType}</span></div>
        <div style={{ color: '#8fa6bb', marginTop: 6 }}>关系 {model.relations.length} · 孔洞 {model.openings.length}<br />hash {model.hash} · {model.variant}</div>
      </div>
      <svg width={1280} height={720} viewBox="0 0 1280 720" style={{ position: 'absolute', inset: 0 }}>
        <defs><radialGradient id="bg" cx="55%" cy="48%" r="65%"><stop offset="0%" stopColor="#17242f" /><stop offset="100%" stopColor="#0f141a" /></radialGradient></defs>
        <rect x="0" y="0" width="1280" height="720" fill="url(#bg)" />
        {shapes}
      </svg>
      {frame < 34 ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', opacity: 1 - Math.max(0, (frame - 20) / 14) }}>
          <div style={{ display: 'inline-block', background: 'rgba(8,13,19,0.80)', border: '1px solid rgba(140,180,220,0.35)', borderRadius: 12, padding: '16px 32px' }}>
            <div style={{ fontSize: 32, fontWeight: 800 }}>桥梁基础：梁桥与拱桥</div>
            <div style={{ fontSize: 14, color: '#b9cad9', marginTop: 8 }}>BRIDGE-FOUNDATION-01 · 三类体系固定相机装配演示 · 360 帧 / 12 秒 / 30fps</div>
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 26, right: 26, bottom: 34 }}>
        <div style={{ background: 'rgba(8,13,19,0.84)', border: '1px solid rgba(130,170,210,0.28)', borderRadius: 8, padding: '8px 14px', fontSize: 15 }}>
          <b>{ch.label}</b>：{ch.sub}　<span style={{ color: '#9fb6ca', fontSize: 12 }}>t = {t.toFixed(2)} · 可见 {visible}/{model.components.length} · 当前构件 {activeType}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7, fontSize: 11.5, color: '#8fa6bb' }}>
          {CHAPTERS.map((c, i) => <div key={c.id} style={{ flex: 1, height: 5, background: '#253444', borderRadius: 3, overflow: 'hidden' }}><div style={{ width: `${i < idx ? 100 : i === idx ? Math.max(0, Math.min(1, chapterFrame / 119)) * 100 : 0}%`, height: '100%', background: c.color }} /></div>)}
          <span style={{ width: 156, textAlign: 'right' }}>帧 {String(frame).padStart(3, '0')} / 359 · 30fps · 12.0s</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
const Root: React.FC = () => <Composition id="BridgeFoundationLesson" component={Lesson} durationInFrames={FRAMES} fps={FPS} width={1280} height={720} />;
registerRoot(Root);