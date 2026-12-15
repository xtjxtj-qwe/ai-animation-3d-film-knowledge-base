import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Arch17Info } from './global';

const SCENARIOS: Array<{ id: string; label: string; chapter: string }> = [
  { id: 'A', label: 'A 框架+独立基础', chapter: 'CH-A' },
  { id: 'B', label: 'B 剪力墙+筏板', chapter: 'CH-B' },
  { id: 'C', label: 'C 桩基础+承台', chapter: 'CH-C' },
  { id: 'D', label: 'D 地层+基坑', chapter: 'CH-D' },
  { id: 'TYPES', label: 'T 类型对比', chapter: 'CH-T' }
];
const VIEWS: Array<[string, string]> = [['overview', '总览'], ['section', '剖切'], ['plan', '平面'], ['pile_detail', '桩承台'], ['rebar_detail', '钢筋'], ['types', '类型对比']];
const STAGE_ZH: Record<string, string> = {
  site_prep: '场地准备', setting_out: '测量放线', excavation: '基坑开挖', inspection: '验槽', pile_install: '沉桩/成桩',
  pile_test: '桩检测', cushion: '垫层施工', rebar: '钢筋安装', formwork: '模板安装', concrete: '混凝土浇筑',
  curing_strip: '养护拆模', backfill: '基础回填', cut_sweep: '连续剖切', explode: '爆炸视图'
};
const PANEL_CSS = `
.af17-panel{position:fixed;right:16px;top:16px;width:268px;max-height:calc(100vh - 32px);overflow:auto;padding:12px 14px;background:rgba(12,18,25,.86);border:1px solid rgba(120,160,200,.3);border-radius:10px;font-size:12px;color:#dbe6f0;backdrop-filter:blur(4px);box-sizing:border-box}
.af17-panel h3{margin:0 0 8px;font-size:14px;color:#fff}
.af17-panel .grp{margin-bottom:10px;padding-bottom:8px;border-bottom:1px dashed rgba(120,160,200,.22)}
.af17-panel label{display:flex;align-items:center;gap:6px;margin:4px 0;cursor:pointer}
.af17-panel input[type=range]{width:100%;accent-color:#4da3ff}
.af17-panel select{width:100%;background:#1a2530;color:#e8eef4;border:1px solid #3b5063;border-radius:6px;padding:4px 6px;margin-top:3px}
.af17-panel .btns{display:flex;flex-wrap:wrap;gap:5px}
.af17-panel button{background:#1b2b3a;color:#dbe6f0;border:1px solid #3a566e;border-radius:6px;padding:4px 8px;cursor:pointer;font-size:12px}
.af17-panel button.on{background:#2b6cb0;border-color:#5aa2e8;color:#fff}
.af17-panel .meta{font-family:ui-monospace,Consolas,monospace;font-size:11px;line-height:1.6;color:#9fb6ca;word-break:break-all}
.af17-panel .kv{display:flex;justify-content:space-between;gap:8px}
`;

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label><input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />{label}</label>;
}

