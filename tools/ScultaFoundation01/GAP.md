# TASK-SCULTA-01 GAP 清单

- 独立编号体系：`SCULTA-GAP-001` 起，不复用、不改写 TERR / ARCH / BRIDGE 的 GAP。
- 核验日期：2026-12-17
- 测试版本：`sculta-3d@0.4.7`（npm / WASM）；Blender 4.5.10 LTS；three.js r160（`three@0.160.0`）
- 状态约定：全部为 `OPEN`。本阶段是 R0 工具专项研究 + 最小环境验证，不宣称生产可用。
- 详细证据见 [evidence/EVIDENCE_INDEX.md](evidence/EVIDENCE_INDEX.md)。

| ID | 类别 | 缺口 / 未验证项 | 已知证据与影响 | 状态 | 建议下一步 |
|---|---|---|---|---|---|
| SCULTA-GAP-001 | 安装 / 运行时 | 原生 Rust 二进制（`sculta` / `sculta-mcp`）与预编译 Windows x64 包未在本地运行验证 | 环境无 `rustc` / `cargo` / `rustup`；本阶段仅用 npm `sculta-3d@0.4.7`（WASM）。Cargo.toml 声明 `rust-version = "1.82"` 为文档依据，非本地编译结果 | OPEN | TASK-SCULTA-02 前在隔离目录下载并校验 sha256，对比 WASM 与 native 行为/性能 |
| SCULTA-GAP-002 | CLI 能力 | npm/WASM CLI 不支持 `sculta inspect <mesh>` 子命令 | 实测 `node …/bin/sculta.mjs inspect models/holed_plate.glb` 退出码 2：`unknown subcommand 'inspect'`；官方 CLI 参考标注该命令为 native-only。Web 端只能用 `eval --json` / MCP `inspect` 对会话状态检查，不能直接检查已有网格文件 | OPEN | 下一阶段评估 native `inspect`；在此之前由 Blender/自研解析器检查已导出文件 |
| SCULTA-GAP-003 | 版本 / 体积表述 | 官方“~0.8 MB WASM”与本地实际模块大小口径不一致 | 本地 `wasm/sculta.wasm` 原始 1,702,671 B（≈1.70 MB / 1.62 MiB），gzip 705,365 B（≈0.71 MB）；npm 包 packed 827,314 B、unpacked 2,037,741 B。官方 README/首页称 `~0.8 MB WASM`，未注明是否压缩口径 | OPEN | 以实测字节为准；若做体积评估同时报告 raw / gzip |
| SCULTA-GAP-004 | MCP / 文档一致性 | MCP 工具 Schema 的 token 预算官方文档数值不一致，且未独立计 token | 官方 README 称 900 `o200k` tokens；`docs/how-to/connect-ai-agents.md` 称 721；`docs/agent-setup.md` 称 `< 800`。本阶段仅测得 `tools/list` 响应 JSON 约 5,300 B（含 JSON-RPC 外层与描述），未用 o200k 分词器复核 | OPEN | 用固定 tokenizer 实测；以工具返回真实体积写入 Agent 成本模型 |
| SCULTA-GAP-005 | STEP 质量 | STEP 导出未用独立 CAD 内核回读验证几何有效性 | 本地仅验证 `ISO-10303-21`、`AUTOMOTIVE_DESIGN … AP214` 与实体/面计数（cube 1 solid/6 faces；holed_plate 1/11；flanged_bush 1/103）；未用 OCCT / FreeCAD / CAD 软件做实体有效性、拓扑闭合、尺寸回读 | OPEN | 用 OpenCASCADE / FreeCAD 命令行批量回读并比对体积、包围盒、孔数 |
| SCULTA-GAP-006 | 下游兼容 | Blender / three.js 只验证了简单无贴图 GLB 的导入解析与几何统计 | Blender 4.5.10 与 three.js r160 均成功读取 3 个 GLB；未测 UV 贴图/透明/自发光材质、骨骼、动画、相机、多节点层级、pivot、大量实例与浏览器 WebGL 实际渲染画面 | OPEN | TASK-SCULTA-02 增加材质/多部件/层级样本与浏览器截图校验 |
| SCULTA-GAP-007 | 曲面能力 | Sculta 的复杂自由曲面、雕刻与有机造型能力未验证，文档也显示其为多面体内核 | 文档支持 `loft` / `sweep` / `bezier` / `nurbs` 路径 / `subsurf` / `remesh` 等，但无雕刻笔刷、无 NURBS 实体曲面建模证据；本阶段只做了简单 `loft`、`sweep`、`thread`、`subsurf` 的 36 项冒烟 | OPEN | 如需有机角色/影视资产，继续以 Blender 为主；专项比较高曲率零件质量 |
| SCULTA-GAP-008 | Token 结论 | 官方“3.49× fewer completion tokens / up to 15.5×”等宣传未复现；本阶段没有真实 Token 实测数据 | [TOKEN_BENCHMARK_PLAN.md](TOKEN_BENCHMARK_PLAN.md) 仅给出可复现实验协议与公式，不提供节省比例；不得把理论或宣传数字写成实测结果 | OPEN | TASK-SCULTA-02 按统一任务做 Sculta vs Blender Python 双引擎实测 |
| SCULTA-GAP-009 | 几何鲁棒性 | 布尔运算与复杂拓扑边界仅做了简单样本，未做压力测试 | 实测 `cut` / `add` / `intersect`、5 孔板、壳体、倒角均水密；负向测试“等大切割导致空结果”被 strict 拒绝（退出码 3）且不写文件。未覆盖近共面、细长片、相切、大量重复孔、n 边形退化、`SCULTA_BOOLEAN_APPROXIMATE` 触发路径 | OPEN | 建立布尔/倒角/壳体边界用例集，统计失败率与回退行为 |
| SCULTA-GAP-010 | 平台覆盖 | 仅验证 Windows 10 x64；macOS / Linux / Windows ARM64 未实测 | v0.4.7 发布资产含 Linux x64/aarch64 musl、macOS aarch64/x86_64、Windows x86_64；无 Windows ARM64 原生资产。本机 `win32 x64`、Node v22.23.2 | OPEN | 在 CI 的 Linux/macOS runner 复跑同一验证脚本 |
| SCULTA-GAP-011 | 导出格式 | `.blend` bridge 与多部件 / 材质 / 场景级导出只做了最小探针 | `cube.sculta` 经 `BLENDER_BIN` 导出 `models/cube.blend`（377,720 B），Blender 重开得到 1 个 MESH `cube`、尺寸 [2,2,2]；未测多部件装配、材质、父子层级与 `.blend` 往返 | OPEN | 增加多部件场景 `.blend` 与材质往返验证 |
| SCULTA-GAP-012 | MCP 权限 | MCP 仅验证 `--root` 单目录场景；更多边界未覆盖 | 实测相对路径 `../escape_probe.glb`、绝对路径 `C:/Windows/Temp/…`、`load("../../models/cube.glb")` 均被拒绝且未落盘；未覆盖多 root、`SCULTA_MCP_ROOT`、符号链接/悬挂链接、日志文件路径与未加 `--root` 的默认无限制行为 | OPEN | 生产接入前固定 `--root` 白名单并补充符号链接与多 root 负向测试 |
| SCULTA-GAP-013 | 语言覆盖 | Sculta-Pipe 语法只覆盖常用子集，未做完整语法/压缩方言/模糊测试 | 实测 36 个独立片段全部通过（见 `validation/capability_smoke.json`）；未系统验证 `Sculta-DSL` compact 方言、复杂列表推导/字符串拼接、错误消息定位、资源上限与畸形输入 | OPEN | 下一阶段按 `grammar/sculta_pipe.gbnf` 与 `spec --dialect compact` 建语法用例 |
| SCULTA-GAP-014 | three.js 集成 | three.js 仅 Node 端 `GLTFLoader.parse` 几何/材质读取，未验证真实应用场景 | r160 解析 3 个 GLB 成功，得到正确 Y-up 尺寸、材质名/颜色/金属度/粗糙度、无动画无相机；未在浏览器 WebGL 中渲染、未测光照/阴影/后期/加载性能 | OPEN | 在最小 Vite/Three.js 页面加载并截图，与 Blender 导入结果对比 |
| SCULTA-GAP-015 | 检查工具 | native `inspect`、`lint --profile`、`--critique` 接触图与 `features()` 的完整输出未系统验证 | MCP `inspect({part, lint:true})` 返回 `OK lint: 0 findings`；`inspect({topic:"deform"})` 返回规格；`eval --critique` 在 5 孔板上 clean。未测 `print` / `mechanical` profile、装配接触图 `INTERSECTING/CONTACT/NEAR_GAP/DISJOINT` 与特征编译全字段 | OPEN | 针对三类机械零件建立 `inspect` / `lint` 断言模板 |
| SCULTA-GAP-016 | 许可证 | GPL-3.0-or-later 对内部使用、修改分发、SaaS、打包 WASM 与生成模型的权利义务未经法律审查 | 包 `license` 字段为 `GPL-3.0-or-later`，包内 LICENSE 为 GNU GPL v3 正文；详见 [LICENSE_AND_RISK.md](LICENSE_AND_RISK.md)，仅为工程风险记录，不构成法律意见 | OPEN | 若进入生产/对外分发，先由法务确认使用边界与合规方式 |
| SCULTA-GAP-017 | 导入 / 往返 | `load()` 仅验证拒绝越权路径，未验证成功导入与 GLB/OBJ/STL 往返保真 | MCP 实测越界 `load()` 被拒；未在 `--root` 内加载外部 OBJ/STL/GLB 做几何守恒、材质、尺度检查 | OPEN | 增加 load → inspect → export 往返用例 |
| SCULTA-GAP-018 | 多部件 / 场景图 | 多节点 `<--scene>`、group/pivot/inst/材质合并未深入验证 | 实测单部件 GLB 均为 1 node；初版 `flanged_bush` 因未加 `--scene` 且辅助体未加 `_` 前缀，出现 3 个对象且只导出最后修改的 `bush` 的警告（保留 `models/flanged_bush_v1_warn.glb` 与 `evidence/raw/eval_flanged_bush_v1_warn.json`）；修正后单部件干净导出 | OPEN | TASK-SCULTA-02 的齿轮轴/轴承座装配必须验证多部件命名、pivot 与层级兼容 |
| SCULTA-GAP-019 | 单位 / 接收端 | 各格式单位语义只验证了 GLB 与 3MF；STL/OBJ 导入下游的缩放约定未实测 | 实测 `units("mm")` 后：GLB 转米（plate 0.04 m，Blender/three.js 均读到 0.04 m）；3MF `unit="millimeter"`；STL/OBJ 保持模型数值 | OPEN | 在 Blender、切片器、CAD 中分别回读 STL/OBJ/3MF/STEP 并记录缩放设置 |
| SCULTA-GAP-020 | 文档基线 | 官网文档随站点滚动更新，不保证与 npm/GitHub tag 一一对应；官方文档数值存在漂移风险 | 官网 `download` 页显示 Latest published release v0.4.7（页面标注 checked Dec 16 2026）；本阶段语言/格式参考取 GitHub tag `v0.4.7` 源码文档更可靠；已见 SCULTA-GAP-003/004 两处口径差异 | OPEN | 每次升级前固定 tag 复核，更新 EVIDENCE_INDEX 与 Skill Draft |
| SCULTA-GAP-021 | 依赖供应链 | npm 包较新、维护者单一、未做来源签名/构建可复现审计 | npm `sculta-3d` 创建于 2026-12-07，仅有 `0.0.0-stage`、`0.4.6`、`0.4.7` 三个版本；maintainer 1 人；本阶段只固定精确版本并保存在 `.sculta-env` 本地，不做全局安装 | OPEN | 长期接入前锁定 tarball integrity / 审核 npm provenance，并保留离线安装包 |
| SCULTA-GAP-022 | 工作流验证 | 未运行完整“任务书 → Agent 建模 → 检查 → 修复 → 导出 → 下游验证”的正式 Token 对照 | 本阶段只完成人工驱动的最小 CLI / MCP 验证与实验协议设计；不启动三个正式建模对象的双引擎对照实验 | OPEN | 独立审核通过后进入 TASK-SCULTA-02 |