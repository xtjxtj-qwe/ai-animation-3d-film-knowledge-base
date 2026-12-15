/* ArchitectureFoundation05 / shared construction-state simulation.
 *
 * 施工动画不是“移动相机”：这里根据时间轴与阶段进度，逐对象计算可见性、浇筑高度、
 * 土体开挖/回填高度、钢筋揭示、模板进退与上部结构落位偏移。
 * 场景脚本只负责把本模块返回的状态映射到 Three.js；Node 测试用同一函数验证对象状态变化。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const units = ARCHKB.units || require('../../../ArchitectureFoundation01/src/core/units.js');
  const P = ARCHKB.foundationParams || require('../../config/foundation.js');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const SUPER_TYPES = new Set(['column', 'beam', 'slab', 'shear_wall', 'wall']);
  const CONCRETE_GROW_TYPES = new Set([
    'foundation_isolated_step', 'foundation_strip', 'foundation_combined', 'foundation_raft',
    'foundation_beam', 'pile_cap', 'box_base_slab', 'box_top_slab', 'box_wall'
  ]);

  function baseState() {
    return { visible: true, scaleY: 1, bottomAnchor: false, offset_mm: [0, 0, 0], rebar_reveal: false };
  }

  function stageIndexOf(seq, key) { return seq.indexOf(key); }

  /** 返回某全局帧在给定场景模型上的对象状态表 Map<id,state> 与阶段元数据。 */
  function computeStateMap(model, frame) {
    const t = P.timelineAt(frame);
    const seq = t.scenario === 'C' ? P.construction.stages.pile : P.construction.stages.shallow;
    const idx = t.stageIndex, sp = t.superProgress, p = t.stageProgress;
    const idxSetting = stageIndexOf(seq, 'setting_out');
    const idxExc = stageIndexOf(seq, 'excavation');
    const idxInspect = stageIndexOf(seq, 'inspection');
    const idxPile = stageIndexOf(seq, 'pile_install');
    const idxCushion = stageIndexOf(seq, 'cushion');
    const idxRebar = stageIndexOf(seq, 'rebar');
    const idxForm = stageIndexOf(seq, 'formwork');
    const idxConc = stageIndexOf(seq, 'concrete');
    const idxCure = stageIndexOf(seq, 'curing_strip');
    const idxBack = stageIndexOf(seq, 'backfill');
    const pileIds = model.components.filter(c => c.type === 'pile').map(c => c.id);
    const states = new Map();
    const list = model.components;

    for (const c of list) {
      const s = baseState();
      const a = c.attrs || {};
      /* 非施工章节（D 剖切 / TYPES 爆炸）：全模型静态，施工专属对象隐藏 */
      if (idx < 0) {
        if (['soil_excavation', 'formwork', 'setting_out'].includes(c.type)) s.visible = false;
        if (c.type === 'pit_boundary') s.visible = t.scenario === 'D';
        states.set(c.id, s); continue;
      }

      switch (c.type) {
        case 'setting_out':
          s.visible = idx >= idxSetting && idx <= idxInspect;
          break;
        case 'pit_boundary':
          s.visible = idx >= idxExc;
          break;
        case 'soil_excavation':
          if (t.scenario === 'C') { s.visible = false; break; }
          if (idx < idxExc) { s.visible = true; s.scaleY = 1; s.bottomAnchor = true; }
          else if (idx === idxExc) { s.visible = true; s.scaleY = Math.max(0.001, 1 - p); s.bottomAnchor = true; }
          else s.visible = false;
          break;
        case 'soil_backfill':
          if (idx < idxBack) s.visible = false;
          else { s.visible = true; s.scaleY = clamp(p, 0.001, 1); s.bottomAnchor = true; }
          break;
        case 'foundation_cushion':
          if (idx < idxCushion) s.visible = false;
          else if (idx === idxCushion) { s.visible = true; s.scaleY = clamp(p, 0.02, 1); s.bottomAnchor = true; }
          break;
        case 'rebar': {
          const ord = a.rebar_order == null ? 0 : a.rebar_order;
          if (idx < idxRebar) s.visible = false;
          else if (idx === idxRebar) { s.visible = ord <= p * 1.08; s.rebar_reveal = s.visible; }
          break;
        }
        case 'column_dowel': {
          const ord = a.rebar_order == null ? 0.1 : a.rebar_order;
          if (idx < idxRebar) s.visible = false;
          else if (idx === idxRebar) s.visible = ord <= p * 1.08;
          break;
        }
        case 'pile_dowel':
          s.visible = idx >= idxPile && (idx > idxPile || p > 0.55);
          break;
        case 'formwork': {
          const side = a.side || 'W';
          if (idx < idxForm) s.visible = false;
          else if (idx === idxForm) {
            s.visible = true;
            const slide = (1 - p) * 400;
            if (side === 'W') s.offset_mm[0] = -slide;
            if (side === 'E') s.offset_mm[0] = slide;
            if (side === 'S') s.offset_mm[1] = -slide;
            if (side === 'N') s.offset_mm[1] = slide;
          } else if (idx === idxCure) {
            s.visible = p < 0.5;
          } else if (idx > idxCure) s.visible = false;
          break;
        }
        case 'pile': {
          if (idx < idxPile) { s.visible = false; break; }
          if (idx === idxPile) {
            const oi = pileIds.indexOf(c.id);
            const ord = pileIds.length <= 1 ? 0 : oi / pileIds.length;
            const local = clamp((p - ord * 0.75) / 0.25, 0, 1);
            s.visible = local > 0;
            s.offset_mm[2] = (1 - local) * 3500; // 从上方 3.5m 落位到桩顶标高
          }
          break;
        }
        default:
          if (CONCRETE_GROW_TYPES.has(c.type)) {
            if (idx < idxConc) s.visible = false;
            else if (idx === idxConc) { s.visible = true; s.scaleY = clamp(p, 0.02, 1); s.bottomAnchor = true; }
          } else if (SUPER_TYPES.has(c.type)) {
            if (sp != null) {
              const ord = a.super_order == null ? 0.5 : a.super_order;
              if (sp < ord) s.visible = false;
              else {
                const local = clamp((sp - ord) / 0.12, 0, 1);
                const drop = t.scenario === 'B' || t.scenario === 'C' ? 1200 : 1800;
                s.offset_mm[2] = (1 - local) * drop;
              }
            }
          }
      }
      states.set(c.id, s);
    }
    return {
      frame: t.frame, chapterId: t.chapterId, scenario: t.scenario, stageIndex: idx, stageKey: t.stageKey,
      stageProgress: p, superProgress: sp, explode: t.explode, cut: t.cut,
      states, summary: summarize(states, model)
    };
  }

  function summarize(states, model) {
    let visible = 0, above = 0;
    for (const c of model.components) {
      const s = states.get(c.id);
      if (s && s.visible) { visible++; if (c.bbox.max[2] > 0) above++; }
    }
    return { visible, above_ground_visible: above, total: model.components.length };
  }

  const api = { computeStateMap, SUPER_TYPES, CONCRETE_GROW_TYPES };
  ARCHKB.simulation05 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);