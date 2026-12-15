/* ArchitectureFoundation04 / Stage19 browser scene.
 *
 * 真实物体运动与相机运动分离：
 *   - 构件运动来自 model.kinematics（lift / rotate），通过世界坐标 probe 可验证；
 *   - 相机运动来自 cameras.path 关键帧，通过 probeCamera 独立验证；
 *   - 施工顺序来自 construction.p3_steps，按构件 install_frame 逐层显隐（FIX-03）。
 *
 * FIX-04：坡道用真实倾斜三角网格；FIX-05：街区用 Three.js InstancedMesh + 三档 LOD +
 *         浏览器内实测性能探针（runPerf），draw calls / 帧耗时来自 renderer.info 与 performance.now。
 *
 * 模型 mm → 世界 m：W(x,y,z) = [(x-CX)*S, z*S, -(y-CY)*S]
 */
(function () {
  'use strict';
  const KB = window.ARCHKB || (window.ARCHKB = {});
  const S = 0.001, CX = 90000, CY = 70000;
  const W = p => [(p[0] - CX) * S, p[2] * S, -(p[1] - CY) * S];
  const $ = id => document.getElementById(id);

  let model, checks, meshes, instGroups, scene, camera, renderer, ortho = false;
  let layoutKey = 'A', distribution = 'A', frame = 0, view = 'bird';
  let camTarget = new THREE.Vector3(0, 0, 0);
  /* 默认手动 LOD：保证逐层施工与结构显隐证据不被自动切换遮蔽；setLODAuto(true) 可启用距离驱动 */
  let lodLevel = 'near', lodAuto = false;

  const PALETTE = {
    site_boundary: 0xe0b341, control_line: 0x8f7bd8, terrace: 0x2c4a38,
    ramp: 0xe0c060, road: 0x35404f, gate: 0x58c4dd, plaza: 0x66788c,
    green: 0x3c6b45, urban_block: 0x3a4553, urban_building: 0x7d8fa6,
    foundation: 0x8c8378, column: 0xb9c6d2, beam: 0x9fb1c2, slab: 0xc3ccd4,
    envelope: 0x6f8ea8, tower_crane: 0xe4a13a, construction_elevator: 0xd97c45,
    scaffold: 0xa98b6a, site_clearing: 0x8a6d55
  };
  const MODULE_COLOR = { 'U-SMALL': 0x7d8fa6, 'U-MID': 0x68809d, 'U-LARGE': 0x556e8c };
  const colorOf = c => PALETTE[c.type] || (c.group === 'temporary' ? 0xc98b5a : 0xa9b6c4);

  const LINE_TYPES = new Set(['site_boundary', 'control_line']);
  const OVERLAY_Y = {
    urban_block: 0.03, site_clearing: 0.05, fence: 0.05,
    road: 0.08, plaza: 0.10, green: 0.12, gate: 0.14, ramp: 0.16
  };

  function terraceTop(mmY) {
    const terraces = model.params04.site.terraces;
    const t = terraces.find(x => mmY >= x.y0 && mmY < x.y1) || terraces[0];
    return t.z * S;
  }

  function disposeScene() {
    if (!scene) return;
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    scene = null;
  }

  function makeRampMesh(c) {
    /* FIX-04：真实倾斜坡面（BufferGeometry，4 顶点 / 2 三角形），非水平盒体 */
    const sf = c.attrs.surface;
    const verts = [];
    for (const v of sf.vertices) {
      const w = W(v);
      verts.push(w[0], w[1], w[2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex([sf.triangles[0][0], sf.triangles[0][1], sf.triangles[0][2],
      sf.triangles[1][0], sf.triangles[1][1], sf.triangles[1][2]]);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({
      color: colorOf(c), side: THREE.DoubleSide, transparent: true, opacity: 0.85
    }));
    return mesh;
  }

  /* FIX-05A：街区体量按 module 分组 InstancedMesh；instanceId ↔ 业务对象 ID 映射保留 */
  function buildInstancedGroups(urbanComps) {
    const groups = {};
    for (const c of urbanComps) (groups[c.attrs.module] = groups[c.attrs.module] || []).push(c);
    const result = new Map();
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const [modId, arr] of Object.entries(groups)) {
      const im = new THREE.InstancedMesh(unit,
        new THREE.MeshLambertMaterial({ color: MODULE_COLOR[modId] || colorOf(arr[0]), transparent: true, opacity: 0.9 }),
        arr.length);
      im.userData = { kind: 'urban_instanced', module: modId, instanceIds: arr.map(c => c.id) };
      const base = [];
      arr.forEach((c, i) => {
        const pos = W(c.center);
        const scale = new THREE.Vector3(Math.max(c.size[0] * S, 0.08), Math.max(c.size[2] * S, 0.08), Math.max(c.size[1] * S, 0.08));
        m4.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, scale);
        im.setMatrixAt(i, m4);
        base.push(m4.clone());
      });
      im.instanceMatrix.needsUpdate = true;
      im.userData.baseMatrices = base;
      im.count = arr.length;
      scene.add(im);
      result.set(modId, { mesh: im, ids: arr.map(c => c.id), count: arr.length });
    }
    return result;
  }

  function buildScene() {
    disposeScene();
    model = KB.model04.build({ layout: layoutKey, distribution });
    checks = KB.checks04.run(model);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1016);
    scene.fog = new THREE.Fog(0x0b1016, 260, 520);

    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(120, 200, 90);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x8fb6d8, 0.35);
    fill.position.set(-110, 90, -120);
    scene.add(fill);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 150),
      new THREE.MeshLambertMaterial({ color: 0x17232b, side: THREE.DoubleSide })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    scene.add(ground);
    const grid = new THREE.GridHelper(180, 18, 0x2b4254, 0x1d2b36);
    grid.position.y = -0.12;
    scene.add(grid);

    meshes = new Map();
    const urban = [];
    for (const c of model.components) {
      if (c.type === 'urban_building') { urban.push(c); continue; } // InstancedMesh 单独渲染
      let mesh;
      if (c.type === 'ramp' && c.attrs.surface) {
        mesh = makeRampMesh(c);
      } else {
        const isLine = LINE_TYPES.has(c.type);
        const box = new THREE.BoxGeometry(
          Math.max(c.size[0] * S, 0.08),
          Math.max(c.size[2] * S, 0.08),
          Math.max(c.size[1] * S, 0.08)
        );
        if (isLine) {
          const edges = new THREE.EdgesGeometry(box);
          box.dispose();
          mesh = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
            color: colorOf(c), transparent: true, opacity: 0.95
          }));
        } else {
          const overlay = OVERLAY_Y[c.type] != null;
          mesh = new THREE.Mesh(box, new THREE.MeshLambertMaterial({
            color: colorOf(c),
            transparent: overlay || c.type === 'envelope',
            opacity: overlay ? 0.78 : (c.type === 'envelope' ? 0.55 : 1),
            depthWrite: !overlay, side: THREE.DoubleSide
          }));
        }
      }
      const pos = W(c.center);
      if (LINE_TYPES.has(c.type)) pos[1] = 0.75;
      else if (OVERLAY_Y[c.type] != null && c.type !== 'ramp') pos[1] = terraceTop(c.center[1]) + OVERLAY_Y[c.type];
      mesh.position.set(...pos);
      mesh.userData = { id: c.id, base: mesh.position.clone(), kind: c.type };
      if (c.type === 'tower_crane') {
        const jibLen = (c.attrs.jib_mm || 24000) * S;
        const jib = new THREE.Mesh(
          new THREE.BoxGeometry(jibLen, 0.35, 0.35),
          new THREE.MeshLambertMaterial({ color: 0xf0b64a })
        );
        jib.position.set(jibLen / 2, (c.size[2] * S) / 2 - 0.2, 0);
        mesh.add(jib);
      }
      scene.add(mesh);
      meshes.set(c.id, mesh);
    }
    instGroups = buildInstancedGroups(urban);
    $('hud').textContent =
      `hash        ${model.hash}\n构件 / 关系  ${model.components.length} / ${model.relations.length}\n` +
      `检查        ${checks.summary.passed}/${checks.summary.total}\n布局 / 分布  ${layoutKey} / ${distribution}\n` +
      `实例组/LOD   ${instGroups.size} / ${lodLevel}`;
    $('labels').textContent =
      'ARCH-13 场地与建筑群\nARCH-14 施工阶段状态机（逐层）\nARCH-15 街区 InstancedMesh\nARCH-16 程序化 / LOD / 镜头';
  }

  function currentPhase(f) {
    const windows = model.params04.construction.phase_frames;
    for (let i = 0; i < windows.length; i++) if (f >= windows[i][0] && f < windows[i][1]) return i;
    return windows.length - 1;
  }

  /* 逐层显隐：P3 构件按 install_frame_start 推进；其余按 phase（FIX-03） */
  function applyInstallFrame(f) {
    const ph = currentPhase(f);
    for (const c of model.components) {
      if (c.type === 'urban_building') continue;
      const mesh = meshes.get(c.id);
      if (!mesh) continue;
      if (c.attrs.install_frame_start != null)
        mesh.visible = f >= c.attrs.install_frame_start;
      else
        mesh.visible = (model.construction.componentPhase[c.id] || 0) <= ph;
    }
    /* 街区体量在 P5 到位：用 instanceMatrix 缩放切换（不改业务身份） */
    const urbanOn = ph >= 5;
    for (const { mesh, ids } of instGroups.values()) {
      const base = mesh.userData.baseMatrices;
      for (let i = 0; i < ids.length; i++) {
        const m = base[i].clone();
        if (!urbanOn) m.scale(new THREE.Vector3(0.0001, 0.0001, 0.0001));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /* 兼容 B11 的按阶段显隐 */
  function applyPhase(phase) {
    for (const c of model.components) {
      if (c.type === 'urban_building') continue;
      const mesh = meshes.get(c.id);
      if (!mesh) continue;
      mesh.visible = (model.construction.componentPhase[c.id] || 0) <= phase;
    }
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  function applyObjectMotion(f) {
    for (const mesh of meshes.values()) mesh.position.copy(mesh.userData.base);
    for (const k of model.kinematics) {
      if (k.kind === 'lift') {
        const mesh = meshes.get(k.object_id || k.object);
        if (!mesh) continue;
        const [t0, t1] = k.frames;
        const t = Math.max(0, Math.min(1, (f - t0) / (t1 - t0)));
        const path = k.lift_path || [k.from, k.via, k.to];
        const p = t < 0.5 ? lerp3(path[0], path[1], t * 2) : lerp3(path[1], path[2], (t - 0.5) * 2);
        mesh.position.set(...W(p));
      } else if (k.kind === 'rotate') {
        const mesh = meshes.get(k.object);
        if (!mesh) continue;
        const [t0, t1] = k.frames;
        const t = Math.max(0, Math.min(1, (f - t0) / (t1 - t0)));
        mesh.rotation.y = (k.from_deg + (k.to_deg - k.from_deg) * t) * Math.PI / 180;
      }
    }
  }

  function applyCameraMotion(f) {
    const path = model.params04.cameras.path.filter(p => p.pos && p.target);
    if (!path.length) return;
    let a = path[0], b = path[path.length - 1];
    for (let i = 0; i < path.length - 1; i++) if (f >= path[i].f && f <= path[i + 1].f) { a = path[i]; b = path[i + 1]; break; }
    if (f <= path[0].f) { a = b = path[0]; }
    if (f >= path[path.length - 1].f) { a = b = path[path.length - 1]; }
    const t = (b.f === a.f) ? 0 : (f - a.f) / (b.f - a.f);
    camera.position.set(...lerp3(a.pos, b.pos, t));
    camTarget.set(...lerp3(a.target, b.target, t));
    camera.lookAt(camTarget);
    ortho = false;
    $('state').textContent = `${view.toUpperCase()} · F${String(f).padStart(3, '0')} · P${currentPhase(f)}`;
  }

  /* FIX-05B：三档 LOD。阈值取相机到场地中心距离（m）。 */
  const LOD_THRESH = { near: 90, mid: 150 };
  function lodForDistance(d) { return d < LOD_THRESH.near ? 'near' : d < LOD_THRESH.mid ? 'mid' : 'far'; }
  function applyLOD(level) {
    lodLevel = level;
    /* 近景：结构构件可读；中景：隐藏室内/围护细节；远景：仅体量盒（隐藏主楼构件级） */
    for (const [id, mesh] of meshes.entries()) {
      const c = model.byId.get(id);
      if (!c) continue;
      if (level === 'near') mesh.visible = mesh.userData._phaseVisible !== false;
      else if (level === 'mid') mesh.visible = (['column', 'beam', 'slab', 'foundation'].indexOf(c.type) >= 0) && mesh.userData._phaseVisible !== false;
      else mesh.visible = (c.type === 'urban_building_mass') && mesh.userData._phaseVisible !== false;
    }
    /* 切换后立即渲染，drawCalls 反映该 LOD 的实际开销 */
    renderer.render(scene, camera);
    return probeLOD();
  }
  function probeLOD() {
    let mainVisible = 0;
    for (const mesh of meshes.values()) if (mesh.visible) mainVisible++;
    let instances = 0, groups = 0;
    for (const g of instGroups.values()) { groups++; instances += g.count; }
    return { level: lodLevel, thresholds: LOD_THRESH, mainMeshesVisible: mainVisible,
      instancedGroups: groups, instancedInstances: instances,
      drawCalls: renderer.info.render.calls, geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures };
  }

  const VIEWS = {
    overview: { type: 'persp', pos: [0, 150, 190], target: [0, 0, 0] },
    site_plan: { type: 'ortho', pos: [0, 260, 0.01], target: [0, 0, 0] },
    axon: { type: 'ortho', pos: [130, 130, 130], target: [0, 0, 0] },
    section: { type: 'ortho', pos: [0, 40, 220], target: [0, 0, 0] },
    bird: { type: 'persp', pos: [95, 115, 125], target: [0, 0, 0] },
    street: { type: 'persp', pos: [-55, 9, 62], target: [10, 4, 0] }
  };

  function setView(name) {
    const v = VIEWS[name] || VIEWS.overview;
    view = VIEWS[name] ? name : 'overview';
    const aspect = window.innerWidth / window.innerHeight;
    if (v.type === 'ortho') {
      camera = new THREE.OrthographicCamera(-115 * aspect, 115 * aspect, 115, -115, 1, 1200);
      ortho = true;
    } else {
      camera = new THREE.PerspectiveCamera(52, aspect, 1, 1200);
      ortho = false;
    }
    camera.position.set(...v.pos);
    camTarget.set(...v.target);
    camera.lookAt(camTarget);
    $('state').textContent = `${view.toUpperCase()} · F${String(frame).padStart(3, '0')} · P${currentPhase(frame)}`;
    return { view, camera: camera.position.toArray().map(n => +n.toFixed(3)), ortho };
  }

  function seekFrame(f, opts) {
    frame = Math.max(0, Math.min(model.params04.timeline.frames - 1, Number(f) || 0));
    if (!opts || opts.autoLayout !== false) {
      const sw = model.params04.timeline.layout_switch;
      let wantLayout = 'A';
      for (const k of Object.keys(sw)) if (frame >= sw[k][0] && frame < sw[k][1]) wantLayout = k;
      if (wantLayout !== layoutKey) { layoutKey = wantLayout; buildScene(); }
    }
    applyInstallFrame(frame);
    /* 记录相位可见性供 LOD 叠加 */
    const ph = currentPhase(frame);
    for (const c of model.components) {
      const mesh = meshes.get(c.id);
      if (mesh) mesh.userData._phaseVisible = mesh.visible;
    }
    applyObjectMotion(frame);
    applyCameraMotion(frame);
    if (lodAuto) {
      const d = camera.position.length();
      const autoLevel = lodForDistance(d);
      if (autoLevel !== lodLevel) applyLOD(autoLevel);
    }
    renderer.render(scene, camera);
    $('sub').textContent = `帧 ${frame}/240 · ${model.params04.construction.phases[ph].label}`;
    return snapshot('frame');
  }

  function probe(id) {
    const m = meshes.get(id);
    if (!m) return null;
    const wp = new THREE.Vector3();
    m.getWorldPosition(wp);
    return {
      id, position: wp.toArray().map(n => +n.toFixed(4)),
      rotation_y: +m.rotation.y.toFixed(5),
      visible: m.visible, phase: model.construction.componentPhase[id],
      install_step: model.construction.componentInstallStep[id] || null,
      install_frame_start: (model.byId.get(id) || { attrs: {} }).attrs.install_frame_start || null
    };
  }
  function probeCamera() {
    return {
      position: camera.position.toArray().map(n => +n.toFixed(4)),
      target: camTarget.toArray().map(n => +n.toFixed(4)),
      view, ortho
    };
  }
  function snapshot(step) {
    return {
      step, frame, view, layout: layoutKey, distribution,
      phase: currentPhase(frame),
      visible: Array.from(meshes.values()).filter(m => m.visible).length,
      camera: probeCamera(),
      object_motion: true, camera_motion: true
    };
  }
  function setLayout(k) {
    if (!model.params04.site.layouts[k]) throw new Error('unknown layout ' + k);
    layoutKey = k; buildScene(); seekFrame(frame, { autoLayout: false });
    return { layout: layoutKey, hash: model.hash };
  }
  function setDistribution(k) {
    if (!model.params04.urban.distributions[k]) throw new Error('unknown distribution ' + k);
    distribution = k; buildScene(); seekFrame(frame, { autoLayout: false });
    return { distribution, hash: model.hash };
  }
  function getInfo() {
    return {
      hash: model.hash, hash_full: model.hash_full,
      components: model.components.length, relations: model.relations.length,
      checks: checks.summary, layout: layoutKey, distribution,
      grading_ceiling: model.params.grading_ceiling,
      object_motion: model.params04.timeline.object_motion,
      camera_motion: model.params04.timeline.camera_motion,
      instanced: true, lod_levels: ['near', 'mid', 'far']
    };
  }

  /* FIX-05C：浏览器内实测性能。普通 Mesh 与 InstancedMesh 在同一渲染器/场景对比。 */
  function runPerf(count, mode, reps) {
    count = Math.max(1, Math.min(2000, Number(count) || 12));
    mode = (mode === 'mesh') ? 'mesh' : 'instanced';
    reps = Math.max(3, Math.min(60, Number(reps) || 12));
    const perfScene = new THREE.Scene();
    const perfCam = new THREE.PerspectiveCamera(60, 16 / 9, 1, 2000);
    perfCam.position.set(0, 0, Math.max(120, count * 0.6));
    perfCam.lookAt(0, 0, 0);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8899aa });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    let im = null;
    if (mode === 'instanced') {
      im = new THREE.InstancedMesh(geo, mat, count);
      for (let i = 0; i < count; i++) {
        const a = i * 0.6180339887 * Math.PI * 2, r = (i % 20) * 1.6;
        m4.compose(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (i % 7) * 1.2), q, sc);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      perfScene.add(im);
    } else {
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        const a = i * 0.6180339887 * Math.PI * 2, r = (i % 20) * 1.6;
        mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, (i % 7) * 1.2);
        perfScene.add(mesh);
      }
    }
    const times = [];
    for (let i = 0; i < reps; i++) {
      const t0 = performance.now();
      renderer.render(perfScene, perfCam);
      times.push(performance.now() - t0);
    }
    const calls = renderer.info.render.calls;
    const geoms = renderer.info.memory.geometries, tex = renderer.info.memory.textures;
    const sorted = times.slice().sort((a, b) => a - b);
    const result = {
      count, mode, reps,
      avg_frame_ms: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(3),
      p50_ms: +sorted[Math.floor(sorted.length / 2)].toFixed(3),
      p95_ms: +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))].toFixed(3),
      draw_calls: calls, geometries: geoms, textures: tex,
      gpu_memory_bytes: null, gpu_memory_note: '不可测：WebGL2 无可靠显存读取 API，未编造',
      environment: navigator.userAgent
    };
    /* 清理临时资源，避免污染主场景统计 */
    perfScene.traverse(o => { if (o.geometry && o.geometry !== geo) o.geometry.dispose(); });
    geo.dispose(); mat.dispose();
    renderer.render(scene, camera);
    return result;
  }

  function probeInstancing() {
    const rows = [];
    for (const [modId, g] of instGroups.entries()) {
      rows.push({ module: modId, instances: g.count,
        instanceIds: g.ids.slice(0, 5), totalMapped: g.ids.length,
        type: g.mesh.isInstancedMesh ? 'InstancedMesh' : 'Mesh' });
    }
    return { groups: rows, totalInstances: rows.reduce((a, b) => a + b.instances, 0) };
  }

  function probeRamp() {
    const c = model.components.find(x => x.id === 'SITE-RAMP');
    const sf = c && c.attrs.surface;
    if (!sf) return null;
    let mesh = null;
    scene.traverse(o => { if (o.userData && o.userData.id === 'SITE-RAMP') mesh = o; });
    return { geometry: mesh ? mesh.geometry.type : null, start: sf.start, end: sf.end,
      rise_mm: sf.rise_mm, run_mm: sf.horizontal_run_mm, width_mm: sf.width_mm,
      vertices: sf.vertices.length, triangles: sf.triangles.length };
  }

  function init() {
    const canvas = document.createElement('canvas');
    document.body.insertBefore(canvas, document.body.firstChild);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(1);
    buildScene();
    setView('bird');
    seekFrame(0);
    window.ARCH19 = {
      getInfo, probe, probeCamera, snapshot, setView, seekFrame,
      setLayout, setDistribution, setPhase: p => { applyPhase(p); return p; },
      getModel: () => model, getScene: () => scene, getCamera: () => camera,
      probeInstancing, probeRamp, probeLOD, setLOD: l => applyLOD(l),
      setLODAuto: on => { lodAuto = !!on; return lodAuto; },
      runPerf, frames: model.params04.timeline.frames
    };
    window.addEventListener('resize', () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (ortho) {
        const a = window.innerWidth / window.innerHeight;
        camera.left = -115 * a; camera.right = 115 * a; camera.top = 115; camera.bottom = -115;
      } else camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
    });
    window.__ready = true;
  }

  try { init(); }
  catch (e) { window.__initError = String(e && e.stack || e); console.error(e); }
})();
