# Sculta 0.4.7 API / 语法 / CLI / MCP 参考

- 版本：`sculta-3d@0.4.7`
- 来源优先级：① 包内源码与类型定义（`bin/`、`lib/`、`grammar/`）② 0.4.7 官方参考文档（`docs/reference/`）③ 本地 CLI 只读命令实测
- 所有条目均标注来源文件；**未确认的 API 不列入**。
- 路径基准：`tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`（下称 `PKG`）

## 1. 版本确认

| 项 | 值 | 来源 |
|---|---|---|
| npm `package.json` version | `0.4.7` | `PKG/package.json` |
| CLI `--version` 实测 | `sculta 0.4.7` | LIVE `node PKG/bin/sculta.mjs --version` |
| help 首行 | `sculta 0.4.7 (WASM)` | LIVE `--help` |
| 官方发布 | v0.4.7，tag commit `72f85d57…` | FOUND Foundation01 SCULTA_OVERVIEW §2 |
| npm latest | `0.4.7`（versions: 0.0.0-stage, 0.4.6, 0.4.7） | FOUND 同上 |
| 许可证 | GPL-3.0-or-later | `PKG/package.json`、`PKG/LICENSE` |

### 1.1 软件包来源与远程可复核（FIX-01 补充）

| 项 | 值 | 来源 |
|---|---|---|
| npm 包名及版本 | `sculta-3d@0.4.7` | npm registry 元数据 `https://registry.npmjs.org/sculta-3d/0.4.7`（2026-12-18 只读查询）|
| npm 官方 tarball URL | `https://registry.npmjs.org/sculta-3d/-/sculta-3d-0.4.7.tgz` | npm `dist.tarball` |
| `dist.integrity` | `sha512-oeWFnEh7Hopje/6h5GTnkAQCjExSiFHFs/9YKz3mlsMg93T00QEtr/w9lucLIJvlmY+zWeDGt5iK+vtElJ0lOg==` | npm `dist.integrity`；与本地 `.sculta-env/package-lock.json` 逐字符一致 |
| 原始 tarball SHA256 | **UNVERIFIED**（本地无 tarball，本任务不重新下载/安装）| — |
| GitHub tag `v0.4.7` commit | `72f85d57e766fcaab7cf7d23e638c77cd653566a` | GitHub API `repos/wrong-nebula/sculta/git/ref/tags/v0.4.7`（`object.type=commit`，2026-12-18 只读查询）；与 Foundation01 §2 记录一致 |
| 官方仓库 / tag URL | `https://github.com/wrong-nebula/sculta`；`https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7` | `PKG/package.json` `repository`；GitHub Release |
| 本地 package.json 关键字段 | `version=0.4.7`、`license=GPL-3.0-or-later`、`bin`（sculta/sculta-3d → `bin/sculta.mjs`；sculta-mcp/sculta-3d-mcp → `bin/sculta-mcp.mjs`）、`exports` 多入口、`repository=git+https://github.com/wrong-nebula/sculta.git` | SRC `PKG/package.json` |

