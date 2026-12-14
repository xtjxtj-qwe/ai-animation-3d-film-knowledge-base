"""Reusable worm and worm-wheel teaching geometry / kinematics."""

from .worm_geometry import (
    MeshData,
    WormAssembly,
    WormSpec,
    build_worm_assembly,
    wheel_disc,
    wheel_teeth,
    worm_core,
    worm_helix_point,
    worm_thread_ribbon,
    worm_threads,
)
from .worm_motion import (
    WormDrive,
    WormState,
    wheel_turn_per_worm_turn_deg,
    worm_lead_angle,
    worm_turn_per_wheel_turn_deg,
)
from .worm_validation import validate_worm, validate_worm_geometry, validate_worm_spec

__all__ = [
    "MeshData", "WormAssembly", "WormSpec", "build_worm_assembly", "wheel_disc",
    "wheel_teeth", "worm_core", "worm_helix_point", "worm_thread_ribbon", "worm_threads",
    "WormDrive", "WormState", "wheel_turn_per_worm_turn_deg", "worm_lead_angle",
    "worm_turn_per_wheel_turn_deg", "validate_worm", "validate_worm_geometry",
    "validate_worm_spec",
]
