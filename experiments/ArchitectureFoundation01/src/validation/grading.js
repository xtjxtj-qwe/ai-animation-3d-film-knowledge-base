/* ArchitectureFoundation01 / quality grading (acceptance standard implementation).
 *
 * A label is granted only when the checks that DEFINE it pass. Pretty renders, frame
 * counts and "it looks like a building" never raise the label (see
 * 00_Overview/DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md).
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const LABELS = ['VISUAL_ONLY', 'GEOMETRY_VALIDATED', 'STRUCTURE_VALIDATED', 'KINEMATICS_VALIDATED', 'PHYSICS_VALIDATED', 'ENGINEERING_VALIDATED'];

  function allPass(group, summary) {
    const g = summary.byGroup[group];
    return !!g && g.passed === g.total;
  }

  function grade(input) {
    const mc = input.modelChecks.summary;
    const dc = input.drawingChecks.summary;
    const A = allPass('A', mc), B = allPass('B', mc), C = allPass('C', mc), D = allPass('D', mc);
    const E = dc.ok;
    const browserOk = input.browser ? input.browser.summary.ok : false;

    const criteria = [
      { id: 'VISUAL_ONLY', label: 'VISUAL_ONLY', satisfied: true, evidence: '场景与关键帧已渲染（renders/）' },
      {
        id: 'GEOMETRY_VALIDATED', label: 'GEOMETRY_VALIDATED',
        satisfied: A && B && D && E && browserOk,
        evidence: `A 参数轴网 ${mc.byGroup.A.passed}/${mc.byGroup.A.total}、B 构件 ${mc.byGroup.B.passed}/${mc.byGroup.B.total}、D 板与空间 ${mc.byGroup.D.passed}/${mc.byGroup.D.total}、E 图纸 ${dc.passed}/${dc.total}、浏览器 ${input.browser ? input.browser.summary.passed + '/' + input.browser.summary.total : 'n/a'}`
      },
      {
        id: 'STRUCTURE_VALIDATED', label: 'STRUCTURE_VALIDATED',
        satisfied: A && B && C && D && E && browserOk,
        evidence: `在 GEOMETRY 基础上要求 C 支承关系 ${mc.byGroup.C.passed}/${mc.byGroup.C.total} 全通过（关系可解析、真实面接触、梁顶=板底=柱顶、柱逐层搭接、墙带贴柱、基础承柱）`
      },
      {
        id: 'KINEMATICS_VALIDATED', label: 'KINEMATICS_VALIDATED',
        satisfied: false,
        evidence: '不适用：本阶段对象是静态建筑，不含运动副/驱动；拆解动画是显示层（explode factor），不是结构运动学。留待楼梯/电梯等模块'
      },
      {
        id: 'PHYSICS_VALIDATED', label: 'PHYSICS_VALIDATED',
        satisfied: false,
        evidence: '未做：无材料、荷载、接触力、地震/风、施工过程受力。按阶段纪律不做高精度仿真'
      },
      {
        id: 'ENGINEERING_VALIDATED', label: 'ENGINEERING_VALIDATED',
        satisfied: false,
        evidence: '未做：无规范依据、无配筋/承载力计算、无外部工程复核。所有尺寸为教学演示参数'
      }
    ];

    const achieved = criteria.filter(c => c.satisfied).map(c => c.label);
    const label = achieved[achieved.length - 1] || 'VISUAL_ONLY';
    return {
      label,
      labels_order: LABELS,
      criteria,
      achieved,
      not_claimed: criteria.filter(c => !c.satisfied).map(c => ({ label: c.label, reason: c.evidence })),
      rule: '标签只能由对应检查全通过获得；渲染质量、帧数、动画流畅度不构成升级依据'
    };
  }

  const grading = { grade, LABELS };
  ARCHKB.grading = grading;
  if (typeof module !== 'undefined' && module.exports) module.exports = grading;
})(typeof globalThis !== 'undefined' ? globalThis : this);