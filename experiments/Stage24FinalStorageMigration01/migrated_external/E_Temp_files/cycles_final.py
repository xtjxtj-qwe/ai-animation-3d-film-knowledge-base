import bpy, json, time, math
from mathutils import Vector
s=bpy.context.scene
s.render.engine='CYCLES'; s.cycles.samples=24
s.render.resolution_x=700; s.render.resolution_y=700; s.render.resolution_percentage=100
s.frame_set(1)
# 相机：从斜上方俯视 X-Z 平面地形。地形 x∈[-40,40], z∈[0,1000], y∈[0,3]
target=Vector((0,0,500))
cam=bpy.data.objects.get('Camera')
if not cam: bpy.ops.object.camera_add(); cam=bpy.context.object
cam.location=(350,600,-350)
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=1250
s.camera=cam
sun=bpy.data.objects.get('Sun')
if not sun: bpy.ops.object.light_add(type='SUN',location=(200,500,200)); sun=bpy.context.object; sun.name='Sun'
sun.data.energy=5.0
sun.rotation_euler=(math.radians(20),math.radians(-30),math.radians(20))
# 海面材质更不透明以便可见
wm=bpy.data.materials.get('Stage34_WaterSurface')
if wm: wm.diffuse_color=(0.10,0.55,0.70,1.0)
for o in bpy.data.objects:
    if o.name.startswith('Stage34Coast_f'): o.hide_render=(o.get('frame',0)!=0)
s.render.image_settings.file_format='PNG'
s.render.filepath='G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/experiments/TerrainFoundation09/evidence/cycles_test.png'
t0=time.time(); bpy.ops.render.render(write_still=True); dt=time.time()-t0
print('CYCLES_JSON='+json.dumps({'status':'PASS','engine':s.render.engine,'samples':24,'resolution':'700x700','camera':'orthographic oblique, aimed at domain center','render_seconds':round(dt,2),'note':'visual only, not physics validation'}))
