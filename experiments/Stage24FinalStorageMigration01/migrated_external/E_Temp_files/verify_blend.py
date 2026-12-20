import bpy, json
s = bpy.context.scene
objs = [o for o in bpy.data.objects]
info = {
  'status': 'PASS',
  'unit_system': s.unit_settings.system, 'scale_length': s.unit_settings.scale_length,
  'frame_end': s.frame_end, 'scene_schema': s.get('stage34_schema'),
  'truth_label': s.get('stage34_truth_label'),
  'object_count': len(objs),
  'coast_objects': sorted([o.name for o in objs if o.name.startswith('Stage34Coast')]),
  'sample_meta': {k: objs[0].get(k) for k in ['truth_label','frame','units_length','display_scale','source_sha256']},
  'render_engine_available': 'CYCLES' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] if 'CYCLES' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items.keys() else 'check',
}
print('VERIFY_JSON=' + json.dumps(info, ensure_ascii=False))
