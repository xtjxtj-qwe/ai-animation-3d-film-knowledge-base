# Sculta 0.4.7 限制、边界与风险

- 版本：`sculta-3d@0.4.7`
- 目的：集中列出已知限制、部分支持能力、明确不支持能力、无法确认能力与运行环境约束。
- 证据来源：0.4.7 包内源码/文档（`PKG=` `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/`）、本地 CLI 只读实测、Foundation01/02 既有实测记录（下称 FOUND）。

## 1. 引擎内核限制

1. **多面体内核，非 NURBS 实体 CAD**：所有实体是水密网格；STEP 对带标记的图元/布尔用解析曲面（PLANE/CYLINDRICAL/CONICAL/SPHERICAL/TOROIDAL）导出，未标记/导入/变形网格回退为平面刻面（PKG `docs/reference/language-and-formats.md §FORMATS`）。复杂自由曲面/雕刻能力有限（FOUND SCULTA-GAP-007）。
2. **离散精度依赖 segs**：圆柱/球/圆环等以分段近似；`cyl(segs=6)` 为六边形。测量类零件需提高 segs（FOUND 建议 `segs=64`）。
3. **无自定义几何容差 API**：退化阈值 1e-12、紧凑度 1e-9、导入预算为固定值（PKG invariants/import budgets）。
4. **平台数学末位差异**：`sin/cos/atan2/pow` 来自平台数学库，native 与 WASM 末位可能不同；边界上的 `floor/round/%` 可能不同（PKG expression maths）。

## 2. 部分支持能力（PARTIAL，需组合或有限实现）

| 能力 | 限制 |
|---|---|
| 圆角 Fillet | 无独立 `fillet`；以多段 `bevel(w,segs>1)` 近似，曲率精度未验证 |
| 曲线连接 | 仅列表级拼接（列表即 union），非曲线桥接 API |
| 曲线闭合 | 仅 `sweep(closed=true)` 与 revolve 开口轮廓闭到 r=0 |
| 曲面裁剪 | 仅 `bisect` 平面切割，非任意曲面裁剪 |
| 曲面与实体互转 | 仅 shell/solidify/extrude2d/remesh 特定算子，无通用转换 |
| 模型修复 | `remesh` + strict 回滚为有限修复，非通用 CAD healing |
| 非平面自由曲面 | loft/sweep/deform 为多面体近似，高曲率质量 UNVERIFIED |
| 实体分割 | `bisect` 仅平面分割 |
| 零件间关联 | `on(base,gap)`/`clearance` 为定位与测量，非参数化关联约束 |
| 贴图 | `unwrap` 生成 UV + GLB 保留 baseColor/emissive 图像；法线/金属粗糙度/遮蔽贴图被丢弃，无贴图绘制/烘焙编辑 |
| 渲染 | CPU 软件 4 视图 PNG + SVG 蓝图，非电影级 PBR/光追/景深/运动模糊 |

## 3. 明确不支持能力（UNSUPPORTED，有证据）

- **几何约束 / 草图约束 / 约束求解 / 参数化特征树**：无约束求解器；Sculta 是参数化脚本建模，不是完整 CAD 特征系统。修改上游参数需重跑脚本。
- **装配约束 / 装配运动关系**：`group pivot` 仅改变导出平移；无关节/运动约束，动画在下游处理。
- **灯光 / 场景相机对象 / 关键帧 / 骨骼蒙皮**：GLB round-trip 明确丢弃 skeletons/animations/cameras/lights（PKG round-trip 表）；FOUND CAPABILITY_MATRIX 规格无这些域。native `--camera frame.json` 仅渲染视角，不是场景相机。
- **视频输出**：无视频导出 API。
- **FBX**：不直接支持导入/导出，需经 GLB/DCC 转换。
- **STEP 导入（核心）**：核心 CLI/MCP 不支持，需 opt-in `sculta-cad` crate（本环境无 Rust，不可用）。
- **`.blend` 读取**：仅导出（经本地 Blender 桥接），不可读现有 `.blend`。
- **WASM `inspect <mesh>`**：仅 native 支持；npm/WASM CLI 报 `unknown subcommand 'inspect'`（FOUND GAP-002）。

