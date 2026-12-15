/* Stage 15 scenario definitions.
 *
 * The nominal scenario is the only one that claims a process success. The others exist to prove
 * that the interlock and the validator refuse to round a failure up to a success:
 *
 *   no_blank_in_lane     no part in the transfer lane -> the stroke must report
 *                        BLOCKED_NO_WORKPIECE, and the part must stay exactly where it was
 *   lateral_drift_guard  part enters with +Y velocity -> guard contact with the rail is recorded as
 *                        GUARD_CONTACT (allowed, logged), never as an unexpected collision
 *   backstop_impact      (probe, no cycle verdict) part coasts into the static end stop ->
 *                        measurable velocity change + penetration, and it must not reach the wheel
 *   feed_during_index    feeder time_map offset overridden so the push stroke lands inside the
 *                        index window -> the INDEX is deferred until the stroke is finished and the
 *                        pusher is clear (Stage 15 FIX: no FEED_ADVANCE_DURING_INDEX record is
 *                        produced any more, because the conflict is prevented, not logged)
 *   state_unknown        the workpiece observation channel is dropped -> index permit refused,
 *                        Geneva clock held, delivered_count stays 0 (UNKNOWN is never SAFE)
 */
'use strict';

module.exports = [
  {
    id: 'nominal',
    description: 'nominal two-cycle run: push -> deliver -> retract -> index',
    probe: false,
    overrides: {}
  },
  {
    id: 'no_blank_in_lane',
    description: 'blank parked outside the transfer lane: stroke must not claim a delivery',
    probe: false,
    overrides: { workpiece_start_x_m: 0.360, workpiece_offset_y_m: 0.045 }
  },
  {
    id: 'lateral_drift_guard',
    description: 'blank drifts into the +Y guide rail: guard contact must be classified as such',
    probe: false,
    overrides: { workpiece_offset_y_m: 0.0012, workpiece_initial_velocity_m_s: [0, 0.30, 0] }
  },
  {
    id: 'backstop_impact',
    description: 'blank coasts into the static end stop (probe: physics only, no cycle verdict)',
    probe: true,
    frames: 48,
    overrides: { workpiece_start_x_m: 0.250, workpiece_initial_velocity_m_s: [-0.60, 0, 0] }
  },
  {
    id: 'feed_during_index',
    description: 'fault injection: feeder phase shifted so the push stroke would run during indexing (index deferred by the interlock)',
    probe: false,
    overrides: { feeder_offset_override: 55 }
  },
  {
    id: 'state_unknown',
    description: 'observation fault: workpiece state unavailable -> index refused and delayed',
    probe: false,
    overrides: { drop_workpiece_observation: true }
  }
];