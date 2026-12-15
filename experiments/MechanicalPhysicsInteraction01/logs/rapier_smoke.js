(async () => {
  const R = require('@dimforge/rapier3d-compat');
  await R.init();
  const w = new R.World({x:0,y:-9.81,z:0});
  const gb = w.createRigidBody(R.RigidBodyDesc.fixed());
  const gc = w.createCollider(R.ColliderDesc.cuboid(10,0.1,10), gb);
  const db = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,5,0));
  w.createCollider(R.ColliderDesc.cuboid(0.5,0.5,0.5), db);
  const t0=process.hrtime.bigint();
  for(let i=0;i<120;i++) w.step();
  const ms=Number(process.hrtime.bigint()-t0)/1e6;
  console.log('RAPIDER OK after 120 steps y=', db.translation().y.toFixed(4), 'step ms total=', ms.toFixed(2));
})().catch(e=>{console.error('RAPIDER FAIL', e.message); process.exit(1);});
