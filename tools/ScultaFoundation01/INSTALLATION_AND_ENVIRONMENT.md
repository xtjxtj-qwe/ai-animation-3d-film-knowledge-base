# 安装与环境验证（INSTALLATION_AND_ENVIRONMENT）

- 核验日期：2026-12-17（Asia/Shanghai）
- 主机环境：本地 Windows 10 家庭版 x64（非云主机）
- 测试版本：`sculta-3d@0.4.7`（npm / WASM，精确固定）
- 安装位置：`tools/ScultaFoundation01/.sculta-env/`（仓库内隔离目录，`.gitignore` 忽略，不全局安装、不修改任何 Agent 的 MCP 配置）

## 1. 环境实际检测结果

以下均为本阶段重新检测，不沿用历史报告。

| 项目 | 检测命令 | 实际结果 |
|---|---|---|
| 操作系统 | `Get-CimInstance Win32_OperatingSystem` | Microsoft Windows 10 家庭版，版本 10.0.19045，架构 AMD64 |
| 进程架构 | `$env:PROCESSOR_ARCHITECTURE` / `node -p "process.platform + ' ' + process.arch"` | `AMD64` / `win32 x64` |
| PowerShell | 宿主环境 | 7.6.4 |
| Node.js | `node --version` | `v22.23.2` |
| npm | `npm --version` | `10.9.8` |
| npm registry | `npm config get registry` | `https://registry.npmmirror.com/` |
| Rust / Cargo | `Get-Command rustc/cargo/rustup` | **均未安装（MISSING）**，因此无法本地源码编译 |
| Blender | `& 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe' --version` | **Blender 4.5.10 LTS**，build 2026-05-19（build commit 2026-05-18） |
| Three.js | 检测 | 全局/仓库无现成依赖；本阶段在 `.sculta-env` 本地安装 `three@0.160.0`（revision 160）用于验证 |
| 磁盘空闲（检测时） | `Get-PSDrive -PSProvider FileSystem` | C: 2 GB、D: 6.7 GB、E: 39.1 GB、F: 21.3 GB、G: 15 GB；项目位于 G 盘 |
| Git 全局身份 | `git config user.name/email` | `WorkBuddy Agent <172188245+xtjxtj-qwe@users.noreply.github.com>` |

> 说明：C 盘空闲较小；本阶段所有安装与产物均放在项目 G 盘 `tools/ScultaFoundation01/` 下。`node_modules/` 与 `.sculta-env/` 不入库，仅提交 `package.json`（若需要复现）与验证证据。

## 2. Sculta 运行时要求（文档核验）

| 项目 | 要求 / 事实 | 来源 |
|---|---|---|
| npm 包名与版本 | `sculta-3d`，`latest = 0.4.7`；版本列表 `0.0.0-stage`, `0.4.6`, `0.4.7` | `npm view sculta-3d --json`；https://www.npmjs.com/package/sculta-3d |
| Node.js | `engines.node >= 18.0.0`；包为 ESM（`type: module`） | 本地 `node_modules/sculta-3d/package.json` |
| 运行时依赖 | npm `dependencies` 为空（零运行依赖） | 本地 `package.json` |
| Rust / Cargo | 仅源码编译原生二进制时需要；workspace `edition = "2021"`，`rust-version = "1.82"` | GitHub tag v0.4.7 `Cargo.toml` |
| 平台支持 | npm/WASM：Windows、macOS、Linux（Node 18+）；native 资产：Linux x64/aarch64 musl、macOS aarch64/x86_64、Windows x86_64；**无 Windows ARM64 原生资产** | GitHub Release v0.4.7 资产列表；https://sculta3d.com/download/ |
| GPU | 核心建模与 CPU 预览不需要独立 GPU | 官网下载页 / README |
| 许可证 | `GPL-3.0-or-later` | npm 元数据 + 包内 LICENSE + Cargo.toml |

## 3. 本阶段安装步骤（项目本地隔离）

在仓库根目录执行（全新环境复现）：

