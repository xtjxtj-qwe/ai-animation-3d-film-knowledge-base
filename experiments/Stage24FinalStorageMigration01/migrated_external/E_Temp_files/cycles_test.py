import bpy, json, time
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 8
s.render.resolution_x = 480
s.render.resolution_y = 320
s.render.resolution_percentage = 100
s.frame_set(1)
# 相机俯视海岸带
cam = bpy.data.objects.get('Camera')
if not cam:
    bpy.ops.object.camera_add()
    cam = bpy.context.object
cam.location = (250, 180, 500)
cam.rotation_euler = (0.5, 0, -0.7)
s.camera = cam
# 太阳灯
if not bpy.data.objects.get('Sun'):
    bpy.ops.object.light_add(type='SUN', location=(100,100,300))
    sun = bpy.context.object; sun.name='Sun'; sun.data.energy=2.0
s.render.image_settings.file_format='PNG'
s.render.filepath='G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/experiments/TerrainFoundation09/evidence/cycles_test.png'
t0=time.time(); bpy.ops.render.render(write_still=True); dt=time.time()-t0
print('CYCLES_JSON=' + json.dumps({'status':'PASS','engine':s.render.engine,'samples':s.cycles.samples,'resolution':'480x320','render_seconds':round(dt,2),'output':s.render.filepath,'note':'visual only, not physics validation'}))
