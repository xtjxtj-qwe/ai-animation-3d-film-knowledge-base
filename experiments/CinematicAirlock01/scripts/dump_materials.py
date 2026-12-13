import bpy, os, json

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, "blend", "airlock_C_pbr.blend"))

names = [
    "C_PaintedSteel", "C_DarkMetal", "C_BareMetal", "C_Rubber",
    "C_Concrete", "C_WarningPaint", "C_Glass", "C_EmissiveWarm",
    "C_EmissiveCool", "C_SeamGlow", "C_Screen", "C_RedLamp", "C_GreenLamp",
]

def val(v):
    try:
        if hasattr(v, "__len__") and not isinstance(v, str):
            return [round(float(x), 5) for x in v]
        if isinstance(v, (int, float)):
            return round(float(v), 5)
        return str(v)
    except Exception:
        return str(v)

out = {}
for name in names:
    m = bpy.data.materials.get(name)
    if not m or not m.use_nodes:
        out[name] = {"missing": True}
        continue
    nt = m.node_tree
    nodes = []
    for n in nt.nodes:
        inputs = {}
        for inp in n.inputs:
            if hasattr(inp, "default_value"):
                try:
                    inputs[inp.name] = val(inp.default_value)
                except Exception:
                    pass
        nodes.append({"name": n.name, "type": n.bl_idname, "inputs": inputs})
    links = []
    for l in nt.links:
        links.append({
            "from": f"{l.from_node.name}.{l.from_socket.name}",
            "to": f"{l.to_node.name}.{l.to_socket.name}",
        })
    out[name] = {"nodes": nodes, "links": links}

path = os.path.join(ROOT, "docs", "material_nodes.json")
with open(path, "w", encoding="utf-8") as f:
    json.dump(out, f, indent=2, ensure_ascii=False)
print("WROTE", path, "materials", len(out))