```powershell
# 1) 创建研究目录与隔离环境目录
New-Item -ItemType Directory -Force -Path `
  tools/ScultaFoundation01/evidence/raw, tools/ScultaFoundation01/models, `
  tools/ScultaFoundation01/scripts, tools/ScultaFoundation01/logs, `
  tools/ScultaFoundation01/validation, tools/ScultaFoundation01/.sculta-env | Out-Null
Set-Content tools/ScultaFoundation01/.sculta-env/.gitignore -Value '*' -Encoding utf8
Set-Content tools/ScultaFoundation01/.sculta-env/package.json -Value '{"name":"sculta-foundation01-env","private":true,"type":"module"}' -Encoding utf8

# 2) 精确版本安装（不要用 latest）
Push-Location tools/ScultaFoundation01/.sculta-env
npm install --no-fund --no-audit sculta-3d@0.4.7 three@0.160.0
Pop-Location

# 3) 验证 CLI
node tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs --version
# 输出：sculta 0.4.7
```

> 官方推荐的零安装命令为 `npx -y sculta-3d@0.4.7 --help`；生产/自动化前必须固定版本号（如 `@0.4.7`），不要使用无版本约束的 `-y sculta-3d`。本阶段为可重复测试使用本地 `node_modules` 入口，避免 npx 缓存漂移。

### 3.1 安装后的包体检

| 指标 | 实测值 |
|---|---|
| `sculta --version` | `sculta 0.4.7` |
| `sculta --help` 首行 | `sculta 0.4.7 (WASM) — pure-Rust headless 3D polyhedral modeling engine for AI agents` |
| 包内文件数 | 36（npm 元数据） |
| npm 包 packed / unpacked | 827,314 B / 2,037,741 B |
| `wasm/sculta.wasm` raw / gzip | 1,702,671 B / 705,365 B |
| 包内 LICENSE | GNU GENERAL PUBLIC LICENSE Version 3, 29 June 2007（35,149 B） |

## 4. CLI 最小验证结果

统一入口：`$cli = "tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs"`，命令形式 `node $cli …`。

### 4.1 版本 / 帮助 / 规格

| 命令 | 退出码 | 结果 |
|---|---|---|
| `node $cli --version` | 0 | `sculta 0.4.7` |
| `node $cli --help` | 0 | 列出 `eval / lint / render / draw / spec / mcp / version / help` 与选项、退出码 0/1/2/3；**没有 `inspect`** |
| `node $cli spec` | 0 | 13 行核心规格（保存于 `evidence/raw/spec_core.txt`） |
| `node $cli spec --topic deform/curves/uv/remesh/scene` | 0 | 各主题规格（`evidence/raw/spec_*.txt`） |
| `node $cli spec --gbnf` | 0 | 48 行 GBNF 语法（`evidence/raw/spec_pipe.gbnf`） |
| `node $cli inspect models/holed_plate.glb` | **2** | `ERR: unknown subcommand 'inspect'`（npm/WASM CLI 不支持，文档标注 native-only） |
| `node $cli help mcp` | 0 | `USAGE: sculta mcp [--root DIR]... [--log FILE]` |

### 4.2 三个正向建模与导出验证

| 模型文件 | 内容 | 严格模式结果 | 输出文件（字节） |
|---|---|---|---|
| `models/cube.sculta` | `box(2,2,2)`（默认单位 m） | exit 0，`ok=true`，24.87 ms；V=8 E=12 F=6 tris=12，WT=ok，NM=0，B=0，genus=0，volume=8，bbox [-1,-1,-1]..[1,1,1]，size [2,2,2] | `cube.glb` 1,448；`cube.stl` 684；`cube.step` 6,726；`cube.png` 14,300；`cube.svg` 6,535；`cube.blend` 377,720（bridge） |
| `models/holed_plate.sculta` | `units("mm")`；40×40×10 板；1×Ø10 中心孔 + 4×Ø6 孔（坐标 ±13） | exit 0，`ok=true`，97.30 ms；V=328 F=672 tris=672，WT=ok，NM=0，B=0，genus=5，volume=14095.918 mm³，bbox [-20,-20,-5]..[20,20,5]，size [40,40,10]；`section(plate,0)` loops=6 area=1409.5918；`--critique` lint clean | `holed_plate.glb` 20,804；`holed_plate.stl` 33,684；`holed_plate.step` 14,146；`holed_plate.obj` 19,258；`holed_plate.3mf` 42,801；`holed_plate.png` 22,129；`holed_plate.svg` 78,925 |
| `models/flanged_bush.sculta`（v2） | `units("mm")`；法兰 Ø40×6 + 凸台 Ø28×24 与法兰搭接，中心通孔 Ø16，顶缘倒角 0.8；辅助体 `_flange`/`_body` | exit 0，`ok=true`，193.17 ms；V=384 F=668 tris=764，WT=ok，NM=0，B=0，genus=0，volume≈18829.052 mm³，size [40,40,30]；lint clean | `flanged_bush.glb` 21,992；`flanged_bush.stl` 38,284；`flanged_bush.step` 119,767；`flanged_bush.png` 38,363；`flanged_bush.svg` 90,116 |

**负向验证（strict 失败行为）**：`models/negative_empty_cut.sculta` 内容为 `a = box(1, 1, 1) | cut(box(1, 1, 1))`。

```text
exit=3
ERR: line 3: invariant violation on 'a': empty result: no geometry is left (… ) (auto-rolled back)
stray_file_exists=False
```

即：strict 模式下失败不产生输出文件（`evidence/raw/negative_empty_cut.txt`）。

**已观察到的边界行为（保留证据）**：初版 `flanged_bush` 使用未加 `_` 前缀的 `flange`/`body` 中间体，且未加 `--scene`，CLI 警告 `scene has 3 objects, but exported/rendered only the last part because --scene was not set`，JSON 中列出 3 个 parts 而只导出最后修改的 `bush`。保留原始 `models/flanged_bush_v1_warn.glb` 与 `evidence/raw/eval_flanged_bush_v1_warn.json`；v2 改用 `_` 局部网格 + `--scene` 后仅 1 个 part、无警告。该行为已写入 Skill Draft 的常见错误清单。

### 4.3 规格说明（来自本地 `sculta spec`）

- 默认坐标 Z-up，默认单位 m（`1.0`=1 米）；`units("mm")` 或 `--unit mm` 切换模型单位；GLB 导出自动转 Y-up 并按米缩放。
- 赋值 `name = expr | op | op`；多行 `|`；`_` 前缀网格变量为脚本局部，不进入 `scene.parts` / `--scene` 导出；`del("name")` 删除已命名部件。
- 支持标量、`def` 宏、列表推导、`range`、数学函数、字符串拼接、`at=[...]` 批量放置、`add/cut` 批量布尔。
- 查询：`clearance(a, b)`、`section(part, z)`、`features(part)`；单位换算支持 `m|cm|mm|um|in|ft`。
- 核心操作：`add/cut/intersect`、`mirror/array/radial`、`bevel/shell/subsurf/extrude/inset`、`move/rot/scale/align/on/align_z0`、`mat/color`、`smooth/flat`；高级主题：`deform`（solidify/bend/twist/taper/curve/lattice）、`curves`（bezier/nurbs/extrude2d holes/sweep）、`uv`（unwrap/tangents/vcolor/decimate）、`remesh`（remesh/bisect/load）、`scene`（group/inst/pivot/decal_anchor）。

## 5. 导出格式实际支持情况（本地实测）

| 格式 | 本地验证结果 | 备注 / 限制 |
|---|---|---|
| GLB | 3 个模型均生成 glTF 2.0；`asset.generator = sculta-core 0.4.7`；各 1 node；Blender 4.5.10 与 three.js r160 均成功读取 | `units("mm")` 时 GLB 按米缩放（40 mm→0.04）；Z-up→Y-up；材质以 PBR 因子保存 |
| STL | 3 个模型均为 binary STL；三角数 12 / 672 / 764；退化三角 0 | 无单位、无材质；`units("mm")` 时数值保持模型单位（bbox ±20 等） |
| STEP | 3 个模型均有 `ISO-10303-21` 文件头，`FILE_SCHEMA` 为 `AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }`；`MANIFOLD_SOLID_BREP=1`；`ADVANCED_FACE` 分别 6 / 11 / 103 | **未用 OCCT / FreeCAD 独立回读验证**；见 SCULTA-GAP-005 |
| OBJ | `holed_plate.obj` 19,258 B；`v=328`、`f=672`、无 `o` 分组（单部件） | 未测多部件 `o <name>`；未在 Blender/DCC 回读 |
| 3MF | `holed_plate.3mf` 42,801 B；zip 含 `[Content_Types].xml`、`_rels/.rels`、`3D/3dmodel.model`；`<vertex>`=328、`<triangle>`=672、`unit="millimeter"` | 未用切片器验证可打印性 |
| PNG | 3 个模型均 512×512 四视图预览（14,300 / 22,129 / 38,363 B）；已用视觉查看确认带孔板 5 孔与法兰套筒外形正确 | CPU 预览渲染，不是电影级渲染 |
| SVG | 3 个模型均生成 `<svg` 三视图尺寸图（6,535 / 78,925 / 90,116 B） | 未做尺寸标注语义校验 |
| BLEND（可选 bridge） | 设置 `BLENDER_BIN` 后 `cube.sculta` 导出 `cube.blend` 377,720 B；Blender 无头重开得到 1 个 MESH `cube`，尺寸 [2,2,2] | 仅单部件探针；多部件/材质/层级见 SCULTA-GAP-011/018 |

## 6. 下游导入验证

### 6.1 Blender 4.5.10 LTS 导入 GLB

脚本：`scripts/verify_blender_glb.py`；原始结果：`evidence/raw/blender_glb_import.json`；日志：`logs/blender_glb_import.log`。
方法：`bpy.ops.import_scene.gltf` 后读取对象名、包围盒/尺寸、顶点/面/三角数、材质；原始 bmesh 统计边界边后，再用 `bmesh.ops.remove_doubles(dist=1e-6)` 合并法线/UV 拆分顶点后复查拓扑。

| GLB | Blender 对象数/名称 | 尺寸 (Blender X,Y,Z；单位 m) | 材质 | 原始导入 boundary / NM 边 | 合并 1e-6 后 boundary / NM 边 | 合并后体积 (m³) |
|---|---|---|---|---|---|---|
| `cube.glb` | 1 / `cube` | 2 × 2 × 2 | 无 | 24 / 24 | 0 / 0 | 8 |
| `holed_plate.glb` | 1 / `plate` | **0.04 × 0.04 × 0.01** | 无 | 664 / 664 | 0 / 0 | 1.4096e-5 |
| `flanged_bush.glb` | 1 / `bush` | **0.04 × 0.04 × 0.03** | `steel` | 576 / 576 | 0 / 0 | 1.8829e-5 |

**解读**：

1. 尺寸正确但单位是米：Sculta 中 `units("mm")` 的 40 mm 在 Blender 中为 0.04 Blender 单位（Blender 默认 1 BU = 1 m）。若下游希望 40，需要在 Blender 显式缩放/换算，不能假设数字仍是 40。
2. glTF 为每个法线/UV 面角写独立顶点，Blender 导入后 `bmesh` 原始边全部表现为边界边；**这不是几何破洞**，按距离焊接后为 0 非流形/0 边界边，体积与 Sculta 报告一致。自动拓扑断言必须包含“焊接”步骤（SCULTA-RISK-04）。
3. MCP 导出的 `mcp_workspace/mcp_plate.glb`、`mcp_export.glb` 同样通过 Blender 导入（`evidence/raw/blender_mcp_import.json`：对象 `plate`，尺寸 0.04×0.04×0.008，材质 `steel`，合并后 0 非流形/0 边界）。

### 6.2 three.js r160 导入 GLB（Node 端解析）

脚本：`scripts/verify_three_glb.mjs`；原始结果：`evidence/raw/three_glb_import.json`。
方法：在 Node v22.23.2 中用 `three@0.160.0` 的 `GLTFLoader.parse()` 直接解析 ArrayBuffer（无 DOM/WebGL 渲染），读取场景子节点、网格名、三角数、`Box3` 尺寸、材质与动画/相机数量。

| GLB | 解析 | 网格数 / 名称 | 三角数 | three.js 尺寸 (X,Y,Z；m；Y-up) | 材质 |
|---|---|---|---|---|---|
| `cube.glb` | ok | 1 / `cube` | 12 | 2 × 2 × 2 | 默认 `MeshStandardMaterial`（白） |
| `holed_plate.glb` | ok | 1 / `plate` | 672 | 0.04 × 0.01 × 0.04 | 默认 `MeshStandardMaterial`（白） |
| `flanged_bush.glb` | ok | 1 / `bush` | 764 | 0.04 × 0.03 × 0.04 | `steel`：color `#8cadd9`、metalness 0.9、roughness 0.25 |

