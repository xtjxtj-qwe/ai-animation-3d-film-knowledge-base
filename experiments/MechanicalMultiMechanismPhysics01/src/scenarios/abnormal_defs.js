/* Stage 15 FIX abnormal-timing scenario definitions.
 *
 * These four runs are the evidence that the interlock now CHANGES MOTION instead of only logging a
 * violation. They are kept out of the six-scenario matrix so the matrix stays comparable with the
 * pre-fix baseline, and they are all judged frame by frame (see run_abnormal.js).
 *
 *   feed_during_index                 offset 55 (the fault input from the original task book)
 *                                     the run starts in the middle of a stroke, so the first index
 *                                     would overlap it -> the index is deferred until the stroke
 *                                     ends and the pusher is clear (29 frames), then it runs.
 *   index_while_feeder_not_retracted  offset 16: the feeder is at its most extended pose when the
 *                                     index is due (face 0.2675 < 0.30 clear limit) -> the index
 *                                     waits while the pusher retracts continuously, and starts only
 *                                     when the face is outboard of the clear limit.
 *   feed_request_during_index         nominal phase + explicit feed requests inside the index
 *                                     window -> refused, queued, executed when the next legal
 *                                     advance window opens (resolved_frame), never "granted".
 *   feed_gate_hold                    offset 40: the stroke would start 5 frames after the index
 *                                     starts -> the FEEDER IS ACTUALLY HELD at its home pose for the
 *                                     rest of the index window, then released. This is the run that
 *                                     proves the feeder gate is real, with a constant pusher face.
 */
'use strict';

module.exports = [
  {
    id: 'feed_during_index',
    description: 'offset 55: index window overlaps a running stroke -> index deferred, no overlap, no violation',
    overrides: { feeder_offset_override: 55 }
  },
  {
    id: 'index_while_feeder_not_retracted',
    description: 'offset 16: index due while the pusher is still inside the lane -> index deferred until clear',
    overrides: { feeder_offset_override: 16 }
  },
  {
    id: 'feed_request_during_index',
    description: 'explicit feed request raised inside the index window -> deferred, resolved in the next legal window',
    overrides: { feed_request_frames: [62, 63] }
  },
  {
    id: 'feed_gate_hold',
    description: 'offset 40: stroke starts inside the index window -> feeder clock held at the stroke start, then released',
    overrides: { feeder_offset_override: 40 }
  }
];