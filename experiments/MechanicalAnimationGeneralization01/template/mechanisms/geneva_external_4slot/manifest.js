/* Geneva external 4-slot - template manifest (Stage 12).
 * Geometry: template/mechanisms/geneva_external_4slot/geometry.js
 * Motion data: exported by scripts/export_geneva_frames.py from stage-10 evaluate_frame().
 */
(function (root) {
  'use strict';
  var R = root.MechanismRegistry;
  if (!R) throw new Error('MechanismRegistry must load before geneva manifest');

  R.register({
    id: 'geneva_external_4slot',
    label: '外日内瓦槽轮（4 槽）',
    evidence_level: 'VERIFIED',
    kinematics_source: 'experiments/MechanicalAnimationTimeline01/reusable/frame_interface.py -> MechanicalGenevaDrive01/reusable/geneva_motion.py',
    data_global: 'GENEVA_DATA',
    data_file: 'geneva_data.js',
    geometry_global: 'GenevaMechanismGeometry',
    basis: 'mech_xy_axis_z',
    unit: 'm',
    roles: {
      base_frame: 'REQUIRED_STATIC',
      drive_axis: 'REQUIRED_STATIC',
      wheel_axis: 'REQUIRED_STATIC',
      axis_reference: 'OPTIONAL',
      drive_crank: 'REQUIRED_DYNAMIC',
      drive_pin: 'REQUIRED_DYNAMIC',
      geneva_wheel: 'REQUIRED_DYNAMIC'
    },
    views: {
      iso: { position: [0.50, -0.58, 0.44], up: [0, 0, 1], look_at: [0.11, 0, 0] },
      side: { position: [0.11, -0.72, 0.20], up: [0, 0, 1], look_at: [0.11, 0, 0] },
      front: { position: [0.11, 0, 0.62], up: [0, 1, 0], look_at: [0.11, 0, 0] }
    },
    hud: {
      title: '外日内瓦槽轮 · 间歇分度',
      subtitle: 'data: stage-10 evaluate_frame() · template: stage-12',
      legend: [
        ['#ff8a3d', '输入曲柄'], ['#ffd23f', '驱动销'],
        ['#3fd0c9', '槽轮'], ['#b8c2cc', '固定轴']
      ],
      readouts: [
        { label: 'phase', source: 'phase', kind: 'phase' },
        { label: 'cycle', source: 'motion.cycle_index', digits: 0, unit: '' },
        { label: 'input crank', source: 'input_angle', digits: 1, unit: '\u00b0' },
        { label: 'output wheel', source: 'part_angle:geneva_wheel', digits: 1, unit: '\u00b0' },
        { label: 'index frac', source: 'motion.index_fraction', digits: 3, unit: '' },
        { label: 'omega out', source: 'motion.output_omega_rad_s', digits: 2, unit: ' rad/s' }
      ]
    },
    /** Mechanism-owned QA. Runs on the generic browser harness. */
    checks: [
      {
        name: 'geneva_dwell_output_stationary_within_cycle',
        run: function (ctx) {
          var byCycle = {}, ok = true, detail = '', count = 0;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var fr = ctx.data.frames[f];
            if (fr.mechanism.phase !== 'dwell') continue;
            count++;
            var cyc = fr.mechanism.motion_parameters.cycle_index;
            var q = ctx.sequential[f].parts.geneva_wheel.quaternion;
            if (!byCycle[cyc]) byCycle[cyc] = q.slice();
            else if (q.some(function (v, k) { return Math.abs(v - byCycle[cyc][k]) > 1e-12; })) {
              ok = false; detail = 'wheel moved at frame ' + f + ' (cycle ' + cyc + ')';
            }
          }
          return { ok: ok && count > 0, detail: detail || 'dwell frames=' + count + ', cycles=' + Object.keys(byCycle).length };
        }
      },
      {
        name: 'geneva_output_only_moves_during_index',
        run: function (ctx) {
          // The Geneva index curve is continuous, so the frame where index_fraction first
          // reaches exactly 1.0 still carries the tail of the index (measured ~1.0e-3 rad)
          // and is labelled 'dwell'. This check therefore measures the real numbers instead
          // of asserting a binary "zero": every later dwell frame must be bit-identical,
          // and the dwell-entry residual must stay below 2e-3 rad (= 0.115 deg).
          var ENTRY_TOL = 2e-3;
          var prev = null, entryResidual = 0, entryFrames = [], nonEntryMoves = 0;
          var maxDwellDelta = 0;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var fr = ctx.data.frames[f];
            var angle = ctx.sequential[f].parts.geneva_wheel.quaternion;
            if (prev && prev.phase === 'dwell' && fr.mechanism.phase === 'dwell' &&
                prev.cycle === fr.mechanism.motion_parameters.cycle_index) {
              var dq = Math.max.apply(null, angle.map(function (v, k) { return Math.abs(v - prev.q[k]); }));
              maxDwellDelta = Math.max(maxDwellDelta, dq);
              if (dq > 1e-12) {
                if (fr.mechanism.motion_parameters.index_fraction >= 1.0 - 1e-9 && dq <= ENTRY_TOL) {
                  entryResidual = Math.max(entryResidual, dq); entryFrames.push(f);
                } else {
                  nonEntryMoves++;
                }
              }
            }
            prev = { q: angle.slice(), cycle: fr.mechanism.motion_parameters.cycle_index,
                     phase: fr.mechanism.phase };
          }
          return {
            ok: nonEntryMoves === 0 && maxDwellDelta <= ENTRY_TOL,
            detail: 'max dwell delta=' + maxDwellDelta.toExponential(3) +
                    ' rad; entry-tail frames=[' + entryFrames.join(',') + '] residual<= ' +
                    entryResidual.toExponential(2) + '; later dwell frames bit-identical=' +
                    (nonEntryMoves === 0)
          };
        }
      },
      {
        name: 'geneva_crank_matches_input_angle',
        run: function (ctx) {
          var ok = true, detail = '';
          for (var f = 0; f < ctx.data.total_frames; f += 6) {
            var th = ctx.data.frames[f].mechanism.input_state.input_angle_rad;
            var want = ctx.CA.axisAngleToQuaternion([0, 0, 1], th);
            var got = ctx.sequential[f].parts.drive_crank.quaternion;
            if (want.some(function (v, k) { return Math.abs(v - got[k]) > 1e-9; })) {
              ok = false; detail = 'crank quaternion mismatch @' + f;
            }
          }
          return { ok: ok && ctx.data.total_frames > 0, detail: detail || 'crank = Rz(theta) at all sampled frames' };
        }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
