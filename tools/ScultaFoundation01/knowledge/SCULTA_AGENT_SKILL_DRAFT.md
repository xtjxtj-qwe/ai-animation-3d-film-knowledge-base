---
name: sculta-agent-draft
description: 使用 Sculta（sculta-3d@0.4.7，无头纯 Rust/WASM 多面体建模引擎）在 Agent 中生成、检查并导出参数化硬表面 3D 模型（机械/建筑/桥梁构件）。当任务涉及 box/cyl/gear/thread/loft/sweep/boolean/bevel/shell/array、mm 参数化零件、GLB/STL/STEP/OBJ/3MF 导出或需要严格水密/非流形检查时使用；不用于角色雕刻、绑定、动画、灯光和电影级渲染。
---

# Sculta Agent Skill（草稿 · 研究阶段，未安装到任何 Agent）

> 状态：TASK-SCULTA-01 研究成果，**未正式安装/启用**。测试版本 `sculta-3d@0.4.7`；核验日期 2026-12-17。
> 证据等级：标 `[实测]` 的条目在本机 v0.4.7 验证过；标 `[文档]` 的来自 GitHub tag v0.4.7 文档/spec，未逐项实测。
> 规则：面向 Blender 的全面替代是不成立的；本 Skill 只负责“参数化硬表面几何 + 严格检查 + 导出”。

## 1. 何时用 / 何时不用

**用**：
- 参数化机械零件/构件：带孔板、法兰、套筒、支架、壳体、齿轮、轴、螺纹、批量孔/阵列、简单放样/扫掠。
- 需要确定性拓扑门禁：水密、0 非流形边、0 边界边、体积/包围盒/genus 检查。
- 需要快速把硬表面初模交给 Blender / three.js / 切片器。

**不用**：
- 角色、有机雕刻、复杂艺术曲面、NURBS 实体曲面精修。
- 骨骼绑定、蒙皮、关键帧动画、镜头运动。
- 场景灯光、摄影机对象、电影级材质节点与成片渲染。
- 未用 OCCT/FreeCAD 验证却必须交付“工程级 STEP”的场合（先验证）。

## 2. 固定命令（禁止无版本 `latest`）

```powershell
# 通用（零安装，必须固定版本）
npx -y sculta-3d@0.4.7 eval --strict --json --critique --scene --out out.glb --out out.step --render preview.png out.sculta

# 查看语言规格（~13 行核心 + topic）
npx -y sculta-3d@0.4.7 spec
npx -y sculta-3d@0.4.7 spec --topic deform   # curves | uv | remesh | scene

# 本仓库研究环境（已验证的本地入口）
node tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs eval --strict --json --scene --out out.glb out.sculta
```

- `eval` 退出码：`0` 成功；`1` 脚本/IO/导出错误；`2` 用法错误；`3` 严格不变量失败（自动回滚、不写输出）`[实测]`。
- npm/WASM CLI **没有** `inspect <mesh>` 子命令（exit 2）`[实测]`；要用 mesh 级检查需 native CLI，或导出后用 `scripts/verify_exports.mjs` / Blender / three.js 检查。
- 多部件必须 `--scene`（MCP `scene:true`），否则只导出最后修改的部件 `[实测]`。

### MCP（交互式）

```text
sculta-mcp --root <任务专属工作目录>       # 生产/研究必须显式 --root
```
- 工具：`eval({code, strict:true, out:[...], scene:true, view, size})`、`inspect({part, lint:true})`、`inspect({topic})`、`tx({action:"checkpoint|rollback|undo|reset", tag})`、`export({path|paths, scene, view, size})` `[实测]`。
- **安全**：未加 `--root` 时文件访问不受限；只允许 `--root` 指向任务目录；越界 export/load 会被拒绝 `[实测]`。

## 3. 建模硬规则

1. 第一行 `units("mm")`（机械默认）；默认单位是 m；GLB 导出会换算为米（40 mm → 0.04 m）`[实测]`。
2. 坐标：内部 Z-up；GLB 转 Y-up `[实测]`；`box` 默认中心在原点，`z0=` 控制底面。
3. 所有中间/切削网格以 `_` 开头（如 `_hole`, `_body`），避免进入 `scene.parts` 与 `--scene` 导出 `[实测]`。
4. 最终部件用稳定名称；装配不要用 `add()` 合并独立部件，改用 `--scene` 同时导出。
5. 通孔刀具比目标高（如 10 mm 板用 `cyl(r, 20)`）；搭接体轻微重叠（0.02 或 −0.001）避免零厚度共面；多个同类孔用 `cut(tool, at=[(x,y,z), ...])` 批量切 `[实测/文档]`。
6. 顺序：布尔 → 倒角（`bevel`）→ 壳体（`shell`）→ 材质；`shell(t, open_top=true)` 先倒角再壳化 `[实测/文档]`。
7. 只在必要时 `checkpoint`；strict 失败会自动回滚整次 eval `[实测]`。
8. 修改轮数尽量少：一次 eval 批量完成参数、图元、布尔、倒角、材质；每轮只改一个变量。
9. 不得用 `--no-strict` 交付；它只用于诊断。

