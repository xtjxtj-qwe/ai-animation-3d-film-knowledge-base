/* Slider-crank inline - template manifest (Stage 12).
 * Geometry: template/mechanisms/slider_crank_inline/geometry.js
 * Motion data: exported by scripts/export_slider_frames.py, which calls the verified
 * Stage 5 closed-form solve(theta_deg, r, rod_l) from MechanicalSliderCrank01.
 */
(function (root) {
  'use strict';
  var R = root.MechanismRegistry;
  if (!R) throw new Error('MechanismRegistry must load before slider manifest');

  R.register({
    id: 'slider_crank_inline',
    label: '曲柄滑块（对心inline）',
    evidence_level: 'VERIFIED',
    kinematics_source: 'experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py (closed-form solve)',
    data_global: 'SLIDER_DATA',
    data_file: 'slider_data.js',
    geometry_global: 'SliderCrankMechanismGeometry',
    basis: 'mech_xz_axis_neg_y',
    unit: 'm',
    roles: {
      base_frame: 'REQUIRED_STATIC',
      drive_axis: 'REQUIRED_STATIC',
      axis_reference: 'OPTIONAL',
      drive_crank: 'REQUIRED_DYNAMIC',
      drive_pin: 'REQUIRED_DYNAMIC',
      connecting_rod: 'REQUIRED_DYNAMIC',
      slider: 'REQUIRED_DYNAMIC'
    },
    views: {
      // mechanism plane is Three X-Y, thickness along Z -> "front" looks down -Z
      iso: { position: [0.190, -0.225, 0.255], up: [0, 0, 1], look_at: [0.090, -0.010, 0] },
      front: { position: [0.085, -0.008, 0.330], up: [0, 1, 0], look_at: [0.085, -0.008, 0] },
      side: { position: [0.085, -0.320, 0.020], up: [0, 0, 1], look_at: [0.085, 0, 0] }
    },
    hud: {
      title: '曲柄滑块 · 旋转转往复直线',
      subtitle: 'data: stage-5 solve() via stage-12 adapter · template: stage-12',
      legend: [
        ['#ff8a3d', '曲柄'], ['#ffd23f', '曲柄销'],
        ['#8ea8ff', '连杆'], ['#3fd0c9', '滑块']
      ],
      readouts: [
        { label: 'crank angle', source: 'input_angle', digits: 1, unit: '\u00b0' },
        { label: 'slider x', source: 'motion.slider_x_m', digits: 4, unit: ' m' },
        { label: 'stroke', source: 'motion.slider_stroke_m', digits: 3, unit: ' m' },
        { label: 'slider v', source: 'motion.slider_v_m_s', digits: 4, unit: ' m/s' },
        { label: 'rod angle', source: 'motion.rod_angle_deg', digits: 1, unit: '\u00b0' }
      ]
    },
    checks: [
      {
        name: 'slider_rod_length_constant',
        run: function (ctx) {
          var L = ctx.data.geometry.rod_length_m;
          var maxErr = 0;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var s = ctx.sequential[f];
            var b = s.parts.drive_pin.position;
            var m = s.parts.connecting_rod.position;
            // rod is centred: |B - M| must equal L/2
            var d = Math.sqrt(Math.pow(b[0] - m[0], 2) + Math.pow(b[1] - m[1], 2) + Math.pow(b[2] - m[2], 2));
            maxErr = Math.max(maxErr, Math.abs(d - L / 2));
          }
          return { ok: maxErr < 1e-9, detail: 'max | |B-M| - L/2 | = ' + maxErr.toExponential(3) + ' m' };
        }
      },
      {
        name: 'slider_constrained_to_guide',
        run: function (ctx) {
          var y0 = ctx.sequential[0].parts.slider.position[1];
          var z0 = ctx.sequential[0].parts.slider.position[2];
          var maxY = 0, maxZ = 0, minX = Infinity, maxX = -Infinity;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var p = ctx.sequential[f].parts.slider.position;
            maxY = Math.max(maxY, Math.abs(p[1] - y0));
            maxZ = Math.max(maxZ, Math.abs(p[2] - z0));
            minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
          }
          var r = ctx.data.geometry.crank_radius_m, L = ctx.data.geometry.rod_length_m;
          var strokeOk = Math.abs((maxX - minX) - 2 * r) < 1e-9 &&
                         Math.abs(minX - (L - r)) < 1e-9 && Math.abs(maxX - (L + r)) < 1e-9;
          return {
            ok: maxY < 1e-12 && maxZ < 1e-12 && strokeOk,
            detail: 'lateral drift y=' + maxY.toExponential(2) + ' z=' + maxZ.toExponential(2) +
                    '; x range=[' + minX.toFixed(6) + ',' + maxX.toFixed(6) + '] expected [' +
                    (L - r).toFixed(6) + ',' + (L + r).toFixed(6) + ']'
          };
        }
      },
      {
        name: 'slider_crank_pin_on_crank_circle',
        run: function (ctx) {
          var r = ctx.data.geometry.crank_radius_m;
          var maxErr = 0;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var b = ctx.sequential[f].parts.drive_pin.position;
            // centre A is the scene origin; pin lies in the mechanism plane at three z = t/2
            var rad = Math.sqrt(b[0] * b[0] + b[1] * b[1]);
            maxErr = Math.max(maxErr, Math.abs(rad - r));
          }
          return { ok: maxErr < 1e-9, detail: 'max | |B| - r | = ' + maxErr.toExponential(3) + ' m' };
        }
      },
      {
        name: 'slider_reverses_direction',
        run: function (ctx) {
          var signs = { pos: 0, neg: 0 }, prev = null;
          for (var f = 0; f < ctx.data.total_frames; f++) {
            var x = ctx.sequential[f].parts.slider.position[0];
            if (prev !== null) {
              var d = x - prev;
              if (d > 1e-12) signs.pos++;
              else if (d < -1e-12) signs.neg++;
            }
            prev = x;
          }
          return {
            ok: signs.pos > 0 && signs.neg > 0,
            detail: 'frames moving +X=' + signs.pos + ', -X=' + signs.neg + ' (reciprocating)'
          };
        }
      }
    ]
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
