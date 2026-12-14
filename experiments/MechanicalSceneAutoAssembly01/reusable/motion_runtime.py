"""One time base for the whole scene.

The runtime is the only place that turns mechanism state into object transforms.
Every animated object must declare a *binding* to a mechanism channel; if the
channel does not exist, construction fails.  That rule is what keeps the scene
honest: nothing moves because a keyframe says so, everything moves because a
mechanism in the registry says so.

Output shape (also the JSON written to ``validation/motion_samples.json``)::

    {
      "time": 1.25,
      "objects": {
        "index_table": {"position": [...], "rotation": [x, y, z, w], "scale": [1,1,1]},
        ...
      },
      "mechanism_states": {"geneva": {...}, "toggle": {...}},
      "events": ["index_begin", ...]
    }
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Iterator

try:  # package import
    from .assembly_graph import AssemblyGraph, GraphError
    from .coordinate_system import planar_quat, quat_identity, quat_mul, quat_normalize, quat_rotate
except ImportError:  # pragma: no cover
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from assembly_graph import AssemblyGraph, GraphError  # type: ignore
    from coordinate_system import (  # type: ignore
        planar_quat, quat_identity, quat_mul, quat_normalize, quat_rotate,
    )


class MotionError(Exception):
    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(f"[{code}] {message}")
        self.code = code
        self.message = message
        self.details = details or {}


def _axis_unit(axis: str) -> tuple:
    return {"X": (1.0, 0.0, 0.0), "Y": (0.0, 1.0, 0.0), "Z": (0.0, 0.0, 1.0)}[axis]


# ---------------------------------------------------------------------------
# workpiece flow (scene-level model, driven by mechanism channels)
# ---------------------------------------------------------------------------
class WorkpieceFlow:
    """Blocks ride the table, get pushed off at the station, slide down the chute.

    This is a *model*, not a mechanism: it consumes the table angle, the clamp
    state and the pusher lift, and it never invents a motion that a mechanism
    did not cause.  Push displacement is derived from the pusher head position,
    so if the cam stops, the block stops.
    """

    def __init__(self, plan: dict):
        self.plan = plan
        layout = plan.get("layout", {})
        table = layout.get("table", {})
        self.cx, self.cz = table.get("center", [0.22, 0.0])
        self.station_radius = float(table.get("station_radius", 0.16))
        self.stations = int(table.get("stations", 4))
        self.radius = float(table.get("radius", 0.205))
        block = layout.get("block", {})
        self.block_size = float(block.get("size", 0.028))
        self.block_depth = float(block.get("depth", 0.036))
        self.block_y = float(layout.get("depths", {}).get("block", -0.048))
        pusher = layout.get("pusher", {})
        self.retract_x = float(pusher.get("retract_x", 0.30))
        self.head_width = float(pusher.get("head_width", 0.024))
        chute = layout.get("exit_chute", {})
        self.release_x = float(chute.get("start_x", self.cx + self.radius))
        self.chute_angle = math.radians(float(chute.get("angle_deg", -30.0)))
        self.chute_speed = float(chute.get("speed_m_s", 0.28))
        self.cycle = float(plan["timeline"]["cycle_seconds"])
        self.push_start = self._window_start("push")
        self.push_end = self._window_end("push")
        self.lift_fn = None
        self.slots = self._assign_slots()

    # -- setup -----------------------------------------------------------
    def bind_lift(self, lift_fn) -> None:
        """Attach the pusher lift channel and solve each block's release time."""
        self.lift_fn = lift_fn
        for slot in self.slots:
            slot["release_time"] = self._solve_release_time(slot["push_cycle"])
    def _window_start(self, name: str) -> float:
        for window in self.plan["timeline"]["phase_windows"]:
            if window["name"] == name:
                return window["start_fraction"]
        return 0.0

    def _window_end(self, name: str) -> float:
        for window in self.plan["timeline"]["phase_windows"]:
            if window["name"] == name:
                return window["end_fraction"]
        return 1.0

    def _assign_slots(self) -> list:
        """One block per station at t=0; each index moves every block one station on.

        Station 0 is the top (clamp) station, station 1 the push station, and one
        index moves a block from station ``s`` to ``s+1`` (clockwise).
        """
        slots = []
        for index, station0 in enumerate((1, 0, 3, 2)):
            push_cycle = (1 - station0) % self.stations
            slots.append({
                "name": f"workpiece_{index}",
                "index": index,
                "station0": station0,
                "push_cycle": push_cycle,
                "start_angle": self.station_angle(station0),
                "release_time": None,
            })
        return slots

    def station_angle(self, station: int) -> float:
        return math.pi / 2.0 - station * (2.0 * math.pi / self.stations)

    def _solve_release_time(self, push_cycle: int) -> float | None:
        """When does the pusher head hand the block over to the exit chute?

        The hand-over point is the chute start, not the rim: the block is only
        supported once its centre reaches the chute.
        """
        if self.lift_fn is None:
            return None
        target_head_x = self.release_x - self.head_width / 2.0 - self.block_size / 2.0
        if target_head_x <= self.retract_x:
            return None
        threshold = target_head_x
        lo = push_cycle * self.cycle + self.push_start * self.cycle
        hi = push_cycle * self.cycle + self.push_end * self.cycle
        steps = 400
        for i in range(steps + 1):
            t = lo + (hi - lo) * i / steps
            if self.retract_x + self.lift_fn(t) >= threshold:
                return t
        return None

    # -- evaluation ------------------------------------------------------
    def eval(self, t: float, inputs: dict) -> dict:
        theta = float(inputs.get("table_angle_rad", 0.0))
        lift = float(inputs.get("pusher_lift_m", 0.0))
        locked = bool(inputs.get("clamp_locked", False))
        head_x = self.retract_x + lift
        delta = 2.0 * math.pi / self.stations
        n_index = int(round(-theta / delta)) if delta else 0

        objects = {}
        for slot in self.slots:
            objects[slot["name"]] = self._slot_pose(slot, t, theta, n_index, head_x, locked)
        return {
            "objects": objects,
            "table_angle_rad": theta,
            "index_count": n_index,
            "clamp_locked": locked,
            "pusher_head_x": head_x,
        }

    def _slot_pose(self, slot: dict, t: float, theta: float, n_index: int,
                   head_x: float, locked: bool) -> dict:
        push_cycle = slot["push_cycle"]
        release = slot["release_time"]

        if release is not None and t >= release:
            # sliding down the exit chute at a constant speed (kinematic, not dynamic)
            travel = min(self.chute_speed * (t - release), 0.11 + 0.02 * slot["index"])
            start = self._release_point()
            direction = (math.cos(self.chute_angle), math.sin(self.chute_angle))
            return self._pose(start[0] + direction[0] * travel, start[1] + direction[1] * travel, 0.0)

        angle = slot["start_angle"] + theta
        x = self.cx + self.station_radius * math.cos(angle)
        z = self.cz + self.station_radius * math.sin(angle)
        station_now = (slot["station0"] + n_index) % self.stations
        push_start = push_cycle * self.cycle + self.push_start * self.cycle
        if station_now == 1 and t >= push_start:
            x = max(x, head_x + self.head_width / 2.0 + self.block_size / 2.0)
        return self._pose(x, z, angle)

    def _release_point(self) -> tuple:
        # hand-over x, on the push station axis
        return (self.release_x, self.cz)

    def _pose(self, x: float, z: float, angle: float) -> dict:
        # blocks sit on the table surface (z = 0 at the top face), not centred on it
        return {
            "position": [x, self.block_y, z + self.block_size / 2.0],
            "rotation": list(planar_quat(angle)),
            "scale": [1.0, 1.0, 1.0],
        }

    def describe(self) -> dict:
        return {
            "stations": self.stations,
            "station_radius": self.station_radius,
            "block_size": self.block_size,
            "slots": [
                {k: (round(v, 6) if isinstance(v, float) else v) for k, v in slot.items()}
                for slot in self.slots
            ],
            "note": "工件流转是运动学编排：位置由台面角 + 推料头位置推出，不含碰撞/摩擦",
        }