**解读**：three.js 读取到 Y-up（高度在 Y 轴，0.03 对应 30 mm）；材质参数与 Sculta 脚本一致；`animations=0`、`cameras=0`。本验证只覆盖 GLTFLoader 解析与几何/材质读取，**未验证浏览器 WebGL 渲染画面、灯光、后处理与性能**（SCULTA-GAP-014）。

## 7. MCP 验证

### 7.1 官方配置方式（核验）

官方文档（tag v0.4.7 `docs/how-to/connect-ai-agents.md`、`docs/agent-setup.md`、README）给出的 stdio 配置：

```json
{
  "mcpServers": {
    "sculta": {
      "command": "npx",
      "args": ["-y", "-p", "sculta-3d@0.4.7", "sculta-mcp", "--root", "/absolute/path/to/allowed/workdir"]
    }
  }
}
```

- npm/WASM 入口：`npx -y -p sculta-3d@0.4.7 sculta-mcp`，或本地 `node …/bin/sculta-mcp.mjs`；也可以 `sculta mcp`。
- native 入口：`sculta-mcp` 独立二进制。
- `--root DIR` 可重复（或 `SCULTA_MCP_ROOT`），限制 `eval.out`、`export.path/paths`、`load()`/`import()` 文件访问。**未加 `--root` 时文件访问不受限**（官方文档明示）。
- 协议：stdio 换行分隔 JSON-RPC 2.0；`protocolVersion: "2024-11-05"`；方法 `initialize`、`ping`、`tools/list`、`tools/call`。
- 工具：`eval`（code, strict, out[], part, scene, size, view）、`inspect`（topic, part, lint）、`tx`（action: checkpoint/rollback/undo/reset, tag）、`export`（path/paths, part, scene, size, view）。

