import bpy, os

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
for name in ["airlock_A_baseline.blend", "airlock_B_lighting.blend", "airlock_C_pbr.blend"]:
    path = os.path.join(ROOT, "blend", name)
    bpy.ops.wm.open_mainfile(filepath=path)
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
    print("COMPRESSED", name, os.path.getsize(path))