> 本地 `PKG` 位于 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`，不入 Git 跟踪；第三方可用 npm 官方 tarball + `dist.integrity` 或 GitHub tag `v0.4.7` commit 独立复核 0.4.7 源码。

## 2. CLI（`PKG/bin/sculta.mjs`，Native 与 WASM 共用同一语言/内核）

来源：`PKG/docs/reference/cli.md` + LIVE `sculta --help`

| 子命令 | 用法 | Native | WASM |
|---|---|---|---|
| `eval` | `eval [flags] [file\|-]` 执行脚本、打印 observation、可选导出 | Yes | Yes |
| `lint` | 评估脚本 + Layer A 工艺检查 + 装配接触图 | Yes | Yes |
| `render` | `--out preview.png` 必填，软件 PNG 预览 | Yes | Yes |
| `draw` | `--out blueprint.svg` 必填，3 视图工程图 | Yes | Yes |
| `inspect` | 检查网格文件不变量与特征 | Yes | **No**（WASM 报 `unknown subcommand 'inspect'`，GAP-002）|
| `spec` | `spec [--dialect pipe\|compact] [--topic NAME] [--gbnf]` | Yes | Yes |
| `mcp` | 启动 stdio JSON-RPC 2.0 MCP 服务器 | 独立二进制 `sculta-mcp` | Yes（`sculta mcp`）|
| `version`/`--version`/`-V` | 版本号 | Yes | Yes |
| `help`/`--help`/`-h` | 帮助 | Yes | Yes |

### eval 主要参数

| Flag | 默认 | 说明 |
|---|---|---|
| `--dialect/-d pipe\|compact` | `pipe` | 选择 Sculta-Pipe 或 Sculta-DSL |
| `--unit/-u m\|cm\|mm\|um\|in\|ft` | `m` | 求值前设置场景单位 |
| `--strict` / `--no-strict` | 开 | 严格不变量拒绝（WT/NM/有限顶点/非退化体积）|
| `--critique` | 关 | 追加工艺 lint + 装配接触诊断 |
| `--json` | 关 | 输出完整 Observation JSON |
| `--pivot origin\|center\|base` | `origin` | glTF 节点原点默认 |
| `--smooth DEG` | `35` | 自动平滑角（`0`=flat）|
| `--scene` | 关 | 导出/渲染/绘制所有命名部件；否则仅最后修改件 |
| `--out/-o FILE` | — | 导出 `.glb/.obj/.stl/.3mf/.step/.blend` |
| `--render PNG` / `--draw SVG` | — | PNG 预览 / SVG 蓝图 |
| `--view quad\|front\|back\|right\|left\|top\|iso` | `quad` | 预览视角 |
| `--size PX` | `512` | PNG 边长 |
| `[file\|-]` | stdin | 脚本文档；`--` 后跟以 `-` 开头的文件名 |

### 退出码

`0` 成功；`1` 脚本/导出/IO 错误；`2` 非法 CLI 参数/未知子命令；`3` strict 不变量失败（自动回滚，不写输出）。

### render 显式相机（Native）

`sculta render --camera frame.json --out preview.png scene.sculta`；frame.json 含 `eye/target/up/width/height` 与 `ortho_height` 或 `fov_y_degrees`（二选一），每边 1–2048 px。属渲染视角，非场景相机对象。

## 3. Sculta-Pipe 语言（`PKG/grammar/sculta_pipe.gbnf` + `docs/reference/language-and-formats.md`）

### 3.1 语法骨架（GBNF）

- `stmt ::= def-stmt | ident "=" expr | expr`
- `expr ::= add-expr ("|" pipe-call)*`（管线）
- `def-stmt ::= def name(p1,p2=default) = expr`（宏）
- `list-comp ::= expr for targets in (range(...) | expr)`（列表推导）
- 注释 `#`；`//` 为整除；无 `/* */`

### 3.2 图元（Core primitives，来源 `language-and-formats.md §Core primitives`）

| 图元 | 签名 |
|---|---|
| `box` | `box(sx,sy,sz,at=,z0=)` |
| `cyl` | `cyl(r,h,segs=32,axis=z,at=,z0=)` |
| `cone` | `cone(r0,r1,h,segs=32)` |
| `sphere` | `sphere(r,segs=32,rings=)` |
| `icosphere` | `icosphere(r,subdiv=1)`（subdiv 0–5）|
| `torus` | `torus(R,r,segs=32,rings=)` |
| `pipe` | `pipe(ro,ri,h)`（segs 3–128）|
| `revolve` | `revolve([(r,z),...],segs=32)`（segs 3–128）|
| `arc_tube` | `arc_tube(center=(x,y,z),rx=,rz=,start=-90,end=90,r=0.08)` |
| `tube` | `tube([(x,y,z),...],r=0.08)` |
| `extrude2d` | `extrude2d([(x,y),...],z0,z1,holes=)` |
| `gear` | `gear(teeth,module=1.0,h=1.0,pressure_angle=20,bore=0)` |
| `loft` | `loft([(z,[(x,y),...]),...],segs=24,exact=)` |
| `thread` | `thread(r0,r1,pitch,turns)` |
| `sweep` | `sweep(profile2d,path3d,scale_end=1.0,twist=0.0,closed=false)` |
| `text3d` | `text3d("TEXT",height=0.5,depth=0.1)` |

