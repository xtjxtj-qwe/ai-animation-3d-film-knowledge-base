# Stage 32 证据索引

> 阶段状态：**技术验收通过，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档））**。技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`。真实性 **P2_EMPIRICAL_PROCESS**（CA 对照 P0/P1 教学近似）；**物理验证未完成**，归档不等于物理或工程验证。
> 每个论断对应可核对文件。哈希前缀为 2026-12-17 TASK-STAGE32-FIX-02（稳定性科学口径复核）修正后最后一次运行时的 sha256 前 16 位；若重新运行导出/渲染，payload 与 HTML 哈希会因 `generated_at_utc` 更新而变化，请以 `logs/` 与 `validation/` 当前内容为准。

| 论断 | 证据文件 | 核对方式 | 哈希前缀（sha256） |
|---|---|---|---|
| 自动化测试 67/67 PASS，0 FAIL（W 11 / D1 17 / D2 24 / CA 9 / V 6） | `logs/stage32_tests.log`；`validation/stage32_test_summary.json` | `node tests/run_all.mjs`；查看 `SUMMARY total=67 passed=67 failed=0` | log `e40fa80f666f2fb1`；json `a6687f1116484e87` |
| 风场/阈值/Bagnold/饱和松弛/风向转换/非法输入 | `tests/test_wind.mjs`；`logs/stage32_tests.log`（W-01～W-11） | 测试断言与返回 details | — |
| 1D 沙丘：阈值下无输运、超阈值迁移、风向对称、`L_s`/风速敏感性、有限沙源、上游入流、`dt` 拒绝与收敛 | `tests/test_exner1d.mjs`；`src/exner1d.js`；`logs/stage32_tests.log`（D1-01～D1-13） | 测试断言 | — |
| 1D 每步沙量收支完整且逐步/汇总闭合 | `src/exner1d.js`（`stepLedgers`）；`tests/test_exner1d.mjs`（D1-13）；`validation/stage32_step_ledgers.json`（含 `mixed_thickness`） | `stepLedgers.length===steps`；逐步残差 ≤1e−9；汇总等于总账 | step ledgers `e1b8e18c0a9b5b4f` |
| 1D 11 组实验数值（侵蚀/沉积/流出/残差/质心位移/截断次数） | `validation/stage32_experiments_1d.json`；`validation/stage32_ledgers.json` | 每实验 `ledger`、`migration`、`stepLedgerSummary`、`numerical` | experiments `43ff527470203bd3`；ledgers `06e196c863de4970` |
| **FIX-01 夹零语义**：`clampedVolume_m3` 非负、为独立诊断量、不进入账本公式；纯函数强制超量与实跑触发均有测试 | `src/thickness_update.js`；`src/exner1d.js`；`src/exner2d.js`；`tests/test_exner1d.mjs`（D1-14、D1-15）；`tests/test_exner2d.mjs`（D2-21）；`validation/stage32_ledgers.json` | 查看 `ledger.clampedVolume_m3 >= 0`、`clampedEvents`、每步 `clampedVolume_m3`；测试返回 details | 测试 log `e40fa80f666f2fb1`；ledgers `06e196c863de4970` |
| **FIX-02 斜向风参考步长上限**：按 `ds=A/W_eff` 对所有风向/有效控制体取最小，保留坡度因子上界 3；覆盖 45°、非 45°、反向、dx≠dy、`grid_nodes`、多风向序列、上限附近接受/拒绝 | `src/exner2d.js`；`tests/test_exner2d.mjs`（D2-14～D2-20）；`STAGE32_ALGORITHMS.md §3.4`；`validation/stage32_experiments_2d.json` | `numerical.dtMaxByWind[]`、`minEffectiveTransportDistance_m`；独立复算公式；测试返回 details | 2D exp `0b620cb197a4455e` |
| **FIX-02 稳定性科学口径**：`h_ref=max(h_k)` 仅为教学参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），不保证全控制体单步周转 ≤ cfl；厚/薄/零混合下名义周转比超 `cfl`，由有限沙源截断保非负；账本闭合 | `src/exner1d.js`；`src/exner2d.js`；`tests/test_exner1d.mjs`（D1-16、D1-17）；`tests/test_exner2d.mjs`（D2-22～D2-24）；`STAGE32_ALGORITHMS.md §2.3/§3.4`；`STAGE32_GAP.md` 第 11 条；`validation/stage32_experiments_1d.json`（`mixed_thickness`）、`validation/stage32_experiments_2d.json`（`mixed_thickness_oblique_225`）、`validation/stage32_step_ledgers.json` | 查看 `numerical.dtMaxGuarantee`、`hRef_m`、`maxNominalTurnoverRatio_initial`、`cellsExceedingCflTurnover_initial`；测试返回 details（周转比 7.32～108.62、截断次数、残差） | 测试 log `e40fa80f666f2fb1`；1D exp `43ff527470203bd3`；2D exp `0b620cb197a4455e`；step ledgers `e1b8e18c0a9b5b4f` |
| 2D 非等距网格、风向旋转/交替/斜向、有限沙源、NoData、`grid_nodes`、180° 反转、网格敏感性、`dt` 拒绝 | `tests/test_exner2d.mjs`；`src/exner2d.js`；`logs/stage32_tests.log`（D2-01～D2-24） | 测试断言 | 测试 log `e40fa80f666f2fb1` |
| 2D 6 组导出实验（含 `oblique_ne_225`、`oblique_sequence_225_300`、`mixed_thickness_oblique_225`）数值与逐步账本 | `validation/stage32_experiments_2d.json`；`validation/stage32_step_ledgers.json`；`validation/stage32_ledgers.json` | 各实验 `ledger`、`migration`、`numerical.dtMaxByWind`、`stepLedgerSummary` | 2D exp `0b620cb197a4455e`；step ledgers `e1b8e18c0a9b5b4f` |
| 简化 CA 对照：整数沙板守恒、镜像对称、种子确定性、阴影区、与连续模型仅结构对照 | `src/ca_compare.js`；`tests/test_ca.mjs`（CA-01～CA-09）；`validation/stage32_ca_comparison.json` | 测试断言；`runs.*.ledger`、`migration` | CA json `8619c94d63c8dfdb` |
| **FIX-03 CA 初始状态**：`initialThickness_m = initialSlabs × slabThickness_m`；原始剖面 `requestedInitialThickness_m`；量化误差单列且不入账本（请求 100.26514 m³、离散 100.000 m³、+0.26513 m³、最大厚度误差 0.0986 m） | `src/ca_compare.js`；`tests/test_ca.mjs`（CA-08、CA-09）；`validation/stage32_ca_comparison.json`（`quantization`、`initial_state_discretization`、`continuum_comparison`） | 核对 `quantization` 字段与 `ledger.initialVolume_m3 = initialSlabCount × slabVolume_m3` | CA json `8619c94d63c8dfdb` |
| 网格契约复用 Stage29 未改定义；非等距/采样布局/NoData/控制跨度规则 | `src/grid32.js`；`experiments/TerrainFoundation04/src/grid_contract.js`（只读）；`STAGE32_DATA_CONTRACT.md §1` | `git diff` 确认 Stage29 未改；`WIND_GRID_SCHEMA` | — |
| 风沙数据字段、账本五类区分、夹零诊断、参考步长口径、单位约定 | `STAGE32_DATA_CONTRACT.md §2–§5` | 对照 `src/exner1d.js`/`exner2d.js`/`ca_compare.js` 实际返回字段 | — |
| 同源三维载荷：schema、哈希自洽、7 帧、剖面、末帧=final | `data/stage32_visualization_payload.json`；`tests/test_visualization.mjs`（V-01～V-06）；`scripts/export_stage32_assets.mjs` | 重算 `sha256(JSON.stringify(去掉 sourceDataHash_sha256 后的对象))` | payload file `ffbe9d31b2ea2c86`（载荷内哈希 `c21f93db00931a600d8c9a729576ded9e0bc30fd7c30f9fe5702c805423b74c3`） |
| 三维投影执行真实几何投影（Three.js r160），非 WebGL 光栅；Blender 未运行 | `scripts/render_stage32_3d.mjs`；`logs/stage32_render.log`；`validation/stage32_cross_engine_report.json` | 报告 `engine.threejs`/`engine.blender`；日志 `three_revision=160`、`consistency checks: 10/10 PASS` | log `bfe63f9314a3a58e`；report `616d932e6f24775f` |
| 交互页面与显示边界标注 | `renders/stage32_dune_3d.html`；`renders/README.md` | 页面含交互控件、哈希、日志 10/10、非 WebGL/非 Blender 标注；无 `WebGLRenderer`（V-06） | html `8646667899ae29d1`（439942 字节） |
| 导出日志与时间戳 | `logs/stage32_export.log` | 查看 `payload hash`、`Ledger` | export log `3a57bbf25dbcada6` |
| AeoLiS 官方模型/许可证（GPL-3.0）与 Landlab 核查（未发现风成专用组件，限定页面） | `STAGE32_TOOLS.md`；`STAGE32_REFERENCES.md` R-14/R-15 | 官方文档/仓库/许可 API/CSDMS 清单页面（2026-12-17 核对） | — |
| 7 个模型逐一九项字段（资料/公式/变量/SI/范围/假设/参数来源/失效边界/关系） | `STAGE32_ALGORITHMS.md §0`；`STAGE32_REFERENCES.md` R-12～R-21 | 逐卡核对 | — |
| 参数全部合成未标定、逐参数台账与测试覆盖 | `STAGE32_PARAMETERS.md`；`config/defaults.json`；各实验 `params` 字段 | 核对每行“来源/已标定/已验证/限制” | — |
| GAP 全部保持 OPEN 与不关闭理由 | `STAGE32_GAP.md`；`00_Overview/GAPS.md`（未改） | `git diff main -- 00_Overview/GAPS.md` 为空 | — |
| 归档前保护状态：main 未改、Stage26～31 未改、未归档、无 Stage33 | `STAGE32_REPORT.md §9`；`STAGE32_VALIDATION.md §8`；git 状态/日志 | `git status`、`git diff --stat 269378b..HEAD -- experiments/TerrainFoundation05 experiments/TerrainFoundation06` 等（提交前检查） | 见交付提交说明（归档后状态见下节） |

## 未作为证据的内容（明确排除）

- 未运行的 Blender 截图/渲染、未运行的 WebGL 像素截图、AeoLiS/Landlab 实际输出。
- CA 随机形态不作为真实沙丘形态或输沙通量证据（仅结构对照）；CA 量化误差不作为输运账本项。
- 任何把 `q_sat` 当实际通量、把某高度风速当摩阻速度、把过程量 `erosion/deposition` 当净质量变化、把 `clampedVolume_m3` 当边界输入/输出/外部沙源/额外侵蚀、把 `dtMax_s` 当严格 CFL 定理或全控制体局部稳定保证的表述。

## 正式归档证据（2026-12-17）

- **技术验收基线**：`d264a6674a28d0bae95123f46d2e1d4a3e102282`（分支 `learning/terrain-foundation-07`，Stage31 正式归档基线 `269378bdda0055d79ab56f6ecce7f8f4a691939f`）。
- **自动化测试**：`logs/stage32_tests.log` / `validation/stage32_test_summary.json` → **67/67 PASS、0 FAIL**（W 11 / D1 17 / D2 24 / CA 9 / V 6）；日志 sha256 `e40fa80f666f2fb1…`。
- **几何投影检查**：`logs/stage32_render.log` → Three.js r160 几何投影 **10/10 一致性检查 PASS**；`renders/stage32_dune_3d.html`（439942 字节，sha256 `8646667899ae29d1…`）、`data/stage32_visualization_payload.json`（载荷内哈希 `c21f93db00931a60…`，文件 sha256 `ffbe9d31b2ea2c86…`）、`validation/stage32_cross_engine_report.json`（sha256 `616d932e6f24775f…`）同源一致。
- **真实性等级**：**P2_EMPIRICAL_PROCESS**（连续教学模型；CA 对照 P0/P1 教学近似）；非 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。
- **边界记录**：Three.js 几何投影由 Canvas 2D 绘制，非 WebGL 光栅渲染；`validation/stage32_cross_engine_report.json` 记录 `webgl_raster_executed=false`、`blender.executed=false`（Blender 未安装、未运行）；`dtMax_s` 为参考步长启发式（`dtMaxGuarantee=none_reference_heuristic_only`），不构成逐控制体局部 CFL 保证。
- **归档提交**：`296f8635dc6947ab36fb91db2781c74bd757215d`（`docs(stage32): formally archive ERO-04 technical stage`，分支 `learning/terrain-foundation-07`，归档日期 2026-12-17）。
- **归档边界**：本次归档仅固化状态与证据引用，不重跑或改写测试/渲染日志，不修改算法、参数、源代码、数据契约、测试、GAP 或其他阶段状态；未完成事项（AeoLiS 实际对照、参数标定、活性层等）仍见 `STAGE32_GAP.md` 与 `STAGE32_TOOLS.md`，GAP-195/197/198/199/214 及全部历史 GAP 保持 OPEN。
- **归档后保护**：`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；Stage26～31 未修改；未创建或启动 Stage33；TERR 统计口径仍 `13 / 7 / 0 / 6`。