### 7.2 本阶段实际运行配置与结果

本阶段**未修改任何 Agent 的 MCP 配置**，只通过脚本直接向 stdio 服务发 JSON-RPC 做隔离探测：

```powershell
node tools/ScultaFoundation01/scripts/mcp_probe.mjs <out_dir>
# 内部等价于：spawn node …/sculta-3d/bin/sculta-mcp.mjs --root tools/ScultaFoundation01/mcp_workspace
```

脚本：`scripts/mcp_probe.mjs`；完整会话记录：`evidence/raw/mcp_session.jsonl`；摘要：`evidence/raw/mcp_probe_summary.json`；工具列表：`evidence/raw/mcp_tools_list.json`。

| 探测步骤 | 结果 |
|---|---|
| `initialize` → `notifications/initialized` → `tools/list` | 成功；返回且仅返回 4 个工具：`eval`、`inspect`、`tx`、`export`；`tools/list` 结果 JSON 5,300 B |
| `eval`（strict=true，代码：40×40×8 mm 板 + Ø12 中心孔 + 4×Ø6.4 孔，at=±13；`out:["mcp_plate.glb","mcp_plate.png"]`，view=iso，size=512） | `isError=false`；`OK [116.09ms] parts=1 unit=mm`；plate V=328 F=672 WT=ok NM=0 B=0 g=5 vol=10878.189 bbox [-20,-20,-4]..[20,20,4]；输出 `mcp_plate.glb` 21,012 B、`mcp_plate.png` 25,078 B |
| `inspect({part:"plate", lint:true})` | `isError=false` → `OK lint: 0 findings` |
| `inspect({topic:"deform"})` | `isError=false` → 返回 Deform & Solidify 主题规格 |
| `inspect({part:"plate"})`（rollback 后） | 返回 plate invariants + `features(plate)`（size [40,40,8]、sym=XYZ、wall_min=3.839、wall_p01=3.839、wall_med=8、unit=mm）与同步状态 `sync: rev=r2 render=r1(stale) export=r1(stale)` |
| `tx(checkpoint, tag="base")` | `OK checkpoint 'base' saved (parts=1, rev=r1)` |
| `eval` 故意把板整个切掉：`plate \| cut(cyl(50,40))` | `isError=true`：`ERR: line 1: invariant violation on 'plate': empty result … (auto-rolled back)`，几何/标量保持原状 |
| `tx(rollback, tag="base")` | `OK rolled back to 'base'`；随即 `inspect` 仍为 V=328 F=672 WT=ok NM=0 B=0 g=5 vol=10878.189，证明事务回滚可用 |
| `export` 到 root 内：`mcp_export.glb`、`mcp_export.step`、`mcp_view.png` | 全部成功：GLB 21,248 B（multi-node scene, parts=1）、STEP 14,530 B、PNG 25,078 B |
| `export` 越界：`../escape_probe.glb` | `isError=true`：`ERR: output path '../escape_probe.glb' is outside the allowed --root folder(s): …\mcp_workspace`；未创建任何文件 |
| `export` 越界：`C:/Windows/Temp/sculta_escape_probe.glb` | 同上被拒绝；未创建任何文件 |
| `eval` 中 `load("../../models/cube.glb")` | `isError=true`：`ERR: load() path '../../models/cube.glb' is outside the allowed --root folder(s): …\mcp_workspace` |

