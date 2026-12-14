"""Stage 06: mechanical scene auto-assembly.

Pure-Python core (no Blender import anywhere in this package):

    asset_registry / asset_discovery   what exists and how far it is proven
    scene_planner / scene_validator    requirements -> structured scene plan
    module_adapter                     uniform channel interface over old modules
    assembly_graph                     typed port graph, one evaluation order
    motion_runtime / scene_controller  one time base, per-frame object poses

Blender only consumes ``scene_plan.json`` + runtime poses; it never invents
motion of its own.  See ``knowledge/IMPLEMENTATION_GUIDE.md``.
"""

from __future__ import annotations

__version__ = "1.0.0"

from . import coordinate_system  # noqa: F401

try:  # keep the package importable even if an optional module is broken
    from .asset_registry import (  # noqa: F401
        AssetRecord,
        Registry,
        CAPABILITIES,
        search_assets,
        get_asset,
        load_registry,
        validate_registry,
        summary as registry_summary,
    )
    from .asset_discovery import discover_assets, discovery_report, write_registry  # noqa: F401
except Exception:  # pragma: no cover - defensive, surfaced by tests
    pass

__all__ = [
    "coordinate_system",
    "AssetRecord",
    "Registry",
    "CAPABILITIES",
    "search_assets",
    "get_asset",
    "load_registry",
    "validate_registry",
    "registry_summary",
    "discover_assets",
    "discovery_report",
    "write_registry",
]