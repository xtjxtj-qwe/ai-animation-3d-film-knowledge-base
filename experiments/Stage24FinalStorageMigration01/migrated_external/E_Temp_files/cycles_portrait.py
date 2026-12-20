import bpy, json, time, math
s=bpy.context.scene
s.render.engine='CYCLES'; s.cycles.samples=32
s.render.resolution_x=500; s.render.resolution_y=950; s.render.resolution_percentage=100
s.frame_set(1)
# 正俯视 X-Z 平面：地形 x∈[-40,40], z∈[0,1000]
cam=bpy.data.objects.get('Camera')
if not cam: bpy.ops.object.camera_add(); cam=bpy.context.object
cam.location=(0, 800, 500)
cam.rotation_euler=(-math.pi/2, 0, 0)  # 视线沿 -Y，正对 X-Z 平面
cam.data.type='ORTHO'; cam.data.ortho_scale=1100
s.camera=cam
sun=bpy.data.objects.get('Sun')
if not sun: bpy.ops.object.light_add(type='SUN',location=(0,500,500)); sun=bpy.context.object; sun.name='Sun'
sun.data.energy=6.0
sun.rotation_euler=(0,0,0)  # SUN 默认沿 -Z 发光；正俯视需转向 -Y
sun.rotation_euler=(-math.pi/2,0,0)
for o in bpy.data.objects:
    if o.name.startswith('Stage34Coast_f'): o.hide_render=(o.get('frame',0)!=0)
s.render.image_settings.file_format='PNG'
s.render.filepath='G:/mywork/AI/Project/AI代码动画与3D影视制作知识库/experiments/TerrainFoundation09/evidence/cycles_test.png'
t0=time.time(); bpy.ops.render.render(write_still=True); dt=time.time()-t0
print('CYCLES_JSON='+json.dumps({'status':'PASS','engine':s.render.engine,'samples':32,'resolution':'500x950','camera':'top-down orthographic on X-Z plane ortho_scale=1100','render_seconds':round(dt,2),'note':'visual only, not physics validation'}))
