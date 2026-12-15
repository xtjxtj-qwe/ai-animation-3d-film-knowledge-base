// Generate Remotion lesson metadata from the single config timeline source.
const fs = require('node:fs');
const path = require('node:path');
const { EXP_DIR, P } = require('./helpers.js');
const labels = P.construction.labels;
const SUBTITLES = {
  site_prep: '清理场地、平整并确认基准点；此时尚未开挖。',
  setting_out: '测量放线确定轴线、基础边线与开挖边界。',
  excavation: '基坑土体顶面逐步下移并被移除——对象本身发生收缩变化。',
  inspection: '验槽：检查基坑底土质与标高；几何检查不替代岩土/勘察验收。',
  pile_install: '桩体自上方落位到设计桩顶标高，穿过各土层进入持力层。',
  pile_test: '桩身质量与承载力检测属工程检测内容，本阶段仅占位示意。',
  cushion: '浇筑 100mm 厚混凝土垫层，为基础施工提供平整工作面。',
  rebar: '底部/顶部钢筋网与柱插筋按抽样顺序逐步出现（教学示意，非真实配筋量）。',
  formwork: '模板从外侧滑入就位并围合基础侧面，与实体保持清晰空间关系。',
  concrete: '混凝土自底向上浇筑成型：对象高度连续增长直至基础完成。',
  curing_strip: '养护后拆除模板（模板在拆模阶段中段消失），混凝土达到完整高度。',
  backfill: '基坑回填土从底部增长至地坪，覆盖基础四周但保留可见剖切。',
  cut_sweep: '连续剖切：水平切面下扫揭开地坪以上结构、回填土、地下水位与持力层。',
  explode: '爆炸视图循环：土层下沉、钢筋上移、基础与上部结构按构造层次分离。'
};
const CHAPTER_NOTES = {
  'CH-A': '多层框架建筑 · 独立基础 + 基础梁 + 柱插筋 + 上部框架落位',
  'CH-B': '剪力墙建筑 · 筏板基础 + 墙下连续对应 + 楼层墙板装配',
  'CH-C': '桩基础建筑 · 预制/灌注桩概念 + 4 桩承台 + 桩顶嵌入与主筋示意',
  'CH-D': '地层剖面 + 基坑 + 地下基础 · 五层土体、地下水位 -2.0m、坑底 -7.2m',
  'CH-T': '六类基础并置对比：独立、条形、联合、筏板、箱形、桩基础'
};
const frames = [];
for (let f = 0; f < P.timeline.frames; f++) {
  const t = P.timelineAt(f);
  frames.push({ frame: f, chapterId: t.chapterId, chapterLabel: t.chapterLabel, scenario: t.scenario, stageKey: t.stageKey,
    stageLabel: t.stageKey ? (labels[t.stageKey] || t.stageKey) : '', stageProgress: t.stageProgress,
    subtitle: t.stageKey ? SUBTITLES[t.stageKey] : '', rel: t.rel, len: t.len });
}
const out = { fps: P.timeline.fps, frames: P.timeline.frames, seconds: P.timeline.seconds, chapters: P.timeline.chapters.map(c => ({ id: c.id, label: c.label, start: c.start, end: c.end, note: CHAPTER_NOTES[c.id] })), framesData: frames,
  stageLabels: labels, authenticity: 'STRUCTURE_VALIDATED（几何/结构/施工逻辑/程序化验证；未做工程计算）' };
const file = path.join(EXP_DIR, 'src', 'remotion', 'lesson_meta.json');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
console.log('WROTE', path.relative(EXP_DIR, file));