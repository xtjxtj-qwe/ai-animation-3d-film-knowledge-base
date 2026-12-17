// Same-source payload for Blender / Three.js. Data layer only; no display changes to science fields.
export function buildPayload({ baseGrid, relaxedElevation, relaxationLedger, fsResult, slideResult, profiles, scenarioName = 'stage31-synthetic' }) {
  const n = baseGrid.elevation.length;
  return {
    schema: 'stage31-visualization-payload-v1',
    scenario: scenarioName,
    generatedBy: 'Stage31 / ERO-03 kinematic experiment',
    grid: {
      schema: baseGrid.schema,
      id: baseGrid.id,
      width: baseGrid.width,
      height: baseGrid.height,
      dx_m: baseGrid.dx_m,
      dy_m: baseGrid.dy_m,
      cellArea_m2: baseGrid.cellArea_m2,
      samplingLayout: baseGrid.samplingLayout,
      rowOrder: baseGrid.rowOrder,
      xOrigin_m: baseGrid.xOrigin_m,
      yOrigin_m: baseGrid.yOrigin_m,
      dataHash: baseGrid.dataHash
    },
    sourceDataHash_sha256: baseGrid.dataHash.value,
    fields: {
      elevation_before_m: baseGrid.elevation.slice(),
      elevation_after_m: relaxedElevation.slice(),
      fs: fsResult.fs.slice(),
      depositVolume_m3: slideResult.depositVolume.slice(),
      sourceMask: slideResult.sourceSet.slice(),
      pathIndices: slideResult.route.slice()
    },
    profiles: profiles.slice(),
    ledgers: {
      relaxation: relaxationLedger || null,
      slide: slideResult.ledger
    },
    truthfulness_level: 'P2_KINEMATIC_MASS_TRANSFER',
    scientific_data_modified_by_display: false,
    displayLayers: ['scientific_data', 'derived_fields', 'visual_parameters'],
    limitations: [
      'FS is a limit-equilibrium criterion, not motion simulation',
      'slide-deposit is kinematic mass transfer, not dynamic landslide/debris-flow model',
      'no physical validation or engineering validation'
    ],
    length: n
  };
}

export function checkPayload(payload) {
  const checks = [];
  const g = payload.grid;
  const expected = g.width * g.height;
  checks.push({ id: 'E-01', ok: payload.schema === 'stage31-visualization-payload-v1' });
  checks.push({ id: 'E-02', ok: payload.fields.elevation_before_m.length === expected });
  checks.push({ id: 'E-03', ok: payload.fields.elevation_after_m.length === expected });
  checks.push({ id: 'E-04', ok: payload.fields.fs.length === expected });
  checks.push({ id: 'E-05', ok: payload.fields.depositVolume_m3.length === expected });
  checks.push({ id: 'E-06', ok: payload.profiles.length >= 2 });
  checks.push({ id: 'E-07', ok: payload.scientific_data_modified_by_display === false });
  checks.push({ id: 'E-08', ok: payload.sourceDataHash_sha256 === g.dataHash.value });
  checks.push({ id: 'E-09', ok: payload.fields.elevation_before_m.every((v) => v === null || Number.isFinite(v)) });
  checks.push({ id: 'E-10', ok: payload.fields.fs.every((v) => v === null || Number.isFinite(v)) });
  checks.push({ id: 'E-11', ok: payload.fields.depositVolume_m3.every((v) => Number.isFinite(v) && v >= 0) });
  checks.push({ id: 'E-12', ok: payload.truthfulness_level === 'P2_KINEMATIC_MASS_TRANSFER' });
  return { ok: checks.every((c) => c.ok), checks };
}
