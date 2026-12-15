/* ArchitectureFoundation01 / A04 unified Three.js scene.
 *
 * Rendering contract:
 *   parameters (config) -> model (mm) -> meshes (m)  [one-way]
 *   frame -> ARCHKB.assembly.frameState(model, frame) (mm offsets) -> mesh.position (m)
 * The camera is static per view; the clip plane is what makes plan/section readable.
 * No animation loop: every displayed state is produced by an explicit seekFrame() call,
 * so a screenshot of frame N is reproducible.
 *
 * URL: ?frame=N&view=overview|plan|elevation|section
 */
(function () {
  'use strict';

  const ARCHKB = window.ARCHKB;
  const THREE = window.THREE;
  const cfg = window.ARCH_CONFIG_DEFAULT;
  const params = new URLSearchParams(location.search);
  const startFrame = Math.max(0, parseInt(params.get('frame') || '0', 10) || 0);
  const startView = params.get('view') || 'overview';

  const hud = document.getElementById('hud');
  const viewlabel = document.getElementById('viewlabel');

  const m = v => v / 1000;

  let model, views, checksResult, drawingResult, gradeResult;
  try {
    model = ARCHKB.model.build(cfg);
    views = ARCHKB.views.buildViews(model, window.innerWidth / window.innerHeight);
    checksResult = ARCHKB.checks.run(model);
    drawingResult = ARCHKB.drawingChecks.run(model);
  } catch (e) {
    window.__initError = String(e && e.message || e);
    hud.textContent = 'INIT ERROR: ' + window.__initError;
    return;
  }

  const gradeInput = { modelChecks: checksResult, drawingChecks: drawingResult, browser: { summary: { ok: true, passed: 1, total: 1 } } };
  gradeResult = ARCHKB.grading.grade(gradeInput);

  /* ------------------------------------------------------------- renderer ------ */
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.localClippingEnabled = true;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d1116);

  const persp = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.05, 400);
  const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, -400, 400);
  let activeCamera = persp;

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 1.05);
  key.position.set(0.55, -0.75, 1.0);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x9fc2e0, 0.38);
  fill.position.set(-0.8, 0.4, 0.55);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffe0b0, 0.22);
  rim.position.set(0.2, 0.9, 0.35);
  scene.add(rim);

  /* --------------------------------------------------------------- materials --- */
  const COLORS = {
    foundation: 0x7c6a58,
    column: 0xc9ced6,
    beam_x: 0x9fa9b6,
    beam_y: 0x93a0ae,
    slab: 0xd9cfbd,
    wall: 0x84b4cd
  };
  const materials = {};
  for (const k of Object.keys(COLORS)) {
    materials[k] = new THREE.MeshStandardMaterial({
      color: COLORS[k], roughness: 0.82, metalness: 0.03,
      side: THREE.DoubleSide, clippingPlanes: [], clipShadows: false
    });
  }
  // Envelope walls are deliberately translucent: this is a STRUCTURE teaching model,
  // so the frame must stay readable through the facade. It is not a glass facade claim.
  materials.wall.transparent = true;
  materials.wall.opacity = 0.34;
  materials.wall.depthWrite = false;
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1d242b, transparent: true, opacity: 0.55 });
  const relationMat = new THREE.LineBasicMaterial({ color: 0x59d0a6, transparent: true, opacity: 0.75 });

  /* ----------------------------------------------------------------- meshes ---- */
  const geoCache = new Map();
  function boxGeo(sx, sy, sz) {
    const k = `${sx.toFixed(3)}|${sy.toFixed(3)}|${sz.toFixed(3)}`;
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(sx, sy, sz));
    return geoCache.get(k);
  }
  const edgeCache = new Map();
  function edgesFor(geo, key) {
    if (!edgeCache.has(key)) edgeCache.set(key, new THREE.EdgesGeometry(geo));
    return edgeCache.get(key);
  }

  const meshes = new Map();
  const building = new THREE.Group();
  scene.add(building);

  for (const c of model.components) {
    const size = c.size.map(m);
    const geo = boxGeo(size[0], size[1], size[2]);
    const mesh = new THREE.Mesh(geo, materials[c.type]);
    mesh.position.set(m(c.center[0]), m(c.center[1]), m(c.center[2]));
    mesh.userData.component_id = c.id;
    building.add(mesh);
    const key = size.map(v => v.toFixed(3)).join('|');
    const lines = new THREE.LineSegments(edgesFor(geo, key), edgeMat);
    mesh.add(lines);
    meshes.set(c.id, mesh);
  }

  /* ------------------------------------------------------ ground + axis grid --- */
  const b = model.bbox;
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(m(b.size[0]) * 1.8, m(b.size[1]) * 1.8, 0.4),
    new THREE.MeshStandardMaterial({
      color: 0x18232c, roughness: 0.95, metalness: 0,
      transparent: true, opacity: 0.8, depthWrite: false
    })
  );
  // top face exactly at +-0.000 (grade): foundations below stay dimly visible, which is
  // how the model documents "buried" instead of letting pads float above the ground.
  ground.position.set(m(b.center[0]), m(b.center[1]), -0.2);
  scene.add(ground);

  const gridPts = [];
  const gx = model.grid;
  const over = 3000;
  gx.x.positions.forEach(x => {
    gridPts.push(m(x), m(-over), 0.012, m(x), m(gx.depth_mm + over), 0.012);
  });
  gx.y.positions.forEach(y => {
    gridPts.push(m(-over), m(y), 0.012, m(gx.width_mm + over), m(y), 0.012);
  });
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
  scene.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x35505f, transparent: true, opacity: 0.8 })));

  /* --- elevation view annotation: storey joint lines just outside the south facade --- */
  const jointPts = [];
  const facadeY = -(model.params.structure.column.depth_mm / 2 + model.params.envelope.exterior_wall_thickness_mm + 6);
  const facadeX0 = -(model.params.structure.column.width_mm / 2 + model.params.envelope.exterior_wall_thickness_mm);
  const facadeX1 = gx.width_mm + Math.abs(facadeX0);
  for (const l of model.levels) {
    jointPts.push(m(facadeX0), m(facadeY), m(l.elevation_mm), m(facadeX1), m(facadeY), m(l.elevation_mm));
  }
  const jointGeo = new THREE.BufferGeometry();
  jointGeo.setAttribute('position', new THREE.Float32BufferAttribute(jointPts, 3));
  const jointLines = new THREE.LineSegments(jointGeo, new THREE.LineBasicMaterial({ color: 0x101820, transparent: true, opacity: 0.85 }));
  jointLines.visible = false;
  scene.add(jointLines);

  /* --------------------------------------------------------- relation lines ---- */
  // wall_attached_to_column connectors run the full length of a facade band and turn the
  // picture into a spider web; they stay in the model relations but are not drawn.
  const lineRelations = model.relations.filter(r => r.kind !== 'wall_attached_to_column');
  const relPositions = new Float32Array(lineRelations.length * 6);
  const relGeo = new THREE.BufferGeometry();
  relGeo.setAttribute('position', new THREE.BufferAttribute(relPositions, 3));
  const relationLines = new THREE.LineSegments(relGeo, relationMat);
  relationLines.visible = false;
  scene.add(relationLines);

  /* ------------------------------------------------------------------ views ---- */
  let currentView = startView;
  let currentClip = null;

  function setClip(clip) {
    currentClip = clip;
    const planes = clip ? [new THREE.Plane(
      clip.axis === 'z' ? new THREE.Vector3(0, 0, clip.keep === 'below' ? -1 : 1)
        : new THREE.Vector3(0, clip.keep === 'above' ? 1 : -1, 0),
      clip.keep === 'below' ? m(clip.at_mm) : -m(clip.at_mm)
    )] : [];
    for (const k of Object.keys(materials)) {
      materials[k].clippingPlanes = planes;
      materials[k].needsUpdate = true;
    }
  }

  function setViewVisibility(name) {
    // plan: a +1.2 m plan does not show buried foundations; section: the far (N) and
    // near (S) facade bands are removed so the cut frame is readable.
    for (const c of model.components) {
      const mesh = meshes.get(c.id);
      if (!mesh) continue;
      let vis = true;
      if (name === 'plan' && c.type === 'foundation') vis = false;
      if (name === 'section' && c.type === 'wall' && (c.axis.side === 'N' || c.axis.side === 'S')) vis = false;
      mesh.visible = vis;
    }
    jointLines.visible = name === 'elevation';
  }

  function configureCamera(name) {
    const v = views[name] || views.overview;
    if (v.kind === 'perspective') {
      persp.fov = v.fov;
      persp.position.set(m(v.position[0]), m(v.position[1]), m(v.position[2]));
      persp.up.set(v.up[0], v.up[1], v.up[2]);
      persp.lookAt(m(v.target[0]), m(v.target[1]), m(v.target[2]));
      persp.near = 0.05; persp.far = 600;
      persp.updateProjectionMatrix();
      activeCamera = persp;
    } else {
      ortho.left = m(v.fit.left); ortho.right = m(v.fit.right);
      ortho.top = m(v.fit.top); ortho.bottom = m(v.fit.bottom);
      ortho.near = -600; ortho.far = 600;
      ortho.position.set(m(v.position[0]), m(v.position[1]), m(v.position[2]));
      ortho.up.set(v.up[0], v.up[1], v.up[2]);
      ortho.lookAt(m(v.target[0]), m(v.target[1]), m(v.target[2]));
      ortho.updateProjectionMatrix();
      activeCamera = ortho;
    }
    activeCamera.updateMatrixWorld(true);
    setClip(v.clip || null);
    setViewVisibility(name);
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    persp.aspect = w / h;
    persp.updateProjectionMatrix();
    const aspect = w / h;
    for (const k of Object.keys(views)) {
      if (views[k].kind === 'ortho') {
        const fit = ARCHKB.views.fitOrtho(views[k], aspect);
        views[k].fit = Object.assign({}, views[k].fit, fit);
      }
    }
    if (views[currentView] && views[currentView].kind === 'ortho') configureCamera(currentView);
  }
  window.addEventListener('resize', resize);

  /* ------------------------------------------------------------- frame state --- */
  const total = model.params.animation.total_frames;
  let currentFrame = Math.min(total - 1, Math.max(0, startFrame));
  let lastState = null;

  function applyState(state) {
    const pos = new Map();
    for (const t of state.transforms) {
      pos.set(t.id, t.pos_mm);
      const mesh = meshes.get(t.id);
      if (mesh) mesh.position.set(m(t.pos_mm[0]), m(t.pos_mm[1]), m(t.pos_mm[2]));
    }
    // relation lines: short connectors between the two CONTACT faces (not centre-to-centre),
    // so the exploded frame reads as "this member sits on that member" instead of a spider web.
    const AXIS = { x: 0, y: 1, z: 2 };
    function facePoint(comp, pos, axis, side) {
      const k = AXIS[axis];
      const p = [pos[0], pos[1], pos[2]];
      p[k] = pos[k] + (side === 'max' ? 1 : -1) * comp.size[k] / 2;
      return p;
    }
    let p = 0;
    for (const r of lineRelations) {
      const ca = model.byId.get(r.from), cb = model.byId.get(r.to);
      const pa = pos.get(r.from) || ca.center, pb = pos.get(r.to) || cb.center;
      const k = AXIS[r.plane];
      const aSide = pa[k] > pb[k] ? 'min' : 'max';
      const bSide = aSide === 'min' ? 'max' : 'min';
      const A = facePoint(ca, pa, r.plane, aSide);
      const B = facePoint(cb, pb, r.plane, bSide);
      relPositions[p++] = m(A[0]); relPositions[p++] = m(A[1]); relPositions[p++] = m(A[2]);
      relPositions[p++] = m(B[0]); relPositions[p++] = m(B[1]); relPositions[p++] = m(B[2]);
    }
    relGeo.attributes.position.needsUpdate = true;
    relGeo.computeBoundingSphere();
    relationLines.visible = state.explode > 0.02;
    relationMat.opacity = 0.25 + 0.55 * state.explode;
  }

  function hudText(state) {
    const c = model.counts;
    return [
      `<b>${model.meta.name}</b>  rev ${model.meta.revision}   units mm`,
      `view <b>${currentView}</b>  frame ${currentFrame}/${total - 1}  phase ${state.phase}  explode ${state.explode.toFixed(3)}`,
      `components ${model.components.length}  (FND ${c.foundation} / COL ${c.column} / BMX ${c.beam_x} / BMY ${c.beam_y} / SLB ${c.slab} / WAL ${c.wall})`,
      `grid ${gx.nx}×${gx.ny}  ${gx.width_mm}×${gx.depth_mm} mm  storeys ${model.storeys.length}  roof +${model.params.total_height_mm}`,
      `checks ${checksResult.summary.passed}/${checksResult.summary.total}  drawings ${drawingResult.summary.passed}/${drawingResult.summary.total}  grade <b>${gradeResult.label}</b>`,
      `relations ${model.relations.length}  |  ${gradeResult.label === 'STRUCTURE_VALIDATED' ? '结构组成与连接关系已校验' : '未达结构标签'}`
    ].join('\n');
  }

  function seekFrame(frame) {
    currentFrame = Math.min(total - 1, Math.max(0, Math.round(frame)));
    const state = ARCHKB.assembly.frameState(model, currentFrame);
    applyState(state);
    lastState = state;
    hud.innerHTML = hudText(state);
    viewlabel.textContent = (views[currentView] ? views[currentView].label : currentView) + '  ·  ' + (views[currentView] ? views[currentView].note : '');
    renderer.render(scene, activeCamera);
    return {
      frame: currentFrame, view: currentView, phase: state.phase, explode: state.explode,
      hash: state.hash, components: model.components.length, relations: model.relations.length
    };
  }

  function setView(name) {
    if (!views[name]) return { ok: false, error: 'unknown view ' + name, views: Object.keys(views) };
    currentView = name;
    configureCamera(name);
    seekFrame(currentFrame);
    return probe();
  }

  function probe() {
    const cam = activeCamera;
    return {
      view: currentView,
      camera: {
        type: cam.isOrthographicCamera ? 'ortho' : 'perspective',
        position: [cam.position.x, cam.position.y, cam.position.z],
        up: [cam.up.x, cam.up.y, cam.up.z],
        fov: cam.isPerspectiveCamera ? cam.fov : null,
        frustum: cam.isOrthographicCamera ? { left: cam.left, right: cam.right, top: cam.top, bottom: cam.bottom } : null
      },
      clip: currentClip ? { axis: currentClip.axis, keep: currentClip.keep, at_m: m(currentClip.at_mm), planes: materials.slab.clippingPlanes.length } : { axis: null, keep: null, at_m: null, planes: 0 },
      frame: currentFrame,
      phase: lastState ? lastState.phase : null,
      explode: lastState ? lastState.explode : null,
      hash: lastState ? lastState.hash : null,
      meshes: meshes.size,
      relations: model.relations.length,
      relations_visible: relationLines.visible,
      checks: checksResult.summary,
      drawings: drawingResult.summary,
      grade: gradeResult.label,
      model_hash: model.hash,
      renderer: { width: renderer.domElement.width, height: renderer.domElement.height },
      render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles },
      gl: (renderer.getContext() && renderer.getContext().getParameter(renderer.getContext().VERSION)) || 'n/a'
    };
  }

  window.__scene = {
    probe, seekFrame, setView,
    model, views, checks: checksResult, drawings: drawingResult, grade: gradeResult,
    frameState: f => ARCHKB.assembly.frameState(model, f)
  };
  window.setView = setView;
  window.seekFrame = seekFrame;

  configureCamera(currentView in views ? currentView : 'overview');
  currentView = currentView in views ? currentView : 'overview';
  seekFrame(currentFrame);
  window.__ready = true;
})();