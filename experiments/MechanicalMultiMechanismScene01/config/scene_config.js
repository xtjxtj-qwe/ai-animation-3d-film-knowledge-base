/* Multi-mechanism station configuration (Stage 13).
 *
 * This file is the ONLY place that knows the two mechanisms exist by name. Everything
 * shared (namespace, timeline, driver, interlock, manager) is mechanism-agnostic and
 * reads these descriptors. Mechanism geometry / roles / views / HUD text are NOT repeated
 * here: they come from the Stage 12 manifests through MechanismRegistry.get(id).
 *
 * Layout derivation - every number below is MEASURED from the frozen geometry modules,
 * not eyeballed. Re-deriving it by hand is what produced the first (colliding) layout, so
 * the arithmetic is kept here and scripts/layout_probe.js reproduces the per-part AABBs.
 *
 *   wheel centre  W = (0,0,0)                 indexer local (0.22,0) rotated +45, mount
 *                                             = -R(45)*(0.22,0), so W lands on the origin
 *   indexer crank C = (-0.15556,-0.15556)     local (0,0) + mount  -> |W-C| = 0.220
 *   wheel rim     r_out = 0.16876             (Stage 12 geometry, slot wheels)
 *
 * Three hard clearances decide the feeder mount. All three come from frozen geometry:
 *
 *   (1) The crank web and the crank pin of the feeder must not enter the indexer disc.
 *       They sit at local x in [0,0.050] (web) and |B|=0.050 (pin) around the crank axis,
 *       so the crank axis has to sit OUTSIDE the indexer envelope. Mount rotation is
 *       therefore 180 deg: the slider faces the wheel, the crank is outboard.
 *
 *   (2) The feeder back plate spans local x in [-0.048, 0.245] (245 mm of frozen
 *       geometry). It is 10 mm thick at local z = -0.050, i.e. 50 mm behind the slider
 *       plane. It is the LONGEST part in x, so it - not the slider - sets how close the
 *       feeder can be mounted to the wheel:
 *              plate inner end  = mount_radius - 0.245
 *       Requiring plate inner end >= r_out + 0.020  ->  mount_radius >= 0.4338. 0.440 used.
 *
 *   (3) The pallet must sit INBOARD of the pusher's LEADING face (the station-side end of
 *       the 55 mm slider block); if the face were the outboard end, the pallet would be
 *       inside the slider body - the spatial check reported that as surface_intersection
 *       on 11/19 sampled frames before this was fixed. With the leading face at
 *       face = mount_radius - cx - 0.0275 and the full 100 mm stroke (cx in [0.100,0.200])
 *       delivering a pallet from (station + 0.100) to station:
 *              face(cx=0.100) = station + 0.145  ->  mount_radius = 0.495
 *       Then face ranges 0.2675 .. 0.3675, the pallet centre ranges 0.3225 .. 0.2225 and
 *       the slider body spans [face, face + 0.055], always outboard of the pallet.
 *       Consequence for the workpiece (measured, and the reason it is NOT carried):
 *       the pallet station is 0.2225, i.e. its inboard face 0.1775 is 8.7 mm outside the
 *       0.16876 rim. Because the pallet plane must be at pusher height, it sits at
 *       z = 0.019. The pallet therefore rides just outside the table rim and is NOT carried
 *       by the wheel. Carrying it would require it to travel through the indexer's drive
 *       sector: the crank web sweeps |p-C| <= 0.163, which covers wheel angles 177 deg ...
 *       273 deg, and the pin orbit passes exactly through r = 0.1556 at those two angles.
 *       That sector is unavoidable inside one revolution, so a carried pallet would be
 *       hit. Recorded as GAP-13-02 instead of faked.
 *
 *   z stacking (pallet plane z = 0.019, pusher plane z = 0.037):
 *       feeder plate     z in [-0.033,-0.023]   ) 21 mm above the indexer back plate
 *       indexer plate    z in [-0.060,-0.044]   ) (measured, not assumed)
 *       feeder rail      z in [ 0.001, 0.043]   ) rail is offset 20..30 mm in y from the
 *       pallet           z in [ 0.012, 0.026]   ) pusher axis, so it clears the pallet in y
 *
 * Time mapping (see MASTER_TIMELINE_AND_COORDINATION.md)
 * -----------------------------------------------------
 *   Indexer data (Stage 12, untouched): 144 frames @24fps, 90 deg index + 270 deg dwell per
 *   station => crank 150 deg/s, index 0.600 s (14.4 frames), dwell 1.800 s (43.2 frames).
 *   Feeder data (this stage): re-sampled from the same Stage-5 solve() at the same
 *   150 deg/s (6.25 deg/frame), so one feeder crank turn == one Geneva cycle.
 *   master f -> indexer data f          (speed 1, offset 0)
 *   master f -> feeder  data f + 29     (chosen by DATA, not by taste: the three index
 *                                        windows are master 0..14 / 58..72 / 116..129, and
 *                                        this offset puts the crank at 81.25 / 84.75 /
 *                                        88.0 deg at their first frames, i.e. the pusher
 *                                        is retracting and already >= 88 mm outboard. Both
 *                                        interlock rules for indexing are then satisfied
 *                                        for every index frame, and the whole push stroke
 *                                        falls inside dwell 1 (master 15..57).)
 *   Both maps are exact integers with speed 1.0: no interpolation, no fractional frames,
 *   and a random master frame maps to exactly one data frame. coverage() rejects anything
 *   that would need data frame < 0 or > 199.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MULTI_SCENE_CONFIG = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SQRT1_2 = Math.SQRT1_2;
  var R_INDEXER_OFFSET = 0.22;            // indexer local wheel centre distance
  var MOUNT_ROT_DEG = 45;
  var FEEDER_MOUNT_RADIUS = 0.495;        // see (1)(2)(3) above
  var FEEDER_MOUNT_Z = 0.022;
  var STATION_R = 0.2225;
  /* Pallet plane. The slider-crank exports its motion at mech z = +t/2 = 0.015, so the
   * slider plane is FEEDER_MOUNT_Z + 0.015 = 0.037 and the connecting rod occupies
   * z 0.0308..0.0443. A pallet centred on the slider plane would pass 1.2 mm under the rod;
   * dropping it to 0.019 gives 4.8 mm to the rod while still overlapping 9.5 mm of the
   * 40 mm pusher face (contact, measured by the spatial check). */
  var PALLET_Z = 0.019;

  return {
    schema: 'multi_mechanism_scene_v1',
    scene_id: 'indexing_feed_station_01',
    label: '分度 + 送料 双机构工位',

    master_timeline: {
      fps: 24,
      total_frames: 144,
      duration_s: 6.0,
      random_sample_count: 30,
      repeat_sample_count: 15,
      repeat_times: 3,
      seed: 20261214
    },

    scene: {
      width: 1280,
      height: 720,
      background: 0x0b1020,
      fov_deg: 44,
      near: 0.005,
      far: 20,
      lights: [
        { type: 'ambient', color: 0x9fb4d0, intensity: 1.25 },
        { type: 'directional', color: 0xffffff, intensity: 2.1,
          position: [0.35, -0.45, 0.85] },
        { type: 'directional', color: 0x6f9dff, intensity: 0.85,
          position: [-0.50, 0.60, 0.35] }
      ],
      /* scene-level camera presets - one rig for both mechanisms (z is up: the station
       * lies in the X-Y plane, so every preset looks down from +z). */
      views: {
        wide: { position: [0.062, -0.600, 0.600], up: [0, 0, 1],
                look_at: [0.067, -0.037, 0.005], fov_deg: 44 },
        index_closeup: { position: [0.000, -0.075, 0.470], up: [0, 0, 1],
                         look_at: [0.000, -0.005, 0.0], fov_deg: 42 },
        feed_closeup: { position: [0.160, -0.150, 0.255], up: [0, 0, 1],
                        look_at: [0.300, 0.000, 0.020], fov_deg: 42 },
        top: { position: [0.060, -0.030, 0.790], up: [0, 1, 0],
               look_at: [0.060, -0.030, 0], fov_deg: 44 }
      },
      orbit: {
        orbit_turns: 0.22,
        orbit_radius_m: 1.02,
        orbit_height_m: 0.72,
        look_at_m: [0.045, -0.030, 0],
        fov_deg: 46
      }
    },

    instances: [
      {
        id: 'indexer',
        label: '日内瓦槽轮（分度）',
        namespace: 'IDX',
        mechanism_id: 'geneva_external_4slot',
        data_global: 'GENEVA_DATA',
        mount: {
          position: [-(R_INDEXER_OFFSET * SQRT1_2), -(R_INDEXER_OFFSET * SQRT1_2), 0],
          rotation_z_deg: MOUNT_ROT_DEG
        },
        time_map: { speed: 1.0, offset_frames: 0 },
        colour_role: 'index'
      },
      {
        id: 'feeder',
        label: '曲柄滑块（送料）',
        namespace: 'FEED',
        mechanism_id: 'slider_crank_inline',
        data_global: 'FEEDER_DATA',
        mount: {
          position: [FEEDER_MOUNT_RADIUS, 0.0, FEEDER_MOUNT_Z],
          rotation_z_deg: 180
        },
        time_map: { speed: 1.0, offset_frames: 29 },
        colour_role: 'feed'
      }
    ],

    /** Process coordination: measured facts + thresholds. No assumed dwell window. */
    process: {
      indexer_instance: 'indexer',
      feeder_instance: 'feeder',
      index_phase: 'index',
      dwell_phase: 'dwell',
      /**
       * Radial distance the pusher face must keep OUTBOARD of the pallet station before
       * the indexer is allowed to start. 45 mm of a 100 mm stroke: expressed as a real
       * length so it does not depend on how the feeder happens to be mounted.
       */
      face_clear_m: 0.075,
      /** payload */
      payload: {
        id: 'payload',
        size_m: [0.090, 0.024, 0.014],   // along the push axis, across, z
        station_m: [STATION_R, 0.0, PALLET_Z],
        /** pallet centre with the pusher fully outboard (station + stroke) */
        retracted_x_m: STATION_R + 0.100,
        stroke_m: 0.100,
        /** the sampled crank never lands exactly on TDC, so the fully-advanced face sits
         *  a few micrometres short of the nominal station face */
        delivery_tolerance_m: 5e-4
      },
      states: ['READY', 'INDEXING', 'DWELL', 'FEEDING', 'RETRACTING', 'INTERLOCKED']
    },

    spatial: {
      /** pairs are declared as [instance/part, instance/part] or payload */
      clearance_threshold_m: 0.004,
      check_frames: [0, 7, 14, 21, 29, 36, 43, 50, 58, 65, 72, 80, 94, 108, 116, 123, 129, 137, 143],
      note: 'AABB/OBB are APPROXIMATION; only triangle tests can report COLLISION.'
    }
  };
});
