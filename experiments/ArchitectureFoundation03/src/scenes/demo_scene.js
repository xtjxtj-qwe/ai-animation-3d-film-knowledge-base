/* ArchitectureFoundation03 / Stage 18 综合场景（ARCH-10 门窗幕墙 / ARCH-11 材料 / ARCH-12 室内）。
 *
 * 设计要点：
 *   1. 模型与 25 项校验在浏览器里用**同一份 src/ 文件**重算，HUD 上的 hash / 构件数 / 校验结果都是算出来的。
 *   2. 构件颜色、粗糙度、金属度、透明度全部来自材料库（ARCH-11），不写死在场景里；
 *      因此"改材质不改几何"在画面上也能看出来。
 *   3. 动画里的运动全部是**物体自身状态变化**：门扇绕铰链旋转、平开窗绕竖轴、上悬窗绕水平轴、
 *      推拉窗平移、幕墙玻璃沿法向拆解、材料层沿构造方向分离。相机单独运动，不冒充物体运动。
 *   4. 帧号是纯函数：seekFrame(f) 两次求值结果一致。
 */
(function (global) {
  'use strict';
  const ARCHKB = global.ARCHKB;
  const units = ARCHKB.units;
  const modelMod = ARCHKB.model03;
  const checksMod = ARCHKB.checks03;
  const lib = ARCHKB.materials03;

  const S = 0.001;                 // mm → m
  const FPS = 30;
  const TOTAL_FRAMES = 240;        // 8 s

  let model = null, checkResult = null, currentFrame = 0;
  let renderer, scene, camera, root, clipPlane;
  let clipOn = false, camMode = 'overview';
  const meshes = [];               // { mesh, comp, matId }
  const kinGroups = [];            // { k, group, pivotWorld }
  const mats = new Map();

  const hudEl = document.getElementById('hud');
  const stateEl = document.getElementById('state');
  const subEl = document.getElementById('sub');
  const labelsEl = document.getElementById('labels');

  function fail(e) { global.__initError = String((e && e.stack) || e); console.error(e); }

  /* 模型坐标 (x,y,z) → Three 世界 (x, z, -y)：Z-up 建筑坐标转 Y-up */
  const W = (x, y, z) => [x * S, z * S, -y * S];

  function matOf(matId, alphaOverride) {
    const key = matId + '|' + (alphaOverride == null ? '' : alphaOverride);
    if (mats.has(key)) return mats.get(key);
    const def = lib.get(matId) || { color: '#999999', roughness: 0.9, metalness: 0, opacity: 1 };
    const col = new THREE.Color(def.color);
    const opacity = alphaOverride != null ? alphaOverride : def.opacity;
    const m = new THREE.MeshStandardMaterial({
      color: col, roughness: def.roughness, metalness: def.metalness,
      transparent: opacity < 0.999 || def.transmission > 0,
      opacity, side: THREE.DoubleSide
    });
    mats.set(key, m);
    return m;
  }

  function setup() {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(global.innerWidth, global.innerHeight);
    renderer.setClearColor(0x0b0f14, 1);
    renderer.localClippingEnabled = true;
    document.body.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, global.innerWidth / global.innerHeight, 0.05, 500);
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));
    const d1 = new THREE.DirectionalLight(0xffffff, 1.05); d1.position.set(26, -34, 42); scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xc6dcff, 0.42); d2.position.set(-32, 24, 20); scene.add(d2);
    const d3 = new THREE.DirectionalLight(0xffe6c2, 0.30); d3.position.set(4, 20, -40); scene.add(d3);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: 0x1b2430, roughness: 0.95, metalness: 0 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.55;
    scene.add(ground);

    clipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 999);
  }

  function build() {
    model = modelMod.build();
    checkResult = checksMod.run(model);
    root = new THREE.Group();
    scene.add(root);

    /* 先建网格（不含枢轴），再按运动学把可动件搬到枢轴组里 */
    const byId = new Map();
    for (const c of model.components) {
      const matId = model.materials.bindings[c.id];
      let alpha = null;
      if (c.type === 'slab' || c.type === 'core_floor') alpha = 0.42;
      const g = new THREE.BoxGeometry(c.size[0] * S, c.size[2] * S, c.size[1] * S);
      const mesh = new THREE.Mesh(g, matOf(matId, alpha));
      const p = W(c.center[0], c.center[1], c.center[2]);
      mesh.position.set(p[0], p[1], p[2]);
      mesh.userData = { id: c.id, type: c.type, matId };
      root.add(mesh);
      byId.set(c.id, mesh);
      meshes.push({ mesh, comp: c, matId });
    }

    for (const k of model.kinematics) {
      const ids = k.components.filter(id => byId.has(id));
      if (!ids.length) continue;
      let pivotWorld, axisWorld;
      if (k.kind === 'hinge' && k.axis === 'z') {
        const zc = ids.reduce((a, id) => a + byId.get(id).position.y, 0) / ids.length;
        pivotWorld = new THREE.Vector3(k.pivot[0] * S, zc, -k.pivot[1] * S);
        axisWorld = 'y';
      } else if (k.kind === 'hinge' && k.axis === 'x') {
        pivotWorld = new THREE.Vector3(k.pivot[0] * S, k.pivot[2] * S, -k.pivot[1] * S);
        axisWorld = 'x';
      } else {
        continue;   // 平移类不建组，直接改位置
      }
      const grp = new THREE.Group();
      grp.position.copy(pivotWorld);
      root.add(grp);
      for (const id of ids) {
        const mesh = byId.get(id);
        root.remove(mesh);
        mesh.position.sub(pivotWorld);
        grp.add(mesh);
      }
      kinGroups.push({ k, group: grp, pivotWorld, axisWorld });
    }
  }

  /* ---------------- 时间轴（帧号的纯函数） ---------------- */
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ease = t => t * t * (3 - 2 * t);
  const seg = (f, a, b) => clamp01((f - a) / Math.max(1, (b - a)));

  function kinProgress(k, f) {
    return ease(seg(f, k.t0, k.t1));
  }

  function applyKinematics(f) {
    for (const kg of kinGroups) {
      const t = kinProgress(kg.k, f);
      const ang = (kg.k.from_deg + (kg.k.to_deg - kg.k.from_deg) * t) * Math.PI / 180;
      if (kg.axisWorld === 'y') kg.group.rotation.y = ang;
      else kg.group.rotation.x = ang;
    }
    for (const k of model.kinematics) {
      if (k.kind !== 'slide' && k.kind !== 'explode') continue;
      const t = kinProgress(k, f);
      for (const id of k.components) {
        const rec = meshes.find(m => m.comp.id === id);
        if (!rec) continue;
        const base = rec.comp.center;
        const d = [k.dir ? k.dir[0] : 0, k.dir ? k.dir[1] : 0, k.dir ? k.dir[2] : 0];
        const dist = (k.travel_mm || 0) * t;
        const p = W(base[0] + d[0] * dist, base[1] + d[1] * dist, base[2] + d[2] * dist);
        rec.mesh.position.set(p[0], p[1], p[2]);
      }
    }
    /* 材料层分离（ARCH-11）：三层样板沿各自构造方向拉开，仅用于观察，不改模型数据 */
    const lt = ease(seg(f, 150, 232));
    for (const A of model.materials.assemblies) {
      A.layerIds.forEach((id, i) => {
        const rec = meshes.find(m => m.comp.id === id);
        if (!rec) return;
        const base = rec.comp.center;
        const off = i * 260 * lt;
        const p = A.axis === 'y'
          ? W(base[0], base[1] + off, base[2])
          : W(base[0], base[1] - 0, base[2] + off);
        rec.mesh.position.set(p[0], p[1], p[2]);
      });
    }
  }

  /* ---------------- 相机：4 段机位，镜头运动与物体运动分开 ---------------- */
  const CAM = [
    { f: 0, pos: [26, 20, 30], look: [10, 8, -9] },
    { f: 56, pos: [19, 6.2, 26], look: [12, 5.0, -6] },      // 南立面：门扇 / 平开窗 / 推拉窗
    { f: 120, pos: [9.9, 15, -34], look: [9.9, 8.0, -18.6] }, // 北立面幕墙
    { f: 176, pos: [24, 9, -24], look: [22.5, 5.0, -2] },     // 材料样板（建筑东侧）
    { f: 239, pos: [30, 12, -18], look: [22.5, 4.0, -1] }
  ];
  function lerpCam(f) {
    let a = CAM[0], b = CAM[CAM.length - 1];
    for (let i = 1; i < CAM.length; i++) if (f <= CAM[i].f) { a = CAM[i - 1]; b = CAM[i]; break; }
    const t = ease(clamp01((f - a.f) / Math.max(1, b.f - a.f)));
    const mix = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    return { pos: mix(a.pos, b.pos), look: mix(a.look, b.look) };
  }
  function updateCamera(f) {
    if (camMode === 'overview') {
      const c = lerpCam(f);
      camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
      camera.lookAt(c.look[0], c.look[1], c.look[2]);
    }
    camera.updateProjectionMatrix();
  }

  const PHASE = [
    { f: 0, name: 'S1 · 完整建筑', sub: '围护 + 幕墙 + 室内 与 Stage 17 主体结构共同工作' },
    { f: 56, name: 'S2 · 南立面门窗开启', sub: '门扇绕铰链旋转 / 平开窗绕竖轴 / 推拉窗沿轨道' },
    { f: 120, name: 'S3 · 北立面幕墙拆解', sub: '玻璃面板沿法向移出 900 mm，立柱与连接件保持原位' },
    { f: 176, name: 'S4 · 材料分层构造', sub: '外墙 / 楼面 / 吊顶 三层样板沿构造方向分离' }
  ];
  function phaseOf(f) {
    let p = PHASE[0];
    for (const x of PHASE) if (f >= x.f) p = x;
    return p;
  }

  function applyFrame(f) {
    applyKinematics(f);
    updateCamera(f);
    const ph = phaseOf(f);
    stateEl.textContent = ph.name;
    subEl.textContent = ph.sub;
    if (model) {
      labelsEl.textContent = [
        `ARCH-10/11/12`,
        `构件 ${model.components.length}  关系 ${model.relations.length}`,
        `校验 ${checkResult.summary.passed}/${checkResult.summary.total} ${checkResult.summary.ok ? 'PASS' : 'FAIL'}`,
        `hash ${model.hash}`,
        `materials ${Object.keys(model.materials.library).length}`
      ].join('\n');
    }
  }

  function renderFrame(f) {
    const fr = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(Number(f) || 0)));
    currentFrame = fr;
    if (model) applyFrame(fr);
    renderer.render(scene, camera);
    return fr;
  }

  /* ---------------- 视图预设 ---------------- */
  const VIEWS = {
    overview: { pos: [26, 20, 30], look: [10, 8, -9], clip: null },
    facade: { pos: [17.4, 3.4, 6.0], look: [17.4, 1.6, -0.5], clip: null },        // 南立面门窗（x 17.4 m 附近）
    curtain: { pos: [9.9, 14, -30], look: [9.9, 8.2, -18.6], clip: null },
    materials: { pos: [23.4, 3.6, -6.2], look: [23.4, 1.2, -1.6], clip: null },
    interior: { pos: [20.2, 5.6, -2.7], look: [15.0, 4.6, -2.7], clip: { axis: 'x', value: 16.68 } },
    plan: { pos: [9.9, 44, -9.3], look: [9.9, 0, -9.3], clip: { axis: 'y', value: 5.2 } },
    section: { pos: [9.9, 12, 30], look: [9.9, 10, -9.3], clip: { axis: 'z', value: 6.4 } }
  };

  function setView(name) {
    const v = VIEWS[name];
    if (!v) throw new Error('UNKNOWN_VIEW ' + name);
    camMode = name === 'overview' ? 'overview' : 'fixed';
    clipOn = !!v.clip;
    if (v.clip) {
      if (v.clip.axis === 'x') clipPlane.set(new THREE.Vector3(1, 0, 0), -v.clip.value);       // 保留世界 x < value
      else if (v.clip.axis === 'y') clipPlane.set(new THREE.Vector3(0, -1, 0), v.clip.value);  // 保留世界 y < value
      else clipPlane.set(new THREE.Vector3(0, 0, 1), -v.clip.value);                            // 保留世界 z < -value
    }
    if (camMode === 'fixed') {
      camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
      camera.lookAt(v.look[0], v.look[1], v.look[2]);
      camera.updateProjectionMatrix();
    }
    for (const rec of meshes) {
      const m = rec.mesh.material;
      m.clippingPlanes = clipOn ? [clipPlane] : null;
      m.needsUpdate = true;
    }
    applyFrame(currentFrame);
    renderer.render(scene, camera);
    return { view: name, clipping: clipOn, camera: camera.position.toArray().map(n => +n.toFixed(2)) };
  }

  /* ---------------- 对外接口（QA 用） ---------------- */
  function probe(id) {
    const rec = meshes.find(m => m.comp.id === id);
    if (!rec) return null;
    const wp = new THREE.Vector3();
    rec.mesh.getWorldPosition(wp);
    const q = rec.mesh.getWorldQuaternion(new THREE.Quaternion());
    const e = new THREE.Euler().setFromQuaternion(q);
    return {
      id, type: rec.comp.type, matId: rec.matId,
      world: [wp.x, wp.y, wp.z].map(n => +n.toFixed(4)),
      rot: [+e.x.toFixed(4), +e.y.toFixed(4), +e.z.toFixed(4)],
      opacity: rec.mesh.material.opacity, metalness: rec.mesh.material.metalness,
      roughness: rec.mesh.material.roughness, visible: rec.mesh.visible
    };
  }

  /* 门扇铰链端 / 自由端的世界坐标（STAGE18-FIX 浏览器验证用）。
     端点取自门扇 bbox 与 hingeSide，再经枢轴组变换到世界：
     世界点 = pivotWorld + R(group) · (W(模型点) − pivotWorld)。相机运动不参与。 */
  function probeDoor(id) {
    const rec = meshes.find(m => m.comp.id === id);
    if (!rec || rec.comp.type !== 'door_leaf') return null;
    const kg = kinGroups.find(x => x.k.components.indexOf(id) >= 0);
    if (!kg) return null;
    const C = rec.comp, hs = C.attrs.hingeSide, interior = C.group === 'interior';
    let hp, fp;
    if (interior) {
      const mx = (C.bbox.min[0] + C.bbox.max[0]) / 2;
      hp = [mx, hs === 'y1' ? C.bbox.max[1] : C.bbox.min[1], C.center[2]];
      fp = [mx, hs === 'y1' ? C.bbox.min[1] : C.bbox.max[1], C.center[2]];
    } else {
      const my = (C.bbox.min[1] + C.bbox.max[1]) / 2;
      hp = [hs === 'x1' ? C.bbox.max[0] : C.bbox.min[0], my, C.center[2]];
      fp = [hs === 'x1' ? C.bbox.min[0] : C.bbox.max[0], my, C.center[2]];
    }
    kg.group.updateWorldMatrix(true, false);
    const conv = p => {
      const v = new THREE.Vector3(p[0] * S, p[2] * S, -p[1] * S).sub(kg.pivotWorld);
      const w = kg.group.localToWorld(v);
      return [w.x, w.y, w.z].map(n => +n.toFixed(4));
    };
    return {
      id, hingeSide: hs, swing: C.attrs.swing || null,
      hinge: conv(hp), free: conv(fp),
      rotY: +kg.group.rotation.y.toFixed(4), to_deg: kg.k.to_deg
    };
  }

  /* 仅改浏览器端运动学副本的开启角（不写模型几何、不改 hash），用于外开/内开方向对照。 */
  function setDoorToDeg(id, deg) {
    const kg = kinGroups.find(x => x.k.components.indexOf(id) >= 0);
    if (!kg) return null;
    kg.k.to_deg = deg;
    applyFrame(currentFrame);
    renderer.render(scene, camera);
    return { id, to_deg: deg };
  }

  function snapshot(step) {
    return meshes.filter((m, i) => i % (step || 41) === 0).map(m => ({
      id: m.comp.id, p: m.mesh.position.toArray().map(n => +n.toFixed(4))
    }));
  }

  function getInfo() {
    return {
      hash: model ? model.hash : null,
      hash_full: model ? model.hash_full : null,
      components: model ? model.components.length : 0,
      relations: model ? model.relations.length : 0,
      counts: model ? model.counts : {},
      relationsByKind: model ? model.relationsByKind : {},
      checks: checkResult ? {
        passed: checkResult.summary.passed, total: checkResult.summary.total, ok: checkResult.summary.ok,
        failed: checkResult.checks.filter(c => !c.ok).map(c => c.id)
      } : null,
      materials: model ? {
        library: Object.keys(model.materials.library).length,
        bindings: Object.keys(model.materials.bindings).length,
        assemblies: model.materials.assemblies.map(a => ({ id: a.id, layers: a.layers.length, total: a.total })),
        transparent: Object.keys(model.materials.library).filter(id => lib.isTransparent(id))
      } : null,
      openings: model ? model.openings.length : 0,
      kinematics: model ? model.kinematics.length : 0,
      spaces: model ? model.spaces : [],
      frame: currentFrame, totalFrames: TOTAL_FRAMES, fps: FPS,
      three: THREE.REVISION,
      camera: camera.position.toArray().map(n => +n.toFixed(3)),
      clipping: clipOn
    };
  }

  const ARCH03 = {
    getInfo, setView, seekFrame: renderFrame, probe, probeDoor, setDoorToDeg, snapshot,
    viewList: () => Object.keys(VIEWS),
    /* 只改材质参数（不改几何）——用于"材质改了但几何哈希不变"的浏览器端验证 */
    setMaterialParam(id, key, value) {
      const def = lib.MATERIALS[id];
      if (!def) throw new Error('NO_MATERIAL ' + id);
      def[key] = value;
      for (const [k, m] of mats) if (k.indexOf(id + '|') === 0) {
        if (key === 'color') m.color.set(value);
        else if (key in m) m[key] = value;
        if (key === 'opacity') { m.transparent = value < 0.999; }
        m.needsUpdate = true;
      }
      return { id, key, value, hash_geometry: model.hash };
    }
  };
  global.ARCH03 = ARCH03;

  function boot() {
    setup();
    build();
    renderFrame(0);
    hudEl.textContent = 'Stage 18 · ARCH-10 门窗与幕墙 / ARCH-11 材料 / ARCH-12 室内\n基底：Stage 17 六层教学建筑（结构主体未改）';
    global.__ready = true;
  }
  try { boot(); } catch (e) { fail(e); }
})(typeof globalThis !== 'undefined' ? globalThis : this);