### 7.3 MCP 产物二次验证

| 产物 | 验证 |
|---|---|
| `mcp_workspace/mcp_plate.glb`、`mcp_export.glb` | 容器解析：glTF 2.0，1 node，三角 672；Blender 4.5.10 导入对象 `plate`，尺寸 0.04×0.04×0.008 m，材质 `steel`，焊接后 0 NM/0 B；`evidence/raw/blender_mcp_import.json` |
| `mcp_workspace/mcp_export.step` | `evidence/raw/mcp_export_verification.json`：1 solid / 11 faces（与 holed_plate.step 同结构） |
| `mcp_workspace/mcp_plate.png`、`mcp_view.png` | 512×512 PNG 签名正确、非空（25,078 B） |

**MCP 结论**：npm/WASM MCP 在 `--root` 限定下完成了一次完整“建模 → 检查 → 事务回滚 → 导出（GLB/STEP/PNG）”Agent 级最小闭环；越界写与越界 `load()` 被拒绝。未接入真实 Agent 客户端配置（按任务要求不修改其他 Agent MCP 配置）。

## 8. 环境 / 安装阻塞与未完成项

1. **无 Rust/Cargo**：不能源码编译或运行 `cargo build --release`；原生二进制与 `sculta inspect <mesh>` 未实测（SCULTA-GAP-001/002）。
2. **npm CLI 缺 `inspect` 子命令**：退出码 2；需要检查已落盘网格时，本阶段用自写 `verify_exports.mjs` + Blender/three.js 脚本替代。
3. **Windows 10 x64 单平台**：Linux/macOS/Windows ARM64 未实测（SCULTA-GAP-010）。
4. **STEP 无独立 CAD 回读**：仅文本/实体计数（SCULTA-GAP-005）。
5. **未做正式 `.blend` 多部件 / 材质往返**：仅 cube 探针成功（SCULTA-GAP-011）。