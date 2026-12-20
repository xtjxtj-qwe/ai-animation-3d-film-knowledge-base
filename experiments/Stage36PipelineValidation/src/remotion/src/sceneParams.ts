// Camera parameters derived from evidence/blender_export.json using the documented
// Blender Z-up -> glTF/Three.js Y-up map C: (x, y, z)_b -> (x, z, -y)_t.
// Blender camera location [5.8, -6.6, 4.4] -> Three.js [5.8, 4.4, 6.6]
// Blender camera target   [0.35, 0.0, 0.8] -> Three.js [0.35, 0.8, 0.0]
export const CAMERA = {
  basePosition: [5.8, 4.4, 6.6] as [number, number, number],
  target: [0.35, 0.8, 0.0] as [number, number, number],
  fov: 22.89519252737121,
  near: 0.1,
  far: 100.0,
  aspect: 1920 / 1080,
} as const;

export const SCENE_BG_LINEAR: [number, number, number] = [0.035, 0.045, 0.06];

export const VIDEO = {
  compositionId: 'PipelineValidation',
  width: 1920,
  height: 1080,
  fps: 30,
  durationInFrames: 360, // 12.0 seconds
} as const;