### 3.3 算子（GBNF `pipe-op` 全集，来源 `grammar/sculta_pipe.gbnf` 第 33–40 行）

布尔：`add`/`union`、`cut`/`sub`/`diff`、`intersect`
拓扑：`bevel`、`shell`、`extrude`、`inset`、`subsurf`/`subdiv`、`solidify`、`deform`、`remesh`、`bisect`、`decimate`/`lod`
变换：`move`/`translate`、`rot`/`rotate`、`scale`、`align_z0`、`align`、`on`/`place_on`、`mirror`
阵列：`pattern_linear`/`array`、`pattern_radial`/`radial`
材质/外观：`mat`/`material`、`color`、`smooth`、`flat`、`unwrap`/`uv`、`tangents`、`vcolor`/`bake_color`、`decal_anchor`/`anchor`
场景/导出：`pivot`、`group`（另有 `inst()` 生成实例）
`at=[(x,y,z),...]` 可用于图元放置与布尔批量刀具。

### 3.4 查询与状态

`clearance(a,b)`、`section(part,z)`、`units("m|cm|mm|um|in|ft")`、`checkpoint(tag)`、`rollback(tag)`、`undo()`、`del(name)`、`features(part)`（来源 `docs/reference/language-and-formats.md §operators`、`LIVE spec --topic remesh`）。

### 3.5 表达式数学（来源 `language-and-formats.md §Expression maths`）

`+ - * / // % sqrt sin cos tan asin acos atan atan2 abs deg rad floor ceil round min max clamp pow rand len sum pi`；字符串 `"tile_" + i`；`rand(i,seed=0)` 无状态确定性。

### 3.6 语义选择器

- 边选择（bevel）：`vertical`/`horizontal`/`top_rim`/`bottom_rim`/`outer_rim`/`sharp`/`sharp:<deg>`/`boundary`/`all`
- 面选择（extrude/inset/mat）：`top`/`bottom`/`front`/`back`/`left`/`right`/`sides`/`all`

### 3.7 渐进主题（`spec --topic`，LIVE 实测与 DOC 一致）

| topic | 关键 API |
|---|---|
| `deform` | `solidify(t,offset=-1.0,open_top=false)`、`deform("bend"\|"twist"\|"taper",axis=,angle=,factor=,subdivs=)`、`deform("curve",path=,axis=)`、`deform("lattice",corners=[8 Vec3])` |
| `curves` | `bezier(points,segs=24)`、`nurbs(points,degree=3,segs=32,weights=)`、`extrude2d(...holes=)`、`sweep(...)` |
| `uv`/`normals` | `smooth(angle=35,weighted=true)`、`flat()`、`unwrap(angle=45,margin=0.01)`、`tangents(mode="mikk"\|"radial")`、`vcolor(...)`、`decimate(ratio=0.5)` |
| `remesh` | `remesh(voxel_size=0.0)`、`bisect(normal=(0,0,1),offset=0,clear_inner=false)`、`load("path.glb\|obj\|stl")`、`features(part)` |
| `scene` | `group(path,pivot=)`、`inst(proto,at=[],rot=[],scale=,group=,name=)`、`decal_anchor(...)`、GLB 自动去重 |

### 3.8 Sculta-DSL（compact，`--dialect compact`）

行式命令：`new`、`add`、`sub`、`int`、`bev`、`shl`、`ext`、`ins`、`subdiv`、`mov`、`rot`、`scl`、`z0`、`mir`、`del`、`ckpt`、`rb`、`undo`、`units`（来源 `language-and-formats.md §Dialects`；内置 EBNF 见 `spec --dialect compact`）。本矩阵未对 compact 方言逐项实测（GAP-013）。

## 4. JS/TS/Edge WASM API（`PKG/lib/index.mjs`、`PKG/lib/index.d.ts`、`docs/reference/apis.md`）

