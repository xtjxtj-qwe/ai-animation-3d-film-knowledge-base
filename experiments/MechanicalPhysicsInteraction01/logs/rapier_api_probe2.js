const R = require('@dimforge/rapier3d-compat');
(async () => {
  await R.init();
  const out=[];
  out.push('build_features=' + JSON.stringify(R.build_features ? R.build_features() : 'n/a'));
  out.push('World static: ' + Object.getOwnPropertyNames(R.World).join(','));
  const w = new R.World({x:0,y:0,z:-9.81});
  const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,0,5));
  w.createCollider(R.ColliderDesc.cuboid(0.5,0.5,0.5), b);
  const g = w.createRigidBody(R.RigidBodyDesc.fixed());
  w.createCollider(R.ColliderDesc.cuboid(10,10,0.1), g);
  for(let i=0;i<30;i++) w.step();
  const snap = w.takeSnapshot();
  const z30=b.translation().z;
  for(let i=0;i<30;i++) w.step();
  const z60=b.translation().z;
  let w2, zr;
  try {
    if (typeof R.World.restoreSnapshot === 'function') {
      w2 = R.World.restoreSnapshot(snap);
      const b2 = w2.getRigidBody(b.handle);
      zr = b2.translation().z;
      out.push('static World.restoreSnapshot OK, restored z=' + zr.toFixed(5) + ' (expected z30=' + z30.toFixed(5)+')');
    } else {
      out.push('no static restoreSnapshot');
    }
  } catch(e){ out.push('restore FAIL: '+e.message); }
  // kinematic position test
  const k = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,0,0.5));
  const kc = w.createCollider(R.ColliderDesc.cuboid(1,0.2,0.2), k);
  const dyn = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(2,0,0.5));
  w.createCollider(R.ColliderDesc.cuboid(0.3,0.3,0.3), dyn);
  const eq = new R.EventQueue(true);
  let ev=[];
  for(let i=0;i<60;i++){
    k.setNextKinematicTranslation({x:2*i/60,y:0,z:0.5});
    w.step(eq);
    eq.drainCollisionEvents((h1,h2,st)=>ev.push([i,h1,h2,st]));
  }
  out.push('kinematic push final dyn x=' + dyn.translation().x.toFixed(3) + ' events=' + ev.length + ' first=' + JSON.stringify(ev[0]));
  // contact force events support
  out.push('drainContactForceEvents proto: ' + typeof eq.drainContactForceEvents);
  console.log(out.join('\n'));
})().catch(e=>{console.error(e);process.exit(1);});
