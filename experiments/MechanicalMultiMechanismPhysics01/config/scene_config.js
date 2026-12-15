/* Stage 15 station configuration - single source of truth for geometry, timing and process limits.
 *
 * Everything downstream (runtime, tests, Three.js scene, docs) reads THIS file. No geometry or
 * tolerance number is duplicated in code or documentation tables.
 *
 * Coordinate frame / units
 *   * SI, metres, radians, +Z up (same convention as Stage 13 / Stage 14).
 *   * Table top is z = 0. The feeder pusher arrives from +X and pushes the workpiece toward -X.
 *   * The Geneva wheel centre is NOT hard-coded: it is derived from the frozen Stage 11/13 data
 *     (`geometry.wheel_center_m` + indexer mount) at runtime and asserted to be ~[0,0] by the
 *     tests. The numbers below were measured from that derived layout, not eyeballed:
 *
 *       feeder mount  r = 0.495 (Stage 13 config, read-only), pusher leading face
 *                      face(f) = 0.495 - cx(f) - 0.0275  ->  face in [0.2675, 0.3675]
 *       pallet station 0.2225 (Stage 13 comment, = pusher reach 0.2675 - half length 0.045)
 *       wheel rim       r_out = 0.16876349186104045  ->  rim at x = +0.1688 on the part axis
 *
 *     So the receiving position's inboard face (0.1775) is 8.7 mm outside the rim. There is no
 *     room for a fence between the two; the backstop therefore sits in that 8.7 mm band, which is
 *     exactly what Stage 13 flagged as GAP-13-02 (a carried pallet would hit the crank sector).
 *
 * Static structure (all STATIC, no collision response faked anywhere)
 *   table      working surface, z <= 0
 *   rail_high  +Y guide for the receiving section, inner face y = +0.014 (2 mm clear of the part)
 *   rail_low   -Y guide, only inboard of the pusher's forward limit (x <= 0.262) so the slider
 *              (y in [-0.036, 0.006]) can never intersect it
 *   backstop   end stop at x in [0.170, 0.176] (+X face 0.176) -> part centre limit 0.2210,
 *              1.2 mm clear of the wheel rim
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.STAGE15_CONFIG = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TIMING = {
    output_fps: 24,
    physics_hz: 120,
    substeps_per_frame: 5,
    frames: 144,              // master frames 0..143 => 6.000 s
    last_frame: 143
  };

  var WORKPIECE = {
    id: 'workpiece',
    size_m: [0.090, 0.024, 0.014],
    half_m: [0.045, 0.012, 0.007],
    density_kg_m3: 1000,
    friction: 0.45,
    restitution: 0.05,
    linear_damping: 0.05,
    angular_damping: 0.08,
    // 12 mm inboard of the Stage 13 touching reference (0.27327) so approach -> contact -> push
    // -> separation are all observable inside dwell 1 (master 15..57).
    start_translation_m: [0.261270, 0, 0.007],
    start_yaw_rad: 0
  };

  /* Second DYNAMIC body: the next blank resting in the staging area. It is never driven; it exists
   * so the runtime can prove that rebuilding / random access does not disturb unrelated bodies. */
  var STAGED_WORKPIECE = {
    id: 'workpiece_staged',
    size_m: [0.090, 0.024, 0.014],
    half_m: [0.045, 0.012, 0.007],
    density_kg_m3: 1000,
    friction: 0.45,
    restitution: 0.05,
    translation_m: [0.320, 0.075, 0.007]
  };

  var TABLE = {
    id: 'table',
    center_m: [0.25, 0, -0.02],
    half_m: [0.60, 0.30, 0.02],
    friction: 0.65
  };

  var RAILS = [
    // Lane half-width 12 mm (part) + 1.5 mm clearance each side.
    // Both guides start at x = 0.172 so they clear the Geneva rim (r = 0.16876, keep-out 2 mm) -
    // an earlier layout ran the guides straight through the wheel volume, which is geometrically
    // inconsistent even though a sensor disc exerts no force.
    // rail_low stops at x = 0.232: the Stage 13 slider envelope (y in [-0.036, 0.006]) sweeps that
    // half of the lane at full extension, so lower guidance is intentionally partial.
    { id: 'rail_high', center_m: [0.286, 0.0165, 0.006], half_m: [0.114, 0.0030, 0.006] },
    { id: 'rail_low', center_m: [0.202, -0.0165, 0.006], half_m: [0.030, 0.0030, 0.006] },
    { id: 'backstop', center_m: [0.173, 0.0000, 0.006], half_m: [0.003, 0.050, 0.006] }
  ];

  var PUSHER = {
    id: 'pusher',
    // Stage 13 slider envelope: 55 x 42 x 40 mm; the bridge reports the same half extents.
    half_m: [0.0275, 0.021, 0.020],
    friction: 0.55
  };

  var GENEVA = {
    id: 'geneva_wheel',
    // Collision proxy only: a SENSOR disc. Slots / lock arc are not modelled as colliders, so the
    // wheel can detect intrusion but never pushes the workpiece. See GAP-1511.
    sensor: true,
    thickness_m: 0.022,
    z_center_m: 0.011,
    friction: 0.20
  };

  /* Process limits - every interlock condition is expressed with these, never with a frame number. */
  var PROCESS = {
    feeder_clear_face_x_m: 0.30,     // pusher leading face at/outboard of this => safely retracted
    lane_x_m: [0.245, 0.320],        // transfer lane in front of the station (part is "in the lane")
    lane_half_y_m: 0.030,
    contact_skin_m: 0.0015,          // geometric near-touch threshold (not an engine skin)
    advance_rate_tol_m_per_frame: 0.0004,
    geneva_motion_tol_deg_per_frame: 0.30,
    dwell_confirm_frames: 2,
    max_penetration_m: 0.0015,       // report limit, not a solver setting
    wheel_keepout_pad_m: 0.002
  };

  var ZONE = {
    id: 'receiver_zone',
    x_m: [0.215, 0.240],
    y_m: [-0.020, 0.020],
    z_m: [0.004, 0.020],
    yaw_limit_deg: 5.0,
    rest_speed_m_s: 0.020,
    rest_frames_required: 5
  };

  /* The station is an L: the transfer/receiver corridor plus a parking bay for blanks beside it.
 * A part is "in an allowed region" if it is inside any of these rectangles. */
  var ALLOWED_REGIONS = [
    { id: 'station', x_m: [0.170, 0.320], y_m: [-0.030, 0.030] },
    { id: 'parking', x_m: [0.300, 0.400], y_m: [0.030, 0.100] }
  ];

  /* Camera presets. The MP4 uses `overview` ONLY, with a fixed camera: the render manifest records
   * the camera pose at every captured frame and asserts it never changes. */
  var VIEWS = {
    overview: { pos: [0.66, -0.60, 0.40], look: [0.235, 0.005, 0.02], fov: 38 },
    // clip: the single static camera used by the 6 s verification MP4 - tight enough to read the
    // part motion, wide enough to keep the Geneva wheel, the pusher and the receiver in frame.
    clip: { pos: [0.40, -0.40, 0.30], look: [0.252, 0.012, 0.014], fov: 36 },
    contact: { pos: [0.300, -0.170, 0.300], look: [0.240, 0.000, 0.008], fov: 38 },
    zone: { pos: [0.229, -0.001, 0.260], look: [0.229, 0.000, 0.008], fov: 34 },
    geneva: { pos: [0.16, -0.34, 0.26], look: [0.02, 0.02, 0.02], fov: 34 }
  };

  var COLORS = {
    table: 0x333b47,
    rail: 0x55657a,
    backstop: 0x6b7d92,
    pusher: 0xd64550,
    workpiece: 0xff9a3c,
    staged: 0xb98545,
    wheel: 0x5b7fa6,
    crank: 0xd8b14a,
    pin: 0xffe08a,
    zone: 0x36c98f
  };

  return {
    stage: 15,
    id: 'MechanicalMultiMechanismPhysics01',
    TIMING: TIMING,
    WORKPIECE: WORKPIECE,
    STAGED_WORKPIECE: STAGED_WORKPIECE,
    TABLE: TABLE,
    RAILS: RAILS,
    PUSHER: PUSHER,
    GENEVA: GENEVA,
    PROCESS: PROCESS,
    ZONE: ZONE,
    ALLOWED_REGIONS: ALLOWED_REGIONS,
    VIEWS: VIEWS,
    COLORS: COLORS,
    /* Reused, read-only inputs (documented here so the reuse list is machine-readable). */
    REUSE: {
      stage13_dir: 'experiments/MechanicalMultiMechanismScene01',
      stage11_geneva_data: 'experiments/MechanicalAnimationGeneralization01/scene/geneva_data.js',
      stage14_dir: 'experiments/MechanicalPhysicsInteraction01',
      feeder_time_map: { speed: 1, offset_frames: 29 },
      indexer_time_map: { speed: 1, offset_frames: 0 }
    }
  };
});