## 4. Sculta-Pipe 速查（v0.4.7）

### 4.1 语法

```sculta
units("mm")
od = 40                       # 标量参数
_hole = cyl(3, 30)            # _ 局部网格（不进 scene）
def ring(n, r, z=0) = [(r*cos(2*pi*i/n), r*sin(2*pi*i/n), z) for i in range(n)]
plate = box(60, 40, 8)        # 命名部件
  | cut(_hole, at=[(10,10,0), (50,10,0)])
  | bevel(vertical, 1.0, segs=2)
  | mat("steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
```

- 注释 `#`；整除 `//`；支持 `+ - * / % sqrt sin cos tan atan2 abs pi floor ceil round min max clamp pow rand len sum`；`def` 宏、列表推导、`at=[...]`、`_` 局部、`del("name")`。
- 列表可作并集：`union([...])`；`plate | cut([...])`。
- 字符串拼接 `"steel_" + i`；`rand(i, seed)` 为确定性伪随机。
- 高级主题需 `spec --topic <deform|curves|uv|remesh|scene>` 查看。

### 4.2 图元（`[实测]` 水密）

| 图元 | 用法 |
|---|---|
| `box(sx, sy, sz, at=, z0=)` | 轴对齐方块 |
| `cyl(r, h, segs=32, axis=z, at=, z0=)` | 圆柱（`axis=x|y|z`；`segs=6` 六棱柱） |
| `cone(r0, r1, h)` | 圆台/锥（`r1=0` 为尖锥） |
| `sphere(r, segs=32, rings=)` / `icosphere(r, subdiv=1)` | UV 球 / 二十面体细分球 |
| `torus(R, r, segs=32, rings=)` | 圆环（`0<r<R`） |
| `pipe(ro, ri, h)` | 空心圆管 |
| `revolve([(r,z),...], segs=32)` | 绕 Z 旋转；闭合环轮廓首尾重复点 |
| `extrude2d([(x,y),...], z0, z1, holes=[[(x,y),...],...])` | 2D 轮廓带孔挤出 |
| `loft([(z, [(x,y),...]), ...], segs=24)` | 多截面放样 |
| `thread(r0, r1, pitch, turns)` | 螺旋螺纹实体 |
| `tube([(x,y,z),...], r=0.08)` / `arc_tube(center=,rx=,rz=,start=,end=,r=)` | 路径管 / 圆弧管 |
| `sweep(profile2d, path3d, scale_end=, twist=, closed=)` | 2D 截面沿 3D 路径扫掠 |
| `text3d("TEXT", height=, depth=)` | 3D 文字 |
| `gear(teeth, module=1.0, h=1.0, pressure_angle=20, bore=0)` | 渐开线直齿轮（齿 0 在 +X；中心距 m(z1+z2)/2） |

### 4.3 操作与选择器（`[实测]` 子集）

