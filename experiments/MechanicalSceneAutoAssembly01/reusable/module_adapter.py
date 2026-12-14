"""Adapters: one uniform channel interface over modules written years apart.

Rules this file obeys
---------------------
- **No module is copied.**  Every adapter imports the original public class from
  ``experiments/<Experiment>/reusable`` (or, for the legacy slider-crank, from
  its ``scripts/`` file) and calls it.
- **No unit is guessed.**  Length is metres, angle radians at the boundary; a
  module that works in degrees gets converted here, once.
- **No sign is flipped silently.**  A direction change belongs to the mechanism
  (an external gear pair reverses), not to a rendering convenience.
- **A missing interface is reported, not patched over.**  Legacy modules that
  hard-code constants expose ``adaptation_notes`` describing the compromise.

Each adapter returns a flat ``dict`` of channels, e.g.::

    {"table_angle_rad": 1.5708, "index_fraction": 0.5, "phase": "index"}

The assembly graph merges those dicts into ``mechanism_states`` and addressable
``node.channel`` keys.
"""

from __future__ import annotations

import importlib.util
import math
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE_ROOT = HERE.parent
REPO_ROOT = STAGE_ROOT.parents[1]
EXPERIMENTS = REPO_ROOT / "experiments"

if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))


class AdapterError(Exception):
    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(f"[{code}] {message}")
        self.code = code
        self.message = message
        self.details = details or {}


# ---------------------------------------------------------------------------
# adapter contract, as data (the validator can read this without importing
# any geometry module)
# ---------------------------------------------------------------------------
ADAPTER_SPECS = {
    "gear_pair": {
        "asset_id": "MECH-GPR-001",
        "class": "ExternalGearPair",
        "module": "experiments.MechanicalGearPair01.reusable",
        "inputs": {"driver_angle_rad": "rotation"},
        "outputs": {
            "driver_angle_rad": "rotation",
            "driven_angle_rad": "rotation",
            "ratio_abs": "ratio",
            "center_distance_m": "length",
        },
        "units": {"angle": "rad", "length": "m"},
        "notes": ["从动轮转角在模块内已含反向（-z1/z2），adapter 不再改符号"],
    },
    "geneva": {
        "asset_id": "MECH-GNV-001",
        "class": "GenevaDrive",
        "module": "experiments.MechanicalGenevaDrive01.reusable",
        "inputs": {"crank_angle_rad": "rotation"},
        "outputs": {
            "crank_angle_rad": "rotation",
            "table_angle_rad": "rotation_intermittent",
            "index_fraction": "ratio",
            "output_omega_ratio": "ratio",
            "phase": "state",
            "cycle_index": "state",
        },
        "units": {"angle": "rad", "length": "m"},
        "notes": ["曲柄角必须是连续（未取模）角；装配相位偏移由连接层加"],
    },
    "cam_follower": {
        "asset_id": "MECH-CAM-001",
        "class": "CamMotion",
        "module": "experiments.MechanicalCamFollower01.reusable",
        "inputs": {"cam_angle_rad": "rotation"},
        "outputs": {
            "lift_m": "linear",
            "velocity_m_s": "linear",
            "phase": "state",
            "cam_angle_rad": "rotation",
        },
        "units": {"angle": "rad", "lift": "m"},
        "notes": ["模块内部用角度制，adapter 负责 rad->deg"],
    },
    "toggle": {
        "asset_id": "MECH-TGL-001",
        "class": "ToggleDrive",
        "module": "experiments.MechanicalToggleLinkage01.reusable",
        "inputs": {"cam_angle_rad": "rotation"},
        "outputs": {
            "phi_rad": "rotation",
            "joint": "point2d",
            "pin": "point2d",
            "pad": "point2d",
            "fixed_pivot": "point2d",
            "pad_z_m": "linear",
            "gap_m": "length",
            "mechanical_gain": "ratio",
            "locked": "state",
            "closed": "state",
            "cam_lift": "ratio",
            "cam_phase": "state",
        },
        "units": {"angle": "rad", "length": "m"},
        "notes": [
            "模块只有 phi 输入；adapter 用 CamMotion 把凸轮转角换成 phi（理想 1:1 升程映射）",
            "pad 是模块压脚底面中心 (joint_x, joint_y - pad_h/2)，与 clamp_gap_m 的定义同源；"
            "场景里压脚网格从原点向上生长，所以绑定点就是压脚底面",
            "fixed_pivot 是机架上的固定铰点，作为通道发布，方便连杆绑定",
        ],
    },
    "slider_crank": {
        "asset_id": "MECH-SLC-001",
        "class": "solve",
        "module": "experiments/MechanicalSliderCrank01/scripts/slider_kinematics.py",
        "inputs": {"crank_angle_rad": "rotation"},
        "outputs": {
            "slider_x_m": "linear",
            "velocity_m_s": "linear",
            "rod_angle_rad": "rotation",
            "closure_error_m": "length",
        },
        "units": {"angle": "rad", "length": "m (after scale_m)"},
        "notes": [
            "旧模块没有 reusable 包，按文件导入；只调用 solve()，不改源码",
            "模块把 omega 写死为 360 deg/s，速度由 adapter 用实际 omega 重标定",
            "模块尺寸无量纲（r=1, L=3），乘 scale_m 进场景",
        ],
    },
}


