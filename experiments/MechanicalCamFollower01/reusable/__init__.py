"""Reusable radial-cam motion, geometry and validation assets.

This package is deliberately free of Blender dependencies.  It can be
imported by any Python 3 project; a Blender script can add the package
directory to ``sys.path`` and call the same functions.
"""

from .cam_motion import CamMotion, MotionSample, PhaseConfig
from .cam_profile import (
    CamProfile,
    CamProfileSample,
    unsigned_acute_pressure_angle_deg,
)
from .cam_validation import ContactReport, ContactSample, validate_contact

__all__ = [
    "CamMotion",
    "MotionSample",
    "PhaseConfig",
    "CamProfile",
    "CamProfileSample",
    "unsigned_acute_pressure_angle_deg",
    "ContactReport",
    "ContactSample",
    "validate_contact",
]
