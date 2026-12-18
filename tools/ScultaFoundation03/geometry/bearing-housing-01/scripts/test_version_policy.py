# TASK-SCULTA-03-GEOMETRY-02-FIX-02 - Python version-policy unit tests.
# Directly imports the PRODUCTION module version_policy.py (no copied logic).
# Pure unit test: no bpy, no GLB, no Blender run, no model tokens.
# Each case prints expected / actual / PASS|FAIL. Exit non-zero if any FAIL.

import os
import sys

SCRIPTS = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)

# FIX-02-B: import the exact functions import_blender.py uses in production.
from version_policy import (  # noqa: E402
    blender_version_matches,
    three_version_matches,
)

CASES = [
    # (id, tool, raw_input, expected)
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
    print('%s | %-7s | input=%-20r | expected=%-5s actual=%-5s | %s'
          % (cid, tool, raw, expected, actual, status))

passed = sum(1 for r in rows if r['status'] == 'PASS')
failed = len(rows) - passed
print('SUMMARY total=%d pass=%d fail=%d' % (len(rows), passed, failed))
sys.exit(0 if failed == 0 else 1)