# ---------------------------------------------------------------------------
# base
# ---------------------------------------------------------------------------
class MechanismAdapter:
    adapter_id = ""
    asset_id = ""
    adaptation_notes: list = []

    def __init__(self, params: dict | None = None, node: str = "") -> None:
        self.params = dict(params or {})
        self.node = node
        self.notes: list = list(self.adaptation_notes)

    @property
    def outputs(self) -> dict:
        return ADAPTER_SPECS[self.adapter_id]["outputs"]

    @property
    def inputs(self) -> dict:
        return ADAPTER_SPECS[self.adapter_id]["inputs"]

    def eval(self, t: float, inputs: dict) -> dict:  # pragma: no cover - interface
        raise NotImplementedError

    def describe(self) -> dict:
        return {
            "adapter": self.adapter_id,
            "asset_id": self.asset_id,
            "node": self.node,
            "params": self.params,
            "inputs": self.inputs,
            "outputs": self.outputs,
            "notes": self.notes,
        }

    @staticmethod
    def _require(inputs: dict, name: str) -> float:
        if name not in inputs or inputs[name] is None:
            raise AdapterError("MISSING_INPUT", f"adapter needs input {name!r}", {"inputs": sorted(inputs)})
        value = inputs[name]
        if isinstance(value, bool):
            raise AdapterError("BAD_INPUT_TYPE", f"input {name!r} must be numeric")
        return float(value)


class GearPairAdapter(MechanismAdapter):
    adapter_id = "gear_pair"
    asset_id = "MECH-GPR-001"
    adaptation_notes = ["与 MechanicalTransmissionAPI 的构造期检查保持同一套参数约束"]

    def __init__(self, params=None, node=""):
        super().__init__(params, node)
        from experiments.MechanicalGearPair01.reusable.gear_motion import standard_external_pair

        self.pair = standard_external_pair(
            module_m=float(self.params["module_m"]),
            driver_teeth=int(self.params["driver_teeth"]),
            driven_teeth=int(self.params["driven_teeth"]),
            pressure_angle_deg=float(self.params.get("pressure_angle_deg", 20.0)),
        )

    def eval(self, t: float, inputs: dict) -> dict:
        theta = self._require(inputs, "driver_angle_rad")
        sample = self.pair.sample(theta, omega_driver_rad_s=1.0)
        return {
            "driver_angle_rad": theta,
            "driven_angle_rad": sample["driven_angle_rad"],
            "ratio_abs": sample["ratio_abs"],
            "center_distance_m": sample["center_distance_m"],
            "direction_opposite": bool(sample["directions_opposite"]),
        }


class GenevaAdapter(MechanismAdapter):
    adapter_id = "geneva"
    asset_id = "MECH-GNV-001"
    adaptation_notes = ["分度角固定 360/slots；不能当可调速分度器"]

    def __init__(self, params=None, node=""):
        super().__init__(params, node)
        from experiments.MechanicalGenevaDrive01.reusable.geneva_geometry import GenevaSpec
        from experiments.MechanicalGenevaDrive01.reusable.geneva_motion import GenevaDrive

        self.spec = GenevaSpec(
            slots=int(self.params["slots"]),
            center_distance_m=float(self.params["center_distance_m"]),
            thickness_m=float(self.params.get("thickness_m", 0.022)),
        )
        self.drive = GenevaDrive(self.spec)

    def eval(self, t: float, inputs: dict) -> dict:
        theta = self._require(inputs, "crank_angle_rad")
        state = self.drive.sample(theta)
        return {
            "crank_angle_rad": theta,
            "table_angle_rad": state.wheel_angle_rad,
            "index_fraction": state.index_fraction,
            "output_omega_ratio": state.output_omega_ratio,
            "phase": state.phase,
            "cycle_index": state.cycle_index,
        }