| 操作 | 用法 |
|---|---|
| 布尔 | `add(b, at=)`, `cut(b, at=)`, `intersect(b)`；`at=` 可批量坐标 |
| 倒角 | `bevel(edges, w, segs=1)`；`edges`：`vertical`, `horizontal`, `top_rim`, `bottom_rim`, `outer_rim`, `sharp`, `sharp:30`, `boundary`, `all` |
| 壳/细分 | `shell(t, open_top=true)`；`subsurf(levels=1, crease=false)`；`solidify(t, offset=-1.0, open_top=false)` |
| 面操作 | `extrude(faces, d)`（`top|bottom|front|back|left|right|sides|all`）；`inset(faces, amt, depth=0)` |
| 变换 | `move(x,y,z)`, `rot(rx,ry,rz)`（度）, `scale(sx,sy,sz)` |
| 放置 | `align(x|y|z, min|center|max, val)`, `on(base, gap=0)`（仅 Z 向绝对放置）, `align_z0(z)`, `mirror(x|y|z)` |
| 阵列 | `array(n, step)` / `pattern_linear(n, step=(dx,dy,dz))`, `radial(n, r=, axis=z)` / `pattern_radial(...)` |
| 材质 | `mat(name, color=(r,g,b), metallic=0, roughness=0.5, alpha=1, emissive=(r,g,b), emissive_strength=1, transmission=0, ior=1.5, double_sided=false, faces=)`；颜色为显示 sRGB；同名不同参数会告警并导致 Blender `.001` 重命名 |
| 查询 | `section(part, z)`（返回 loops/area/perim/xy/size）、`clearance(a, b)`（最小 3D 距离）、`features(part)`（平面/孔/凸台/壁厚等，`[实测]` 经 MCP inspect 可见） |
| 单位/状态 | `units("m|cm|mm|um|in|ft")`、`checkpoint(tag)`、`rollback(tag)`、`undo()`、`del("name")`、`smooth(angle=35)`、`flat()`、`pivot("base|center|origin"|(x,y,z))`、`group("path")`、`inst(proto, at=, ...)` |
| 高级 | `deform("bend|twist|taper|curve|lattice", ...)`、`bezier([...])`、`nurbs([...])`、`unwrap(angle=, margin=)`、`tangents(...)`、`vcolor(...)`、`decimate(ratio=)`、`remesh(voxel_size=)`、`bisect(...)`、`load("path.glb|obj|stl")`（均 `[文档]`，除 twist/remesh/decimate/unwrap 冒烟通过） |

**`on(base)` 注意**：仅把部件最低点放到 `base` 最高点 + gap，X/Y 不变；需要居中等再 `| move(x,y,z)` `[文档]`。

## 5. 推荐模板

### 5.1 带孔板（已实测：`models/holed_plate.sculta`）

```sculta
units("mm")
plate = box(40, 40, 10)
  | cut(cyl(5, 20), at=(0, 0, 0))
  | cut(cyl(3, 20), at=[(-13, -13, 0), (13, -13, 0), (-13, 13, 0), (13, 13, 0)])
section(plate, 0.0)
```
检查：V=328 F=672 WT=ok NM=0 B=0 g=5 vol≈14095.918 mm³ size=[40,40,10]；section loops=6。

### 5.2 法兰套筒（已实测：`models/flanged_bush.sculta`）

```sculta
units("mm")
od = 40
bore_d = 16
flange_t = 6
body_h = 24
_flange = cyl(od / 2, flange_t, segs=48, z0=0)
_body = cyl(od / 2 - 6, body_h, segs=48, z0=flange_t - 0.001)
bush = _flange
  | add(_body)
  | cut(cyl(bore_d / 2, body_h + flange_t + 4, segs=48))
  | bevel(top_rim, 0.8, segs=2)
  | mat("steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
```

### 5.3 参数化齿轮副（来自官方 SKILL.md `[文档]`，未作为正式对象实测）

```sculta
units("mm")
m = 2.0
z1 = 12
z2 = 24
h = 8.0
cd = m * (z1 + z2) / 2
def ring(n, r, z=0) = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for i in range(n)]
_hole = cyl(2.5, h + 4)
pinion = gear(z1, module=m, h=h, bore=3, z0=0)
wheel = gear(z2, module=m, h=h, bore=4, z0=0)
  | cut(_hole, at=ring(6, 13, h / 2))
  | rot(0, 0, 180 / z2)
  | move(cd, 0, 0)
```
导出：`--scene --out gears.glb --render gears.png`。

### 5.4 多部件命名/局部变量规则

- 每个最终部件只保留一个命名 mesh；不要留下未加 `_` 的中间变量（实测初版法兰套筒因此出现 3 个 parts + 只导出最后部件的警告）。
- 装配 `--scene` 导出：GLB 多节点；OBJ 用 `o <name>`；3MF 多 `<object>`；STEP 多 solid；STL 合并（`[文档]`，仅单部件实测）。
- 需要 pivot/base 原点：`part | pivot("base")` 或全局 `pivot("base")`（`[文档]`）。

## 6. 必须执行的自检门禁

### 6.1 `eval --strict --json`（或 MCP `eval`）返回后立即检查

```text
exitCode == 0
obs.ok == true
obs.boolean_approximate == false
每个目标 part:
  watertight == true
  non_manifold_edges == 0
  boundary_edges == 0
  consistent_winding == true
  degenerate_faces == 0
  nan_verts == 0
  components == 1
  volume > 0 且与解析/参照值在容差内
  size/bbox 与规格一致
  genus 与通孔数量设计一致
  section / clearance 查询满足规格
lint clean（--critique 或 inspect lint:true）
```

