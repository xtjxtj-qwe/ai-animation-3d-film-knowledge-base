/* ArchitectureFoundation04 / Stage19 browser scene.
 *
 * 真实物体运动与相机运动分离：
 *   - 构件运动来自 model.kinematics（lift / rotate），通过世界坐标 probe 可验证；
 *   - 相机运动来自 cameras.path 关键帧，通过 probeCamera 独立验证；
 *   - 施工阶段来自 construction.phase_frames，按帧显隐构件（不是随机出现）。
 *
 * 模型 mm → 世界 m：W(x,y,z) = [(x-CX)*S, z*S, -(y-CY)*S]
 */
(function () {
  'use strict';
  const KB = window.ARCHKB || (window.ARCHKB = {});
  const S = 0.001, CX = 90000, CY = 70000;
  const W = p => [(p[0] - CX) * S, p[2] * S, -(p[1] - CY) * S];
  const $ = id => document.getElementById(id);

  let model, checks, meshes, scene, camera, renderer, ortho = false;
  let layoutKey = 'A', distribution = 'A', frame = 0, view = 'bird';
  let camTarget = new THREE.Vector3(0, 0, 0);

  const PALETTE = {
    site_boundary: 0xe0b341, control_line: 0x8f7bd8, terrace: 0x2c4a38,
    ramp: 0xe0c060, road: 0x35404f, gate: 0x58c4dd, plaza: 0x66788c,
    green: 0x3c6b45, urban_block: 0x3a4553, urban_building: 0x7d8fa6,
    foundation: 0x8c8378, column: 0xb9c6d2, beam: 0x9fb1c2, slab: 0xc3ccd4,
    envelope: 0x6f8ea8, tower_crane: 0xe4a13a, construction_elevator: 0xd97c45,
    scaffold: 0xa98b6a, site_clearing: 0x8a6d55
  };
  const colorOf = c => PALETTE[c.type] || (c.group === 'temporary' ? 0xc98b5a : 0xa9b6c4);

  /* 场地红线/控制线是空间边界，不是实体墙：必须画成轮廓，不能盖住台地/道路。 */
  const LINE_TYPES = new Set(['site_boundary', 'control_line']);
  /* 场地平面要素与台地共面，需按层序抬高以避免 z-fighting/遮挡。 */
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

    /* 场地基准面 */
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
    for (const c of model.components) {
      const isLine = LINE_TYPES.has(c.type);
      const box = new THREE.BoxGeometry(
        Math.max(c.size[0] * S, 0.08),
        Math.max(c.size[2] * S, 0.08),
        Math.max(c.size[1] * S, 0.08)
      );
      let mesh;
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
          depthWrite: !overlay,
          side: THREE.DoubleSide
        }));
      }
      const pos = W(c.center);
      if (isLine) pos[1] = 0.75;
      else if (OVERLAY_Y[c.type] != null) pos[1] = terraceTop(c.center[1]) + OVERLAY_Y[c.type];
      mesh.position.set(...pos);
      mesh.userData = { id: c.id, base: mesh.position.clone(), kind: c.type };
      /* 塔吊臂是可见子构件；父节点旋转时吊臂在世界坐标中真实扫过。 */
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
    $('hud').textContent =
      `hash        ${model.hash}\n构件 / 关系  ${model.components.length} / ${model.relations.length}\n` +
      `检查        ${checks.summary.passed}/${checks.summary.total}\n布局 / 分布  ${layoutKey} / ${distribution}`;
    $('labels').textContent =
      'ARCH-13 场地与建筑群\nARCH-14 施工阶段状态机\nARCH-15 街区尺度\nARCH-16 程序化与镜头';
  }

  function currentPhase(f) {
    const windows = model.params04.construction.phase_frames;
    for (let i = 0; i < windows.length; i++) if (f >= windows[i][0] && f < windows[i][1]) return i;
    return windows.length - 1;
  }

  function applyPhase(phase) {
    for (const c of model.components) {
      const mesh = meshes.get(c.id);
      if (!mesh) continue;
      mesh.visible = (model.construction.componentPhase[c.id] || 0) <= phase;
    }
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  function applyObjectMotion(f) {
    /* 复位到构件原始位置 */
    for (const mesh of meshes.values()) mesh.position.copy(mesh.userData.base);
    for (const k of model.kinematics) {
      if (k.kind === 'lift') {
        const mesh = meshes.get(k.object);
        if (!mesh) continue;
        const [t0, t1] = k.frames;
        const t = Math.max(0, Math.min(1, (f - t0) / (t1 - t0)));
        const p = t < 0.5 ? lerp3(k.from, k.via, t * 2) : lerp3(k.via, k.to, (t - 0.5) * 2);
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
    /* 时间轴驱动的可切换布局：A(0–200) → B(200–220) → C(220–240)；手动 setLayout 保持不覆盖 */
    if (!opts || opts.autoLayout !== false) {
      const sw = model.params04.timeline.layout_switch;
      let wantLayout = 'A';
      for (const k of Object.keys(sw)) if (frame >= sw[k][0] && frame < sw[k][1]) wantLayout = k;
      if (wantLayout !== layoutKey) { layoutKey = wantLayout; buildScene(); }
    }
    applyPhase(currentPhase(frame));
    applyObjectMotion(frame);
    applyCameraMotion(frame);
    renderer.render(scene, camera);
    $('sub').textContent = `帧 ${frame}/240 · ${model.params04.construction.phases[currentPhase(frame)].label}`;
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
      visible: m.visible, phase: model.construction.componentPhase[id]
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
    layoutKey = k;
    buildScene();
    seekFrame(frame, { autoLayout: false });
    return { layout: layoutKey, hash: model.hash };
  }
  function setDistribution(k) {
    if (!model.params04.urban.distributions[k]) throw new Error('unknown distribution ' + k);
    distribution = k;
    buildScene();
    seekFrame(frame, { autoLayout: false });
    return { distribution, hash: model.hash };
  }
  function getInfo() {
    return {
      hash: model.hash, hash_full: model.hash_full,
      components: model.components.length, relations: model.relations.length,
      checks: checks.summary, layout: layoutKey, distribution,
      grading_ceiling: model.params.grading_ceiling,
      object_motion: model.params04.timeline.object_motion,
      camera_motion: model.params04.timeline.camera_motion
    };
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
      getModel: () => model,
      getScene: () => scene,
      getCamera: () => camera,
      frames: model.params04.timeline.frames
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
