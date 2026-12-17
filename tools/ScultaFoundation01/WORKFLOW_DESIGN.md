# Agent 工作流设计（WORKFLOW_DESIGN）

- 核验日期：2026-12-17
- 适用版本：`sculta-3d@0.4.7`（npm/WASM）+ Blender 4.5.10 LTS + three.js r160
- 目标：把已验证的 CLI/MCP 能力组织为 Agent 可执行、可检查、可回退、可交给 Blender/three.js 的建模流程。**本文件是设计规范，不表示已经完成正式生产接入。**

## 1. 总体流水线

```text
任务规格（对象+尺寸+单位+验收）
  → ① 参数化脚本（Sculta-Pipe，mm，命名部件，_ 辅助体）
  → ② 严格求值（eval --strict --json --critique）
  → ③ 不变量检查（exit code / WT / NM / B / genus / volume / bbox / lint）
  → ④ 几何特征检查（section / clearance / MCP inspect features）
  → ⑤ 预览目视检查（--render PNG，Read 图片）
  → ⑥ 修复循环（≤ 约定轮数；失败自动回滚 / 手工改参数）
  → ⑦ 导出（GLB 必需；STL/STEP/OBJ/3MF 按需；多部件 --scene）
  → ⑧ 下游验证（Blender 导入 + 焊接拓扑 + 尺寸/材质；three.js GLTFLoader）
  → ⑨ 交付清单（脚本 + 模型 + 预览 + report.json + 证据）
```

**硬原则**：

1. 先写单位与坐标约定，再写几何；机械零件统一 `units("mm")`。
2. 一次 `eval` 尽量批量化建模（参数 + 宏 + 推导 + 批量 `at=[...]`），不要逐个图元多轮对话。
3. 任何输出都必须先从 `eval --json` 的 observation 检查，不可凭“脚本没报错”假设几何正确。
4. 不用 `--no-strict` 绕过失败；strict 失败就是需要修复的信号。
5. 多部件装配必须 `--scene` / MCP `scene: true`；辅助/切削网格统一 `_` 前缀。
6. Sculta 只负责“硬表面几何初模 + 拓扑门禁 + 导出”，绑定/动画/灯光/成片渲染交给 Blender。

## 2. 两种调用方式

### 2.1 CLI（单次批处理 / 可脚本化验收，本阶段已验证）

本地隔离入口（研究环境）：

```powershell
$cli = "tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs"
node $cli eval --strict --json --critique --scene `
  --out models/part.glb --out models/part.step `
  --render models/part.png --draw models/part.svg `
  models/part.sculta
