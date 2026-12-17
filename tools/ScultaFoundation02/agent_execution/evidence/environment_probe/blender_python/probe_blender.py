# TASK-SCULTA-02-AGENT-EXEC-01 environment probe only.
# Minimal Blender Python capability smoke test, NOT a pilot trial model.
import sys
import bpy

out_path = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_cube_add(size=20.0)
obj = bpy.context.active_object
obj.name = "EnvProbeCube"
print("ENV_PROBE_OBJECTS", len(bpy.data.objects))
print("ENV_PROBE_NAME", obj.name)
print("ENV_PROBE_VERTICES", len(obj.data.vertices))
bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB")
print("ENV_PROBE_EXPORTED", out_path)