| 函数 | 签名 |
|---|---|
| `loadSculta` | `loadSculta(wasmSource?, opts?)` → `Promise<ScultaEngine>` |
| `evalPipe` | `evalPipe(code, opts?)` → `Promise<ScultaObservation>` |
| `exportMesh` | `exportMesh(code, format?, opts?)` → `Promise<Uint8Array>`；format: `glb\|step\|stp\|3mf\|stl\|obj\|svg\|png` |
| `renderPng` | `renderPng(code, size?, opts?)` → `Promise<Uint8Array>` |
| `drawSvg` | `drawSvg(code, opts?)` → `Promise<string>` |
| `getSpec` / `getSpecTopic` | `(opts?)` / `(topic, opts?)` → `Promise<string>` |

`ScultaEngine`：`spec(opts?)`、`specTopic(topic)`、`createSession()`。`ScultaSession`：`setUnit(unit)`、`eval(code,opts?)` 等（会话态）。

`ScultaObservation`：`{ ok, elapsed_ms, parts, diff, warnings, text }`。
`ScultaInvariants`：`{ verts, edges, faces, tris, watertight, non_manifold_edges, boundary_edges, euler, genus, consistent_winding, degenerate_faces, nan_verts, components, signed_volume, volume, surface_area, bbox_min, bbox_max, size, tags }`。

入口条件（`package.json exports`）：`node/default`→`lib/index.mjs`；`workerd`→`lib/workerd.mjs`；`browser/edge-light/fastly`→`lib/edge.mjs`；`sculta.wasm`→`wasm/sculta.wasm`。

## 5. MCP stdio JSON-RPC 2.0（`PKG/bin/sculta-mcp.mjs`、`docs/reference/apis.md`）

- 协议：`2024-11-05`；换行分隔 JSON-RPC；方法 `initialize`/`ping`/`tools/list`/`tools/call`。
- 服务身份：`{ name: "sculta-mcp", version: "0.4.7" }`。
- 四工具：

| 工具 | 参数 |
|---|---|
| `eval` | `{ code, strict?, out?, part?, scene?, size?, view? }` |
| `inspect` | `{ topic?: "deform"\|"curves"\|"uv"\|"normals"\|"remesh"\|"scene", part?, lint? }` |
| `tx` | `{ action: "checkpoint"\|"rollback"\|"undo"\|"reset", tag? }` |
| `export` | `{ path?, paths?, part?, scene?, size?, view? }` |

- 文件根限制：`--root DIR`（可重复）或 `SCULTA_MCP_ROOT=DIR[:DIR]`；符号链接与 `..` 解析后校验，越界整单拒绝；无 root 默认不限制。
- token 预算：README 900 / connect 721 / agent-setup <800 `o200k`（文档不一致，GAP-004；本任务不重新计量）。

## 6. HTTP API（opt-in `sculta-server` crate，非 npm 包内容）

来源：`docs/reference/apis.md §sculta-server`（0.4.7 文档声明，本环境未构建该 crate）。

- `GET /health` → `{status:"ok",version:"0.4.7",workers:N}`
- `GET /spec`（query `gbnf=1`/`dialect=compact`/`topic=`）
- `POST /v1/eval`、`POST /v1/process`（base64 资产）
- 限制：禁主机 FS、1024 语句、16 MiB body、无 chunked、worker 队列与超时
- 状态：本任务未验证运行，标为 DOC-only

## 7. 不支持 / 无证据项（不编造）

- 无独立 `fillet`、草图/几何约束求解、装配约束/运动、关键帧/骨骼/灯光/场景相机/视频导出 API。
- 未发现曲线 `offset` API（属 `UNVERIFIED`，未发现 API 不等同于明确不支持）。
- WASM CLI 无 `inspect <mesh>`（native-only）。
- STEP 导入非核心功能（需 opt-in `sculta-cad` crate，本环境不可用）。
- `.blend` 仅导出（经 Blender 桥接），不可读取。
- FBX 不直接支持。

> 所有 API 均以 0.4.7 包内文件为准；任何未在 `PKG` 源码或 0.4.7 文档出现的函数均不列入本参考。
