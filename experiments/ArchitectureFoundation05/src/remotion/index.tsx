import React from 'react';
import { registerRoot, Composition, useCurrentFrame, Img, staticFile, AbsoluteFill } from 'remotion';
import rawMeta from './lesson_meta.json';

const meta: any = rawMeta;

const CHAPTER_COLORS: Record<string, string> = {
  'CH-A': '#2b6cb0', 'CH-B': '#2f7d6d', 'CH-C': '#8a5a2b', 'CH-D': '#6b4fa0', 'CH-T': '#b04a3a'
};

const Lesson: React.FC = () => {
  const frame = useCurrentFrame();
  const d = meta.framesData[Math.min(frame, meta.framesData.length - 1)];
  const ch = meta.chapters.find((c: any) => c.id === d.chapterId) || { label: d.chapterLabel, note: '' };
  const color = CHAPTER_COLORS[d.chapterId] || '#2b6cb0';
  const plate = `plates/frame_${String(frame).padStart(4, '0')}.jpg`;
  const chapterProgress = Math.max(0, Math.min(1, d.rel / d.len));
  const showTitle = frame < 36;
  return (
    <AbsoluteFill style={{ backgroundColor: '#0f141a', fontFamily: '"Microsoft YaHei","PingFang SC",system-ui,sans-serif', color: '#eef3f8' }}>
      <Img src={staticFile(plate)} style={{ position: 'absolute', inset: 0, width: 1280, height: 720, objectFit: 'cover' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 86, background: 'linear-gradient(180deg, rgba(8,13,19,0.88), rgba(8,13,19,0.0))' }} />
      <div style={{ position: 'absolute', left: 28, top: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ background: color, padding: '5px 12px', borderRadius: 6, fontSize: 17, fontWeight: 700, letterSpacing: 1 }}>{d.chapterId}</div>
        <div>
          <div style={{ fontSize: 21, fontWeight: 700 }}>ARCH-17 地基与基础工程 · {d.chapterLabel}</div>
          <div style={{ fontSize: 13, color: '#b7c8d8', marginTop: 2 }}>{ch.note}</div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 26, top: 22, textAlign: 'right', fontSize: 12, color: '#a9bccd', lineHeight: 1.5 }}>
        <div style={{ display: 'inline-block', border: '1px solid rgba(140,180,220,0.45)', background: 'rgba(10,16,23,0.66)', borderRadius: 6, padding: '5px 9px' }}>
          <b style={{ color: '#9fe0b0' }}>STRUCTURE_VALIDATED</b> · 几何/结构/施工逻辑<br />教学假设参数 · 非工程设计与规范符合性依据
        </div>
      </div>
      {d.stageLabel ? (
        <div style={{ position: 'absolute', left: 28, top: 96, background: 'rgba(10,16,23,0.72)', borderLeft: `4px solid ${color}`, borderRadius: 5, padding: '7px 13px', fontSize: 15 }}>
          <span style={{ color: '#9fb6ca', fontSize: 12, marginRight: 8 }}>阶段</span>
          <b>{d.stageLabel}</b>
          <span style={{ color: '#9fb6ca', fontSize: 12, marginLeft: 10 }}>{d.stageProgress != null ? Math.round(d.stageProgress * 100) + '%' : ''}</span>
        </div>
      ) : null}
      {showTitle ? (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 250, textAlign: 'center', opacity: 1 - Math.max(0, (frame - 22) / 14) }}>
          <div style={{ display: 'inline-block', background: 'rgba(8,13,19,0.78)', border: '1px solid rgba(140,180,220,0.35)', borderRadius: 12, padding: '18px 34px' }}>
            <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: 1 }}>地基与基础工程：从构造理解到参数化验证</div>
            <div style={{ fontSize: 16, color: '#b9cad9', marginTop: 8 }}>ARCH-17 · 八课体系 · 五类综合场景 · 360 帧真实对象状态变化</div>
          </div>
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: 28, right: 28, bottom: 40 }}>
        <div style={{ background: 'rgba(8,13,19,0.82)', border: '1px solid rgba(130,170,210,0.28)', borderRadius: 8, padding: '9px 14px', fontSize: 16, lineHeight: 1.45, minHeight: 24 }}>
          {d.subtitle || '基础类型对比：独立、条形、联合、筏板、箱形与桩基础。'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, fontSize: 11.5, color: '#8fa6bb' }}>
          <span>帧 {String(frame).padStart(3, '0')} / 359 · 30fps · {meta.seconds}s</span>
          <div style={{ flex: 1, height: 4, background: 'rgba(120,150,180,0.25)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{ width: `${(frame / 359) * 100}%`, height: '100%', background: color }} />
          </div>
          <span>章节进度 {Math.round(chapterProgress * 100)}%</span>
          <span>{meta.authenticity}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Root: React.FC = () => (
  <>
    <Composition id="FoundationLesson" component={Lesson} durationInFrames={meta.frames} fps={meta.fps} width={1280} height={720} />
  </>
);

registerRoot(Root);