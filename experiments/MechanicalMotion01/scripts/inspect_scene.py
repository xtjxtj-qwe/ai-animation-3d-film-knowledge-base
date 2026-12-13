import bpy
import json
from mathutils import Vector

KEY_PREFIXES = (
    "DoorBody", "Plate_", "Rib_", "DoorWarning", "Hub_", "Spoke_",
    "Bar_", "BarHousing_", "LockPin_", "Hinge", "Window", "SeamGlow",
    "Beacon", "Status", "Camera", "B_", "C_",
)

out = []
for o in bpy.data.objects:
    if not (o.name.startswith(KEY_PREFIXES) or o.name in {"Camera", "B_Beacon", "B_StatusGreen"}):
        continue
    rec = {
        "name": o.name,
        "type": o.type,
        "parent": o.parent.name if o.parent else None,
        "collections": [c.name for c in o.users_collection],
        "loc_local": [round(v, 4) for v in o.location],
        "loc_world": [round(v, 4) for v in o.matrix_world.translation],
        "rot_euler": [round(v, 4) for v in o.rotation_euler],
        "dimensions": [round(v, 4) for v in o.dimensions],
        "hide_render": o.hide_render,
    }
    if o.type == 'LIGHT':
        rec["light"] = {
            "type": o.data.type,
            "energy": round(o.data.energy, 3),
            "color": [round(v, 3) for v in o.data.color],
            "size": getattr(o.data, "size", None),
        }
    if o.type == 'CAMERA':
        rec["camera"] = {
            "lens": o.data.lens,
            "sensor_width": o.data.sensor_width,
            "fstop": o.data.dof.aperture_fstop,
        }
    out.append(rec)

print("SCENE_DUMP_BEGIN")
print(json.dumps(out, ensure_ascii=False, indent=2))
print("SCENE_DUMP_END")