function Panel() {
  const api = window.ARCH17;
  const [info, setInfo] = useState<Arch17Info | null>(() => (api ? api.getInfo() : null));
  const [frame, setFrame] = useState<number>(info?.frame ?? 0);
  const [scenario, setScenario] = useState<string>(info?.scenario ?? 'A');
  const [view, setView] = useState<string>(info?.view ?? 'overview');
  const [playing, setPlaying] = useState<boolean>(false);
  const [opts, setOpts] = useState({ showSoil: true, showRebar: true, showFormwork: true, showWater: true, showEdges: true });
  const [explode, setExplode] = useState<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!window.ARCH17) return;
      const ni = window.ARCH17.getInfo();
      setInfo(ni); setFrame(ni.frame); setPlaying(ni.playing); setScenario(ni.scenario); setView(ni.view);
    }, 180);
    return () => window.clearInterval(id);
  }, []);

  const run = useCallback((fn: () => void) => { if (window.ARCH17) { fn(); setInfo(window.ARCH17.getInfo()); } }, []);

  const selectScenario = (s: string) => {
    setScenario(s); setExplode(0);
    const sc = SCENARIOS.find(x => x.id === s);
    const map: Record<string, number> = { 'CH-A': 104, 'CH-B': 180, 'CH-C': 248, 'CH-D': 300, 'CH-T': 330 };
    run(() => { window.ARCH17!.pause(); window.ARCH17!.setScenario(s); if (sc) window.ARCH17!.seekFrame(map[sc.chapter]); window.ARCH17!.setView(s === 'TYPES' ? 'types' : s === 'D' ? 'section' : view); });
  };
  const timelineStartEnd = useMemo(() => ({ start: 0, end: 359 }), []);
  const stageLabel = info?.stageKey ? (STAGE_ZH[info.stageKey] || info.stageKey) : '—';

  return (
    <div className="af17-panel">
      <style>{PANEL_CSS}</style>
      <h3>ARCH-17 基础工程控制台</h3>
      <div className="grp">
        <div>综合场景</div>
        <select value={scenario} onChange={e => selectScenario(e.target.value)}>
          {SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>
      <div className="grp">
        <div>全局时间轴 · 帧 {frame} / 359</div>
        <input type="range" min={timelineStartEnd.start} max={timelineStartEnd.end} value={frame} onChange={e => { const v = Number(e.target.value); setFrame(v); run(() => { window.ARCH17!.pause(); window.ARCH17!.seekFrame(v); }); }} />
        <div className="btns" style={{ marginTop: 5 }}>
          <button onClick={() => run(() => { if (playing) window.ARCH17!.pause(); else window.ARCH17!.play(); })}>{playing ? '⏸ 暂停' : '▶ 播放'}</button>
          <button onClick={() => run(() => { window.ARCH17!.pause(); window.ARCH17!.seekFrame(0); })}>回到开头</button>
        </div>
        <div style={{ marginTop: 5, color: '#9fb6ca' }}>章节 {info?.chapterId ?? '—'} · {stageLabel}{info?.stageProgress != null && info.stageKey ? ` ${Math.round(info.stageProgress * 100)}%` : ''}</div>
      </div>
      <div className="grp">
        <div>视角</div>
        <div className="btns">
          {VIEWS.map(([v, label]) => <button key={v} className={view === v ? 'on' : ''} onClick={() => { setView(v); run(() => window.ARCH17!.setView(v)); }}>{label}</button>)}
        </div>
      </div>
      <div className="grp">
        <div>显示选项</div>
        <Check label="土层" checked={opts.showSoil} onChange={v => { setOpts(o => ({ ...o, showSoil: v })); run(() => window.ARCH17!.setOption('showSoil', v)); }} />
        <Check label="钢筋示意（抽样）" checked={opts.showRebar} onChange={v => { setOpts(o => ({ ...o, showRebar: v })); run(() => window.ARCH17!.setOption('showRebar', v)); }} />
        <Check label="模板" checked={opts.showFormwork} onChange={v => { setOpts(o => ({ ...o, showFormwork: v })); run(() => window.ARCH17!.setOption('showFormwork', v)); }} />
        <Check label="地下水位" checked={opts.showWater} onChange={v => { setOpts(o => ({ ...o, showWater: v })); run(() => window.ARCH17!.setOption('showWater', v)); }} />
        <Check label="构件轮廓线" checked={opts.showEdges} onChange={v => { setOpts(o => ({ ...o, showEdges: v })); run(() => window.ARCH17!.setOption('showEdges', v)); }} />
      </div>
      <div className="grp">
        <div>爆炸程度 · {Math.round(explode * 100)}%</div>
        <input type="range" min={0} max={1} step={0.01} value={explode} onChange={e => { const v = Number(e.target.value); setExplode(v); run(() => window.ARCH17!.setExplode(v > 0 ? v : null)); }} />
        <div className="btns"><button onClick={() => { setExplode(0); run(() => window.ARCH17!.setExplode(null)); }}>恢复</button></div>
      </div>
      <div className="grp" style={{ borderBottom: 'none', marginBottom: 0 }}>
        <div>模型与验证状态</div>
        <div className="meta">
          <div className="kv"><span>构件</span><span>{info?.visible ?? '—'} / {info?.components ?? '—'} 可见</span></div>
          <div className="kv"><span>关系</span><span>{info?.relations ?? '—'}</span></div>
          <div className="kv"><span>地面以上</span><span>{info?.above_ground_visible ?? '—'}</span></div>
          <div>hash {info?.hash ?? '—'}</div>
          <div>hashFull {info?.hashFull ?? '—'}</div>
          <div>Three r{info?.three ?? '—'} · 教学假设</div>
        </div>
      </div>
    </div>
  );
}

const mount = document.getElementById('panel');
if (mount && window.ARCH17) {
  createRoot(mount).render(<Panel />);
} else if (mount) {
  window.setTimeout(() => {
    if (window.ARCH17) createRoot(mount).render(<Panel />);
  }, 120);
}