/*
 * Local, self-developed frame adapter (NOT official HyperFrames runtime).
 * Contract mirrors the official FrameAdapter shape:
 *   id / getDurationFrames() / seekFrame(frame) / destroy()
 * All state comes from window.STAGE10_FRAMES, precomputed by verified Python kinematics.
 * No Date.now, no Math.random, no fetch, no timers, no previous-frame state.
 */
(function () {
  "use strict";

  var bundle = window.STAGE10_FRAMES;
  if (!bundle || !bundle.frames) throw new Error("STAGE10_FRAMES missing");

  var CRC_SEED = 2166136261;
  function hash32(text) {
    var h = CRC_SEED;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  var DEG = 180 / Math.PI;
  var SCALE = 1200;           // pixels per metre (visual APPROXIMATION)
  var CRANK = { x: 300, y: 400 };
  var WHEEL = { x: 300 + 0.220 * SCALE, y: 400 };
  var WHEEL_RADIUS = 0.168763 * SCALE;

  var elements = {};
  function el(id) {
    if (!elements[id]) elements[id] = document.getElementById(id);
    return elements[id];
  }

  function rotZ(rad) {
    return "rotate(" + (-rad * DEG).toFixed(6) + "deg)";
  }

  function seekFrame(frame) {
    if (!Number.isInteger(frame) || frame < 0 || frame >= bundle.total_frames) {
      throw new Error("frame out of range: " + frame);
    }
    var f = bundle.frames[frame];
    if (!f || f.frame_index !== frame) throw new Error("frame data mismatch: " + frame);

    var m = f.mechanism;
    var crank = m.parts.drive_crank;
    var pin = m.parts.drive_pin;
    var wheel = m.parts.geneva_wheel;

    // Machine-readable state attributes: these are the objects QA compares.
    el("stage").setAttribute("data-frame", String(frame));
    el("crank-arm").setAttribute("data-part-position", JSON.stringify(crank.position_m));
    el("crank-arm").setAttribute("data-part-rotation", JSON.stringify(crank.rotation_rad));
    el("drive-pin").setAttribute("data-part-position", JSON.stringify(pin.position_m));
    el("drive-pin").setAttribute("data-part-rotation", JSON.stringify(pin.rotation_rad));
    el("geneva-wheel").setAttribute("data-part-position", JSON.stringify(wheel.position_m));
    el("geneva-wheel").setAttribute("data-part-rotation", JSON.stringify(wheel.rotation_rad));
    el("camera-layer").setAttribute("data-camera-position", JSON.stringify(f.camera.position_m));
    el("camera-layer").setAttribute("data-mechanism-hash", m.state_hash);

    // Visual transform assignment: purely a function of the requested frame.
    el("crank-arm").style.transform = rotZ(crank.rotation_rad[2]);
    el("drive-pin").style.left = (CRANK.x + pin.position_m[0] * SCALE).toFixed(3) + "px";
    el("drive-pin").style.top = (CRANK.y - pin.position_m[1] * SCALE).toFixed(3) + "px";
    el("geneva-wheel").style.transform = rotZ(wheel.rotation_rad[2]);

    var cam = f.camera;
    var dx = (cam.position_m[0] - 0.62) * 26;
    var dy = (cam.position_m[1] + 0.72) * 26;
    var sc = 1 + (cam.position_m[2] - 0.48) * 0.08;
    el("camera-layer").style.transform =
      "translate(" + dx.toFixed(3) + "px," + dy.toFixed(3) + "px) scale(" + sc.toFixed(6) + ")";

    var txt = {
      frame: String(frame),
      time: f.time_s.toFixed(4),
      phase: m.phase,
      theta: (m.input_state.input_angle_rad * DEG).toFixed(2),
      wheel: (wheel.rotation_rad[2] * DEG).toFixed(2),
      ratio: m.motion_parameters.output_omega_ratio.toFixed(4),
      omega: m.motion_parameters.output_omega_rad_s.toFixed(4),
      hash: m.state_hash
    };
    el("v-frame").textContent = txt.frame;
    el("v-time").textContent = txt.time;
    el("v-phase").textContent = txt.phase;
    el("v-theta").textContent = txt.theta;
    el("v-wheel").textContent = txt.wheel;
    el("v-ratio").textContent = txt.ratio;
    el("v-omega").textContent = txt.omega;
    el("v-hash").textContent = txt.hash;
    return true;
  }

  function stateSignature() {
    var attrs = ["crank-arm", "drive-pin", "geneva-wheel"];
    var parts = attrs.map(function (id) {
      var e = el(id);
      return {
        id: id,
        position: e.getAttribute("data-part-position"),
        rotation: e.getAttribute("data-part-rotation"),
        transform: e.style.transform,
        left: e.style.left,
        top: e.style.top
      };
    });
    var m = bundle.frames[Number(el("stage").getAttribute("data-frame"))].mechanism;
    return {
      frame: Number(el("stage").getAttribute("data-frame")),
      parts: parts,
      mechanism_hash: m.state_hash,
      phase: m.phase,
      parameters: m.motion_parameters,
      camera: el("camera-layer").getAttribute("data-camera-position"),
      camera_transform: el("camera-layer").style.transform,
      readout: ["v-frame", "v-time", "v-phase", "v-theta", "v-wheel", "v-ratio", "v-omega", "v-hash"]
        .map(function (id) { return el(id).textContent; })
    };
  }

  function signatureHash() {
    return hash32(JSON.stringify(stateSignature()));
  }

  window.__frameAdapter = {
    id: "stage10-local-frame-adapter",
    runtime: "self-developed (official HyperFrames NOT installed)",
    getDurationFrames: function () { return bundle.total_frames; },
    seekFrame: seekFrame,
    stateSignature: stateSignature,
    signatureHash: signatureHash,
    destroy: function () { elements = {}; }
  };

  window.STAGE10_ADAPTER_READY = true;
}());