class CamFollowerAdapter(MechanismAdapter):
    adapter_id = "cam_follower"
    asset_id = "MECH-CAM-001"
    adaptation_notes = ["相位边界必须严格递增；本 adapter 会在构造时检查"]

    def __init__(self, params=None, node=""):
        super().__init__(params, node)
        from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion, PhaseConfig

        self.phases = PhaseConfig(
            rise_start_deg=float(self.params["rise_start_deg"]),
            rise_end_deg=float(self.params["rise_end_deg"]),
            high_dwell_end_deg=float(self.params["high_dwell_end_deg"]),
            return_end_deg=float(self.params["return_end_deg"]),
        )
        self.cam = CamMotion(law=str(self.params.get("law", "345")),
                             lift_m=float(self.params["lift_m"]), phases=self.phases)

    def eval(self, t: float, inputs: dict) -> dict:
        theta = self._require(inputs, "cam_angle_rad")
        sample = self.cam.sample(math.degrees(theta))
        return {
            "cam_angle_rad": theta,
            "lift_m": sample.s_m,
            "velocity_m_s": sample.v_m_s,
            "phase": sample.phase,
            "theta_deg": sample.theta_mod_deg,
        }


class ToggleAdapter(MechanismAdapter):
    adapter_id = "toggle"
    asset_id = "MECH-TGL-001"
    adaptation_notes = [
        "模块只接受 phi；adapter 用第二个 CamMotion 把轴转角变成升程再线性映射到 phi",
        "夹紧行程由模块几何决定（约 3.8 mm），不由参数放大",
    ]

    def __init__(self, params=None, node=""):
        super().__init__(params, node)
        from experiments.MechanicalCamFollower01.reusable.cam_motion import CamMotion, PhaseConfig
        from experiments.MechanicalToggleLinkage01.reusable.toggle_geometry import ToggleSpec
        from experiments.MechanicalToggleLinkage01.reusable.toggle_motion import ToggleDrive

        defaults = self.params.get("module_defaults", {})
        self.spec = ToggleSpec(
            crank_radius_m=float(defaults.get("crank_radius_m", 0.035)),
            input_link_m=float(defaults.get("input_link_m", 0.095)),
            output_link_m=float(defaults.get("output_link_m", 0.075)),
            clamp_pad_height_m=float(defaults.get("clamp_pad_height_m", 0.014)),
        )
        self.drive = ToggleDrive(self.spec, allow_over_center=bool(self.params.get("allow_over_center", True)))
        cam = self.params.get("cam", {})
        self.phases = PhaseConfig(
            rise_start_deg=float(cam["rise_start_deg"]),
            rise_end_deg=float(cam["rise_end_deg"]),
            high_dwell_end_deg=float(cam["high_dwell_end_deg"]),
            return_end_deg=float(cam["return_end_deg"]),
        )
        self.cam = CamMotion(law=str(cam.get("law", "345")), lift_m=1.0, phases=self.phases)
        self.phi_open = float(self.params["phi_open_rad"])
        self.phi_closed = float(self.params["phi_closed_rad"])
        if self.phi_open >= self.phi_closed:
            raise AdapterError("BAD_TOGGLE_RANGE", "phi_open must be smaller (more negative) than phi_closed")

    def eval(self, t: float, inputs: dict) -> dict:
        theta = self._require(inputs, "cam_angle_rad")
        cam = self.cam.sample(math.degrees(theta))
        lift01 = max(0.0, min(1.0, cam.s_m / self.cam.lift_m))
        phi = self.phi_open + (self.phi_closed - self.phi_open) * lift01
        state = self.drive.sample(phi)
        pad = (state.joint[0], state.joint[1] - self.spec.clamp_pad_height_m / 2.0)
        return {
            "phi_rad": state.crank_angle_rad,
            "joint": [state.joint[0], state.joint[1]],
            "pin": [state.pin[0], state.pin[1]],
            "pad": [pad[0], pad[1]],
            "fixed_pivot": [self.spec.fixed_pivot[0], self.spec.fixed_pivot[1]],
            "pad_z_m": pad[1],
            "gap_m": state.clamp_gap_m,
            "mechanical_gain": state.mechanical_gain,
            "locked": bool(state.locked),
            "closed": bool(state.clamp_gap_m <= 0.0005),
            "over_center": bool(state.over_center),
            "cam_lift": lift01,
            "cam_phase": cam.phase,
        }


