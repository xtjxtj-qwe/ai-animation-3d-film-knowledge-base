# Stage 32 证据索引

> 每个论断对应可核对文件。哈希前缀为 2026-12-17 TASK-STAGE32-FIX-01 修正后最后一次运行时的 sha256 前 16 位；若重新运行导出/渲染，payload 与 HTML 哈希会因 `generated_at_utc` 更新而变化，请以 `logs/` 与 `validation/` 当前内容为准。

| 论断 | 证据文件 | 核对方式 | 哈希前缀（sha256） |
|---|---|---|---|
| 自动化测试 62/62 PASS，0 FAIL（W 11 / D1 15 / D2 21 / CA 9 / V 6） | `logs/stage32_tests.log`；`validation/stage32_test_summary.json` | `node tests/run_all.mjs`；查看 `SUMMARY total=62 passed=62 failed=0` | log `73c133292465105b`；json `ca6b3926df3e85e7` |
| 风场/阈值/Bagnold/饱和松弛/风向转换/非法输入 | `tests/test_wind.mjs`；`logs/stage32_tests.log`（W-01～W-11） | 测试断言与返回 details | — |
| 1D 沙丘：阈值下无输运、超阈值迁移、风向对称、`L_s`/风速敏感性、有限沙源、上游入流、`dt` 拒绝与收敛 | `tests/test_exner1d.mjs`；`src/exner1d.js`；`logs/stage32_tests.log`（D1-01～D1-13） | 测试断言 | — |
| 1D 每步沙量收支完整且逐步/汇总闭合 | `src/exner1d.js`（`stepLedgers`）；`tests/test_exner1d.mjs`（D1-13）；`validation/stage32_step_ledgers.json` | `stepLedgers.length===steps`；逐步残差 ≤1e−9；汇总等于总账 | step ledgers `9d22e6e0b9103b6e` |
| 1D 10 组实验数值（侵蚀/沉积/流出/残差/质心位移/截断次数） | `validation/stage32_experiments_1d.json`；`validation/stage32_ledgers.json` | 每实验 `ledger`、`migration`、`stepLedgerSummary` | experiments `1e4710075ccf6d65`；ledgers `b1b09a1c1b01485c` |
| **FIX-01 夹零语义**：`clampedVolume_m3` 非负、为独立诊断量、不进入账本公式；纯函数强制超量与实跑触发均有测试 | `src/thickness_update.js`；`src/exner1d.js`；`src/exner2d.js`；`tests/test_exner1d.mjs`（D1-14、D1-15）；`tests/test_exner2d.mjs`（D2-21）；`validation/stage32_ledgers.json` | 查看 `ledger.clampedVolume_m3 >= 0`、`clampedEvents`、每步 `clampedVolume_m3`；测试返回 details | 测试 log `73c133292465105b`；ledgers `b1b09a1c1b01485c` |
| **FIX-02 斜向风稳定性上限**：按 `ds=A/W_eff` 对所有风向/有效控制体取最小，保留坡度因子上界 3；覆盖 45°、非 45°、反向、dx≠dy、`grid_nodes`、多风向序列、上限附近接受/拒绝 | `src/exner2d.js`；`tests/test_exner2d.mjs`（D2-14～D2-20）；`STAGE32_ALGORITHMS.md §3.4`；`validation/stage32_experiments_2d.json` | `numerical.dtMaxByWind[]`、`minEffectiveTransportDistance_m`；独立复算公式；测试返回 details | 2D exp `28c033a1b80be969` |
| 2D 非等距网格、风向旋转/交替/斜向、有限沙源、NoData、`grid_nodes`、180° 反转、网格敏感性、`dt` 拒绝 | `tests/test_exner2d.mjs`；`src/exner2d.js`；`logs/stage32_tests.log`（D2-01～D2-21） | 测试断言 | 测试 log `73c133292465105b` |
| 2D 5 组导出实验（含 `oblique_ne_225`、`oblique_sequence_225_300`）数值与逐步账本 | `validation/stage32_experiments_2d.json`；`validation/stage32_step_ledgers.json`；`validation/stage32_ledgers.json` | 各实验 `ledger`、`migration`、`numerical.dtMaxByWind`、`stepLedgerSummary` | 2D exp `28c033a1b80be969`；step ledgers `9d22e6e0b9103b6e` |
| 简化 CA 对照：整数沙板守恒、镜像对称、种子确定性、阴影区、与连续模型仅结构对照 | `src/ca_compare.js`；`tests/test_ca.mjs`（CA-01～CA-09）；`validation/stage32_ca_comparison.json` | 测试断言；`runs.*.ledger`、`migration` | CA json `af80a7060c5a3bed` |
| **FIX-03 CA 初始状态**：`initialThickness_m = initialSlabs × slabThickness_m`；原始剖面 `requestedInitialThickness_m`；量化误差单列且不入账本（请求 100.26514 m³、离散 100.000 m³、+0.26513 m³、最大厚度误差 0.0986 m） | `src/ca_compare.js`；`tests/test_ca.mjs`（CA-08、CA-09）；`validation/stage32_ca_comparison.json`（`quantization`、`initial_state_discretization`、`continuum_comparison`） | 核对 `quantization` 字段与 `ledger.initialVolume_m3 = initialSlabCount × slabVolume_m3` | CA json `af80a7060c5a3bed` |
| 网格契约复用 Stage29 未改定义；非等距/采样布局/NoData/控制跨度规则 | `src/grid32.js`；`experiments/TerrainFoundation04/src/grid_contract.js`（只读）；`STAGE32_DATA_CONTRACT.md §1` | `git diff` 确认 Stage29 未改；`WIND_GRID_SCHEMA` | — |
| 风沙数据字段、账本五类区分、夹零诊断、单位约定 | `STAGE32_DATA_CONTRACT.md §2–§5` | 对照 `src/exner1d.js`/`exner2d.js`/`ca_compare.js` 实际返回字段 | — |
| 同源三维载荷：schema、哈希自洽、7 帧、剖面、末帧=final | `data/stage32_visualization_payload.json`；`tests/test_visualization.mjs`（V-01～V-06）；`scripts/export_stage32_assets.mjs` | 重算 `sha256(JSON.stringify(去掉 sourceDataHash_sha256 后的对象))` | payload file `fbc9cc1a2895915f`（载荷内哈希 `8e9fa5d6d48b3751f3c21612dfc953a8d4f9cad8c98f34f62fb2f50789e5baf4`） |
| 三维投影执行真实几何投影（Three.js r160），非 WebGL 光栅；Blender 未运行 | `scripts/render_stage32_3d.mjs`；`logs/stage32_render.log`；`validation/stage32_cross_engine_report.json` | 报告 `engine.threejs`/`engine.blender`；日志 `three_revision=160`、`consistency checks: 10/10 PASS` | log `7f0692b6dd06e037`；report `e12d35866646c9e6` |
| 交互页面与显示边界标注 | `renders/stage32_dune_3d.html`；`renders/README.md` | 页面含交互控件、哈希、日志 10/10、非 WebGL/非 Blender 标注；无 `WebGLRenderer`（V-06） | html `201f3ba6cd6066fd`（439484 字节） |
| AeoLiS 官方模型/许可证（GPL-3.0）与 Landlab 核查（未发现风成专用组件，限定页面） | `STAGE32_TOOLS.md`；`STAGE32_REFERENCES.md` R-14/R-15 | 官方文档/仓库/许可 API/CSDMS 清单页面（2026-12-17 核对） | — |
| 7 个模型逐一九项字段（资料/公式/变量/SI/范围/假设/参数来源/失效边界/关系） | `STAGE32_ALGORITHMS.md §0`；`STAGE32_REFERENCES.md` R-12～R-21 | 逐卡核对 | — |
| 参数全部合成未标定、逐参数台账与测试覆盖 | `STAGE32_PARAMETERS.md`；`config/defaults.json`；各实验 `params` 字段 | 核对每行“来源/已标定/已验证/限制” | — |
| GAP 全部保持 OPEN 与不关闭理由 | `STAGE32_GAP.md`；`00_Overview/GAPS.md`（未改） | `git diff main -- 00_Overview/GAPS.md` 为空 | — |
| 保护状态：main 未改、Stage26～31 未改、未归档、无 Stage33 | `STAGE32_REPORT.md §9`；`STAGE32_VALIDATION.md §8`；git 状态/日志 | `git status`、`git diff --stat 269378b..HEAD -- experiments/TerrainFoundation05 experiments/TerrainFoundation06` 等（提交前检查） | 见交付提交说明 |

## 未作为证据的内容（明确排除）

- 未运行的 Blender 截图/渲染、未运行的 WebGL 像素截图、AeoLiS/Landlab 实际输出。
- CA 随机形态不作为真实沙丘形态或输沙通量证据（仅结构对照）；CA 量化误差不作为输运账本项。
- 任何把 `q_sat` 当实际通量、把某高度风速当摩阻速度、把过程量 `erosion/deposition` 当净质量变化、把 `clampedVolume_m3` 当边界输入/输出/外部沙源/额外侵蚀的表述。
