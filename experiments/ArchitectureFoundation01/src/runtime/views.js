/* ArchitectureFoundation01 / camera views derived from the model bounding box.
 *
 * All four views are computed from the model, so changing parameters moves the cameras
 * with the building. Cameras are static per view (no animation of the camera), matching
 * the A04 requirement "平面/立面/剖面/三维总览 can be switched, clip shows the cut".
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  function fitOrtho(view, aspect) {
    const w = view.fit.w, h = view.fit.h;
    let halfW, halfH;
    if (w / h > aspect) { halfW = (w / 2) * 1.08; halfH = halfW / aspect; }
    else { halfH = (h / 2) * 1.08; halfW = halfH * aspect; }
    return { left: -halfW, right: halfW, top: halfH, bottom: -halfH, halfW, halfH };
  }

  function buildViews(model, aspect) {
    const b = model.bbox;
    // the overview camera must contain the EXPLODED state (static camera for the whole
    // clip), while plan/elevation/section stay fitted to the assembled model so they
    // correspond 1:1 to the 2D sheets.
    const env = (ARCHKB.assembly && ARCHKB.assembly.explodedEnvelope) ? ARCHKB.assembly.explodedEnvelope(model) : b;
    const [cx, cy, cz] = b.center;
    const [sx, sy, sz] = b.size;
    const envRadius = 0.5 * Math.sqrt(env.size[0] ** 2 + env.size[1] ** 2 + env.size[2] ** 2);
    const fov = 38;
    const dist = envRadius / Math.tan((fov / 2) * Math.PI / 180) * 1.06;
    const dir = [-0.62, -0.72, 0.32];
    const n = Math.hypot(...dir);
    const target = [env.center[0], env.center[1], b.center[2] + (env.max[2] - b.max[2]) * 0.35];

    const planLevel = model.levels.find(l => l.has_slab) || model.levels[0];
    const planCut = planLevel.elevation_mm + model.params.drawings.plan_cut_above_floor_mm;
    const jB = model.grid.axisY(model.params.drawings.section_axis);
    const cutY = jB >= 0 ? model.grid.y.positions[jB] : model.grid.y.positions[0];
    const far = Math.max(envRadius * 3, 40000);

    const views = {
      overview: {
        name: 'overview', kind: 'perspective', label: '三维总览',
        position: [target[0] + dir[0] / n * dist, target[1] + dir[1] / n * dist, target[2] + dir[2] / n * dist],
        target, up: [0, 0, 1], fov, clip: null,
        note: '透视总览；模型完整显示'
      },
      plan: {
        name: 'plan', kind: 'ortho', label: `平面（${planLevel.name} 剖切 +${model.params.drawings.plan_cut_above_floor_mm}）`,
        position: [cx, cy, b.max[2] + far], target: [cx, cy, 0], up: [0, 1, 0],
        fit: { w: sx, h: sy }, clip: { axis: 'z', keep: 'below', at_mm: planCut },
        note: `正交俯视，裁掉 z>${planCut} mm：显示 ${planLevel.name} 楼板、剖切柱与外墙带，对应 drawing plan_${planLevel.name}.svg`
      },
      elevation: {
        name: 'elevation', kind: 'ortho', label: '南立面',
        position: [cx, b.min[1] - far, cz], target: [cx, b.min[1], cz], up: [0, 0, 1],
        fit: { w: sx, h: sz }, clip: null,
        note: '正交南立面，无剖切'
      },
      section: {
        name: 'section', kind: 'ortho', label: `剖面（${model.params.drawings.section_axis} 轴）`,
        position: [cx, cutY - far, cz], target: [cx, cutY, cz], up: [0, 0, 1],
        fit: { w: sx, h: sz }, clip: { axis: 'y', keep: 'above', at_mm: cutY },
        note: `正交剖面，裁掉 y<${cutY} mm（保留剖切面之后的半栋）`
      }
    };

    for (const k of Object.keys(views)) {
      if (views[k].kind === 'ortho') {
        views[k].fit = Object.assign({}, views[k].fit, fitOrtho(views[k], aspect || 16 / 9));
      }
    }
    return views;
  }

  const views = { buildViews, fitOrtho };
  ARCHKB.views = views;
  if (typeof module !== 'undefined' && module.exports) module.exports = views;
})(typeof globalThis !== 'undefined' ? globalThis : this);