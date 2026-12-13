import bpy
import json
import os
import math
from mathutils import Vector

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalHingePiston01"
DOCS = os.path.join(BASE, "docs")
os.makedirs(DOCS, exist_ok=True)

scene = bpy.context.scene
hinge = bpy.data.objects["HingePivot"]
door = bpy.data.objects["DoorLeaf"]
base_empty = bpy.data.objects["CylinderBase"]
aim = bpy.data.objects["CylinderAim"]
clevis = bpy.data.objects["DoorClevis"]
rod = bpy.data.objects["PistonRod"]
tip = bpy.data.objects["RodTip"]

rows = []
angles = []
spans = []
rod_exts = []
gaps = []
hinge_pts = []
clevis_local_errors = []
BASE_W = base_empty.matrix_world.translation.copy()
P_LOCAL = Vector((0.50, -0.18, 0.15))
H_LOCAL = hinge.matrix_world.translation.copy()

for f in range(scene.frame_start, scene.frame_end + 1):
    scene.frame_set(f)
    bpy.context.view_layer.update()
    ang = math.degrees(hinge.rotation_euler.z)
    bw = base_empty.matrix_world.translation.copy()
    cw = clevis.matrix_world.translation.copy()
    tw = tip.matrix_world.translation.copy()
    span = (cw - bw).length
    gap = (tw - cw).length
    # expected clevis from hinge rotation and local offset
    exp = H_LOCAL + (hinge.matrix_world.to_quaternion() @ P_LOCAL)
    err = (cw - exp).length

    angles.append(ang)
    spans.append(span)
    rod_exts.append(float(rod.scale.y))
    gaps.append(gap)
    hinge_pts.append(tuple(hinge.matrix_world.translation))
    clevis_local_errors.append(err)
    rows.append({
        "frame": f,
        "time_s": round((f - 1) / scene.render.fps, 3),
        "door_angle_deg": round(ang, 4),
        "span_m": round(span, 5),
        "rod_extension_m": round(float(rod.scale.y), 5),
        "rod_speed_m_s": None,
        "base_world": [round(x, 5) for x in bw],
        "clevis_world": [round(x, 5) for x in cw],
        "rod_tip_world": [round(x, 5) for x in tw],
        "connection_gap_m": round(gap, 6),
        "hinge_world": [round(x, 5) for x in hinge.matrix_world.translation],
        "clevis_local_error_m": round(err, 8),
    })

# central difference speed, same frame rate
fps = scene.render.fps
for i in range(len(rows)):
    if i == 0:
        speed = (spans[1] - spans[0]) * fps
    elif i == len(rows) - 1:
        speed = (spans[-1] - spans[-2]) * fps
    else:
        speed = (spans[i+1] - spans[i-1]) * fps / 2.0
    rows[i]["rod_speed_m_s"] = round(speed, 5)

neg = [i+1 for i in range(len(spans)-1) if spans[i+1] - spans[i] < -1e-7]
hinge_drift = max((Vector(p) - Vector(hinge_pts[0])).length for p in hinge_pts)
gap_max = max(gaps)
clevis_err_max = max(clevis_local_errors)

check = {
    "frames": len(rows),
    "fps": fps,
    "duration_s": round((len(rows)-1)/fps, 3),
    "hinge_world_start": list(hinge_pts[0]),
    "hinge_drift_max_m": round(hinge_drift, 8),
    "base_world_start": [round(x, 5) for x in BASE_W],
    "clevis_local_on_hinge": [round(x, 5) for x in P_LOCAL],
    "degress_at_f1": round(angles[0], 4),
    "degrees_at_f24": round(angles[23], 4),
    "degrees_at_f144": round(angles[143], 4),
    "degrees_at_f192": round(angles[191], 4),
    "span_start_m": round(spans[0], 5),
    "span_end_m": round(spans[-1], 5),
    "rod_extension_start_m": round(rod_exts[0], 5),
    "rod_extension_end_m": round(rod_exts[-1], 5),
    "connection_gap_max_m": round(gap_max, 8),
    "clevis_local_error_max_m": round(clevis_err_max, 8),
    "negative_span_frames": neg,
    "negative_span_count": len(neg),
    "rod_speed_min_m_s": round(min(r["rod_speed_m_s"] for r in rows), 5),
    "rod_speed_max_m_s": round(max(r["rod_speed_m_s"] for r in rows), 5),
    "monotonic_non_decreasing": len(neg) == 0,
    "all_connections_closed": gap_max < 1e-5,
}

with open(os.path.join(DOCS, "motion_data.json"), "w", encoding="utf-8") as f:
    json.dump(rows, f, indent=2)
with open(os.path.join(DOCS, "mechanism_check.json"), "w", encoding="utf-8") as f:
    json.dump(check, f, indent=2)

# compact CSV for quick inspection
with open(os.path.join(DOCS, "door_piston_curve.csv"), "w", encoding="utf-8") as f:
    f.write("frame,time_s,door_angle_deg,span_m,rod_extension_m,rod_speed_m_s,connection_gap_m\n")
    for r in rows:
        f.write(f"{r['frame']},{r['time_s']},{r['door_angle_deg']},{r['span_m']},{r['rod_extension_m']},{r['rod_speed_m_s']},{r['connection_gap_m']}\n")

# Driver and constraint description for reproducibility
info = {
    "door_driver": "HingePivot.rotation_euler.z F-Curve",
    "rod_driver": {
        "target": "PistonRod.scale[1]",
        "type": "SCRIPTED",
        "variable": "span = LOC_DIFF(CylinderAim, DoorClevis, WORLD_SPACE)",
        "expression": "span - 0.80",
        "body_length_m": 0.80,
        "rod_local_length_m": 1.0,
    },
    "aim_constraint": "TRACK_TO(CylinderAim -> DoorClevis, TRACK_Y, UP_Z)",
    "hinge_constraint": "LIMIT_ROTATION Z 0..95 deg",
    "door_keys_deg": [0, 0, 2, 18, 44, 76, 91, 95, 95],
    "door_key_frames": [1, 24, 36, 60, 90, 120, 138, 144, 192],
}
with open(os.path.join(DOCS, "driver_setup.json"), "w", encoding="utf-8") as f:
    json.dump(info, f, indent=2)

print("CHECK", json.dumps(check, ensure_ascii=False))
print("EXPORT_OK", DOCS)