```

零安装入口（需固定版本，不要 `latest`）：

```powershell
npx -y sculta-3d@0.4.7 eval --strict --scene --out part.glb part.sculta
```

退出码（官方文档 + 本阶段实测）：

| 退出码 | 含义 | Agent 动作 |
|---|---|---|
| 0 | 求值、导出、渲染全部成功 | 进入不变量/下游验证 |
| 1 | 脚本语法/求值/导出/I/O 错误 | 读 stderr 定位行号，修复脚本或路径 |
| 2 | CLI 用法错误 / 未知子命令（如 npm CLI 的 `inspect`） | 修正命令，勿重试同一写法 |
| 3 | 严格不变量失败（自动回滚，不写输出） | 读 `ERR: line N: invariant violation …`，修复几何（不要 `--no-strict`） |

### 2.2 MCP（交互式 Agent，本阶段已验证 npm WASM + `--root`）

隔离配置片段（**仅在明确需要时由用户批准写入 MCP 客户端；本阶段未改任何配置**）：

```json
{
  "mcpServers": {
    "sculta": {
      "command": "npx",
      "args": ["-y", "-p", "sculta-3d@0.4.7", "sculta-mcp", "--root", "<允许的工作目录绝对路径>"]
    }
  }
}
```

推荐的最小 1–2 轮闭环（与 `scripts/mcp_probe.mjs` 实测一致）：

| 轮次 | MCP 工具 | 典型参数 | Agent 检查点 |
|---|---|---|---|
| 1 | `eval` | `{code, strict:true, out:["part.glb","part.png"], view:"iso", size:512}` | `isError`、parts invariants（WT/NM/B/genus/vol/bbox/size） |
| 2 | `inspect` | `{part:"<name>", lint:true}` → 再 `{part:"<name>"}` 取 features | lint 0 findings；features 的 planes/bores/wall 与规格一致 |
| 可选 | `tx` | `{action:"checkpoint", tag:"base"}` → 试验性 eval → 失败后 `{action:"rollback", tag:"base"}` | 回滚后重新 inspect 与回滚前一致 |
| 3 | `export` | `{paths:["part.step","part.stl","preview.png"], scene:true}` | 仅允许写入 `--root` 内；检查返回 OK 与文件大小 |

**MCP 安全约束**：

- 永远显式 `--root` 限定到任务专属工作目录（如 `tasks/<task-id>/mcp_work/`）；不加 `--root` 时 MCP 文件访问不受限。
- 不把仓库根、用户主目录、系统目录作为 `--root`；不授予多目录 root 除非任务明确需要。
- `out`/`export`/`load` 路径只使用 root 内的相对路径；越界会被服务端拒绝（实测见 INSTALLATION §7）。
- 可选 `--log <path>` 记录会话审计（本阶段未测）；不要将日志写到 root 外。

## 3. 脚本编写规范（Sculta-Pipe）

### 3.1 固定模板结构

```sculta
# 1) 单位与参数（单点可改）
units("mm")
od = 40
bore = 16
flange_t = 6
body_h = 24
```

```sculta
# 2) 局部中间体：必须以 _ 开头，避免进入 scene
_flange = cyl(od / 2, flange_t, segs=48, z0=0)
_body   = cyl(od / 2 - 6, body_h, segs=48, z0=flange_t - 0.001)  # 轻微搭接避免零厚度共面

