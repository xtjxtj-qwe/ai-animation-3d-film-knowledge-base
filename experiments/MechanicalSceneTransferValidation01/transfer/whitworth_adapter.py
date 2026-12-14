"""Adapter for ``MECH-WQR-001`` (Whitworth quick-return).

Read this before calling it "reuse"
-----------------------------------
The registry entry for the Whitworth mechanism carries ``"adapter": null``: the
module exposes kinematics (``WhitworthSpec`` / ``WhitworthDrive``) but nobody had
ever wired it into the channel interface the assembly graph speaks.  This file is
the *glue* - roughly 90 lines of new code - and the migration report counts it as
new code, not as reuse.  What is reused is the mechanism itself: every number
below comes out of ``WhitworthDrive``, none of it is re-derived here.

What the adapter does
---------------------
1. **Unit boundary.**  The module already works in metres and radians in the XZ
   plane, so no conversion is needed - which is exactly the point of the
   coordinate contract.
2. **Mounting phase.**  The crank is mounted on the reduced shaft with a fixed
   angular offset so that cycle fraction 0 is the start of the *slow* (working)
   stroke.  The offset is ``pi - beta`` and is derived from the mechanism, not
   tuned by hand: ``slider_x`` is minimal at crank angle ``pi - beta``, so adding
   that angle puts the minimum at t = 0.
3. **Sign / wrap discipline.**  ``WhitworthDrive.lever_angle`` returns
   ``atan2(pin_y - pivot_height, pin_x)``.  Because ``pin_y <= r < pivot_height``
   the numerator is *always* negative, so the returned angle stays in ``(-pi, 0)``
   and never wraps.  The adapter asserts that instead of trusting it, because a
   silent 2*pi jump would spin the lever one extra turn in Blender.
"""

from __future__ import annotations

import math

try:  # package import (stage-07 layout)
    from module_adapter import MechanismAdapter, AdapterError, register_adapter
except ImportError:  # pragma: no cover - direct run
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[2]
                            / "MechanicalSceneAutoAssembly01" / "reusable"))
    from module_adapter import MechanismAdapter, AdapterError, register_adapter  # type: ignore

ADAPTER_ID = "whitworth"

#: Declared once, read by the graph and by the planner (``_adapter_input_name``).
ADAPTER_SPEC = {
    "asset_id": "MECH-WQR-001",
    "class": "WhitworthDrive",
    "module": "experiments.MechanicalWhitworthQuickReturn01.reusable",
    "inputs": {"crank_angle_rad": "rotation"},
    "outputs": {
        "crank_angle_rad": "rotation",     # mounted angle (input + phase offset)
        "lever_angle_rad": "rotation",
        "lever_end": "point2d",
        "slider_point": "point2d",
        "ram_x_m": "linear",
        "phase": "state",
        "return_ratio": "ratio",
    },
    "units": {"angle": "rad", "length": "m"},
    "notes": [
        "注册表里 MECH-WQR-001 原本 adapter:null，本文件是为它补的胶水代码（新代码，不是复用）",
        "机构本身（几何 + 运动学）全部来自 experiments/MechanicalWhitworthQuickReturn01/reusable",
        "相位偏移 = pi - beta，使周期 0 点落在慢行程起点；由机构参数导出，不手调",
        "lever_angle 恒在 (-pi, 0)，adapter 会断言，防止四元数跨 ±pi 时多转一圈",
    ],
}


class WhitworthAdapter(MechanismAdapter):
    adapter_id = ADAPTER_ID
    asset_id = "MECH-WQR-001"
    adaptation_notes = [
        "注册表 adapter 为 null，胶水由本 adapter 提供",
        "相位偏移由 beta 导出：offset = pi - beta",
        "曲柄销与连杆端以 point2d 通道发布，供 point_link 绑定使用",
    ]

    def __init__(self, params: dict | None = None, node: str = "") -> None:
        super().__init__(params, node)
        from experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_geometry import (
            WhitworthSpec,
        )
        from experiments.MechanicalWhitworthQuickReturn01.reusable.whitworth_motion import (
            WhitworthDrive,
        )

        self.spec = WhitworthSpec(
            crank_radius_m=float(self.params["crank_radius_m"]),
            pivot_height_m=float(self.params["pivot_height_m"]),
            lever_length_m=float(self.params["lever_length_m"]),
            slider_y_m=float(self.params["slider_y_m"]),
            slot_width_m=float(self.params.get("slot_width_m", 0.016)),
            rail_width_m=float(self.params.get("rail_width_m", 0.010)),
            thickness_m=float(self.params.get("thickness_m", 0.018)),
        )
        self.drive = WhitworthDrive(self.spec)
        #: mounting phase: at crank angle ``pi - beta`` the slider sits at its
        #: minimum, which is where the slow (working) stroke starts
        self.phase_offset = float(self.params.get("phase_offset_rad",
                                                  math.pi - self.spec.beta_rad))

    # -- introspection ---------------------------------------------------
    @property
    def beta_rad(self) -> float:
        return self.spec.beta_rad

    @property
    def forward_fraction(self) -> float:
        """Share of one crank revolution spent on the slow stroke."""
        return (math.pi + 2.0 * self.spec.beta_rad) / (2.0 * math.pi)

    def stroke_m(self) -> float:
        return self.drive.slider_stroke()

    def slider_at_fraction(self, fraction: float) -> float:
        """Slider x at a *cycle* fraction (offset already applied)."""
        return self.drive.slider_x(2.0 * math.pi * (fraction + self.phase_offset / (2.0 * math.pi)))

    # -- evaluation ------------------------------------------------------
    def eval(self, t: float, inputs: dict) -> dict:
        theta_in = self._require(inputs, "crank_angle_rad")
        theta = theta_in + self.phase_offset
        state = self.drive.sample(theta)

        lever = float(state.lever_angle_rad)
        if not (-math.pi - 1e-9 <= lever <= 1e-9):
            raise AdapterError(
                "LEVER_ANGLE_OUT_OF_RANGE",
                f"lever angle {lever:.6f} rad left (-pi, 0): the pin is no longer below the pivot",
                {"crank_angle_rad": theta, "pivot_height_m": self.spec.pivot_height_m},
            )

        return {
            "crank_angle_rad": theta,
            "lever_angle_rad": lever,
            "lever_end": [float(state.lever_end[0]), float(state.lever_end[1])],
            "slider_point": [float(state.slider_x_m), float(self.spec.slider_y_m)],
            "ram_x_m": float(state.slider_x_m),
            "phase": state.phase,
            "return_ratio": float(self.spec.quick_ratio),
            "beta_rad": self.spec.beta_rad,
        }

    def describe(self) -> dict:
        base = super().describe()
        base.update({
            "beta_rad": self.spec.beta_rad,
            "quick_ratio": self.spec.quick_ratio,
            "stroke_m": self.stroke_m(),
            "forward_fraction": self.forward_fraction,
            "phase_offset_rad": self.phase_offset,
            "link_length_m": self.spec.link_length_m,
        })
        return base


def register() -> None:
    """Idempotent registration (scripts may import this module more than once)."""
    try:
        register_adapter(ADAPTER_ID, ADAPTER_SPEC, WhitworthAdapter)
    except AdapterError as exc:
        if exc.code != "ADAPTER_EXISTS":
            raise
