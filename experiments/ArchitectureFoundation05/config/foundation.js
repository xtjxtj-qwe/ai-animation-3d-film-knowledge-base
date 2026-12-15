/* ArchitectureFoundation05 / ARCH-17 foundation systems parameter set.
 *
 * 单位 mm，+Z up，右手系；数据层与场景层转换只在场景脚本内进行。
 * 所有尺寸、土层厚度、地下水位、钢筋直径/间距/锚固与施工时间均为“教学假设”，
 * 不得作为设计、施工、承载力或规范符合性依据。
 * 资料线索（仅用于概念核对，未做规范条文化实现）：
 *   GB 50007-2011《建筑地基基础设计规范》5.1 基础埋置深度
 *   JGJ 94-2008《建筑桩基技术规范》3.3.3 基桩布置、4.2 承台构造
 *   GB 50202-2018《建筑地基基础工程施工质量验收标准》3.0.4 验槽
 *   GB 50010-2010（2015 年版）、《混凝土结构设计规范》保护层概念
 */
(function (global) {
  'use strict';

  const P = {
    meta: {
      name: 'STAGE17-ARCH17-FOUNDATION-SYSTEMS',
      revision: 'A1-R0',
      units: 'mm',
      purpose: 'ARCH-17 地基与基础工程：八课统一参数真值（教学假设，非工程设计）',
      datum_level_mm: 0,
      grading_ceiling: 'STRUCTURE_VALIDATED',
      base_modules: [
        'ArchitectureFoundation01/src/core/units.js (units/tolerance/hash)',
        'ArchitectureFoundation01/src/validation/geometry.js (AABB 范式)',
        'ArchitectureFoundation04 (对象/关系 schema、浏览器 QA 与渲染链范式)'
      ],
      assumptions_disclaimer: '全部尺寸、土层、地下水位、钢筋与工期为教学示意参数，不是勘察/设计/施工数据。'
    },

    site: {
      x0: 0, x1: 60000, y0: 0, y1: 44000,
      ground_z: 0,
      datum_level_mm: 0,
      note: '教学场地 60m × 44m；室外地坪标高取 0。'
    },

    soil: {
      note: '土层颜色与厚度均为视觉/示意参数，不代表真实勘察分层。',
      groundwater_z: -2000,
      groundwater_note: '地下水位 -2.0m 为教学假设；未模拟降水、渗流、承压水与水土压力。',
      layers: [
        { key: 'fill', label: '回填土（示意）', top: 0, bottom: -800, color: '#9b7b58', visual_only: true },
        { key: 'bearing_clay', label: '粉质黏土持力层（示意）', top: -800, bottom: -3200, color: '#8a8a62', visual_only: true, bearing: true },
        { key: 'soft_clay', label: '软弱黏性土（示意）', top: -3200, bottom: -7000, color: '#63705a', visual_only: true },
        { key: 'bearing_sand', label: '密实砂砾持力层（示意）', top: -7000, bottom: -13500, color: '#bca46f', visual_only: true, bearing: true },
        { key: 'weathered_rock', label: '风化岩层（示意）', top: -13500, bottom: -22000, color: '#6d727a', visual_only: true }
      ],
      pit_d: { x0: 6000, x1: 54000, y0: 6000, y1: 38000, bottom: -7200 }
    },

    /* 基础类型完整分类（至少五类浅基础 + 深基础/桩基础；箱形为浅基础体系中的空间刚度类型） */
    types: [
      { id: 'isolated', label: '独立基础', family: 'shallow', role: 'column footing', note: '柱下独立基础，阶梯形示意。' },
      { id: 'strip', label: '条形基础', family: 'shallow', role: 'wall strip', note: '墙下连续条形基础。' },
      { id: 'combined', label: '联合基础', family: 'shallow', role: 'two-column combined footing', note: '双柱共用一块基础底板。' },
      { id: 'raft', label: '筏板基础', family: 'shallow', role: 'raft slab', note: '整体平板式筏板。' },
      { id: 'box', label: '箱形基础', family: 'shallow', role: 'box foundation', note: '底板+顶板+外墙+内墙形成箱形空间，不是实心大块。' },
      { id: 'pile', label: '桩基础', family: 'deep', role: 'pile group + cap', note: '桩承台+群桩；包含预制桩/灌注桩分类说明。' }
    ],
    pileTypes: [
      { id: 'precast', label: '预制桩', note: '工厂/现场预制后沉入（锤击/静压等），本模型仅用直桩几何示意。' },
      { id: 'cast_in_place', label: '灌注桩', note: '现场成孔后放钢筋笼并灌注混凝土，本模型仅用直桩几何示意。' }
    ],

    /* 统一构造参数（教学假设） */
    cover_mm: 40,
    cushion_mm: 100,
    cushion_overhang_mm: 100,
    formwork_thickness_mm: 40,
    formwork_gap_mm: 30,
    rebar_sample: {
      note: '钢筋示意采用抽样条带（不是施工翻样）；直径/间距/锚固均为教学参数，不宣称满足规范。',
      footing_diameter_mm: 16,
      footing_spacing_mm: 350,
      dowel_diameter_mm: 20,
      dowel_anchor_mm: 420,
      dowel_into_column_mm: 600,
      bar_visual_thickness_mm: 60,
      min_bars_per_dir: 4,
      max_bars_per_dir: 8
    },

    frameA: {
      label: '多层框架 + 独立基础',
      x_cols: [10000, 20000, 30000, 40000],
      y_rows: [10000, 22000, 34000],
      col: { w: 500, d: 500 },
      levels: [0, 3600, 7200, 10800],
      slab_t: 160,
      beam: { w: 300, h: 500 },
      isolated: { bottom_size: 3200, step2_size: 2200, bottom_z: -1500, step1_h: 350, step2_h: 350 },
      excavation: { x0: 7000, x1: 43000, y0: 7000, y1: 37000, bottom: -1700 },
      tie_beam: { w: 300, h: 450 }
    },

    raftB: {
      label: '剪力墙 + 筏板基础',
      raft: { x0: 17000, x1: 43000, y0: 13500, y1: 30500, top: -900, bottom: -1700 },
      wall_t: 250,
      wall_y: [16000, 22000, 28000],
      wall_x0: 19500, wall_x1: 40500,
      storey_h: 3600,
      slab_t: 180,
      excavation_pad: 1000,
      pit_bottom: -1900
    },

    pileC: {
      label: '框架 + 桩基础 + 多桩承台',
      cols: [[18000, 13000], [42000, 13000], [18000, 29000], [42000, 29000]],
      col: { w: 550, d: 550 },
      cap: { size: 3400, top: -1000, bottom: -2000 },
      pile: { diameter: 500, length: 16000, top: -1900, embedded_in_cap: 100 },
      pile_offsets: [[-900, -900], [900, -900], [-900, 900], [900, 900]],
      pile_type: 'cast_in_place',
      levels: [2600, 6200],
      slab_t: 180,
      beam: { w: 350, h: 600 },
      excavation: { x0: 12000, x1: 48000, y0: 7000, y1: 35000, bottom: -2200 }
    },

    pitD: {
      label: '地层剖面 + 基坑 + 地下基础',
      cols: [[18000, 14000], [42000, 14000], [18000, 30000], [42000, 30000]],
      col: { w: 600, d: 600 },
      footing: { bottom_size: 3200, step2_size: 2200, height: 700 },
      levels: [1200],
      slab_t: 180,
      beam: { w: 350, h: 600 }
    },

    galleryT: {
      label: '浅基础与桩基础对比',
      stations: [
        { type: 'isolated', label: '独立基础', x: 8000, y: 10500 },
        { type: 'strip', label: '条形基础', x: 21000, y: 10500, length: 6500 },
        { type: 'combined', label: '联合基础', x: 36000, y: 10500 },
        { type: 'raft', label: '筏板基础', x: 50500, y: 10500, w: 8500, d: 6000 },
        { type: 'box', label: '箱形基础', x: 14000, y: 31000, w: 9000, d: 6000 },
        { type: 'pile', label: '桩基础', x: 38000, y: 31000 }
      ]
    },

    construction: {
      note: '阶段状态机用于教学动画；时间窗为帧数假设，不是工期承诺。',
      stages: {
        shallow: ['site_prep', 'setting_out', 'excavation', 'inspection', 'cushion', 'rebar', 'formwork', 'concrete', 'curing_strip', 'backfill'],
        pile: ['site_prep', 'setting_out', 'pile_install', 'pile_test', 'cushion', 'rebar', 'formwork', 'concrete', 'curing_strip', 'backfill']
      },
      labels: {
        site_prep: '场地准备', setting_out: '测量放线', excavation: '基坑开挖', inspection: '验槽',
        cushion: '垫层施工', rebar: '钢筋安装', formwork: '模板安装', concrete: '混凝土浇筑',
        curing_strip: '养护与拆模', backfill: '基础回填',
        pile_install: '成桩（预制/灌注示意）', pile_test: '桩头处理与检测'
      },
      dependencies: {
        shallow: [
          ['site_prep', []], ['setting_out', ['site_prep']], ['excavation', ['setting_out']],
          ['inspection', ['excavation']], ['cushion', ['inspection']], ['rebar', ['cushion']],
          ['formwork', ['rebar']], ['concrete', ['formwork']], ['curing_strip', ['concrete']],
          ['backfill', ['curing_strip']]
        ],
        pile: [
          ['site_prep', []], ['setting_out', ['site_prep']], ['pile_install', ['setting_out']],
          ['pile_test', ['pile_install']], ['cushion', ['pile_test']], ['rebar', ['cushion']],
          ['formwork', ['rebar']], ['concrete', ['formwork']], ['curing_strip', ['concrete']],
          ['backfill', ['curing_strip']]
        ]
      }
    },

    timeline: {
      fps: 30, frames: 360, seconds: 12,
      chapters: [
        { id: 'CH-A', scenario: 'A', label: '多层框架 + 独立基础施工', start: 0, end: 108,
          stage_frames: [[0, 6], [6, 12], [12, 28], [28, 34], [34, 44], [44, 58], [58, 68], [68, 82], [82, 92], [92, 102]],
          super_start: 70, super_end: 108, camera_orbit: 0.22 },
        { id: 'CH-B', scenario: 'B', label: '剪力墙 + 筏板基础施工', start: 108, end: 184,
          stage_frames: [[0, 4], [4, 8], [8, 20], [20, 26], [26, 34], [34, 44], [44, 52], [52, 62], [62, 68], [68, 76]],
          super_start: 60, super_end: 76, camera_orbit: -0.18 },
        { id: 'CH-C', scenario: 'C', label: '桩基础与多桩承台施工', start: 184, end: 252,
          stage_frames: [[0, 4], [4, 8], [8, 18], [18, 24], [24, 30], [30, 40], [40, 48], [48, 56], [56, 60], [60, 68]],
          super_start: 54, super_end: 68, camera_orbit: 0.2 },
        { id: 'CH-D', scenario: 'D', label: '地层剖面 + 基坑 + 地下基础', start: 252, end: 308,
          cut_sweep: true, camera_orbit: 0.16 },
        { id: 'CH-T', scenario: 'TYPES', label: '基础类型对比与爆炸视图', start: 308, end: 360,
          explode_cycle: true, camera_orbit: -0.12 }
      ]
    },

    views: {
      overview: { type: 'persp', label: '总览' },
      section: { type: 'persp', label: '连续剖切' },
      plan: { type: 'ortho', label: '平面' },
      pile_detail: { type: 'persp', label: '桩承台细节' },
      rebar_detail: { type: 'persp', label: '钢筋示意' },
      exploded: { type: 'persp', label: '爆炸视图' },
      types: { type: 'persp', label: '类型对比' }
    }
  };

  /* 根据全局帧号解析章节、阶段与进度（模块/浏览器共用，避免两套时间轴）。 */
  P.timelineAt = function (frame) {
    const tl = P.timeline;
    const f = Math.max(0, Math.min(tl.frames - 1, Number(frame) || 0));
    const ch = tl.chapters.find(c => f >= c.start && f < c.end) || tl.chapters[tl.chapters.length - 1];
    const rel = f - ch.start;
    const len = ch.end - ch.start;
    const out = {
      frame: f, chapterId: ch.id, chapterLabel: ch.label, scenario: ch.scenario,
      rel, len, chapterProgress: len > 0 ? rel / len : 0,
      stageIndex: -1, stageKey: null, stageProgress: 0, superProgress: null,
      explode: 0, cut: 0
    };
    if (ch.stage_frames) {
      const seq = ch.scenario === 'C' ? P.construction.stages.pile : P.construction.stages.shallow;
      for (let i = 0; i < ch.stage_frames.length; i++) {
        const a = ch.stage_frames[i][0], b = ch.stage_frames[i][1];
        if (rel >= a && rel < b) {
          out.stageIndex = i; out.stageKey = seq[i]; out.stageProgress = (rel - a) / (b - a);
          break;
        }
      }
      if (out.stageIndex < 0) {
        const last = ch.stage_frames.length - 1;
        out.stageIndex = last; out.stageKey = seq[last]; out.stageProgress = 1;
      }
      if (ch.super_start != null) {
        out.superProgress = Math.max(0, Math.min(1, (rel - ch.super_start) / (ch.super_end - ch.super_start)));
      }
      out.explode = 0; out.cut = 0;
    } else if (ch.cut_sweep) {
      out.cut = Math.max(0, Math.min(1, rel / len));
      out.stageKey = 'cut_sweep';
    } else if (ch.explode_cycle) {
      const t = rel / len;
      out.explode = t < 0.5 ? t * 2 : (1 - t) * 2;
      out.stageKey = 'explode';
    }
    return out;
  };

  global.foundationParams = P;
  global.ARCHKB = global.ARCHKB || {};
  global.ARCHKB.foundationParams = P;
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(typeof globalThis !== 'undefined' ? globalThis : this);