"""Put the stage-06 framework on ``sys.path`` and register what stage 07 adds.

Order matters and is deliberate:

1. stage-06 ``reusable/`` goes on the path - that is the framework being reused
   (asset_registry, asset_discovery, scene_planner, module_adapter,
   assembly_graph, motion_runtime, coordinate_system, scene_controller).
2. ``whitworth_adapter.register()`` - the adapter ``MECH-WQR-001`` never had.
3. ``carriage_model.register()`` - the workpiece model for this machine.
4. ``transfer_profile.register()`` - requirement vocabulary + scene profile.

Steps 2-4 are *new code*, counted as such in ``MIGRATION_VALIDATION_REPORT.md``.
Nothing here copies a framework module: every import below points at
``experiments/MechanicalSceneAutoAssembly01/reusable/``.
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STAGE = HERE.parent
STAGE06 = STAGE.parent / "MechanicalSceneAutoAssembly01"

if not STAGE06.exists():  # pragma: no cover
    raise SystemExit(f"stage-06 framework not found at {STAGE06}")

for path in (str(STAGE06 / "reusable"), str(STAGE), str(HERE)):
    if path not in sys.path:
        sys.path.insert(0, path)

import carriage_model  # noqa: E402
import transfer_profile  # noqa: E402
import whitworth_adapter  # noqa: E402

REGISTERED = False


def register() -> None:
    """Idempotent: scripts, tests and the builder all call this."""
    global REGISTERED
    if REGISTERED:
        return
    whitworth_adapter.register()
    carriage_model.register()
    transfer_profile.register()
    REGISTERED = True


def framework_info() -> dict:
    """Where the reused modules actually come from (for the report)."""
    import assembly_graph
    import asset_discovery
    import asset_registry
    import coordinate_system
    import module_adapter
    import motion_runtime
    import scene_controller
    import scene_planner

    modules = {
        "asset_registry": asset_registry,
        "asset_discovery": asset_discovery,
        "scene_planner": scene_planner,
        "module_adapter": module_adapter,
        "assembly_graph": assembly_graph,
        "motion_runtime": motion_runtime,
        "coordinate_system": coordinate_system,
        "scene_controller": scene_controller,
    }
    return {name: str(Path(module.__file__).resolve()) for name, module in modules.items()}
