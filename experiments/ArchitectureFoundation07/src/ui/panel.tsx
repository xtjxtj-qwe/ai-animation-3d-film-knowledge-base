import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const SCENES: Record<string, string> = { A: 'A 普通梁板式', B: 'B 单向/双向对比', C: 'C 肋梁/井字/密肋', D: 'D 无梁楼盖', E: 'E 组合楼板', F: 'F 预制楼盖' };
const VIEWS = ['overview', 'top', 'front', 'side', 'section', 'compare'];
declare global { interface Window { ARCH19: any } }

function Panel() {
  const [scene, setScene] = useState('A');
  const [variant, setVariant] = useState('standard');
  const [progress, setProgress] = useState(1);
  const [view, setView] = useState('overview');
  const [edges, setEdges] = useState(true);
  useEffect(() => {
    const api = window.ARCH19; if (!api) return;
    if (api.getInfo().sceneId !== scene) api.setScene(scene);
    if (api.getInfo().variant !== variant) api.setVariant(variant);
    if (api.getInfo().progress !== progress) api.setProgress(progress);
    api.setView(view); api.setEdges(edges);
  }, [scene, variant, progress, view, edges]);
  return (
    <div>
      <b style={{ color: '#fff' }}>ARCH-19 交互面板（React · TS）</b>
      <label>楼盖场景</label>
      <select value={scene} onChange={e => setScene(e.target.value)}>{Object.entries(SCENES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <label>参数变体</label>
      <select value={variant} onChange={e => setVariant(e.target.value)}><option value="standard">standard 标准教学柱跨</option><option value="wide">wide 大跨教学变体</option></select>
      <label>装配进度 {Math.round(progress * 100)}%</label>
      <input type="range" min={0} max={1} step={0.01} value={progress} onChange={e => setProgress(Number(e.target.value))} />
      <label>视角</label>
      <select value={view} onChange={e => setView(e.target.value)}>{VIEWS.map(v => <option key={v} value={v}>{v}</option>)}</select>
      <button onClick={() => setEdges(!edges)}>{edges ? '隐藏构件边线' : '显示构件边线'}</button>
      <button onClick={() => setProgress(1)}>完成态（全部构件）</button>
      <div style={{ color: '#9fb6ca', marginTop: 6 }}>唯一参数源：config/floor_system.js · 数据层 mm / Z 向上 · 场景层统一换算 m</div>
    </div>
  );
}
const mount = document.getElementById('panel');
if (mount) createRoot(mount).render(<Panel />);