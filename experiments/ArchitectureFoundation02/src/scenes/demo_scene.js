/* ArchitectureFoundation02 / 六层结构体系演示场景（Stage 17 综合验证项目）。
 *
 * 设计要点：
 *   1. 模型与校验在浏览器里重新算一遍（同一份 src/ 文件），HUD 上的 hash / 构件数 / 关系数 /
 *      检查结果都是算出来的，不是写死的常量。
 *   2. 三状态 A 完整 / B 结构裸露 / C 分层拆解，全部由 renderFrame(f) 的纯函数决定，
 *      同一帧两次求值结果一致（动画帧确定性测试依赖这一点）。
 *   3. 动画里有真实构件运动：外围护淡出、核心筒高亮、电梯轿厢上行、楼层沿 z 分离再复合。
 */
(function (global) {
  'use strict';
  const ARCHKB = global.ARCHKB;
  const units = ARCHKB.units, modelMod = ARCHKB.model02, checksMod = ARCHKB.checks02, systems = ARCHKB.systems02;
  const S = 0.001;                     // mm → m
  const TOTAL_FRAMES = 180;            // 6 s @ 30 fps
  const FPS = 30;

  const PALETTE = {
    foundation: 0x5b6570, column: 0x4a6fa5, beam_x: 0x6f96c9, beam_y: 0x6f96c9, beam_secondary: 0x86a9d4,
    slab: 0xc3d2e6, core_floor: 0xb6c4d8, wall_shear: 0x8f6fae, wall_core: 0x9c5f5f,
    wall_envelope: 0xd9c9a8, wall_partition: 0xcfcfcf, stair_step: 0xe0b070, stair_landing: 0xd8a45f,
    stair_riser: 0xc98a4e, stair_stringer: 0x8a6540, stair_stringer_splice: 0x5f4426,
    lift_shaft_wall: 0x7d8fa6, lift_door: 0x8fd0ff, lift_car: 0xe05f5f,
    wall_bearing: 0xc98f5a
  };
  const GROUPS = ['frame', 'core', 'shear', 'wall', 'slab', 'circulation', 'foundation'];

  let model = null, checkResult = null, currentFrame = 0, clipPlaneOn = false;
  let renderer, scene, camera, root, clipPlane;
  const meshes = [];                   // { mesh, comp, levelIndex, grp, base }
  const mats = new Map();
  const stateEl = document.getElementById('state');
  const subEl = document.getElementById('sub');
  const hudEl = document.getElementById('hud');
  const labelsEl = document.getElementById('labels');

  function fail(e) { global.__initError = String(e && e.stack || e); console.error(e); }

  function matFor(type, opts) {
    const key = type + '|' + (opts && opts.alpha != null ? opts.alpha : '');
    if (mats.has(key)) return mats.get(key);
    const m = new THREE.MeshLambertMaterial({
      color: (opts && opts.color) || PALETTE[type] || 0x999999,
      transparent: true, opacity: opts && opts.alpha != null ? opts.alpha : 1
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
    camera = new THREE.PerspectiveCamera(46, global.innerWidth / global.innerHeight, 0.05, 400);
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const d1 = new THREE.DirectionalLight(0xffffff, 0.85); d1.position.set(24, -30, 40); scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xbcd4ff, 0.35); d2.position.set(-30, 26, 18); scene.add(d2);
    const grid = new THREE.GridHelper(90, 45, 0x203040, 0x16202c);
    grid.position.y = -1.5; scene.add(grid);
    // 地面：给基础一个可见的落地面，避免远处基础在画面里像悬空方块
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.MeshLambertMaterial({ color: 0x1b2430 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.52;
    scene.add(ground);
    clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 9.3);
  }

  function box(c, colorOverride, alpha) {
    /* 模型是 Z-up（建筑惯例），Three 场景是 Y-up：
     * 直接在装箱时换轴，避免 group 旋转带来的世界矩阵/背面朝向问题：
     *   世界 x = 模型 x，世界 y = 模型 z（高度），世界 z = -模型 y。 */
    const g = new THREE.BoxGeometry(c.size[0] * S, c.size[2] * S, c.size[1] * S);
    const mesh = new THREE.Mesh(g, matFor(c.type, { color: colorOverride, alpha: alpha }));
    mesh.position.set(c.center[0] * S, c.center[2] * S, -c.center[1] * S);
    return mesh;
  }

  function levelIndexOf(level) {
    if (!model) return 0;
    const lv = model.levels.find(l => l.name === level);
    return lv ? Math.max(0, lv.index - 1) : 0;
  }

  function buildDemo() {
    model = modelMod.build();
    checkResult = checksMod.run(model);
    root = new THREE.Group(); scene.add(root);
    const byId = model.byId;
    for (const c of model.components) {
      const transparent = c.type === 'wall_envelope' || c.type === 'wall_partition';
      // 楼板半透明：否则 A/B 状态下室内结构完全被遮挡，无法观察梁柱与核心筒关系
      const slabAlpha = (c.type === 'slab' || c.type === 'core_floor') ? 0.34 : 1;
      const mesh = box(c, null, transparent ? 0.92 : slabAlpha);
      mesh.userData.id = c.id;
      root.add(mesh);
      meshes.push({ mesh, comp: c, levelIndex: levelIndexOf(c.level), grp: c.group, base: mesh.position.clone() });
    }
  }

  function clearScene() {
    while (root && root.children.length) root.remove(root.children[0]);
    meshes.length = 0;
    if (root) scene.remove(root);
    root = null;
  }

  function buildSample(id) {
    const s = systems.build(id);
    root = new THREE.Group(); scene.add(root);
    for (const c of s.components) {
      const mesh = box(c, s.palette[c.type], 1);
      mesh.userData.id = c.id;
      root.add(mesh);
      meshes.push({ mesh, comp: c, levelIndex: 0, grp: c.type === 'slab' ? 'slab' : 'frame', base: mesh.position.clone() });
    }
    return s;
  }

  function bounds() {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let any = false;
    for (const m of meshes) {
      if (m.mesh.visible === false) continue;
      any = true;
      const p = m.mesh.position, s = m.comp.size;
      minX = Math.min(minX, p.x - s[0] * S / 2); maxX = Math.max(maxX, p.x + s[0] * S / 2);
      minY = Math.min(minY, p.y - s[2] * S / 2); maxY = Math.max(maxY, p.y + s[2] * S / 2);
      minZ = Math.min(minZ, p.z - s[1] * S / 2); maxZ = Math.max(maxZ, p.z + s[1] * S / 2);
    }
    if (!any) return { center: new THREE.Vector3(9.9, 11, -9.3), diag: 34 };
    return {
      center: new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2),
      diag: Math.hypot(maxX - minX, maxY - minY, maxZ - minZ)
    };
  }

  /* ---------------- 时间轴：所有量都是帧号的纯函数 ---------------- */
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const seg = (f, a, b) => clamp01((f - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);

  function timeline(f) {
    const envelopeAlpha = f < 22 ? 1 : f < 42 ? 1 - ease(seg(f, 22, 42)) : (f > 168 ? ease(seg(f, 168, 180)) : 0);
    const explode = f < 78 ? 0 : f < 108 ? ease(seg(f, 78, 108)) : f < 142 ? 1 : (f > 142 ? 1 - ease(seg(f, 142, 176)) : 1);
    const carLift = f < 48 ? 0 : f < 104 ? ease(seg(f, 48, 104)) : f < 138 ? 1 : 1 - ease(seg(f, 138, 168));
    const coreGlow = f < 44 ? 0 : f < 70 ? ease(seg(f, 44, 70)) : f < 132 ? 1 : 1 - ease(seg(f, 132, 152));
    const phase = f < 44 ? 'A' : f < 78 ? 'B' : f < 142 ? 'C' : 'A2';
    return { envelopeAlpha, explode, carLift, coreGlow, phase };
  }

  const PHASE_TEXT = {
    A: ['A · 完整建筑', '外围护 + 隔墙 + 结构 + 竖向交通 全部可见'],
    B: ['B · 结构裸露', '隐藏外围护与非承重隔墙：框架 / 剪力墙 / 核心筒显露'],
    C: ['C · 分层拆解', '按楼层与构件组分离，观察竖向连续性与构件层级'],
    A2: ['楼层重新组合 → A', '构件回到设计位置，恢复完整建筑状态']
  };

  function applyFrame(f) {
    const t = timeline(f);
    const storeyH = model ? model.params.storey_height_mm * S : 3.9;
    const grpOffset = { frame: 0, core: 1.35, shear: -1.35, wall: 0, slab: 0, circulation: 0.7, foundation: 0 };
    for (const m of meshes) {
      const p = m.base.clone();
      p.y += t.explode * (m.levelIndex * storeyH * 1.15);   // 世界 y = 高度
      p.x += t.explode * (grpOffset[m.grp] || 0);
      if (m.comp.type === 'lift_car') p.y += t.carLift * 7.8;
      m.mesh.position.copy(p);

      if (m.comp.type === 'wall_envelope' || m.comp.type === 'wall_partition') {
        const a = Math.max(0.02, t.envelopeAlpha * (m.comp.type === 'wall_partition' ? 0.9 : 0.95));
        m.mesh.visible = t.envelopeAlpha > 0.02;
        // 单一材质复用：完全可见时切回不透明（否则透明队列的排序会让立面“透视”）
        const key = 'wallfade_' + m.comp.type;
        let mat = mats.get(key);
        if (!mat) {
          mat = new THREE.MeshLambertMaterial({ color: PALETTE[m.comp.type], transparent: true, opacity: 1 });
          mats.set(key, mat);
        }
        mat.opacity = a;
        mat.transparent = a < 0.995;
        mat.clippingPlanes = clipPlaneOn ? [clipPlane] : null;
        m.mesh.material = mat;
      } else {
        m.mesh.visible = true;
        if (m.comp.type === 'wall_core') {
          const c = new THREE.Color(PALETTE.wall_core).lerp(new THREE.Color(0xffb066), t.coreGlow * 0.85);
          m.mesh.material = matFor('wall_core_glow_' + Math.round(t.coreGlow * 20), { color: c.getHex(), alpha: 1 });
          m.mesh.material.clippingPlanes = clipPlaneOn ? [clipPlane] : null;
        } else if (m.comp.type === 'slab' || m.comp.type === 'core_floor') {
          m.mesh.material = matFor(m.comp.type, { alpha: 0.34 });
          m.mesh.material.clippingPlanes = clipPlaneOn ? [clipPlane] : null;
        }
      }
    }
    updateCamera(f, t);

    const [title, sub] = PHASE_TEXT[t.phase];
    stateEl.textContent = title;
    subEl.textContent = sub;
    if (model) {
      labelsEl.textContent = [
        `结构体系  ${visibleSystems()}`,
        `构件 ${model.components.length}  关系 ${model.relations.length}`,
        `检查 ${checkResult.summary.passed}/${checkResult.summary.total}  ${checkResult.summary.ok ? 'PASS' : 'FAIL'}`,
        `hash ${model.hash}`
      ].join('\n');
    }
  }

  function visibleSystems() {
    const kinds = new Set();
    for (const m of meshes) if (m.mesh.visible) kinds.add(m.comp.type);
    const label = [];
    if (kinds.has('column') || kinds.has('beam_x')) label.push('框架');
    if (kinds.has('wall_shear')) label.push('剪力墙');
    if (kinds.has('wall_core')) label.push('核心筒');
    if (kinds.has('wall_envelope')) label.push('外围护');
    if (kinds.has('wall_partition')) label.push('隔墙');
    if (kinds.has('stair_step') || kinds.has('stair_riser')) label.push('楼梯');
    if (kinds.has('lift_car')) label.push('电梯');
    return label.join(' + ');
  }

  let camMode = 'overview';

  function updateCamera(f, t) {
    const cx = 9.9, WZ = -9.3;   // 世界坐标：模型 x 中心 / 模型 y 中心（模型 y 正方向 = 世界 -z）
    if (camMode === 'section') {
      // 剖面：站在世界 +z 侧看 -z（模型 y 轴方向），裁剪面保留 model y<9.3
      camera.position.set(cx, 12.0, 44);
      camera.lookAt(cx, 11.4, 0);
    } else if (camMode === 'plan') {
      // 平面：世界 +y 方向俯视，裁剪保留 model z<5.1
      camera.position.set(cx, 40, 0.001);
      camera.lookAt(cx, 0, 0);
    } else {
      /* 机位完全由“当前可见构件的包围盒”决定：拆解越高、机位越远，样本模型也能自动取景 */
      const bb = bounds();
      const ang = -0.7 + 0.22 * Math.sin((f / TOTAL_FRAMES) * Math.PI);
      const elev = 0.30;
      const dist = bb.diag / (2 * Math.tan((camera.fov * Math.PI / 180) / 2)) * 1.18 + 2;
      camera.position.set(
        bb.center.x + Math.sin(ang) * dist * Math.cos(elev),
        bb.center.y + dist * Math.sin(elev),
        bb.center.z + Math.cos(ang) * dist * Math.cos(elev)
      );
      camera.lookAt(bb.center);
    }
    camera.updateProjectionMatrix();
  }

  function renderFrame(f) {
    const fr = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(Number(f) || 0)));
    currentFrame = fr;
    if (model) applyFrame(fr);
    renderer.render(scene, camera);
    return fr;
  }

  function setState(s) {
    const map = { A: 0, B: 60, C: 120 };
    if (!(s in map)) throw new Error('UNKNOWN_STATE ' + s);
    return renderFrame(map[s]);
  }

  function setView(v) {
    clipPlaneOn = false;
    camMode = 'overview';
    if (v === 'section') {
      // 模型 y=9.3（世界 z=-9.3）处剖切，保留世界 z > -9.3
      clipPlane.set(new THREE.Vector3(0, 0, 1), 9.3);
      clipPlaneOn = true;
      camMode = 'section';
    } else if (v === 'plan') {
      // 模型 z=5.1（世界 y=5.1）处水平剖切，保留世界 y < 5.1
      clipPlane.set(new THREE.Vector3(0, -1, 0), 5.1);
      clipPlaneOn = true;
      camMode = 'plan';
    }
    for (const m of meshes) m.mesh.material.clippingPlanes = clipPlaneOn ? [clipPlane] : null;
    applyFrame(currentFrame);
    renderer.render(scene, camera);
    return { view: v, clipping: clipPlaneOn };
  }

  function visibleStats() {
    const st = { total: meshes.length, visible: 0, byGroup: {}, byType: {}, envelopeVisible: 0, structureVisible: 0 };
    for (const m of meshes) {
      const on = m.mesh.visible;
      if (on) st.visible++;
      if (on) st.byGroup[m.grp] = (st.byGroup[m.grp] || 0) + 1;
      if (on) st.byType[m.comp.type] = (st.byType[m.comp.type] || 0) + 1;
      if (on && (m.comp.type === 'wall_envelope' || m.comp.type === 'wall_partition')) st.envelopeVisible++;
      if (on && m.comp.role === 'structural') st.structureVisible++;
    }
    return st;
  }

  function snapshot() {
    return meshes.filter((m, i) => i % 37 === 0).map(m => ({
      id: m.comp.id,
      p: [ +m.mesh.position.x.toFixed(4), +m.mesh.position.y.toFixed(4), +m.mesh.position.z.toFixed(4) ],
      v: m.mesh.visible
    }));
  }

  function getInfo() {
    return {
      hash: model ? model.hash : null,
      components: model ? model.components.length : 0,
      relations: model ? model.relations.length : 0,
      relationsByKind: model ? model.relationsByKind : {},
      counts: model ? model.counts : {},
      checks: checkResult ? { passed: checkResult.summary.passed, total: checkResult.summary.total, ok: checkResult.summary.ok } : null,
      frame: currentFrame,
      totalFrames: TOTAL_FRAMES,
      fps: FPS,
      phase: timeline(currentFrame).phase,
      visible: visibleStats(),
      camera: camera.position.toArray().map(v => +v.toFixed(3)),
      three: THREE.REVISION,
      samples: systems.list()
    };
  }

  /* 调试辅助：把可见构件投影到屏幕，便于核对“画面上多出来的方块”到底是谁 */
  function screenList() {
    const v = new THREE.Vector3();
    return meshes.filter(m => m.mesh.visible).map(m => {
      m.mesh.getWorldPosition(v);
      const p = v.clone().project(camera);
      return { id: m.comp.id, type: m.comp.type, x: Math.round((p.x + 1) / 2 * global.innerWidth), y: Math.round((1 - p.y) / 2 * global.innerHeight) };
    }).sort((a, b) => a.x - b.x);
  }

  global.ARCH02 = {
    getInfo, setState, setView,
    screenList,
    probe: id => {
      const m = meshes.find(x => x.comp.id === id);
      if (!m) return null;
      const v = new THREE.Vector3(); m.mesh.getWorldPosition(v);
      return {
        id, visible: m.mesh.visible, opacity: m.mesh.material.opacity, transparent: m.mesh.material.transparent,
        color: m.mesh.material.color.getHexString(), side: m.mesh.material.side,
        world: v.toArray().map(n => +n.toFixed(2)),
        size: m.mesh.geometry.parameters, renderOrder: m.mesh.renderOrder
      };
    },
    seekFrame: f => renderFrame(f),
    snapshot,
    timeline,
    systems: id => (id ? buildSample(id) : systems.list()),
    clearSample: () => { clearScene(); buildDemo(); renderFrame(0); }
  };

  function boot() {
    setup();
    const q = new URLSearchParams(global.location.search);
    if (q.get('system')) {
      const s = buildSample(q.get('system'));
      hudEl.style.display = 'none';
      applyFrame(0);
      renderer.render(scene, camera);
      stateEl.textContent = s.name_cn + ' · ' + s.name_en;
      subEl.textContent = s.facts.load_path;
      labelsEl.textContent = `${s.name_cn}（教学示意）\n${s.facts.members}\n构件 ${s.components.length}\nhash ${s.hash}`;
      global.__ready = true;
      return;
    }
    buildDemo();
    renderFrame(0);
    hudEl.textContent = '六层教学建筑 · ARCH-05～09\n结构体系 / 竖向连续性 / 竖向交通';
    global.__ready = true;
  }

  try { boot(); } catch (e) { fail(e); }
})(typeof globalThis !== 'undefined' ? globalThis : this);


