import bpy, json, time, math
from mathutils import Vector
s = bpy.context.scene
s.render.engine='CYCLES'; s.cycles.samples=24
s.render.resolution_x=640; s.render.resolution_y=640; s.render.resolution_percentage=100
s.frame_set(1)
target=Vector((0,0,500))
cam=bpy.data.objects.get('Camera')
if not cam: bpy.ops.object.camera_add(); cam=bpy.context.object
cam.location=(0,0,500)
cam.rotation_euler=(0,0,0)  # 默认相机朝 -Z，即正俯视
cam.rotation_euler=Vector((0,0,-1)).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=1150
s.camera=cam
sun=bpy.data.objects.get('Sun')
if not sun: bpy.ops.object.light_add(type='SUN',location=(100,100,300)); sun=bpy.context.object; sun.name='Sun'
sun.data.energy=4.0
sun.rotation_euler=(0,0,0)  # SUN 默认沿 -Z 向下照射，正对地面
for o in bpy.data.objects:
    if o.name.startswith('Stage34Coast_f'):
        o.hide_render=(o.get('frame',0)!=0)
s.render.image_settings.file_format='PNG'
s.render.filepath='G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/experiments/TerrainFoundation09/evidence/cycles_test.png'
t0=time.time(); bpy.ops.render.render(write_still=True); dt=time.time()-t0
print('CYCLES_JSON='+json.dumps({'status':'PASS','engine':s.render.engine,'samples':24,'resolution':'640x640','camera':'top-down orthographic ortho_scale=1150','render_seconds':round(dt,2),'note':'visual only, not physics validation'}))
