/* Layout probe (Stage 13, engineering aid - not a deliverable test).
 *
 * Answers one question with real geometry instead of hand arithmetic:
 *   "for a candidate feeder mount, which SUB-MESHES have overlapping world AABBs?"
 *
 * AABB overlap is only a pruning signal (it never proves a collision), but for layout
 * search it is the right tool: a candidate whose sub-meshes do not even overlap in AABB
 * cannot collide, and one that does overlap can be checked at triangle level afterwards
 * by scripts/run_spatial_check.py.
 *
 * usage: node scripts/layout_probe.js [x] [y] [z] [rot_deg]
 */
'use strict';

const H = require('../validation/_harness.js');
const THREE = H.THREE;

const argv = process.argv.slice(2).map(Number);
const cfg = H.freshConfig();

const feederCfg = cfg.instances.find(i => i.id === 'feeder');
if (argv.length >= 3) feederCfg.mount.position = [argv[0], argv[1], argv[2]];
if (argv.length >= 4) feederCfg.mount.rotation_z_deg = argv[3];

const { manager, scene } = H.buildScene({ config: cfg, enforceInterlock: false });

// walk the scene graph once and group meshes by their top-level part name (global id)
function childBoxes() {
  const out = [];       // { gid, childIndex, box }
  scene.updateMatrixWorld(true);
  scene.traverse(obj => {
    if (!obj.isMesh) return;
    // find the nearest ancestor (or self) carrying a global id
    let p = obj, gid = null;
    while (p && p !== scene) { if (p.name && p.name.indexOf('::') >= 0) { gid = p.name; break; } p = p.parent; }
    if (!gid) { gid = obj.name || '(unnamed)'; }
    const box = new THREE.Box3().setFromObject(obj);
    out.push({ gid, box, uuid: obj.uuid });
  });
  return out;
}

const FRAMES = cfg.spatial.check_frames;
const pairs = new Map();

for (const f of FRAMES) {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  const boxes = childBoxes();
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.gid === b.gid) continue;
      if (!a.box.intersectsBox(b.box)) continue;
      const key = a.gid + ' | ' + b.gid;
      if (!pairs.has(key)) pairs.set(key, { key, frames: [], depth: 0 });
      const rec = pairs.get(key);
      rec.frames.push(f);
      rec.depth = Math.max(rec.depth, Math.min(
        a.box.max.x - b.box.min.x, b.box.max.x - a.box.min.x,
        a.box.max.y - b.box.min.y, b.box.max.y - a.box.min.y,
        a.box.max.z - b.box.min.z, b.box.max.z - a.box.min.z));
    }
  }
}

const rows = [...pairs.values()].sort((x, y) => y.frames.length - x.frames.length);
console.log('feeder mount =', JSON.stringify(feederCfg.mount), ' frames =', FRAMES.length);
console.log('AABB-overlapping child pairs:', rows.length);
for (const r of rows) {
  console.log('  ' + r.key.padEnd(58) + ' frames ' + String(r.frames.length).padStart(2) +
              '/' + FRAMES.length + '  min overlap ' + (r.depth * 1000).toFixed(1) + ' mm');
}

// envelope summary (per instance, per instance bounding box over all checked frames)
const env = {};
for (const f of FRAMES) {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  scene.updateMatrixWorld(true);
  const byInst = {};
  scene.traverse(o => {
    if (!o.isMesh) return;
    let p = o, gid = null;
    while (p && p !== scene) { if (p.name && p.name.indexOf('::') >= 0) { gid = p.name; break; } p = p.parent; }
    if (!gid) return;
    const ns = gid.split('::')[0];
    const b = new THREE.Box3().setFromObject(o);
    if (!byInst[ns]) byInst[ns] = b.clone(); else byInst[ns].union(b);
  });
  for (const k of Object.keys(byInst)) {
    if (!env[k]) env[k] = byInst[k].clone(); else env[k].union(byInst[k]);
  }
}
console.log('--- envelopes (AABB over all checked frames, metres)');
for (const k of Object.keys(env)) {
  const b = env[k];
  console.log('  ' + k + ' min [' + [b.min.x, b.min.y, b.min.z].map(v => v.toFixed(4)).join(', ') +
              ']  max [' + [b.max.x, b.max.y, b.max.z].map(v => v.toFixed(4)).join(', ') + ']');
}
if (env.IDX && env.FEED) {
  const g = ['x', 'y', 'z'].map(a => Math.max(env.IDX.min[a] - env.FEED.max[a], env.FEED.min[a] - env.IDX.max[a]));
  console.log('  per-axis AABB separation IDX/FEED: x=' + g[0].toFixed(4) + ' y=' + g[1].toFixed(4) + ' z=' + g[2].toFixed(4));
}