class SliderCrankAdapter(MechanismAdapter):
    adapter_id = "slider_crank"
    asset_id = "MECH-SLC-001"
    adaptation_notes = [
        "旧模块按文件导入，只调用 solve()",
        "速度按实际 omega 重标定：v = v_module * (omega_actual / 2pi)",
        "无量纲尺寸乘 scale_m",
    ]

    _module = None

    def __init__(self, params=None, node=""):
        super().__init__(params, node)
        self.r = float(self.params.get("r", 1.0))
        self.rod_l = float(self.params.get("rod_l", 3.0))
        self.scale_m = float(self.params.get("scale_m", 0.05))
        self.module = self._load()

    @classmethod
    def _load(cls):
        if cls._module is not None:
            return cls._module
        path = EXPERIMENTS / "MechanicalSliderCrank01" / "scripts" / "slider_kinematics.py"
        if not path.exists():
            raise AdapterError("MODULE_MISSING", f"legacy module not found: {path}")
        spec = importlib.util.spec_from_file_location("_stage06_slider_kinematics", path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        cls._module = module
        return module

    def eval(self, t: float, inputs: dict) -> dict:
        theta = self._require(inputs, "crank_angle_rad")
        state = self.module.solve(math.degrees(theta), self.r, self.rod_l)
        omega_actual = float(inputs.get("omega_rad_s", self.module.OMEGA_RAD_S))
        return {
            "slider_x_m": state["x"] * self.scale_m,
            "velocity_m_s": state["v"] * (omega_actual / self.module.OMEGA_RAD_S) * self.scale_m,
            "rod_angle_rad": math.radians(state["rod_angle_deg"]),
            "closure_error_m": state["closure_error_m"] * self.scale_m,
        }


ADAPTER_CLASSES = {
    "gear_pair": GearPairAdapter,
    "geneva": GenevaAdapter,
    "cam_follower": CamFollowerAdapter,
    "toggle": ToggleAdapter,
    "slider_crank": SliderCrankAdapter,
}


def build_adapter(adapter_id: str, params: dict | None = None, node: str = "") -> MechanismAdapter:
    if adapter_id not in ADAPTER_CLASSES:
        raise AdapterError("UNKNOWN_ADAPTER", f"no adapter registered for {adapter_id!r}",
                           {"known": sorted(ADAPTER_CLASSES)})
    return ADAPTER_CLASSES[adapter_id](params, node)


def register_adapter(adapter_id: str, spec: dict, adapter_class: type) -> None:
    """Extension point: a later stage adds an adapter without editing this file.

    A scene that reuses an asset which had ``adapter: null`` in the registry
    (e.g. ``MECH-WQR-001``) must supply the missing glue itself; registering it
    here keeps ``AssemblyGraph`` and the planner adapter-agnostic.  Refuses to
    silently shadow an existing id - a redefinition is a planning bug, not a
    feature.
    """
    if adapter_id in ADAPTER_CLASSES:
        raise AdapterError("ADAPTER_EXISTS", f"adapter {adapter_id!r} is already registered")
    for key in ("inputs", "outputs"):
        if key not in spec:
            raise AdapterError("BAD_ADAPTER_SPEC", f"adapter spec for {adapter_id!r} needs {key!r}")
    ADAPTER_SPECS[adapter_id] = spec
    ADAPTER_CLASSES[adapter_id] = adapter_class


def adapter_spec(adapter_id: str) -> dict:
    if adapter_id not in ADAPTER_SPECS:
        raise AdapterError("UNKNOWN_ADAPTER", f"no adapter spec for {adapter_id!r}")
    return ADAPTER_SPECS[adapter_id]


if __name__ == "__main__":  # pragma: no cover
    import json

    print(json.dumps({k: ADAPTER_SPECS[k] for k in ADAPTER_CLASSES}, indent=2, ensure_ascii=False))