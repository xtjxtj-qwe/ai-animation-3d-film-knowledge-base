"""TASK-SCULTA-02 Object A: flange, Blender 4.5 Python reference model.
OD 100 mm, t 12 mm, bore D30, 6 x D10 on PCD 72 at 60 deg, outer rim chamfer 1 mm.
Axis Z, centered at world origin. Dimensions converted mm -> m for GLB consistency.
"""
import bpy
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl_common as C

out_dir, prefix = C.parse_out_dir()
C.reset_scene()
mat = C.make_material()

flange = C.add_cylinder('flange', 50 * C.MM, 12 * C.MM, vertices=128)

# center through bore D30
C.boolean(flange, C.add_cylinder('cut_bore', 15 * C.MM, 24 * C.MM, vertices=96), 'DIFFERENCE')

# 6 bolt holes D10 on PCD 72
for i in range(6):
    ang = math.radians(i * 60.0)
    x = 36 * C.MM * math.cos(ang)
    y = 36 * C.MM * math.sin(ang)
    cutter = C.add_cylinder(f'cut_bolt_{i}', 5 * C.MM, 24 * C.MM, loc=(x, y, 0), vertices=48)
    C.boolean(flange, cutter, 'DIFFERENCE')

# outer top/bottom circular edge chamfer 1 mm
def is_outer_rim(edge, bm):
    zs = [abs(v.co.z) for v in edge.verts]
    rs = [math.hypot(v.co.x, v.co.y) for v in edge.verts]
    return all(abs(z - 6 * C.MM) < 2e-5 for z in zs) and all(r > 49.5 * C.MM for r in rs)

C.bevel_edges(flange, is_outer_rim, 1.0 * C.MM, segments=1)
C.recalc_normals(flange)
C.assign_material(flange, mat)
C.report_object(flange)
C.export_outputs([flange], out_dir, prefix)
print('[BLENDER_MODEL] exported', prefix)