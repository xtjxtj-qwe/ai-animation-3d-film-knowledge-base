/* determinism_scenario.js (Stage 14, work package C).
 *
 * A fixed, self-contained physics scenario used by the determinism runner and Node tests:
 *   - static table + two walls
 *   - a stack-ish set of dynamic boxes and a ball
 *   - one scripted KINEMATIC_POSITION pusher following a deterministic function of the
 *     continuous master frame (no wall-clock, no randomness except an explicit seeded layout
 *     consumed at build time).
 *
 * The motion is a simple periodic sweep so random-access/replay comparisons exercise real
 * contacts rather than free fall only. It does NOT reuse Stage13 kinematics (D1/E do); this
 * isolates physics-frame determinism.
 */
'use strict';

function buildScenario(manager) {
  // Table top z=0.
  manager.createBody({
    id: 'table', role: 'STATIC', translation: [0.25, 0, -0.02],
    shapes: [{ type: 'box', halfExtents: [0.6, 0.3, 0.02], friction: 0.65 }]
  });
  manager.createBody({
    id: 'wall_l', role: 'STATIC', translation: [-0.35, 0, 0.1],
    shapes: [{ type: 'box', halfExtents: [0.02, 0.3, 0.1], friction: 0.5 }]
  });
  manager.createBody({
    id: 'wall_r', role: 'STATIC', translation: [0.85, 0, 0.1],
    shapes: [{ type: 'box', halfExtents: [0.02, 0.3, 0.1], friction: 0.5 }]
  });

  // Dynamic objects with deliberately varied shapes/masses.
  const objs = [
    { id: 'box_a', x: 0.10, y: -0.05, z: 0.03, h: [0.03, 0.03, 0.03], d: 900 },
    { id: 'box_b', x: 0.18, y: 0.04, z: 0.03, h: [0.03, 0.03, 0.03], d: 900 },
    { id: 'box_c', x: 0.14, y: 0.00, z: 0.095, h: [0.028, 0.028, 0.028], d: 700 },
    { id: 'box_d', x: 0.42, y: 0.02, z: 0.035, h: [0.035, 0.025, 0.035], d: 1000 }
  ];
  objs.forEach(o => {
    manager.createBody({
      id: o.id, role: 'DYNAMIC', translation: [o.x, o.y, o.z],
      ccd: true, linearDamping: 0.04, angularDamping: 0.08,
      shapes: [{ type: 'box', halfExtents: o.h, density: o.d, friction: 0.45, restitution: 0.05 }]
    });
  });
  manager.createBody({
    id: 'ball', role: 'DYNAMIC', translation: [0.55, -0.03, 0.04],
    ccd: true, linearDamping: 0.02,
    shapes: [{ type: 'ball', radius: 0.04, density: 1100, friction: 0.4, restitution: 0.2 }]
  });

  // Kinematic pusher on +X side; sweeps toward -X and back periodically.
  manager.createBody({
    id: 'pusher', role: 'KINEMATIC_POSITION',
    translation: [0.72, 0, 0.05],
    shapes: [{ type: 'box', halfExtents: [0.025, 0.08, 0.05], friction: 0.5 }]
  });

  return {
    bodyIds: ['table', 'wall_l', 'wall_r', 'box_a', 'box_b', 'box_c', 'box_d', 'ball', 'pusher'],
    dynamicIds: ['box_a', 'box_b', 'box_c', 'box_d', 'ball'],
    pusher: {
      // x(f): 0.72 base, push stroke 0.22 m over a 72-frame period (smooth trapezoid-ish sine).
      poseAt: function (f) {
        const period = 72;
        const phase = (f % period) / period; // 0..1
        // Smooth forward-and-back: 0 at phase 0, max extension at 0.5, back at 1.
        const stroke = 0.22 * (0.5 - 0.5 * Math.cos(2 * Math.PI * phase));
        return { translation: [0.72 - stroke, 0, 0.05], rotation: [0, 0, 0, 1] };
      },
      provider: function () {
        return function (continuousFrame) {
          const p = poseAt(continuousFrame);
          return { pusher: { translation: p.translation, rotation: p.rotation } };
        };
      }
    }
  };
}

// Expose poseAt without requiring an instance for provider closure simplicity.
function poseAt(f) {
  const period = 72;
  const phase = ((f % period) + period) % period / period;
  const stroke = 0.22 * (0.5 - 0.5 * Math.cos(2 * Math.PI * phase));
  return { translation: [0.72 - stroke, 0, 0.05], rotation: [0, 0, 0, 1] };
}

module.exports = { buildScenario, poseAt };