# ---------------------------------------------------------------------------
# workpiece models (pluggable: the table flow of stage 06 is only one machine)
# ---------------------------------------------------------------------------
WORKPIECE_MODELS: dict = {}


def register_workpiece_model(name: str, factory) -> None:
    """Extension point: a new machine brings its own workpiece model.

    The model is a *model*, not a mechanism: it may only consume channels that
    mechanisms publish.  Keeping the registry here (instead of editing
    ``MotionRuntime``) means a second scene adds a file, not a branch.
    """
    if name in WORKPIECE_MODELS:
        raise MotionError("WORKPIECE_MODEL_EXISTS", f"workpiece model {name!r} already registered")
    WORKPIECE_MODELS[name] = factory


# ---------------------------------------------------------------------------
# runtime
# ---------------------------------------------------------------------------
@dataclass
class MotionState:
    time: float
    objects: dict = field(default_factory=dict)
    mechanism_states: dict = field(default_factory=dict)
    events: list = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "time": round(self.time, 6),
            "objects": {
                name: {
                    "position": [round(v, 9) for v in pose["position"]],
                    "rotation": [round(v, 9) for v in pose["rotation"]],
                    "scale": [round(v, 9) for v in pose.get("scale", (1.0, 1.0, 1.0))],
                }
                for name, pose in self.objects.items()
            },
            "mechanism_states": _round_tree(self.mechanism_states),
            "events": list(self.events),
        }


