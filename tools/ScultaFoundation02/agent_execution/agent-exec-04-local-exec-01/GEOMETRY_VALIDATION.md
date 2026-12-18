# GEOMETRY_VALIDATION — 阶段 D 几何验收（SCULTA-LOCAL-EXEC-01）

## 依据

- GLB：`output/flange_model.glb`，70520 字节，SHA256 `8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837`（用户回传 + 本地核验一致）。
- Sculta 真实执行 stdout：`run/stdout.txt`（UTF-16LE，exit 0），由用户本机 PowerShell 手动运行产生。
- 结构化结果：`evidence/geometry/glb_validation.json`（14 项）。

## 文件结构（PASS）

| 检查 | 结果 |
|---|---|
| magic / version / 声明长度 | `glTF` / 2 / 70520 = 实际字节数 |
| JSON chunk | 1228 字节，4 字节对齐，JSON 可解析 |
| BIN chunk | 69264 字节，4 字节对齐，边界闭合 |
| asset 元数据 | generator `sculta-core 0.4.7`，`sculta_unit=mm`，`sculta_yup=true` |
| SHA256 | 与用户回传完全一致 |

## 几何指标（PASS，来自 Sculta 本次真实 eval）

| 指标 | 值 | 判定 |
|---|---|---|
| bbox / size | [-50,-50,0] .. [50,50,12]，size=[100,100,12] mm | PASS（外径 100 / 厚 12）|
| watertight | true | PASS |
| consistent_winding | true | PASS |
| non_manifold_edges / verts | 0 / 0 | PASS |
| boundary_edges | 0 | PASS |
| degenerate_faces | 0 | PASS |
| nan_verts | 0 | PASS |
| components | 1 | PASS |
| volume / signed_volume | 79753.52 / 79753.52 mm³ | PASS（正体积）|
| surface_area | 20133.9985 mm² | 记录 |
| euler / genus | -12 / 7 | 与 7 个贯通孔（1 中心 + 6 螺栓）拓扑一致 |
| 截面 loops=8 | 1 外环 + 1 中心孔 + 6 螺栓孔 | 与规格一致 |
| bevel edges | 192 | PASS（倒角存在）|
| lint | 0 findings, boolean_approximate=false | PASS |

## 规格核对口径（如实区分）

| 规格 | 直接数值证据 | 状态 |
|---|---|---|
| 外径 100 mm | stdout size[0]=size[1]=100；GLB accessor bbox 100×100；Blender bbox_mm 100 | **PASS（直接）** |
| 厚度 12 mm | stdout size[2]=12；GLB bbox 12；Blender 12 | **PASS（直接）** |
| 中心孔 Ø30 / 6×Ø10 / PCD72 / 60° | stdout 未给出独立数值字段；由 `.sculta` 参数 + section loops=8 + genus=7 间接支持 | **PASS（间接）** — 不编造独立数值 |
| 倒角 1×45° | stdout tags.bevel=192；脚本 `bevel(outer_rim,1.0,segs=1)` | **PASS** |

注：中心孔/螺栓孔直径与 PCD 未在 Sculta stdout 中以独立数值字段输出，不能声称有独立数值证据；其成立依据是源脚本参数与拓扑/section 证据链。

## WebGL 渲染

**NOT_TESTED** — 本次只做 GLB 文件结构、几何、Blender 导入、Three.js 解析；未启动浏览器或 WebGL 渲染，不用截图替代。