### 6.2 导出文件（不可只看脚本成功）

- 所有文件存在且字节 >0；GLB 能被 Blender 4.5.10 与 three.js r160 `GLTFLoader` 读取（无贴图简单模型已实测）。
- 在 Blender 中：先 `bmesh.ops.remove_doubles(dist=1e-6)` 合并 glTF 法线拆分顶点，再断言 `non_manifold_edges==0`、`boundary_edges==0`；尺寸按米核对（mm→m）。
- STEP 未用 OCCT/FreeCAD 回读前，不得宣称 CAD 兼容已通过；3MF 未用切片器验证前不得宣称可打印。
- 交付报告写清：Sculta 版本、单位、文件、invariants、下游导入结果、未验证项。

## 7. 常见错误与修复

| 错误/症状 | 原因 | 修复 |
|---|---|---|
| `exit 3` + `empty result` | 布尔切掉全部几何/刀具未覆盖/剩余过薄 | 检查刀具尺寸与位置；加高/加宽刀具；拆分布尔定位；不要用 `--no-strict` |
| `WT=OPEN` / `NM>0` / `B>0` | 开口轮廓、轮廓自交、退化面 | 检查 `extrude2d`/`revolve`/`loft` 轮廓闭合与绕序；简化；必要时 `remesh()` 后复查 |
| `SCULTA_BOOLEAN_APPROXIMATE` / `boolean_approximate=true` | 布尔工具顶点移动（近共面/相切） | 避开相切/共面；加高刀具；拆分操作；在报告标注警告 |
| `bevel: width … folds faces through each other` / `fillet pinched … clamped` | 倒角宽度过大、边缘间距不足、选择器覆盖紧邻交界 | 减小宽度或段数、换选择器（如 `top_rim`）、先倒角后加细节；必要时不在该处倒角 `[实测 L 形支架 probe]` |
| 警告：`scene has N objects, but exported/rendered only the last part…` | 多部件未加 `--scene` / MCP 未设 `scene:true` | 加 `--scene` / `scene:true`；辅助体改 `_` 前缀 |
| 导出 GLB 里多出 `body`/`flange` | 中间变量未加 `_` | 改名为 `_body`/`_flange` 或 `del("name")` |
| `unknown subcommand 'inspect'` | 使用 npm/WASM CLI | 改用 `eval --json`/MCP `inspect`/自写解析或 Blender；或用 native CLI |
| 下游尺寸小 1000 倍 / 不是 40 | `units("mm")` 的 GLB 以米导出 | 下游按米读 GLB；或在 Blender 显式缩放 1000 并写进交接说明 |
| Blender 报大量边界边 | glTF 拆分法线/UV 顶点 | 先 `remove_doubles(1e-6)` 再判水密 |
| 材质名变 `steel.001` | 同名 `mat("steel", …)` 多参数定义 | 每个颜色/参数用唯一名称 |
| `output path … is outside the allowed --root folder(s)` | MCP 写/load 越界 | 只写 `--root` 内相对路径；不要尝试绕过 |
| `load()` 报错 | 路径越界或格式不支持 | 将文件放入允许 root；仅 `.glb/.obj/.stl`；成功路径需先测试 |

## 8. 已验证 / 未验证边界（写报告必须区分）

- `[实测]` 36 项图元/操作/查询冒烟通过；3 个模型导出 GLB/STL/STEP/OBJ/3MF/PNG/SVG；Blender 4.5.10 与 three.js r160 读取无贴图 GLB；MCP 4 工具 + `--root` 闭环 + 越界拒绝；`.blend` cube bridge。
- `[文档]` 其余语法/高级主题/`inspect` native 命令/HTTP server/WASM JS API/多部件场景图细节。
- `[未验证]` 真实 Token 节省、TASK-SCULTA-02 的三个正式对象、STEP 的 CAD 内核回读、复杂材质/贴图/动画/WebGL 渲染、Linux/macOS/ARM、native 二进制、多部件 `.blend`/GLB 层级、`load()` 成功往返。

## 9. 来源（v0.4.7，核验日期 2026-12-17）

- https://github.com/wrong-nebula/sculta/tree/v0.4.7 （`SKILL.md`, `docs/reference/language-and-formats.md`, `docs/reference/cli.md`, `docs/reference/apis.md`, `docs/how-to/connect-ai-agents.md`）
- https://sculta3d.com/ · https://sculta3d.com/documentation/ · https://sculta3d.com/download/
- 本地证据：`tools/ScultaFoundation01/evidence/EVIDENCE_INDEX.md`