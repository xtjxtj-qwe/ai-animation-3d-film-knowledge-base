import bpy, json, time, math
from mathutils import Vector
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 16
s.render.resolution_x = 640
s.render.resolution_y = 480
s.render.resolution_percentage = 100
s.frame_set(1)
# 域中心：x=0, y≈0, z=500（沿岸），相机从斜上方俯视
target = Vector((0, 0, 500))
cam = bpy.data.objects.get('Camera')
if not cam:
    bpy.ops.object.camera_add(); cam = bpy.context.object
cam.location = (600, 400, -200)
direction = target - cam.location
cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
cam.data.lens = 35
s.camera = cam
# 太阳灯照亮
sun = bpy.data.objects.get('Sun')
if not sun:
    bpy.ops.object.light_add(type='SUN', location=(100,100,300)); sun = bpy.context.object; sun.name='Sun'
sun.data.energy = 3.0
sun.rotation_euler = (math.radians(30), 0, math.radians(-40))
# 让第1帧对象可见
for o in bpy.data.objects:
    if o.name.startswith('Stage34Coast_f'):
        o.hide_render = (o.get('frame', 0) != 0)
s.render.image_settings.file_format='PNG'
s.render.filepath='G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/experiments/TerrainFoundation09/evidence/cycles_test.png'
t0=time.time(); bpy.ops.render.render(write_still=True); dt=time.time()-t0
print('CYCLES_JSON=' + json.dumps({'status':'PASS','engine':s.render.engine,'samples':s.cycles.samples,'resolution':'640x480','render_seconds':round(dt,2),'camera_aimed_at':'domain center (0,0,500)','note':'visual only, not physics validation'}))
