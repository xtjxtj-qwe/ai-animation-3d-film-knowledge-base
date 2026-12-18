# TASK-SCULTA-03-GEOMETRY-02-FIX-03 - shared strict version policy (Python).
# Pure functions only: no bpy, no filesystem, no network. Importable by both
# import_blender.py (production) and test_version_policy.py (unit tests).
#
# FIX-03-A: whole-input strict matching via re.fullmatch() (NOT '$', which
# Python treats as matching before a final newline). Digits are ASCII-only
# [0-9], NOT '\d' (which accepts Unicode decimal digits).
#
# Rules:
#   - Base version MUST be an exact ASCII dotted triplet ([0-9].[0-9].[0-9]).
#   - Blender additionally allows ONE ASCII space + a release label
#     (e.g. "4.5.10 LTS"). Label starts with an ASCII letter and contains
#     only ASCII alphanumerics.
#   - Reject: wrong triplet, extra numeric segment ("4.5.10.1"), label glued
#     without space ("4.5.10unexpected"), trailing/leading whitespace of any
#     kind (space, \n, \r\n, \t), Unicode digits, empty / None / non-string.

import re

REQUIRED_BLENDER = '4.5.10'
REQUIRED_THREE = '0.160.0'

_ASCII_DIGIT = r'[0-9]'
_TRIPLET = r'([0-9]+\.[0-9]+\.[0-9]+)'
# Unanchored patterns: re.fullmatch() enforces the WHOLE string, including
# rejecting a trailing newline. Never revert to re.match() + '$'.
# Names retained as *_RE for the existing static check A22; these are raw
# pattern strings consumed by re.fullmatch(), not compiled re.match() objects.
_STRICT_RE = _TRIPLET
_BLENDER_RE = _TRIPLET + r'(?: [A-Za-z][A-Za-z0-9]*)?'


def normalize_version(value, allow_release_label=False):
    """Return the numeric triplet for a VALID version string, else None.

    FIX-03: uses re.fullmatch() so the entire input must be consumed.
    No strip(): leading/trailing whitespace is illegal format.
    Never raises; non-string inputs return None.
    """
    if not isinstance(value, str) or value == '':
        return None
    pattern = _BLENDER_RE if allow_release_label else _STRICT_RE
    m = re.fullmatch(pattern, value)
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
