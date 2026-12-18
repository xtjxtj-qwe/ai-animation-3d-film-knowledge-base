# TASK-SCULTA-03-GEOMETRY-02-FIX-02 - shared strict version policy (Python).
# Pure functions only: no bpy, no filesystem, no network. Importable by both
# import_blender.py (production) and test_version_policy.py (unit tests).
#
# Rules:
#   - Base version MUST be an exact dotted triplet (d.d.d).
#   - Blender additionally allows ONE space + a release label (e.g. "4.5.10 LTS").
#     The label must start with a letter and contain only alphanumerics.
#   - Reject: wrong triplet, extra numeric segment ("4.5.10.1"),
#     label glued without space ("4.5.10unexpected"), empty / None / non-string.

import re

REQUIRED_BLENDER = '4.5.10'
REQUIRED_THREE = '0.160.0'

_TRIPLET = r'(\d+\.\d+\.\d+)'
_STRICT_RE = re.compile(r'^' + _TRIPLET + r'$')
_BLENDER_RE = re.compile(r'^' + _TRIPLET + r'(?: [A-Za-z][A-Za-z0-9]*)?$')


def normalize_version(value, allow_release_label=False):
    """Return the numeric triplet for a VALID version string, else None.

    No strip(): leading/trailing whitespace is treated as illegal format.
    Never raises; non-string inputs return None.
    """
    if not isinstance(value, str) or value == '':
        return None
    pattern = _BLENDER_RE if allow_release_label else _STRICT_RE
    m = pattern.match(value)
    return m.group(1) if m else None


def version_matches(actual, required, allow_release_label=False):
    """Strict comparison of a normalized actual triplet to the required triplet."""
    return normalize_version(actual, allow_release_label) == required


def blender_version_matches(actual):
    """Production gate for Blender: 4.5.10, optionally ' LTS'-style label."""
    return version_matches(actual, REQUIRED_BLENDER, allow_release_label=True)


def three_version_matches(actual):
    """Production gate for Three.js: exactly 0.160.0 (no suffix allowed)."""
    return version_matches(actual, REQUIRED_THREE, allow_release_label=False)