# 3) 最终命名部件：使用唯一、可读、无斜杠的名称
bush = _flange
  | add(_body)
  | cut(cyl(bore / 2, body_h + flange_t + 4, segs=48))   # 刀具加高，穿透目标
  | bevel(top_rim, 0.8, segs=2)
  | mat("steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
```

- **单位先声明**：`units("mm")` 写在第一行；所有数字都按 mm 解释；下游记住 GLB 转米。
- **参数化**：重复尺寸提成标量；变体用 `def` 宏或 `[... for i in range(n)]`；复杂孔位用 `at=[(x,y,z), ...]` 批量布尔。
- **命名**：`_` 前缀仅用于临时/切削体；装配部件用稳定名称（如 `flange`, `shaft`, `gear`, `housing`），避免重名导致 Blender 出现 `.001`。
- **布尔安全**：通孔刀具高度大于板厚（如 10 mm 板用 20 mm 高圆柱）；搭接体轻微重叠（0.02 mm 或 −0.001 偏移）；避免相切/共面；多个同类孔用批量 `cut(..., at=[...])`。
- **顺序**：`bevel` 先于 `shell`；先布尔后倒角/材料；装配中不要用 `add` 合并需要独立导出的部件（用 `--scene`）。
- **自动平滑**：默认 35°；需要硬边/特定平滑时显式 `flat()` 或 `smooth(angle)`；下游若再细分需注意法线。

### 3.2 常用语法速查（均可从 `sculta spec` 复核）

| 类别 | 语法（v0.4.7） |
|---|---|
| 图元 | `box(sx,sy,sz)`, `cyl(r,h,segs=32,axis=z)`, `cone(r0,r1,h)`, `sphere(r,segs,rings)`, `icosphere(r,subdiv=1)`, `torus(R,r)`, `pipe(ro,ri,h)`, `revolve([(r,z),...])`, `extrude2d([(x,y),...], z0, z1, holes=)`, `loft([(z,[(x,y),...]),...])`, `thread(r0,r1,pitch,turns)`, `tube([(x,y,z),...], r)`, `arc_tube(center=,rx=,rz=,start=,end=,r=)`, `sweep(profile2d,path3d)`, `text3d("T",height=,depth=)`, `gear(teeth,module=,h=,pressure_angle=20,bore=)` |
| 放置 kwarg | `at=(x,y,z)` / `at=[(x,y,z),...]`, `z0=Z`, `rot=(rx,ry,rz)` |
| 布尔 | `add(b, at=)`, `cut(b, at=)`, `intersect(b)`；mesh list 可当并集，`union([...])` |
| 特征/选择器 | `bevel(vertical\|horizontal\|top_rim\|bottom_rim\|outer_rim\|sharp\|all, w, segs=)`, `shell(t, open_top=)`, `subsurf(levels=1, crease=)`, `extrude(top\|bottom\|sides\|all, d)`, `inset(faces, amt, depth=)` |
| 变换/关系 | `move(x,y,z)`, `rot(rx,ry,rz)`, `scale(sx,sy,sz)`, `align(x\|y\|z, min\|center\|max, val)`, `on(base, gap=)`, `align_z0(z)`, `mirror(x\|y\|z)` |
| 重复 | `array(n, step)` / `pattern_linear(n, step)`, `radial(n, r=, axis=z)` / `pattern_radial(...)` |
| 材质 | `mat(name, color=(r,g,b), metallic=, roughness=, alpha=, emissive=, transmission=, ior=, double_sided=, faces=)`，`color(r,g,b)`（sRGB→glTF 线性） |
| 查询/单位 | `units("m\|cm\|mm\|um\|in\|ft")`, `section(part, z)`, `clearance(a,b)`, `features(part)` |
| 高级主题 | `deform("bend"\|"twist"\|"taper"\|"curve"\|"lattice", ...)`, `solidify(t, offset=, open_top=)`, `bezier(...)`, `nurbs(...)`, `unwrap(angle=, margin=)`, `tangents(...)`, `vcolor(...)`, `decimate(ratio=)`, `remesh(voxel_size=)`, `bisect(...)`, `load("path.glb\|obj\|stl")`, `group("path")`, `inst(proto, at=, ...)` |
| 数学/编程 | `+ - * / // % sqrt sin cos tan asin acos atan atan2 abs pi floor ceil round min max clamp pow rand(i, seed=) len sum`；`def f(a=1)=expr`；`[expr for i in range(n)]` |

### 3.3 参数化示例（已验证）

```sculta
# 示例：参数化 L 形支架（mm）—— 仅示意建模习惯，不是正式 Benchmark 对象
units("mm")
L = 60
W = 40
T = 6
_hole = cyl(2.6, T + 10, segs=24)
_base = box(L, W, T, z0=0) | cut(_hole, at=[(10, 10, T / 2), (50, 10, T / 2), (10, 30, T / 2), (50, 30, T / 2)])
_wall = box(T, W, 30, z0=T - 0.001, at=(-(L - T) / 2, 0, 0))
bracket = _base | add(_wall) | mat("alu", color=(0.72, 0.74, 0.76), metallic=0.85, roughness=0.35)
```

本阶段实测结果（`validation/bracket_template_probe.json`）：`exit=0`、`ok=true`、V=402 / F=402、WT=ok、NM=0、B=0、genus=1、size [60, 40, 36] mm、vol=21473.781 mm³、warnings=空。
另实测过两处 `bevel` 边界：`bevel(all, 0.8, segs=2)` 在底板-立墙交界处回退为 1 段倒角并给出 clamp 警告；`bevel(vertical, 0.8, segs=2)` 直接报 `bevel: width=0.8 folds faces through each other …`（exit 1）。因此模板默认不加倒角，倒角参数应单独试配（证据 `evidence/raw/bracket_bevel_probe.txt`）。已实测的带倒角模板见 `models/flanged_bush.sculta`（`bevel(top_rim, 0.8, segs=2)` 成功）。

## 4. 验证门禁（Agent 每次必须执行）

### 4.1 第一道：Sculta 自检（零额外工具）

来自 `eval --strict --json` observation（字段见 `evidence/raw/eval_*.json`）：

| 检查 | 通过条件 |
|---|---|
| 进程退出码 | `0` |
| `ok` / `boolean_approximate` | `ok == true`；`boolean_approximate == false`（若为 true，评估是否可接受并记录） |
| 每个命名部件 | `watertight == true`, `non_manifold_edges == 0`, `boundary_edges == 0`, `consistent_winding == true`, `degenerate_faces == 0`, `nan_verts == 0`, `components == 1` |
| 体积/尺寸 | `volume > 0`，`size`/`bbox_min/max` 与任务规格在容差内 |
| 拓扑特征 | `genus` 与孔数/通孔设计一致（如 5 孔板 genus=5） |
| 查询 | `section(part, z)` 的 loops/area 与规格一致；装配 `clearance(a,b)` 满足间隙/接触约定 |
| lint | `--critique` 或 MCP `inspect(lint:true)` 返回 `clean: true` / `OK lint: 0 findings`（注意 lint 不能替代几何尺寸检查） |

### 4.2 第二道：导出容器解析（本仓库 `scripts/verify_exports.mjs`）

- GLB：magic `glTF`、version 2、JSON chunk 可解析、节点名/三角数/材质/包围盒与 observation 一致；
- STL：binary 结构完整、三角数一致、退化三角 0；
- STEP：`ISO-10303-21` 头、AP214 schema、`MANIFOLD_SOLID_BREP≥1`、面数合理（大件抽样即可）；
- OBJ / 3MF / PNG / SVG：非空、结构头/计数正确；
- 所有必需文件存在且字节数 > 0。

### 4.3 第三道：下游导入（Agent 交付前必须）

1. **Blender 无头导入**（`scripts/verify_blender_glb.py`）：
   - 对象数量/名称与 `--scene` 预期一致；材质名正确；
   - 尺寸按“GLB 以米计”核对（`units("mm")` 的 40 mm → 0.04）；
   - bmesh 原始导入后先 `remove_doubles`，再要求 `non_manifold_edges == 0` 且 `boundary_edges == 0`；
   - 体积与 Sculta 报告换算后一致（容差 1e-4 相对量级）。
2. **three.js 解析**（`scripts/verify_three_glb.mjs`，Node GLTFLoader）：
   - `ok: true`，网格名、三角数、Y-up 尺寸、材质因子符合；
   - 若交付目标是场景动画，明确记录 `animations: 0` 并转入 Blender 侧制作（Sculta 不产动画）。
3. **STEP 独立验证（当前缺失，必须标注）**：在未做 OCCT/FreeCAD 回读前，不得在报告中把 STEP 写成“已验证可被 CAD 正确打开”。

## 5. 错误处理与修复手册

| 现象 / 错误 | 原因 | 修复 |
|---|---|---|
| `exit 3` / `invariant violation … empty result` | 布尔切空、刀具未覆盖、剩余壁厚过薄、共面 | 检查刀具尺寸/位置；加高加宽刀具；用 `--no-strict` 仅做诊断（禁止交付）；拆分步骤定位 |
| `WT=OPEN` / `NM>0` / `B>0` | 几何开口、未闭合轮廓、退化/重叠面 | 检查 `loft`/`extrude2d`/`revolve` 轮廓闭合；简化布尔；必要时 `remesh` 修复后再查；不要直接导出 |
| `SCULTA_BOOLEAN_APPROXIMATE` / `boolean_approximate=true` | 布尔工具发生顶点移动（近共面/相切等） | 调整刀具位置/尺寸避开相切；加高刀具；拆分布尔；记录警告，不忽视 |
| `bevel: width … folds faces through each other`（exit 1）或 `multi-segment fillet pinched … clamped` 警告 | 倒角宽度过大/边缘间距不足/多段倒角在紧邻交界处被夹挤 | 减小 `w` 或 `segs`、换选择器（如 `top_rim`）、先倒角后加细节；本阶段实测 L 形支架 `bevel(vertical, 0.8)` 折叠失败、`bevel(all, 0.8, segs=2)` 回退警告，模板默认不加倒角（`evidence/raw/bracket_bevel_probe.txt`） |
| 警告 `scene has N objects, but exported/rendered only the last part` | 多部件未加 `--scene` / MCP 未设 `scene:true` | 加 `--scene` / `scene:true`；辅助体统一 `_` 前缀 |
| `scene.parts` 出现多余对象 | 中间变量未用 `_` 前缀 | 改名 `_xxx` 或 `del("name")` |
| `unknown subcommand 'inspect'` | 使用 npm/WASM CLI | 改用 native CLI，或用 `eval --json` / MCP `inspect` / 自写容器检查 |
| 下游单位差 1000 倍 | `units("mm")` 后 GLB 以米导出；STL/OBJ 保持模型数值 | 交付说明写明单位；下游按米读取 GLB；对 STL/OBJ 显式设置导入缩放 |
| Blender 报大量边界边/非流形 | glTF 法线拆分顶点 | `bmesh.ops.remove_doubles(dist=1e-6)` 后再判水密 |
| 材质名在 Blender 变 `steel.001` | 同名 `mat("steel", …)` 多定义且参数不同 | 每个颜色/参数组合用唯一名称；`def` 生成 `"book_" + n` 风格 |
| `load()` 被拒 `outside the allowed --root folder(s)` | MCP 文件访问被 root 限制 | 将输入放入 `--root` 内或为任务增加单独、最小的 root（需用户批准） |
| `export` 被拒越界 | 同上 | 输出只能写 root 内；不要把路径设为绝对外部路径 |

### 修复循环建议

- 每次只改一个变量（尺寸/位置/顺序），保持参数可回退；
- 单次任务最多允许 N 轮修复（benchmark 建议按题目记录轮数，不人为放宽）；
- 失败尝试的脚本/日志/JSON 必须保留（本阶段保留了 `flanged_bush_v1_warn` 与 `negative_empty_cut` 作为范例）；
- MCP 会话可先 `tx checkpoint` 再做高风险探索，失败即 `tx rollback`。

## 6. 交给下游工作流

### 6.1 Blender 4.5.10 承接（材质、装配细化、绑定、动画、渲染）

1. 导入 GLB：`bpy.ops.import_scene.gltf(filepath="part.glb")`；记录对象数/名称/尺寸/材质。
2. 若需严格拓扑检查：进入编辑/ bmesh，先按距离合并 1e-6，再检查非流形/边界边。
3. 单位：Sculta `units("mm")` → Blender 尺寸为米；需要以 mm 为设计基准时，把导入对象缩放设置为 1000 并应用，或在文档中明确 1 BU = 1 m。
4. 多部件：Sculta 侧保持 `--scene` 并给稳定名称；Blender 侧可继续添加 Armature、关键帧、灯光、相机、Cycles/EEVEE 材质节点。Sculta 不输出骨骼/动画/灯光/相机。
5. 若要回到 Sculta：可导出 GLB 后由 `load()` 导入（本阶段未实测成功路径，见 SCULTA-GAP-017），需单独验证。

### 6.2 three.js r160 承接（网页/动效/视频）

1. 在 Node 侧先用 `scripts/verify_three_glb.mjs` 做解析门禁（无需浏览器）：检查网格名、Y-up 尺寸、三角数、材质。
2. 浏览器中 `GLTFLoader.load("part.glb")`：确认场景单位按米、Y-up；相机/灯光需在 three.js 或 Blender 中另建。
3. 若需要 K-pop 动效/粒子人形等动画，Sculta 仅能提供静态几何或部件，动画必须在 Blender/three.js 完成。
4. 性能注意：带孔/齿轮类三角数在本阶段 12～1794 之间；复杂模型应检查导出三角数并用 `decimate()` 降低 LOD（文档能力，未在正式模型上验证）。

### 6.3 与现有知识库目录的边界

- 本支线所有成果只在 `tools/ScultaFoundation01/`；**不写入** `experiments/TerrainFoundation*`、`experiments/ArchitectureFoundation*`、`experiments/BridgeFoundation*`，不启用 Stage33，不修改 main。
- 若未来 TASK-SCULTA-02 通过：建议新建独立 `tools/ScultaBenchmark02/` 或任务书指定目录，不并入 Stage32/33。