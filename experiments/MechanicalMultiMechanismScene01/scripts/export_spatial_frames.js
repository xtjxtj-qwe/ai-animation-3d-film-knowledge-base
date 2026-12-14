/* Export world poses + baked local triangle soups for the spatial check.
 *
 * Why export at all: the graded collision module already exists in the repo
 * (experiments/MechanicalSpatialAssembly01/reusable/spatial_validation, pure Python) and the
 * whole point is to REUSE it instead of writing a second geometry checker in JS. So Node
 * reads the real scene (real geometry, real per-frame transforms) and writes:
 *
 *   local  : each part's frame-0-baked local vertices + triangles (rigid, constant)
 *   frames : each part's matrixWorld + quaternion at the sampled master frames
 *
 * The Python side rebuilds Mesh.from_local(vertices, triangles, transform) for every
 * (frame, part) and runs AABB -> OBB/SAT -> triangle tests on it.
 *
 * Run:  node scripts/export_spatial_frames.mjs
 * Out:  validation/data/spatial_frames.json
 */
'use strict';

const fs = require('fs');
const path = require('path');
const H = require('../validation/_harness');

const OUT = path.join(H.ROOT, 'validation', 'data', 'spatial_frames.json');
const { manager, config } = H.buildScene({});
const THREE = H.THREE;

const PARTS = [
  'IDX::geneva_wheel', 'IDX::base_frame', 'IDX::wheel_axis', 'IDX::drive_pin',
  'FEED::slider', 'FEED::connecting_rod', 'FEED::drive_pin', 'FEED::drive_crank',
  'FEED::base_frame', 'SCENE::payload'
];

const PAIRS = [
  { a: 'SCENE::payload', b: 'IDX::geneva_wheel',
    note: 'pallet station sits outside the rim; this pair must stay clear on every frame' },
  { a: 'SCENE::payload', b: 'IDX::base_frame' },
  { a: 'SCENE::payload', b: 'FEED::slider', designed_contact: true,
    note: 'the pusher face bears on the pallet outer face at full stroke' },
  { a: 'SCENE::payload', b: 'FEED::connecting_rod' },
  { a: 'SCENE::payload', b: 'FEED::base_frame' },
  { a: 'IDX::geneva_wheel', b: 'FEED::slider' },
  { a: 'IDX::geneva_wheel', b: 'FEED::connecting_rod' },
  { a: 'IDX::geneva_wheel', b: 'FEED::drive_pin' },
  { a: 'IDX::geneva_wheel', b: 'FEED::drive_crank' },
  { a: 'IDX::geneva_wheel', b: 'FEED::base_frame' },
  { a: 'IDX::base_frame', b: 'FEED::base_frame' },
  { a: 'IDX::drive_pin', b: 'FEED::slider' }
];

function partObject(gid) {
  if (gid === 'SCENE::payload') return manager.payload;
  const inst = manager.registry.get(gid.split('::')[0] === 'IDX' ? 'indexer' : 'feeder');
  return inst.registry.entries[gid].object;
}

/** Flatten one part (Mesh or Group of Meshes) into local vertex/triangle arrays, baking each
 *  child's transform relative to the part root at the currently applied frame. */
function bakeLocal(root) {
  const identity = new THREE.Matrix4();
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const verts = [];
  const tris = [];
  const meshes = [];
  root.traverse(o => { if (o.isMesh && o.geometry) meshes.push(o); });
  meshes.forEach(mesh => {
    const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const pos = mesh.geometry.getAttribute('position');
    const base = verts.length / 3;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(rel);
      verts.push(+v.x.toFixed(9), +v.y.toFixed(9), +v.z.toFixed(9));
    }
    const idx = mesh.geometry.getIndex();
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        tris.push([base + idx.getX(i), base + idx.getX(i + 1), base + idx.getX(i + 2)]);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) tris.push([base + i, base + i + 1, base + i + 2]);
    }
  });
  return { vertices: verts, triangles: tris, mesh_count: meshes.length,
           triangle_count: tris.length, vertex_count: verts.length / 3 };
}

const frames = config.spatial.check_frames.slice();
const poses = {};
const local = {};

frames.forEach((f, fi) => {
  manager.applyMasterFrame(f, { cameraMode: 'off' });
  PARTS.forEach(gid => {
    const obj = partObject(gid);
    if (!obj) throw new Error('missing part ' + gid);
    if (fi === 0) local[gid] = bakeLocal(obj);
    const e = obj.matrixWorld.elements;
    poses[gid] = poses[gid] || {};
    poses[gid][f] = {
      matrix_world: Array.from(e).map(n => +n.toFixed(12)),
      quaternion: [+obj.quaternion.x.toFixed(12), +obj.quaternion.y.toFixed(12),
                   +obj.quaternion.z.toFixed(12), +obj.quaternion.w.toFixed(12)],
      position: [+obj.position.x.toFixed(12), +obj.position.y.toFixed(12), +obj.position.z.toFixed(12)]
    };
  });
});

const payload = {
  schema: 'stage13_spatial_export_v1',
  scene_id: config.scene_id,
  frames: frames,
  parts: PARTS,
  pairs: PAIRS,
  clearance_threshold_m: config.spatial.clearance_threshold_m,
  local: local,
  world: poses,
  note: 'local vertices are baked at the FIRST exported frame, relative to each part root; ' +
        'each frame carries the part matrixWorld, so the Python side can rebuild Mesh.from_local.'
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload) + '\n', 'utf8');

console.log(JSON.stringify({
  status: 'OK',
  out: path.relative(H.ROOT, OUT),
  bytes: fs.statSync(OUT).size,
  frames: frames.length,
  parts: PARTS.length,
  pairs: PAIRS.length,
  triangles_per_part: Object.keys(local).reduce((a, k) => { a[k] = local[k].triangle_count; return a; }, {})
}, null, 2));
