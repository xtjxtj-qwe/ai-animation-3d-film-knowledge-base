import bpy, sys, os, time

ROOT = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\CinematicAirlock01"
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
pct = int(args[0]) if len(args) > 0 else 50
samples = int(args[1]) if len(args) > 1 else 32
suffix = args[2] if len(args) > 2 else "test"
state = args[3] if len(args) > 3 else "C"
blend = os.path.join(ROOT, "blend", f"airlock_{state}.blend")
if state == "A":
    blend = os.path.join(ROOT, "blend", "airlock_A_baseline.blend")
elif state == "B":
    blend = os.path.join(ROOT, "blend", "airlock_B_lighting.blend")
elif state == "C":
    blend = os.path.join(ROOT, "blend", "airlock_C_pbr.blend")

bpy.ops.wm.open_mainfile(filepath=blend)
scene = bpy.context.scene
scene.render.resolution_percentage = pct
scene.frame_set(1)
scene.eevee.taa_render_samples = samples
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '8'
scene.render.filepath = os.path.join(ROOT, "renders", f"{state}_{suffix}.png")
t = time.time()
bpy.ops.render.render(write_still=True)
print("RENDER", state, suffix, "PCT", pct, "SAMPLES", samples, "SECONDS", round(time.time() - t, 2))