def _round_tree(value):
    if isinstance(value, float):
        return round(value, 6)
    if isinstance(value, dict):
        return {k: _round_tree(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_round_tree(v) for v in value]
    return value


class MotionRuntime:
    def __init__(self, plan: dict, fps: int | None = None, duration: float | None = None):
        self.plan = plan
        self.graph = AssemblyGraph(plan)
        issues = self.graph.validate()
        if issues:
            raise MotionError("INVALID_GRAPH", "assembly graph is not runnable", {"issues": issues})
        self.workpieces = self._make_workpiece_model(plan)
        self.graph.attach_model(self.workpiece_node, self.workpieces)
        self.fps = int(fps or plan["timeline"]["fps"])
        self.duration = float(duration or plan["timeline"]["duration_s"])
        self.frame_count = int(round(self.duration * self.fps))
        self.cycle = float(plan["timeline"]["cycle_seconds"])
        self.objects = [o for o in plan["objects"] if o.get("animated")]
        self.bindings = {o["name"]: o["binding"] for o in self.objects}
        self._check_bindings()
        # the workpiece model needs real mechanism channels to know where parts
        # are; binding them here keeps a single source of truth
        if hasattr(self.workpieces, "bind_channels"):
            self.workpieces.bind_channels(self._channel_value)
        elif hasattr(self.workpieces, "bind_lift"):
            self.workpieces.bind_lift(self._lift_lookup)

    def _make_workpiece_model(self, plan: dict):
        model_name = str(plan.get("workpiece_model", "workpiece_flow"))
        self.workpiece_node = "workpiece_flow"
        for item in plan.get("model_nodes") or []:
            if item.get("node") == model_name or model_name == "workpiece_flow":
                self.workpiece_node = item["node"]
                break
        factory = WORKPIECE_MODELS.get(model_name, WorkpieceFlow)
        return factory(plan)

    # -- binding validation ---------------------------------------------
    def _check_bindings(self) -> None:
        available = self.graph.channel_names()
        problems = []
        for obj in self.objects:
            binding = obj["binding"]
            btype = binding["type"]
            if btype == "workpiece":
                continue
            if btype == "point_link":
                for key in ("from", "to"):
                    if binding[key] not in available:
                        problems.append(f"{obj['name']}: {key} channel {binding[key]!r} missing")
                continue
            channel = binding.get("channel")
            if channel and channel not in available:
                problems.append(f"{obj['name']}: channel {channel!r} missing")
        if problems:
            raise MotionError("MISSING_BINDING_CHANNEL",
                                "objects reference channels the graph does not provide", {"problems": problems})

    # -- time helpers ----------------------------------------------------
    def frame_time(self, frame: int) -> float:
        """Frame 1 is t=0 (same convention as the Blender scene)."""
        return (int(frame) - 1) / float(self.fps)

    def frame_of(self, t: float) -> int:
        return int(round(float(t) * self.fps)) + 1

    def _lift_lookup(self, t: float) -> float:
        result = self.graph.evaluate(t)
        return float(result["channels"]["push_cam"]["lift_m"]) if "push_cam" in result["channels"] else 0.0

    def _channel_value(self, t: float, node: str, channel: str):
        """Generic channel access for workpiece models (None if not published)."""
        result = self.graph.evaluate(t)
        return (result["channels"].get(node) or {}).get(channel)

    # -- sampling --------------------------------------------------------
    def channel(self, name: str, t: float):
        node, channel = name.split(".", 1)
        result = self.graph.evaluate(t)
        return result["channels"][node][channel]

    def sample(self, t: float) -> MotionState:
        if t < -1e-9:
            raise MotionError("NEGATIVE_TIME", f"time must be >= 0, got {t}")
        result = self.graph.evaluate(float(t))
        channels = result["channels"]
        states = result["mechanism_states"]

        objects: dict = {}
        for obj in self.objects:
            objects[obj["name"]] = self._resolve(obj["binding"], channels, states, t)

        model = states.get(self.workpiece_node, {})
        for name, pose in (model.get("objects") or {}).items():
            if name in self.bindings or name.startswith("workpiece"):
                objects[name] = {"position": tuple(pose["position"]),
                                 "rotation": tuple(pose["rotation"]),
                                 "scale": tuple(pose.get("scale", (1.0, 1.0, 1.0)))}

        return MotionState(time=float(t), objects=objects, mechanism_states=states,
                           events=self.events_at(float(t)))

    def _resolve(self, binding: dict, channels: dict, states: dict, t: float) -> dict:
        btype = binding["type"]
        if btype == "revolute":
            node = binding["channel"].split(".")[0]
            value = float(channels[node][binding["channel"].split(".", 1)[1]])
            angle = float(binding.get("gain", 1.0)) * value + float(binding.get("offset", 0.0))
            return {"position": tuple(binding["center"]), "rotation": planar_quat(angle),
                    "scale": (1.0, 1.0, 1.0)}
        if btype == "orbit":
            node = binding["channel"].split(".")[0]
            theta = float(channels[node][binding["channel"].split(".", 1)[1]])
            cx, cy, cz = binding["center"]
            radius = float(binding["radius"])
            return {"position": (cx + radius * math.cos(theta), cy, cz + radius * math.sin(theta)),
                    "rotation": planar_quat(theta), "scale": (1.0, 1.0, 1.0)}
        if btype == "prismatic":
            node = binding["channel"].split(".")[0]
            value = float(channels[node][binding["channel"].split(".", 1)[1]])
            travel = float(binding.get("gain", 1.0)) * value + float(binding.get("offset", 0.0))
            axis = _axis_unit(binding.get("axis", "X"))
            base = binding["base"]
            return {"position": tuple(b + a * travel for b, a in zip(base, axis)),
                    "rotation": quat_identity(), "scale": (1.0, 1.0, 1.0)}
        if btype == "stretch":
            node = binding["length"]["channel"].split(".")[0]
            value = float(channels[node][binding["length"]["channel"].split(".", 1)[1]])
            length = float(binding["length"].get("gain", 1.0)) * value + float(binding["length"].get("offset", 0.0))
            axis = _axis_unit(binding.get("axis", "X"))
            anchor = binding["anchor"]
            return {"position": tuple(a + ax * (length / 2.0) for a, ax in zip(anchor, axis)),
                    "rotation": quat_identity(), "scale": (length, 1.0, 1.0)}
        if btype == "point2d":
            node = binding["channel"].split(".")[0]
            point = channels[node][binding["channel"].split(".", 1)[1]]
            ox, oz = binding.get("offset", [0.0, 0.0])
            return {"position": (float(point[0]) + ox, float(binding["y"]), float(point[1]) + oz),
                    "rotation": quat_identity(), "scale": (1.0, 1.0, 1.0)}
        if btype == "point_link":
            p0 = self._point(binding["from"], channels)
            p1 = self._point(binding["to"], channels)
            ox, oz = binding.get("offset", [0.0, 0.0])
            dx, dz = p1[0] - p0[0], p1[1] - p0[1]
            length = math.hypot(dx, dz)
            angle = math.atan2(dz, dx)
            return {"position": ((p0[0] + p1[0]) / 2.0 + ox, float(binding["y"]), (p0[1] + p1[1]) / 2.0 + oz),
                    "rotation": planar_quat(angle), "scale": (length, 1.0, 1.0)}
        if btype == "fixed_local":
            parent = states  # unused; kept for future hierarchical bindings
            raise MotionError("UNSUPPORTED_BINDING", f"fixed_local is not used by this scene ({parent is not None})")
        if btype == "workpiece":
            return {"position": (0.0, 0.0, -10.0), "rotation": quat_identity(), "scale": (1.0, 1.0, 1.0)}
        raise MotionError("UNSUPPORTED_BINDING", f"unknown binding type {btype!r}")

    @staticmethod
    def _point(name: str, channels: dict) -> tuple:
        node, channel = name.split(".", 1)
        point = channels[node][channel]
        return (float(point[0]), float(point[1]))

    # -- events ----------------------------------------------------------
    def _window_names(self) -> tuple:
        return tuple(w["name"] for w in self.plan["timeline"].get("phase_windows", []))

    def _flags(self, t: float) -> dict:
        u = (t % self.cycle) / self.cycle
        windows = {w["name"]: (w["start_fraction"], w["end_fraction"]) for w in self.plan["timeline"]["phase_windows"]}
        flags = {}
        for name in self._window_names():
            start, end = windows[name]
            flags[name] = start <= u < end
        return flags

    def events_at(self, t: float, window: float | None = None) -> list:
        window = (1.0 / self.fps) if window is None else window
        if t <= 0.0:
            return ["cycle_start"]
        before = self._flags(max(0.0, t - window))
        after = self._flags(t)
        events = []
        mapping = self.plan["timeline"].get("event_map") or {
            "clamp_close": ("clamp_close", "clamp_close_done"),
            "index": ("index_begin", "index_end"),
            "clamp_open": ("clamp_open", "clamp_open_done"),
            "push": ("push_begin", "push_end"),
        }
        for key, names in mapping.items():
            if key not in after:
                continue
            on_name, off_name = names
            if after.get(key) and not before.get(key):
                events.append(on_name)
            if before.get(key) and not after.get(key):
                events.append(off_name)
        if (t % self.cycle) < window:
            events.append("cycle_start")
        return events

    # -- bulk ------------------------------------------------------------
    def frames(self, start: int = 1, end: int | None = None) -> Iterator:
        end = end or self.frame_count
        for frame in range(int(start), int(end) + 1):
            t = self.frame_time(frame)
            yield frame, t, self.sample(t)

    def sample_many(self, times) -> list:
        return [self.sample(t) for t in times]

    def motion_samples(self, stride: int = 1) -> dict:
        rows = []
        for frame, t, state in self.frames():
            if (frame - 1) % stride:
                continue
            rows.append({"frame": frame, "time": round(t, 6),
                         "objects": {k: v for k, v in state.to_dict()["objects"].items()},
                         "events": state.events})
        return {
            "fps": self.fps,
            "frames": self.frame_count,
            "duration_s": round(self.duration, 6),
            "stride": stride,
            "samples": rows,
            "note": "每个对象位姿都由机构通道解出；写入前已按 1e-9 四舍五入",
        }

    def describe(self) -> dict:
        return {
            "fps": self.fps,
            "duration_s": self.duration,
            "frames": self.frame_count,
            "cycle_seconds": self.cycle,
            "objects": sorted(self.bindings),
            "graph": self.graph.describe(),
            "workpieces": self.workpieces.describe(),
        }


if __name__ == "__main__":  # pragma: no cover
    import json
    import sys

    from .scene_planner import load_spec, plan_scene  # type: ignore

    spec_path = sys.argv[1] if len(sys.argv) > 1 else "scenes/intermittent_feeding_machine.json"
    plan = plan_scene(load_spec(spec_path))
    runtime = MotionRuntime(plan)
    state = runtime.sample(1.25)
    print(json.dumps(state.to_dict(), indent=2, ensure_ascii=False))
