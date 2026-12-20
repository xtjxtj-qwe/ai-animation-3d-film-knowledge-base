import bpy, json
o = bpy.data.objects.get('Stage34Coast_f002')
info = {
  'found': o is not None,
  'meta': {k: o.get(k) for k in ['truth_label','frame','t_s','units_length','display_scale','source_sha256']} if o else {},
  'vertices': len(o.data.vertices) if o else 0,
  'polygons': len(o.data.polygons) if o else 0,
  'materials': [m.name for m in o.data.materials] if o else [],
}
print('VERIFY2=' + json.dumps(info, ensure_ascii=False))
