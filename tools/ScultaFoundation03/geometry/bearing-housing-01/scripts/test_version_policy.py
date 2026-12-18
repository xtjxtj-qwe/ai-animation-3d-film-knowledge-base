# TASK-SCULTA-03-GEOMETRY-02-FIX-03 - Python version-policy unit tests.
# Directly imports the PRODUCTION module version_policy.py (no copied logic).
# Pure unit test: no bpy, no GLB, no Blender run, no model tokens.
# Each case prints test ID / raw input / expected / actual / PASS|FAIL. Exit
# non-zero if any FAIL.
#
# FIX-03-C: original 16 cases retained; 14 new strict-boundary cases added
# (trailing \n / \r\n, LTS+\n, leading/trailing spaces, tab, fullwidth and
# Arabic-Indic digits). Mirrors scripts/test_version_policy.mjs one-for-one.

import os
import sys

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)

# FIX-02-B / FIX-03-C: import the exact functions import_blender.py uses.
from version_policy import (  # noqa: E402
    blender_version_matches,
    three_version_matches,
)

CASES = [
    # (id, tool, raw_input, expected) - FIX-02 original 16
    ('P1', 'blender', '4.5.10', True),
    ('P2', 'blender', '4.5.10 LTS', True),
    ('P3', 'blender', '4.5.11', False),
    ('P4', 'blender', '4.6.0', False),
    ('P5', 'blender', '4.5.10.1', False),
    ('P6', 'blender', '4.5.10unexpected', False),
    ('P7', 'blender', '', False),
    ('P8', 'blender', None, False),
    ('P9', 'blender', 4510, False),
    ('P10', 'three', '0.160.0', True),
    ('P11', 'three', '0.161.0', False),
    ('P12', 'three', '0.160.0.1', False),
    ('P13', 'three', '0.160.0unexpected', False),
    ('P14', 'three', '', False),
    ('P15', 'three', None, False),
    ('P16', 'three', 1600, False),
    # FIX-03-C new boundary cases
    ('P17', 'blender', '4.5.10\n', False),
    ('P18', 'blender', '4.5.10\r\n', False),
    ('P19', 'blender', '4.5.10 LTS\n', False),
    ('P20', 'blender', '4.5.10 ', False),
    ('P21', 'blender', ' 4.5.10', False),
    ('P22', 'blender', '4.5.10\tLTS', False),
    ('P23', 'three', '0.160.0\n', False),
    ('P24', 'three', '0.160.0\r\n', False),
    ('P25', 'three', '0.160.0 ', False),
    ('P26', 'three', ' 0.160.0', False),
    ('P27', 'blender', '４.５.１０', False),          # fullwidth 4.5.10
    ('P28', 'blender', '٤.٥.١٠', False),            # Arabic-Indic 4.5.10
    ('P29', 'three', '０.１６０.０', False),        # fullwidth 0.160.0
    ('P30', 'three', '٠.١٦٠.٠', False),            # Arabic-Indic 0.160.0
]

FUNCTIONS = {
    'blender': blender_version_matches,
    'three': three_version_matches,
}

rows = []
for cid, tool, raw, expected in CASES:
    actual = FUNCTIONS[tool](raw)
    status = 'PASS' if actual is expected else 'FAIL'
    rows.append({
        'id': cid, 'tool': tool, 'input': raw,
        'expected': expected, 'actual': actual, 'status': status,
    })
    # ascii() keeps non-ASCII inputs readable (escaped) on any console codepage.
    print('%s | %-7s | input=%-24s | expected=%-5s actual=%-5s | %s'
          % (cid, tool, ascii(raw), expected, actual, status))

passed = sum(1 for r in rows if r['status'] == 'PASS')
failed = len(rows) - passed
print('SUMMARY total=%d pass=%d fail=%d' % (len(rows), passed, failed))
sys.exit(0 if failed == 0 else 1)
