(async () => {
  try {
    const J = await import('jolt-physics/wasm-compat');
    const factory = J.default;
    const Jolt = await factory();
    console.log('JOLT loaded, version?', typeof Jolt.PhysicsSystem);
  } catch(e) { console.error('JOLT FAIL:', e.message); process.exit(2); }
})();
