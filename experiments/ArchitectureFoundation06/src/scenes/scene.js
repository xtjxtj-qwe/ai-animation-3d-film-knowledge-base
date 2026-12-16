/* ARCH-18 地下结构、防水与回填 · Three.js 教学场景
 * 唯一参数源 config/basement.js + 统一模型 model18.js + 施工状态机 simulation18.js。
 * 本文件只负责把 AABB 构件与施工状态映射为 Three.js 对象；所有尺寸换算只在这里发生。
 */
(function () {
  'use strict';

  var ARCHKB = window.ARCHKB || {};
  var P = ARCHKB.basementParams || {};
  var M = ARCHKB.model18;
  var SIM = ARCHKB.simulation18;
  var S = 0.001, CX = 30000, CY = 22000;
  var FAR = 1e9;

  var SCENARIOS = ['FULL', 'SECTION', 'WP_A', 'WP_B', 'NODE_WALL_SLAB', 'NODE_JOINT',
    'NODE_PIPE', 'BACKFILL_BEFORE', 'BACKFILL_DURING', 'BACKFILL_AFTER'];
  var STAGES = ['S00', 'S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09'];

  // 图层键（group）与中文说明
  var LAYERS = {
    structure: '结构', waterproof: '防水', node: '节点', soil: '土层',
    water: '地下水位', backfill: '回填', superstructure: '地上主体'
  };

  // 构件基色
  var COLORS = {
    basement_slab: 0xbfc6cd, wall_exterior: 0xb2bac2, wall_interior: 0xaab2ba,
    basement_column: 0xc2c8ce, basement_beam: 0xb8c0c7, roof_slab: 0xc7ccd2,
    cushion: 0x7d7669,
    superstructure_column: 0xd7dde3, superstructure_slab: 0xdde2e7,
    wp_membrane: 0xff7ab8, wp_coating: 0x9b7bf0, wp_protection: 0x2fc99b,
    wp_extra: 0xffd166,
    waterstop_plate: 0xe74c3c, waterstop_band: 0xd63c6f,
    sleeve: 0xe67e22, pipe: 0xd35400,
    joint_post_pour: 0xc0392b, joint_construction: 0xe08e2d,
    soil_layer: 0x9c8b6e, soil_excavation: 0x2e6e8e,
    groundwater: 0x3aa6e8,
    backfill: 0x8a6b4a, top_soil: 0x6f8f5a, restored_ground: 0x9aa87a
  };
  // WP_A / WP_B 体系区分：主防水层（卷材/涂膜）按体系上色。
  var WP_SYSTEM_COLOR = { wp_A: 0xff7ab8, wp_B: 0x9b7bf0 };
  // ARCH-18-FIX-02：保护层与附加层属于不同材料，不能与主防水层同色。
  // 原因有二：(1) 教学正确性——卷材与细石混凝土保护层必须能在画面上区分；
  // (2) 视频证据——若保护层与卷材同色，其厚度"生长"在远景中几乎不改变像素，
  //     S03 段会出现 ≥0.5s 的画面冻结（V05 失败）。此处仅改渲染配色，
  //     不改变任何构件几何、尺寸、参数、阶段归属与真实性等级。
  var WP_PROT_COLOR = { wp_A: 0x2fc99b, wp_B: 0x2f8fd6 };   // 保护层：绿 / 青蓝
  var WP_EXTRA_COLOR = { wp_A: 0xffd166, wp_B: 0xf08a24 };  // 附加层/找平层：黄 / 橙

  var state = {
    scenario: 'FULL',
    stage: 'S00',
    progress: 0.02,
    view: 'overview',
    layers: { structure: true, waterproof: true, node: true, soil: true, water: true, backfill: true, superstructure: true },
    showEdges: true
  };

  var renderer, scene, camera, groupRoot;
  var meshMap = new Map();
  var model = null, currentState = null;
  var ready = false, bootError = null;
  var lineMat = null;
  var cam = { theta: 0.62, phi: 1.08, radius: 88, target: new THREE.Vector3(0, -6, 0) };

  // 剖切平面：X 向竖向切面（保留 x<=constant），水平下扫切面（保留 y<=constant）
  var clipX = new THREE.Plane(new THREE.Vector3(-1, 0, 0), FAR);
  var clipY = new THREE.Plane(new THREE.Vector3(0, -1, 0), FAR);
  var cut = { x: null, y: null };

  var CAM_PRESETS = {
    overview: { theta: 0.62, phi: 1.08, radius: 88, tx: 0, ty: -6, tz: 0 },
    section: { theta: 0.78, phi: 1.16, radius: 74, tx: 0, ty: -7, tz: 0 },
    slab_node: { theta: 0.66, phi: 1.12, radius: 14, tx: -14, ty: -5.6, tz: -9 },
    joint_node: { theta: 0.72, phi: 1.10, radius: 12, tx: -13, ty: -3.2, tz: -11 },
    pipe_node: { theta: 0.68, phi: 1.14, radius: 11, tx: -13, ty: -3.0, tz: -11 },
    backfill: { theta: 0.50, phi: 1.22, radius: 52, tx: 0, ty: -2.5, tz: 12 },
    plan: { theta: 0.0001, phi: 1.48, radius: 74, tx: 0, ty: -4, tz: 0 }
  };

  /* ---------- 基础工具 ---------- */
  function W(x, y, z) { return [(x - CX) * S, z * S, -(y - CY) * S]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function groupOf(comp) {
    if (comp.group && LAYERS[comp.group]) return comp.group;
    var t = comp.type || '';
    if (t === 'groundwater') return 'water';
    if (t === 'soil_layer' || t === 'soil_excavation') return 'soil';
    if (t === 'backfill' || t === 'top_soil' || t === 'restored_ground') return 'backfill';
    if (t.indexOf('superstructure') === 0) return 'superstructure';
    if (t === 'waterstop_plate' || t === 'waterstop_band' || t === 'sleeve' ||
      t === 'pipe' || t === 'joint_post_pour' || t === 'joint_construction') return 'node';
    if (t.indexOf('wp_') === 0) return 'waterproof';
    return 'structure';
  }

  function isTransparent(comp) {
    var t = comp.type || '';
    if (t === 'groundwater') return true;
    if (t === 'soil_layer' || t === 'soil_excavation') return true;
    if (t === 'backfill' || t === 'top_soil' || t === 'restored_ground') return true;
    return false;
  }
  function baseOpacity(comp) {
    var t = comp.type || '';
    if (t === 'groundwater') return 0.26;
    if (t === 'soil_excavation') return 0.38;
    if (t === 'soil_layer') return 0.30;
    if (t === 'backfill') return 0.85;
    if (t === 'top_soil' || t === 'restored_ground') return 0.9;
    return 1;
  }

  /* ---------- 材质与几何 ---------- */
  function colorOf(comp) {
    var t = comp.type || '';
    var sys = comp.system;
    if (t === 'wp_protection' && WP_PROT_COLOR[sys]) return WP_PROT_COLOR[sys];
    if (t === 'wp_extra' && WP_EXTRA_COLOR[sys]) return WP_EXTRA_COLOR[sys];
    var c = COLORS[t];
    if (t.indexOf('wp_') === 0 && WP_SYSTEM_COLOR[sys]) {
      c = WP_SYSTEM_COLOR[sys];
    }
    return c == null ? 0xa0a8b0 : c;
  }

  function makeMaterial(comp) {
    var trans = isTransparent(comp);
    var mat = new THREE.MeshLambertMaterial({
      color: colorOf(comp),
      transparent: trans,
      opacity: baseOpacity(comp),
      depthWrite: !trans,
      side: THREE.DoubleSide
    });
    mat.clippingPlanes = [clipX, clipY];
    mat.clipShadows = true;
    return mat;
  }

  function lineMaterial() {
    if (lineMat) return lineMat;
    lineMat = new THREE.LineBasicMaterial({ color: 0x1f2a33, transparent: true, opacity: 0.42 });
    lineMat.clippingPlanes = [clipX, clipY];
    return lineMat;
  }

  function disposeGroup() {
    if (!groupRoot) return;
    groupRoot.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material !== lineMat) o.material.dispose();
    });
    scene.remove(groupRoot);
    groupRoot = null;
    meshMap = new Map();
  }

  function buildMeshes() {
    disposeGroup();
    groupRoot = new THREE.Group();
    groupRoot.name = 'ARCH18-' + state.scenario;
    scene.add(groupRoot);
    if (!model || !model.components) return;
    for (var i = 0; i < model.components.length; i++) {
      var comp = model.components[i];
      var sx = num(comp.size && comp.size[0], 0) * S;
      var sy = num(comp.size && comp.size[1], 0) * S;
      var sz = num(comp.size && comp.size[2], 0) * S;
      // 世界坐标：x=X, y=Z(竖向), z=-Y —— 因此 Box 的 高/深 分别为 sz / sy
      var geo = new THREE.BoxGeometry(Math.max(sx, 0.001), Math.max(sz, 0.001), Math.max(sy, 0.001));
      var mat = makeMaterial(comp);
      var mesh = new THREE.Mesh(geo, mat);
      mesh.name = comp.id;
      var base = W(num(comp.center && comp.center[0], 0), num(comp.center && comp.center[1], 0), num(comp.center && comp.center[2], 0));
      mesh.position.set(base[0], base[1], base[2]);
      var g = groupOf(comp);
      if (g === 'soil' || g === 'backfill') mesh.renderOrder = 1;
      if (g === 'water') mesh.renderOrder = 2;
      mesh.userData = { id: comp.id, type: comp.type, group: g, system: comp.system };
      groupRoot.add(mesh);

      var edge = null;
      if (state.showEdges && g !== 'soil' && g !== 'water' && g !== 'backfill') {
        var eg = new THREE.EdgesGeometry(geo);
        edge = new THREE.LineSegments(eg, lineMaterial());
        edge.userData.id = comp.id + '-edge';
        mesh.add(edge);
      }
      meshMap.set(comp.id, {
        mesh: mesh, edge: edge, comp: comp, group: g,
        baseX: base[0], baseY: base[1], baseZ: base[2],
        sizeZ: sz, minZ: num(comp.bbox && comp.bbox.min && comp.bbox.min[2], 0) * S,
        baseTransparent: isTransparent(comp), baseOpacity: baseOpacity(comp)
      });
    }
  }

  /* ---------- 施工状态应用 ---------- */
  function normalizeStates(res) {
    if (!res) return null;
    var s = res.states;
    if (!s) return null;
    if (s instanceof Map) return s;
    if (typeof s === 'object') return s;
    return null;
  }
  function getStateFor(states, id) {
    if (!states) return null;
    if (states instanceof Map) return states.get(id) || null;
    return states[id] || null;
  }
  function readOffset(v) {
    if (Array.isArray(v) && v.length >= 3) return [num(v[0], 0), num(v[1], 0), num(v[2], 0)];
    if (v && typeof v === 'object') {
      if ('x' in v || 'y' in v || 'z' in v) return [num(v.x, 0), num(v.y, 0), num(v.z, 0)];
    }
    return [0, 0, 0];
  }

  function stageInfo() {
    var arr = P.stages || (P.construction && P.construction.stages) || [];
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if ((s.id || s.key || s.stage) === state.stage) return s;
    }
    if (currentState && currentState.stage) return currentState.stage;
    return null;
  }
  function stageLabel() {
    var s = stageInfo();
    if (!s) return state.stage;
    return s.label || s.name || s.title || s.id || s.key || state.stage;
  }
  function assumptionsText() {
    var a = P.assumptions;
    if (!a) return '全部尺寸/土层/水位/工期为教学假设，非工程设计与规范符合性依据。';
    if (Array.isArray(a)) return a.slice(0, 2).join('；');
    if (typeof a === 'object') {
      var vals = Object.keys(a).slice(0, 2).map(function (k) { return a[k]; });
      return vals.join('；');
    }
    return String(a);
  }

  function applyState() {
    if (!model) return;
    var res = null;
    try { res = SIM.stateAtProgress(state.stage, state.progress, state.scenario); }
    catch (e1) {
      try { res = SIM.stateAt(state.stage, state.scenario); } catch (e2) { res = null; }
    }
    currentState = res || { stage: state.stage, states: null, summary: null };
    var states = normalizeStates(res);

    var visibleCount = 0;
    for (var i = 0; i < model.components.length; i++) {
      var comp = model.components[i];
      var rec = meshMap.get(comp.id);
      if (!rec) continue;
      var st = getStateFor(states, comp.id) || {};
      var vis = st.visible !== false;
      // 坑外土层由状态机保持可见，坑内可开挖土层按进度退场；此处不再强制整组常显。
      if (!state.layers[rec.group]) vis = false;
      rec.mesh.visible = vis;
      if (rec.edge) rec.edge.visible = vis && state.showEdges;
      if (!vis) continue;
      visibleCount++;

      var sc = st.scaleY == null ? 1 : num(st.scaleY, 1);
      rec.mesh.scale.set(1, sc, 1);
      var y = rec.baseY;
      var anchor = st.bottomAnchor;
      if (anchor === true || (anchor == null && sc < 0.999)) y = rec.minZ + rec.sizeZ * sc / 2;

      var off = readOffset(st.offset_mm);
      rec.mesh.position.set(
        rec.baseX + off[0] * S,
        y + off[2] * S,
        rec.baseZ - off[1] * S
      );

      var mat = rec.mesh.material;
      var op = st.opacity == null ? rec.baseOpacity : clamp(num(st.opacity, rec.baseOpacity), 0, 1);
      if (rec.group === 'soil' && op < 0.12) op = 0.12;
      mat.opacity = op;
      var wantTrans = rec.baseTransparent || op < 0.999;
      mat.transparent = wantTrans;
      mat.depthWrite = !wantTrans;
    }
    if (currentState.summary && typeof currentState.summary === 'object') {
      currentState.summary.visible = visibleCount;
    } else {
      currentState.summary = { visible: visibleCount, total: model.components.length };
    }
    applyCut();
    updateHud();
    render();
  }

  function applyCut() {
    clipX.constant = cut.x == null ? FAR : cut.x;
    clipY.constant = cut.y == null ? FAR : cut.y;
  }

  /* ---------- HUD / 图例 ---------- */
  function updateHud() {
    var hud = document.getElementById('hud');
    if (!hud || !model) return;
    var summary = currentState && currentState.summary ? currentState.summary : {};
    var total = model.components ? model.components.length : 0;
    var visible = summary.visible == null ? total : summary.visible;
    var grading = (P.meta && P.meta.grading_ceiling) || 'STRUCTURE_VALIDATED';
    var label = model.scenarioLabel || (P.scenarioLabels && P.scenarioLabels[state.scenario]) || state.scenario;
    var teachCount = 0;
    for (var i = 0; i < total; i++) {
      var a = model.components[i].attrs;
      if (a && (a.teaching_assumption || a.visual_only || a.teaching_only)) teachCount++;
    }
    hud.innerHTML =
      '<div class="hud-title">ARCH-18 · 地下结构、防水与回填</div>' +
      '<div class="hud-row">场景 <b>' + esc(state.scenario) + '</b> · ' + esc(label) + '</div>' +
      '<div class="hud-row">阶段 <b>' + esc(state.stage) + '</b> · ' + esc(stageLabel()) + ' · 进度 ' + Number(state.progress).toFixed(2) + ' · 可见构件 ' + visible + '/' + total + '</div>' +
      '<div class="hud-row">几何 hash <b>' + esc(model.hash) + '</b> · 全量 hash <b>' + esc(model.hashFull) + '</b></div>' +
      '<div class="hud-row">真实性等级 <b style="color:#9fe0b0">' + esc(grading) + '</b> · 教学假设构件 ' + teachCount + '</div>' +
      '<div class="hud-row hud-warn">教学假设提示：' + esc(assumptionsText()) + '</div>';

    var legend = document.getElementById('legend');
    if (legend) {
      var items = [
        ['#b2bac2', '混凝土结构'], ['#ff7ab8', 'WP_A 卷材'], ['#9b7bf0', 'WP_B 涂料'],
        ['#2fc99b', '防水保护层'], ['#e74c3c', '止水/节点'], ['#9c8b6e', '土层'],
        ['#3aa6e8', '地下水位'], ['#8a6b4a', '分层回填'], ['#d7dde3', '地上主体']
      ];
      legend.innerHTML = items.map(function (it) {
        return '<span class="lg"><i style="background:' + it[0] + '"></i>' + it[1] + '</span>';
      }).join('');
    }
  }

  /* ---------- 渲染 / 相机 ---------- */
  function render() {
    if (!renderer || !camera || !scene) return;
    renderer.render(scene, camera);
  }
  function applyView(name) {
    state.view = name || 'overview';
    var p = CAM_PRESETS[state.view] || CAM_PRESETS.overview;
    cam.theta = p.theta; cam.phi = p.phi; cam.radius = p.radius;
    cam.target.set(p.tx || 0, p.ty || 0, p.tz || 0);
    // 节点场景尽量聚焦到真实节点构件中心
    var focusIds = null;
    if (state.view === 'slab_node') focusIds = ['NODE_WS_EXTRA', 'NODE_WS_PLATE', 'SLAB_BASE'];
    else if (state.view === 'joint_node') focusIds = ['NODE_JOINT_BAND', 'NODE_JOINT_STRIP'];
    else if (state.view === 'pipe_node') focusIds = ['NODE_PIPE_SLEEVE', 'NODE_PIPE_BODY', 'NODE_PIPE_RING'];
    if (focusIds && model && model.byId) {
      var sx = 0, sy = 0, sz = 0, n = 0;
      for (var i = 0; i < focusIds.length; i++) {
        var c = model.byId instanceof Map ? model.byId.get(focusIds[i]) : model.byId[focusIds[i]];
        if (c && c.center) {
          var w = W(c.center[0], c.center[1], c.center[2]);
          sx += w[0]; sy += w[1]; sz += w[2]; n++;
        }
      }
      if (n) cam.target.set(sx / n, sy / n, sz / n);
    }
    updateCamera();
    render();
  }
  function updateCamera() {
    if (!camera) return;
    var r = cam.radius, cp = Math.cos(cam.phi);
    camera.position.set(
      cam.target.x + r * cp * Math.sin(cam.theta),
      cam.target.y + r * Math.sin(cam.phi),
      cam.target.z + r * cp * Math.cos(cam.theta)
    );
    camera.lookAt(cam.target);
    camera.updateMatrixWorld();
  }
  function bindPointer() {
    if (!renderer) return;
    var el = renderer.domElement;
    var drag = false, lx = 0, ly = 0;
    el.addEventListener('pointerdown', function (e) { drag = true; lx = e.clientX; ly = e.clientY; });
    window.addEventListener('pointerup', function () { drag = false; });
    window.addEventListener('pointermove', function (e) {
      if (!drag) return;
      cam.theta -= (e.clientX - lx) * 0.008;
      cam.phi = clamp(cam.phi - (e.clientY - ly) * 0.006, 0.08, 1.52);
      lx = e.clientX; ly = e.clientY;
      updateCamera(); render();
    });
    el.addEventListener('wheel', function (e) {
      cam.radius = clamp(cam.radius * (1 + Math.sign(e.deltaY) * 0.08), 6, 160);
      updateCamera(); render(); e.preventDefault();
    }, { passive: false });
  }

  /* ---------- 公共 API ---------- */
  function setScenario(s) {
    s = String(s || 'FULL').toUpperCase();
    if (SCENARIOS.indexOf(s) < 0) s = 'FULL';
    state.scenario = s;
    if (M && M.build) {
      try { model = M.build({ scenario: s }); } catch (e) { bootError = String(e && e.stack || e); }
    }
    buildMeshes();
    if (s === 'SECTION') { cut.x = 0; applyView('section'); }
    else if (s === 'NODE_WALL_SLAB') applyView('slab_node');
    else if (s === 'NODE_JOINT') applyView('joint_node');
    else if (s === 'NODE_PIPE') applyView('pipe_node');
    else if (s.indexOf('BACKFILL') === 0) applyView('backfill');
    else applyView('overview');
    applyState();
    return getInfo();
  }

  function setStage(s, progress) {
    if (typeof s === 'number') s = 'S' + String(s).padStart(2, '0');
    s = String(s || 'S00').toUpperCase();
    if (STAGES.indexOf(s) < 0) s = 'S00';
    state.stage = s;
    state.progress = progress == null ? (SIM.LEGACY_PROGRESS || 0.02) : clamp(num(progress, 0), 0, 1);
    applyState();
    return getInfo();
  }

  function setProgress(v) {
    state.progress = clamp(num(v, 0), 0, 1);
    applyState();
    return getInfo();
  }

  function setLayer(k, on) {
    if (typeof k === 'object' && k) {
      for (var key in k) if (LAYERS[key]) state.layers[key] = !!k[key];
      applyState(); return getInfo();
    }
    var alias = { '结构': 'structure', '防水': 'waterproof', '节点': 'node', '土层': 'soil',
      '水位': 'water', '地下水位': 'water', '回填': 'backfill', '地上主体': 'superstructure' };
    var key2 = alias[k] || k;
    if (LAYERS[key2]) state.layers[key2] = !!on;
    applyState();
    return getInfo();
  }

  function setCut(axis, value) {
    if (axis && typeof axis === 'object') {
      if ('x' in axis) cut.x = axis.x == null ? null : num(axis.x, null);
      if ('y' in axis) cut.y = axis.y == null ? null : num(axis.y, null);
      applyState(); return getCut();
    }
    var a = String(axis == null ? 'none' : axis).toLowerCase();
    if (a === 'none' || a === 'off' || a === 'reset' || a === 'all') {
      cut.x = null; cut.y = null;
    } else if (a === 'x' || a === 'vertical' || a === 'v') {
      if (arguments.length < 2 || value === 'toggle') cut.x = cut.x == null ? 0 : null;
      else cut.x = value == null ? null : num(value, null);
    } else if (a === 'y' || a === 'horizontal' || a === 'h' || a === 'sweep') {
      if (arguments.length < 2 || value === 'toggle') cut.y = cut.y == null ? 0 : null;
      else cut.y = value == null ? null : num(value, null);
    } else if (a === 'section') {
      cut.x = 0;
    }
    applyState();
    return getCut();
  }
  function getCut() { return { x: cut.x, y: cut.y }; }

  function setOption(k, v) {
    if (k === 'edges' || k === 'showEdges') state.showEdges = !!v;
    else state[k] = v;
    applyState();
    return getInfo();
  }
  function setCinema(on) {
    var ids = ['hud', 'legend', 'panel'];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) el.style.display = on ? 'none' : '';
    }
    var hint = document.querySelector('.hint');
    if (hint) hint.style.display = on ? 'none' : '';
  }

  function getInfo() {
    var s = currentState && currentState.summary ? currentState.summary : {};
    return {
      ready: ready, bootError: bootError,
      scenario: state.scenario, stage: state.stage, progress: state.progress, stageLabel: stageLabel(), view: state.view,
      label: model ? (model.scenarioLabel || state.scenario) : '',
      hash: model ? model.hash : null, hashFull: model ? model.hashFull : null,
      components: model && model.components ? model.components.length : 0,
      relations: model && model.relations ? model.relations.length : 0,
      visible: s.visible == null ? 0 : s.visible, total: s.total == null ? 0 : s.total,
      meshCount: meshMap.size, layers: { ...state.layers }, cut: getCut(),
      grading: (P.meta && P.meta.grading_ceiling) || null,
      three: typeof THREE !== 'undefined' ? THREE.REVISION : null,
      canvas: renderer ? { width: renderer.domElement.width, height: renderer.domElement.height } : null
    };
  }
  function getScene() {
    if (!model) return null;
    return {
      scenario: state.scenario, stage: state.stage,
      hash: model.hash, hashFull: model.hashFull, label: model.scenarioLabel,
      components: (model.components || []).map(function (c) {
        return { id: c.id, type: c.type, group: c.group, system: c.system, bbox: c.bbox };
      }),
      relations: (model.relations || []).map(function (r) {
        return { id: r.id, kind: r.kind, from: r.from, to: r.to };
      }),
      stateSummary: currentState ? currentState.summary : null
    };
  }
  function probe() {
    render();
    if (!renderer) return { nonBackgroundRatio: 0, glError: -1 };
    var gl = renderer.getContext();
    var w = renderer.domElement.width, h = renderer.domElement.height;
    var px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    var nonBg = 0;
    for (var i = 0; i < px.length; i += 16) {
      if (Math.abs(px[i] - 15) > 10 || Math.abs(px[i + 1] - 20) > 10 || Math.abs(px[i + 2] - 26) > 10) nonBg++;
    }
    var sampled = Math.ceil(px.length / 16);
    return {
      nonBackgroundRatio: nonBg / sampled, sampled: sampled, width: w, height: h,
      glError: gl.getError(), meshCount: meshMap.size, scenario: state.scenario, stage: state.stage
    };
  }
  function probeCamera() {
    return {
      position: camera ? camera.position.toArray() : null, target: cam.target.toArray(),
      radius: cam.radius, theta: cam.theta, phi: cam.phi, view: state.view
    };
  }
  function probeComponent(id) {
    var rec = meshMap.get(String(id));
    if (!rec) return null;
    var st = currentState ? normalizeStates(currentState) : null;
    var stateRec = getStateFor(st, String(id)) || {};
    return {
      id: String(id), visible: rec.mesh.visible,
      scaleY: rec.mesh.scale.y,
      position: rec.mesh.position.toArray(),
      opacity: rec.mesh.material ? rec.mesh.material.opacity : null,
      stateVisible: stateRec.visible === true,
      progress: stateRec.progress == null ? null : stateRec.progress
    };
  }
  function probeComponents(ids) {
    var list = Array.isArray(ids) ? ids : [ids];
    var out = {};
    for (var i = 0; i < list.length; i++) out[list[i]] = probeComponent(list[i]);
    return out;
  }

  var ARCH18 = {
    ready: false,
    get model() { return model; },
    get state() { return currentState; },
    get camera() { return camera; },
    setScenario: setScenario, setStage: setStage, setProgress: setProgress,
    setLayer: setLayer, setCut: setCut,
    setCamera: applyView, setView: applyView, setOption: setOption, setCinema: setCinema,
    getCut: getCut, getInfo: getInfo, getScene: getScene, probe: probe, probeCamera: probeCamera,
    probeComponent: probeComponent, probeComponents: probeComponents,
    W: W, getModel: function () { return model; }, getState: function () { return currentState; }
  };
  window.ARCH18 = ARCH18;

  /* ---------- 初始化 ---------- */
  function init() {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
      renderer.setSize(window.innerWidth || 1280, window.innerHeight || 720);
      renderer.localClippingEnabled = true;
      renderer.setClearColor(0x0f141a, 1);
      var mount = document.getElementById('scene');
      (mount || document.body).appendChild(renderer.domElement);
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0f141a);
      camera = new THREE.PerspectiveCamera(42, (window.innerWidth || 1280) / (window.innerHeight || 720), 0.1, 2000);
      var amb = new THREE.AmbientLight(0xffffff, 0.72);
      var dir = new THREE.DirectionalLight(0xffffff, 0.65);
      dir.position.set(40, 80, 50);
      scene.add(amb); scene.add(dir);
      window.addEventListener('resize', function () {
        if (!renderer) return;
        renderer.setSize(window.innerWidth, window.innerHeight);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        render();
      });
      bindPointer();
    } catch (e) {
      bootError = String(e && e.stack || e);
      console.error(e);
      return;
    }
    if (!M || !M.build) bootError = 'model18 missing';
    if (!SIM || !SIM.stateAtProgress || !SIM.stateAt) bootError = (bootError ? bootError + ' | ' : '') + 'simulation18 missing';
    try {
      setScenario('FULL');
      setStage('S00');
    } catch (e) {
      bootError = String(e && e.stack || e);
      console.error(e);
    }
    if (!bootError) ready = true;
    ARCH18.ready = ready;
  }

  function boot() {
    init();
    window.__ready = ready;
  }
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
