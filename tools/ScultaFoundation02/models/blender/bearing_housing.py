"""TASK-SCULTA-02 Object C: bearing housing, Blender 4.5 Python reference model.
Base 100x60x12 mm, total height 65 mm, horizontal bore D42 along X at Z=38 mm,
4 x D10 base mounting holes at (+/-38, +/-18) mm, two reinforcing ribs, base outer vertical edges chamfer 1 mm.
Internal meter units; dimensions converted mm -> m.
"""
import bpy
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl_common as C

MM = C.MM
out_dir, prefix = C.parse_out_dir()
C.reset_scene()
mat = C.make_material()

# Base box: X 100, Y 60, Z 12, bottom at z=0
base = C.add_box('housing', (100 * MM, 60 * MM, 12 * MM), loc=(0, 0, 6 * MM))

# Chamfer the four vertical outer edges of the base by 1 mm
def is_vertical_outer(edge, bm):
    x0, y0, z0 = edge.verts[0].co
    x1, y1, z1 = edge.verts[1].co
    return abs(x0 - x1) < 1e-6 and abs(y0 - y1) < 1e-6 and abs(z0 - z1) > 1e-6

C.bevel_edges(base, is_vertical_outer, 1.0 * MM, segments=1)

# Pedestal box: X 40, Y 44, Z 10..48 (overlaps base 10..12)
C.boolean(base, C.add_box('ped', (40 * MM, 44 * MM, 38 * MM), loc=(0, 0, 29 * MM)), 'UNION')
# Boss cylinder: D54 x 40 along X centered (0,0,38)
C.boolean(base, C.add_cylinder('boss', 27 * MM, 40 * MM, loc=(0, 0, 38 * MM), axis='X', vertices=96), 'UNION')
# Two side reinforcing ribs: X 18..44, Y +/-26 thickness 6, Z 10..44
C.boolean(base, C.add_box('rib_pos', (26 * MM, 6 * MM, 34 * MM), loc=(31 * MM, 26 * MM, 27 * MM)), 'UNION')
C.boolean(base, C.add_box('rib_neg', (26 * MM, 6 * MM, 34 * MM), loc=(31 * MM, -26 * MM, 27 * MM)), 'UNION')

# Horizontal bearing bore D42 along X at (y=0,z=38)
C.boolean(base, C.add_cylinder('cut_bore', 21 * MM, 90 * MM, loc=(0, 0, 38 * MM), axis='X', vertices=96), 'DIFFERENCE')
# 4 base mounting holes D10 through base
for i, (bx, by) in enumerate([(-38, -18), (38, -18), (38, 18), (-38, 18)]):
    cutter = C.add_cylinder(f'cut_bolt_{i}', 5 * MM, 30 * MM, loc=(bx * MM, by * MM, 6 * MM), axis='Z', vertices=48)
    C.boolean(base, cutter, 'DIFFERENCE')

C.recalc_normals(base)
C.assign_material(base, mat)
C.report_object(base)
C.export_outputs([base], out_dir, prefix)
print('[BLENDER_MODEL] exported', prefix)