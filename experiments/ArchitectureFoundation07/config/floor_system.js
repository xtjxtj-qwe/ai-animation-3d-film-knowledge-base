/* ARCH-19 楼盖体系与楼板类型 —— 唯一参数源（学生教学假设，非规范/设计依据）。
 * 单位：mm；坐标系：右手系，Z 轴向上；数据层保持 mm，场景层统一换算为 m。
 * 所有构件尺寸、柱网/梁网、板厚、肋高/肋间距、洞口与支承条件只能从本文件派生。
 */
(function (global) {
  'use strict';
  const P = {
    meta: {
      stage: 'Stage 22',
      course: 'ARCH-19',
      title: '楼盖体系与楼板类型',
      schema: 'arch19-floor-v1',
      units: 'mm',
      coordinate_system: 'right-handed-z-up',
      grading_ceiling: 'STRUCTURE_VALIDATED',
      teaching_only: true,
      assumptions_disclaimer: '全部尺寸、跨度与板厚均为基础教学假设，不作为工程设计、规范符合性或承载力验算依据；未进行钢筋、承载力和配筋设计。',
      authenticity_note: '目标等级 STRUCTURE_VALIDATED：仅验证几何、构件支承关系与构造层次；不进行冲切承载力、组合梁/栓钉承载力或施工阶段结构计算。'
    },
    variants: {
      standard: {
        label: '标准教学柱跨',
        scenes: {
          A: { bayX: 6000, bayY: 6000, nBayX: 2, nBayY: 1, colW: 500, mainB: 300, mainH: 600, secSpacing: 3000, secB: 250, secH: 450, slabT: 120, edgeB: 250, edgeH: 600 },
          B: { slabT: 120, beamB: 250, beamH: 400, colW: 400,
               panels: [
                 { id: 'OW_3_1', lx: 6000, ly: 2000, support_edges: ['N', 'S'], continuity: ['N', 'S'], expected: 'one_way' },
                 { id: 'TW_1_2', lx: 6000, ly: 5000, support_edges: ['N', 'S', 'E', 'W'], continuity: ['N', 'S', 'E', 'W'], expected: 'two_way' },
                 { id: 'OW_4_1_TWO_EDGE', lx: 6000, ly: 1500, support_edges: ['N', 'S'], continuity: ['N', 'S'], expected: 'one_way' },
                 { id: 'TW_1_1_FOUR_EDGE', lx: 4500, ly: 4500, support_edges: ['N', 'S', 'E', 'W'], continuity: [], expected: 'two_way' },
                 { id: 'THREE_EDGE_6000x3000', lx: 6000, ly: 3000, support_edges: ['N', 'S', 'W'], continuity: ['N', 'S'], expected: 'three_edge_ambiguous' }
               ] },
          C: { slabT: 70, borderB: 250, borderH: 450, colW: 450,
               oneWay: { spanX: 6000, spanY: 5400, ribSpacing: 900, ribB: 150, ribH: 350, ribsAlong: 'Y' },
               waffle: { spanX: 7200, spanY: 7200, ribSpacing: 1200, ribB: 180, ribH: 420 },
               dense: { spanX: 5400, spanY: 5400, ribSpacing: 450, ribB: 100, ribH: 300, ribsAlong: 'Y' } },
          D: { slabT: 180, dropT: 60, dropSize: 1800, capitalW: 1400, capitalH: 250, colW: 500, bayX: 6000, bayY: 6000, nBayX: 2, nBayY: 2, edgeB: 250, edgeH: 450 },
          E: { bayX: 9000, bayY: 6000, nBayX: 1, nBayY: 1, steelBeamW: 200, steelBeamH: 500, steelColW: 300, deckT: 1, deckRibH: 75, deckRibSpacing: 300, deckRibs: 30, concreteT: 90, studDia: 19, studH: 120, studsPerBeam: 6 },
          F: { bayX: 6000, bayY: 4800, supportB: 300, supportH: 500, hollowCount: 4, hollowWidth: 1200, hollowT: 200, hollowVoids: 4, hollowSupportLen: 100, gap: 20,
               compositePanels: 4, compositeWidth: 1500, precastT: 60, toppingT: 70, jointWidth: 100, jointCount: 3 }
        }
      },
      wide: {
        label: '大跨教学变体（跨度增大、板厚/梁高按教学假设调整）',
        scenes: {
          A: { bayX: 7500, bayY: 7500, nBayX: 2, nBayY: 1, colW: 600, mainB: 350, mainH: 750, secSpacing: 3750, secB: 300, secH: 550, slabT: 150, edgeB: 300, edgeH: 750 },
          B: { slabT: 150, beamB: 300, beamH: 500, colW: 450,
               panels: [
                 { id: 'OW_3_1', lx: 7500, ly: 2500, support_edges: ['N', 'S'], continuity: ['N', 'S'], expected: 'one_way' },
                 { id: 'TW_1_2', lx: 7500, ly: 6000, support_edges: ['N', 'S', 'E', 'W'], continuity: ['N', 'S', 'E', 'W'], expected: 'two_way' },
                 { id: 'OW_4_1_TWO_EDGE', lx: 7200, ly: 1800, support_edges: ['N', 'S'], continuity: ['N', 'S'], expected: 'one_way' },
                 { id: 'TW_1_1_FOUR_EDGE', lx: 5400, ly: 5400, support_edges: ['N', 'S', 'E', 'W'], continuity: [], expected: 'two_way' },
                 { id: 'THREE_EDGE_6000x3000', lx: 7200, ly: 3600, support_edges: ['N', 'S', 'W'], continuity: ['N', 'S'], expected: 'three_edge_ambiguous' }
               ] },
          C: { slabT: 80, borderB: 300, borderH: 550, colW: 500,
               oneWay: { spanX: 7200, spanY: 6300, ribSpacing: 1050, ribB: 180, ribH: 420, ribsAlong: 'Y' },
               waffle: { spanX: 8400, spanY: 8400, ribSpacing: 1400, ribB: 200, ribH: 500 },
               dense: { spanX: 6300, spanY: 6300, ribSpacing: 525, ribB: 120, ribH: 360, ribsAlong: 'Y' } },
          D: { slabT: 220, dropT: 80, dropSize: 2400, capitalW: 1800, capitalH: 300, colW: 600, bayX: 7500, bayY: 7500, nBayX: 2, nBayY: 2, edgeB: 300, edgeH: 550 },
          E: { bayX: 10500, bayY: 7200, nBayX: 1, nBayY: 1, steelBeamW: 250, steelBeamH: 600, steelColW: 350, deckT: 1, deckRibH: 90, deckRibSpacing: 300, deckRibs: 35, concreteT: 110, studDia: 22, studH: 140, studsPerBeam: 7 },
          F: { bayX: 7200, bayY: 4800, supportB: 350, supportH: 600, hollowCount: 4, hollowWidth: 1200, hollowT: 240, hollowVoids: 4, hollowSupportLen: 120, gap: 20,
               compositePanels: 4, compositeWidth: 1500, precastT: 70, toppingT: 90, jointWidth: 100, jointCount: 3 }
        }
      }
    },
    classifier: {
      aspect_ratio_guide: 3.0,
      note: '长短跨比 3.0 仅作四边支承板教学判别辅助；必须同时考虑支承边数量、边界连续性与体系差异，不能冒充规范结论。'
    },
    spanThicknessGuide: [
      { system: '现浇单向板（两边支承）', span: '2000～3000 mm', thickness: '80～120 mm', ratio: '约 L/25～L/30', source: '教学量级假设，参考《混凝土结构设计原理》单向板概念', limits: '仅概念量级；受荷载、支承与裂缝控制影响，不作设计' },
      { system: '现浇双向板（四边支承）', span: '4000～6000 mm', thickness: '120～160 mm', ratio: '约 L/30～L/40（短跨）', source: '教学量级假设，参考双向板刚度分配概念', limits: '短跨控制；边界连续性可降低跨中弯矩，不直接套比例' },
      { system: '梁板式楼盖主梁', span: '6000～9000 mm', beamDepth: '500～800 mm', ratio: '约 h=L/10～L/15', source: '教学量级假设，参考梁高经验', limits: '梁高受荷载、跨度、支承条件影响，仅概念' },
      { system: '次梁', span: '4000～6000 mm', beamDepth: '350～550 mm', ratio: '约 h=L/12～L/18', source: '教学量级假设', limits: '仅概念量级，不作配筋设计' },
      { system: '井字梁', span: '6000～9000 mm', beamDepth: '400～600 mm', ratio: '约 h=L/15～L/20', source: '教学量级假设，参考井字梁构造概念', limits: '双向受力构造使梁高较主梁小，需整体分析' },
      { system: '密肋楼盖', span: '5000～7500 mm', ribDepth: '250～400 mm', ratio: '肋间距 450～1200 mm；h≈L/18～L/22', source: '教学量级假设，参考密肋/井字梁构造概念', limits: '肋间距与填充模壳/施工方式有关，仅概念' },
      { system: '无梁楼盖（平板/带柱帽）', span: '5000～8000 mm', thickness: '150～250 mm', ratio: '约 h=L/30～L/35（平板）', source: '教学量级假设，参考无梁楼盖概念', limits: '柱帽/柱托板/局部加厚用于冲切构造概念；不进行冲切验算' },
      { system: '压型钢板组合楼板', span: '2500～4000 mm（次梁间距）', thickness: '混凝土叠合层 80～120 mm', ratio: '压型钢板肋高 50～100 mm', source: '教学量级假设，参考组合楼板构造概念', limits: '钢板肋向与支承方向、施工/使用阶段差异仅定性；不作承载力/施工验算' },
      { system: '预制空心板', span: '3000～6000 mm', thickness: '120～240 mm', ratio: '板厚约 L/25～L/30', source: '教学量级假设，参考预制空心板构造概念', limits: '选用标准图集产品，非现场任意设计；支承长度仅教学值' },
      { system: '预制叠合板', span: '3000～6000 mm', thickness: '预制底板 60～80 mm + 叠合层 70～100 mm', ratio: '总厚 130～180 mm', source: '教学量级假设，参考叠合板构造概念', limits: '叠合面构造与施工支撑为概念，未做施工阶段验算' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = P;
  global.ARCHKB = global.ARCHKB || {};
  global.ARCHKB.floorParams = P;
})(typeof window !== 'undefined' ? window : globalThis);