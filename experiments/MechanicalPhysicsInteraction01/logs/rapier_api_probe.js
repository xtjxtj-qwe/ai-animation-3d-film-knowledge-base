// Rapier 0.21 API surface probe - evidence for adapter design.
const R = require('@dimforge/rapier3d-compat');
(async () => {
  await R.init();
  const out = [];
  const w = new R.World({ x: 0, y: 0, z: -9.81 });
  out.push('World methods: ' + ['step','takeSnapshot','restoreSnapshot','createRigidBody','createCollider','createImpulseJoint','createMultibodyJoint','timestep','integrationParameters','eventHandler'].filter(k => k in w || typeof w[k] === 'function').join(', '));
  out.push('World.timestep = ' + w.timestep);
  const evq = new R.EventQueue(true);
  out.push('EventQueue methods: ' + Object.getOwnPropertyNames(Object.getPrototypeOf(evq)).join(', '));

  const rbDesc = R.RigidBodyDesc;
  out.push('RigidBodyDesc statics: ' + ['fixed','dynamic','kinematicPositionBased','kinematicVelocityBased'].filter(k => typeof rbDesc[k] === 'function').join(', '));
  const b = w.createRigidBody(rbDesc.dynamic());
  out.push('RigidBody methods (subset): ' + ['setTranslation','translation','setRotation','rotation','setLinvel','linvel','setNextKinematicTranslation','setNextKinematicRotation','setLinearDamping','setAngularDamping','setCcdEnabled','bodyType','numColliders','resetForces','resetTorques'].filter(k => typeof b[k] === 'function').join(', '));

  const cDesc = R.ColliderDesc;
  out.push('ColliderDesc statics: ' + ['cuboid','ball','cylinder','capsule','trimesh','convexHull','heightfield'].filter(k => typeof cDesc[k] === 'function').join(', '));
  const c = w.createCollider(cDesc.cuboid(0.5,0.5,0.5).setFriction(0.7).setRestitution(0.2));
  out.push('Collider methods: ' + ['setFriction','friction','setRestitution','restitution','setCollisionGroups','setActiveEvents','setContactForceEventThreshold','setTranslationWrtParent'].filter(k => typeof c[k] === 'function').join(', '));
  out.push('ActiveEvents: ' + JSON.stringify(R.ActiveEvents));

  // joints
  out.push('JointData statics: ' + (R.JointData ? ['revolute','prismatic','fixed','spherical','rope'].filter(k => typeof R.JointData[k] === 'function').join(', ') : 'MISSING'));
  const a = w.createRigidBody(rbDesc.fixed().setTranslation(0,0,0));
  const jd = R.JointData.revolute({x:0,y:0,z:0},{x:1,y:0,z:0},{x:0,y:0,z:1});
  out.push('revolute JointData type: ' + (jd && typeof jd));
  const j = w.createImpulseJoint(jd, a, b, true);
  out.push('ImpulseJoint methods: ' + Object.getOwnPropertyNames(Object.getPrototypeOf(j)).slice(0,20).join(', '));

  // snapshot roundtrip
  for (let i=0;i<10;i++) w.step(evq);
  const t1 = b.translation();
  const snap = w.takeSnapshot();
  out.push('snapshot bytes: ' + snap.length + ' ctor=' + snap.constructor.name);
  for (let i=0;i<10;i++) w.step(evq);
  const t2 = b.translation();
  w.restoreSnapshot(snap);
  const t3 = b.translation();
  out.push(`before=${t1.z.toFixed(5)} advanced=${t2.z.toFixed(5)} restored=${t3.z.toFixed(5)}`);

  // collision event
  const w2 = new R.World({x:0,y:0,z:-9.81});
  const eq2 = new R.EventQueue(true);
  const g = w2.createRigidBody(rbDesc.fixed());
  w2.createCollider(cDesc.cuboid(10,10,0.1), g);
  const d2 = w2.createRigidBody(rbDesc.dynamic().setTranslation(0,0,2));
  const col2 = w2.createCollider(cDesc.cuboid(0.5,0.5,0.5).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS), d2);
  let started = 0, ended = 0;
  for (let i=0;i<120;i++){
    w2.step(eq2);
    eq2.drainCollisionEvents((h1,h2,st)=>{ if(st) started++; else ended++; });
  }
  out.push(`collision events started=${started} ended=${ended} finalZ=${d2.translation().z.toFixed(4)}`);
  console.log(out.join('\n'));
})().catch(e => { console.error('PROBE FAIL', e); process.exit(1); });