## 4. 无法确认能力（UNVERIFIED，不得推断为支持或不支持）

1. **曲线偏移（curve offset）**：未在 0.4.7 源码 / API / GBNF / 文档中发现对应 API；但“未发现对应 API”不足以证明该功能绝对不存在，故归类 `UNVERIFIED`（不列入 PARTIAL，也不列入 UNSUPPORTED），需后续实测确认。
2. 高曲率 loft/sweep/deform 结果的工程精度与拓扑鲁棒性（FOUND GAP-007/009 未覆盖）。
3. 独立 `fillet` 近似的圆角曲率精度。
4. Native 二进制行为/性能（本环境无 `rustc`/`cargo`，FOUND GAP-001）。
5. macOS/Linux/Windows ARM64 平台覆盖（仅 Windows x64 实测，FOUND GAP-010）。
6. Compact 方言（`Sculta-DSL`）完整语法/模糊测试（FOUND GAP-013）。
7. HTTP `sculta-server` crate 运行行为（本任务未构建）。

## 5. 版本差异风险

- 官方资料随站点滚动更新，官网文档页无版本标签；应以 GitHub tag `v0.4.7` 源码为准（FOUND GAP-020）。
- GitHub `main` HEAD 比 tag 晚一个文档提交，不能把 main 文档数字当 0.4.7 行为。
- npm 包创建较新（2026-12-07），仅 3 个版本，维护者单一，未做签名/可复现构建审计（FOUND GAP-021）。
- 冲突记录（分别保留，不掩盖）：
  - MCP token 预算：README 900 / connect-ai-agents 721 / agent-setup <800 `o200k`（GAP-004）。
  - WASM 体积：官方 ~0.8 MB vs 实测 raw 1,702,671 B / gzip 705,365 B（GAP-003）。

## 6. 运行环境限制

1. **无 Rust/Cargo**：本机不能编译 native；只能 npm/WASM（`sculta-3d@0.4.7`）。
2. **CLI 不在 PATH**：需以 `node <PKG>/bin/sculta.mjs ...` 调用（本任务所有 LIVE 证据以此方式取得）。
3. **Agent 工具权限**：FOUND EXEC-04 —— CodeBuddy Agent 工具权限层拒绝调用 Sculta CLI，导致 Agent 会话虽写出 `.sculta` 但无法生成 GLB；用户本机 PowerShell 手动执行成功。**区分“引擎不支持”与“Agent 权限阻止”**：这是运行环境/Agent 权限问题，不是 Sculta 能力缺失。
4. **导入安全预算**：32 MB 文件、200,000 面、4,096 实例、16,384 节点访问；脚本 512 语句/推导步、2,048 宏调用等上限（PKG language-and-formats）。
5. **MCP 越权防护**：`--root` 白名单可选，无 root 默认无限制；生产须固定白名单（FOUND GAP-012）。

## 7. 下游工具依赖（不得归入 Sculta）

| 下游 | 职责 | 依赖原因 |
|---|---|---|
| Blender 4.5.10 | 复杂曲面/雕刻、材质贴图、灯光/相机、绑定/动画、电影级渲染、场景装配 | Sculta 无这些对象/能力；GLB 导入焊接后拓扑检查也属 Blender |
| Three.js 0.160 | Web 读取 GLB、交互、渲染 | Sculta 仅导出 GLB，无 Web 运行时 |
| Remotion | 动画视频化输出 | Sculta 无视频导出 |
| OCCT/FreeCAD | STEP 工程级回读验证 | Sculta 导出 STEP 但未用独立 CAD 内核验证（GAP-005）|
| sculta-cad / sculta-server | opt-in 能力（STEP 导入/HTTP） | 非核心 npm 包内容，本环境不可用 |

**边界声明**：Sculta 0.4.7 的定位是“参数化硬表面几何生成 + 严格拓扑预检 + 轻量预览/蓝图 + GLB 交付”；不得宣称其替代 Blender 的完整动画/渲染工作流，也不得因单一法兰案例成功推导复杂几何能力成熟。
