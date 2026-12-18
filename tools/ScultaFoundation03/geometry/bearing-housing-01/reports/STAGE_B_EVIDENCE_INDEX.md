# STAGE_B_EVIDENCE_INDEX — TASK-SCULTA-03-GEOMETRY-02-STAGE-B-01

Stage B 原始证据、生成结果与报告的逐文件登记。所有 SHA256 由本机 `sha256sum` 真实计算。
Stage A `../EVIDENCE_INDEX.md` 为冻结归档文档，本任务未修改。

## A. 输入

| 文件 | 类型 | bytes | SHA256 |
|---|---|---:|---|
| `bearing_housing.sculta` | authored_input（冻结，SHA 与 Stage A 一致）| 2539 | `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8` |

## B. 正式 Sculta 运行原始证据（无 `--scene`，单一 housing mesh）

| 文件 | 类型 | bytes | SHA256 |
|---|---|---:|---|
| `evidence/raw/sculta/stdout.txt` | raw_machine | 4741 | `7ba5bbb0264c43c2d865a761fc2797e75a3181f1933f56a257ce813f1be4fa03` |
| `evidence/raw/sculta/stderr.txt` | raw_machine | 151 | `50b33890c637ebabefa27d5d47e5f3b816287d02771614787577d1466adcf0dc` |
| `evidence/raw/sculta/exit_code.txt` | raw_machine | 1 | `5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9` |
| `evidence/raw/sculta/run_meta.json` | raw_machine | 690 | `fd2b5a26a0375b003168d19c4070058f25c8fa3ffbc99ca3cecb42d5fd02d6b7` |
| `evidence/raw/sculta/bearing_housing.glb` | raw_machine（正式 GLB）| 51396 | `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89` |

GLB 头：magic=`glTF`，version=2，declared=51396=actual；mesh 数 1，名 `housing`，1667 顶点 / 1720 三角面。

## C. 自动校验结果

| 文件 | 生成器 | bytes | SHA256 | 结果 |
|---|---|---:|---|---|
| `evidence/geometry_check.json` | `scripts/check_geometry.mjs`（冻结）| 7191 | `8549188fcbea508dfd44e484ed4c11d88917542324eb830fcd1141acdfe38c11` | overall=NOT_TESTED，24 OBS / 0 FAIL / 3 NOT_TESTED |
| `evidence/aux_body_measure.json` | `scripts/aux_body_measure.mjs`（FIX-05 fail-closed）| 12121 | `a22e8c6e6d493afee37cd863d21d03bc5de69bec8c2f148b8d301ad804b6eca4` | overall=OBSERVED，3/3 OBSERVED；benchmark_gate_pass=true；production_gate_pass=true；exit_status=PASS；G6/primary 均为 OBSERVED 且 role=validated_measurement；含 Δ=0.0377、legacy_fix03/fix02/fix01/pre_fix01 |
| `evidence/aux_body_measure_run.txt` | FIX-05 aux 测量控制台输出（raw_machine）| 496 | `44f7b8f9d04733945d8678626bb8de6e47cd443ca39a6469ac0cd1bc51d0404b` | exit_code=0；overall=OBSERVED，G5=70.017/G6=47.962/G8=50；benchmark_gate_pass=true；production_gate_pass=true；gate_reasons=[]；cross_delta=0.0377 |
| `evidence/aux_fit_tests.json` | FIX-04 网格基准 + 门禁结构化证据 | 10850 | `e6c953edbbcc8dd9e3c9a45253ca53b61571564747539040b96ffe2c37c261c3` | max_center_error_mm=0.0323 ≤0.10；mesh_case_count=18；mesh_pass=18/fail=0；pass=47 fail=0；含逐行真值/实测/误差/几何来源/状态、gate 与 legacy_fix03 |
| `evidence/aux_fit_tests_run.txt` | FIX-04 算法测试原始运行日志（raw_machine）| 3989 | `dc87dd8262181d261e2cef4d16eab4b8f553a1ef3867e56189074839d1088f85` | 47/47 PASS（FIX-02 原 28 + 真实网格 19）；18/18 网格用例 PASS；gate_pass=true |
| `evidence/aux_fit_gate_tests.json` | FIX-04 门禁正负向测试结构化结果 | 5072 | `3713803a1205514da72ae71f54d28af8127780dc881794438aa9501a1b635602` | 15 项：1 正向 + 14 负向；15/15 PASS；正式证据只读，内存克隆改写 |
| `evidence/aux_fit_gate_tests_run.txt` | FIX-04 门禁测试原始日志（raw_machine）| 2893 | `9fca8083715da5b3a5b7941f2521344a144aa861966f6bb7052455ba762c2b54` | 15/15 PASS；覆盖 null/NaN/Infinity 误差、单项 FAIL、fail_count、缺失用例/中心、pass 矛盾、超差、几何来源、量化重复、最大值/limit 不一致 |
| `evidence/aux_production_gate_tests.json` | FIX-05 生产失败路径测试结构化结果 | 3911 | `f5949c80a8125f06bf303daae9b2db81e7ce602c3398565fc709d548adefe466` | 13/13 PASS；纯内存模拟，不读/改正式 GLB 或基准 JSON |
| `evidence/aux_production_gate_tests_run.txt` | FIX-05 生产失败路径测试原始日志（raw_machine）| 2019 | `e94be557fe1ff4a3817e93142a0e32a5aad7a652f79c4fe045b6976397dbcda0` | 13/13 PASS；覆盖基准缺失/不可解析、门禁失败、overall FAIL/NOT_TESTED、G6 同步、G5/G8 保持、G8 缺失 |
| `evidence/independent_geometry_measure.json` | `scripts/independent_section_measure.mjs`（FIX-07 门禁；测量同 FIX-06）| 256116 | `55f715085bf7f9a58e73de01073dc71ee3f102d14c8a2b9a29b29b987489ce15` | status=PASS；G5=69.98518/G6=48.00083/G8=50；49/49 截面接受；production_gate_pass=true、exit_code=0；测量内容逐字节同 FIX-06 |
| `evidence/independent_geometry_measure_run.txt` | FIX-07 独立截面测量控制台输出（raw_machine）| 1438 | `920be70a8b33f35e9c6ac00439eff782e6d5b1f8445462ce6ca92fae7060e090` | status=PASS，3/3 OBSERVED；accepted=49 rejected=0；exit_code=0 |
| `evidence/independent_geometry_tests.json` | FIX-06 独立截面合成测试结果（FIX-07 未改）| 120061 | `dcd9c54b27601cb72084b0bae94b57c894f2d54c52901ec3c4e8613f178f750a` | 10/10 PASS；真值避开 70/48/50；含逐项错误与候选圆摘要 |
| `evidence/independent_geometry_tests_run.txt` | FIX-06 独立截面合成测试日志（FIX-07 回归 raw_machine）| 2005 | `3bcc7077ad2f6ef2945348b75319bb259d7de26d04bf27e556371e6c2c703ad8` | 10/10 PASS；覆盖短弧 NOT_TESTED 与退化面 NOT_TESTED |
| `evidence/independent_measure_gate_tests.json` | FIX-07 独立测量失败路径门禁测试结果 | 16339 | `9156c6fa126498b44686416965d62f0d58c8cbca86f5e532c87c276ddd3da2a2` | 11/11 PASS；每项含纯函数 gate 与真实进程 exit_code 两层；NOT_TESTED/FAIL 全部 PROCESS_EXIT=1 |
| `evidence/independent_measure_gate_tests_run.txt` | FIX-07 失败路径门禁测试日志（raw_machine）| 1600 | `73d2360a8fe216adf57b3c8a267dcbf7a37a0aaf5ec242da1604748313a5699a` | 11/11 PASS；逐项 gate_exit 与 PROCESS_EXIT 一致 |
| `evidence/frozen_validator_fix06_run.txt` | FIX-06 冻结证据校验器复跑（raw_machine）| 795 | `1cc1fc8ca49a31a1dfa9fd5a01c925c0be70cbf81bf6e69230c092683fa78a85` | overall=FAIL，problems=1（geometry!=PASS）；manifest 复跑前后 SHA 不变 |
| `evidence/blender_import.json` | `scripts/import_blender.py`（冻结）| 915 | `c852ee4d5c631d6956d2532acf3ed1778af43419df34b9b06a95bf5172d64ddd` | status=PASS，4.5.10 LTS，1 mesh |
| `evidence/threejs_parse.json` | `scripts/parse_threejs.mjs`（冻结）| 736 | `84fb21f451b69930cb4b86ffd2e230f87b09f8fcf890acf806182abbbfc547b4` | status=PASS，0.160.0，webgl=NOT_TESTED |
| `evidence/evidence_manifest.json` | `scripts/validate_evidence.mjs`（冻结）| 4298 | `72661e39fdbff599fb4b8c7603857e39d57f265e7bfaeb224f7156a8b78c5c83` | overall=FAIL（唯一原因：geometry!=PASS）|
| `evidence/evidence_validation_run.txt` | validate_evidence 控制台重定向（raw_machine）| 795 | `1cc1fc8ca49a31a1dfa9fd5a01c925c0be70cbf81bf6e69230c092683fa78a85` | `overall=FAIL`，problems=1（geometry!=PASS）|
| `evidence/geometry_check_run.txt` | check_geometry 控制台重定向 | 477 | `40d5e035b358bcdb688203999b117edcb7deb56e5d3501b27e78507b3a08e55f` | 被任务内 `.gitignore` 排除，未提交；`geometry_check.json` 已含等价完整数据 |

## D. 下游运行原始日志

| 文件 | 类型 | bytes | SHA256 | 摘要 |
|---|---|---:|---|---|
| `evidence/blender/run.log` | raw_machine | 256 | `fdc956549c5aaf44cf37b20591b82db0c721507faa1bd1f01042f302b6438027` | Blender 4.5.10 LTS，BLENDER_IMPORT_STATUS=PASS |
| `evidence/threejs/run.log` | raw_machine | 68 | `ccbe87f1bbc8fe93b1af039e44fd5969ffcd621cd2c6bcff79218898432725d1` | `{"status":"PASS","three":"0.160.0","meshes":1,"webgl":"NOT_TESTED"}` |
| `evidence/webgl/environment.json` | FIX-06 WebGL 环境（FIX-07 复跑未变）| 1094 | `31539a0788be78fa874b5fdfec826be990836febf999496fe05976e5f715cb8c` | Chrome 159.0.8154.107 / Three 0.160.0 / WebGL 2.0；SwiftShader，`software_rendering=true` |
| `evidence/webgl/render_result.json` | FIX-07 WebGL 渲染结果（structured）| 11679 | `41f93df63290a11585acb7be7bee922f6534f5983a3e09013bf049fbb99df8aa` | status=PASS；8 阶段全 PASS；error_classification 四类完整；console_error=0、http_failure=0；三视角 render.calls=1、gl_error=0 |
| `evidence/webgl/run.log` | FIX-07 WebGL 运行日志（raw_machine）| 3166 | `035840933e59d3cc9a9f61c81f137428577607ee2668167f0c6233c45d607e8d` | status=PASS；software_rendering=true；view_count=3；console_error_count=0；necessary_http_failure_count=0 |
| `evidence/webgl/404_diagnosis.json` | FIX-07 404 溯源（structured）| 1214 | `1457749fd497b13f512d0f8f2315842376d95854f8ad06d84f4b84df554b32d1` | failed_urls=[.../favicon.ico]；console 404 的 source_url 同源；非必要浏览器资源 |
| `evidence/webgl/diagnose_404_run.log` | FIX-07 404 诊断模式运行日志（raw_machine）| 4351 | `c7b92e502ca39561083dc4f89c64c6d8a953034abc32ba4107d2f5f6da3ce34d` | 诊断模式复现 404，favicon_fix_applied=false |
| `evidence/webgl/screenshots/front.png` | WebGL Canvas 截图 | 40342 | `9a5acba9f25c7c4eab95d61e69f594dff6dc246b731d7abb54e1aa6503724c35` | 正面轴承孔/主体/底座关系可辨 |
| `evidence/webgl/screenshots/side.png` | WebGL Canvas 截图 | 46904 | `c98a9cc0e54cbdf3eddf2340da23e86940fa87d1373128c9936c34d1806131d8` | 侧面轴向宽度、支撑筋、底座孔可辨 |
| `evidence/webgl/screenshots/three_quarter.png` | WebGL Canvas 截图 | 53406 | `86aeb0031606074731b34e48317f817c87097a07fe675e1173aed524dec36f05` | 斜视整体融合实体可辨 |

## E. `--scene` 导出变体（保留原始，非正式交付）

| 文件 | bytes | SHA256 |
|---|---:|---|
| `evidence/scene_export_variant/bearing_housing.glb` | 93168 | `37f4a07e3efeba79cef21e7f08ad195a750b25f84dda4a6dd430f779d3074e2d` |
| `evidence/scene_export_variant/stdout.txt` | 4595 | `a71f6e7a9c84dd77bcd9e912d87a91395d2d586cda6a86266a115ca43c479ce5` |
| `evidence/scene_export_variant/stderr.txt` | 162 | `2017d6552a47fede22a569b550728059bd1c4de239856feb8f3076bf6444cc57` |
| `evidence/scene_export_variant/exit_code.txt` | 1 | `5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9` |
| `evidence/scene_export_variant/geometry_check.json` | 7208 | `3dfc8b6937c855849837553bfb6e1c317017ed416206f0c0030983eca1e63023`（冻结检查器结果：overall=NOT_TESTED，21 OBS / 6 NOT_TESTED）|
| `evidence/scene_export_variant/README.md` | 1211 | `21ee243e0fd376e930205c0cd947fc5146b9e3234a2367c3482aff6a1ab5040d`（说明为何保留、为何不作为正式导出）|

该变体含 6 mesh（housing + 5 helper），Sculta stderr 原文提示；冻结 `check_geometry.mjs` 固定读 `meshes[0]`=base，故无法观测装配几何。保留用于审核对照，未删改。

## F. 报告与辅助脚本

| 文件 | bytes | SHA256 | 说明 |
|---|---:|---|---|
| `reports/STAGE_B_REPORT.md` | — | — | Stage B 完整报告，最终状态 `PARTIAL`（含 FIX-03 §5.2、FIX-04 §5.2.1、FIX-05 §5.2.2）|
| `reports/STAGE_B_EVIDENCE_INDEX.md` | — | — | 本文件 |
| `scripts/aux_body_measure.mjs` | 17717 | `1596c4c6dd6f03c4d59f3bbfed2406e00034f4b0b90154849a2d5194548c6bdd` | FIX-05：fail-closed 退出码；G6/几何偏差状态同步；`production_gate_pass/reasons/exit_status/exit_code` |
| `scripts/aux_cylinder_fit.mjs` | 16463 | `98dcf6f5148cf309385e379ac9cb5607f2e045222b4c684a8688e2e5434e296e` | FIX-03：AᵀA 协方差/SE/条件数/方向覆盖门禁 + independentCircleFit（Kàsa）；FIX-04/05 未改 |
| `scripts/test_aux_cylinder_fit.mjs` | 13752 | `6c0860f87f4dd6049360bf088a1a64eb84cbfd1440f3f0d575c27578942f0da8` | FIX-04：保留 47 项；逐项 status 与整体基准统一门禁；无失败样本过滤；FIX-05 未改 |
| `scripts/mesh_cylinder_bench.mjs` | 7577 | `a621c12fb381e5f60a2ee4f150c7074e047de596c50dcbdc0c8a607fb2402d62` | FIX-03 新增：多边形圆柱三角网格生成器；FIX-04/05 未改 |
| `scripts/aux_fit_gate.mjs` | 8402 | `bc57a1264e554ce517bc144b1fcd3ae8a3e82ff99c13536257983a756fda7f88` | FIX-04 新增：纯函数门禁，逐行重算状态与基准完整性；FIX-05 未改 |
| `scripts/test_aux_fit_gate.mjs` | 4474 | `b27f32d90cc02613d80c4a0b71a17df81d73510f56ac8d5330cc900f52f6f55b` | FIX-04 新增：15 项门禁正负向测试，正式证据只读；FIX-05 未改 |
| `scripts/aux_production_gate.mjs` | 4287 | `cae918916d9f2c2061d178227c765d4da248409a917c26c78e2920b668774cc5` | FIX-05 新增：生产失败关闭纯函数；G6 与几何偏差状态同源同步 |
| `scripts/test_aux_production_gate.mjs` | 8841 | `6c777d931ec7d68ae3f05ad2cac6dde4b2850e3e6ab0a5f626e8ce4a19bae8fb` | FIX-05 新增：13 项失败路径测试，纯内存模拟 |
| `scripts/independent_section_measure.mjs` | 23448 | `896fb82939004c77c62c267cfe1e136676ffe32e511d42e7be6b546a592839b8` | FIX-07 新增失败关闭门禁；截面拟合算法同 FIX-06；不读 NORMAL/Kàsa/LS 结果 |
| `scripts/independent_measure_gate.mjs` | 4798 | `193c2f3179906890dc2c6733812e464660756aa2a00e63c84e355fb44f10684c` | FIX-07 新增：独立测量纯函数生产门禁（3 项 OBSERVED 才 exit 0）|
| `scripts/test_independent_measure_gate.mjs` | 7512 | `1cd28b2f6353f17273ab19f40359422de4838fa27bede4b35b31e0182f0e8fbb` | FIX-07 新增：11 项失败路径测试，含真实进程退出码 |
| `scripts/test_independent_section_measure.mjs` | 8983 | `22e0cfe1b73f0a6d20509cdf2b966d8fa5fc71207d8f01fa514b0f0498fbc55c` | FIX-06 新增：10 项已知真值合成测试，纯内存；FIX-07 未改 |
| `scripts/render_webgl_validation.mjs` | 21419 | `84c65902d4f0212b73ea0c41b81b4a367138dbd72e0f688c6eecb0ac8e22b07c` | FIX-07 错误四类分类 + 404 溯源/修复；渲染流程同 FIX-06 |

## G. 状态边界

- 最终结论：`PARTIAL`（模型真实生成；冻结 validate_evidence=FAIL；FIX-06 WebGL 软件渲染 PASS，但冻结几何检查仍 NOT_TESTED）。
- 未修改 Stage A 任何冻结脚本、模型规格、阈值或归档文档。
- 未启动 Stage C、未归档、未修改 main、未做管道弯头/机械壳体。

## H. FIX-01 修正说明（G5/G6/G8 测量独立性）

| 项 | 值 |
|---|---|
| 分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-01` |
| 基线 | `1e30d0074f56906876b1e26fe5db31283831920c`（Stage B HEAD，未重写历史）|
| 修复缺陷 1 | 旧 G5a/G8a 用预期中心 (0,48) 与半径 35 筛选顶点（循环论证）→ 新拟合中心由径向法线交点投票得出 (0,48)，58048 vs 1152 票 |
| 修复缺陷 2 | 旧 G6b 用中间部件 `parts.body` bbox → 新 G6 从最终 GLB 圆柱轴拟合得 48 |
| 新测量来源 | 仅 `evidence/raw/sculta/bearing_housing.glb`（正式 GLB），未改模型/未重导出 |
| 实测 | G5=70.000 / G6=48.000 / G8=50.000；158 外壁点，半径 RMS=0 |
| 算法测试 | FIX-01 时 `scripts/test_aux_cylinder_fit.mjs` 11/11 PASS（中心偏移/半径变化/宽度变化/非圆柱干扰/退化→NOT_TESTED）|
| 冻结状态保持 | `geometry_check.json`=NOT_TESTED、`validate_evidence`=FAIL 均**未改动**；未把辅助结果注入冻结 manifest，未降阈值 |
| 历史保留 | 旧 5 项结果写入 `aux_body_measure.json:legacy_pre_fix01`，未静默删除 |
| 未执行 | 未重新建模/导出 GLB，未跑 Sculta/Blender/Three.js/WebGL，未改任何冻结脚本与规格 |

## I. FIX-02 修正说明（中心亚毫米精度）

| 项 | 值 |
|---|---|
| 分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-02` |
| 基线 | `783ddf9bdfa9aeb95efb3fdb4424de229ebd9853`（FIX-01 HEAD，未重写历史）|
| 修复问题 | FIX-01 中心为 1 mm 投票格（整数），只能报告整数毫米 → FIX-02 用径向法线最小二乘求连续中心 |
| 方法 | 粗投票定位主峰 → 法线残差 LS 解连续 (cx,cy) → 残差中位数剔离群重解 → 精化中心参与外壁筛选 |
| 精度要求 | G6 \|误差\|≤0.10 mm（测量算法精度，Stage A 验收容差仍 ±0.5 mm）；不满足则 G6 标 NOT_TESTED，保留 G5/G8 |
| 正式 GLB 复测 | 连续中心 (0, 47.9623)；G6=47.962（误差 0.038）、G5=70.017、G8=50.000；中心 LS RMS=0.087、不确定性=0.00694 mm、158 支持法线、0 离群 |
| 精度估计（FIX-02 原始，FIX-03 已弃用）| ~~中心标准误 = LS 残差 RMS / √n = 0.087/√158 = 0.00694 mm~~；FIX-03 证明该值不是合法二维中心标准误，改为 σ²(AᵀA)⁻¹；见 §J 与 `legacy_fix02.deprecated_stats` |
| 算法测试 | 28/28 PASS；新增亚毫米中心 6 点（48.00/48.10/48.20/48.35/48.60/47.80）、X/Y 双向 3 点、法线噪声 2、离群/冲突 3、退化 4；原始日志 `evidence/aux_fit_tests_run.txt` |
| FIX-01→FIX-02 差异 | G5 70.000→70.017、G6 48.000→47.962（整数格→连续实测）、G8 50.000→50.000 |
| 历史保留 | FIX-01 结果写入 `aux_body_measure.json:legacy_fix01`；FIX-01 前结果仍在 `legacy_pre_fix01`；提交历史未改 |
| 冻结状态保持 | `geometry_check.json`=NOT_TESTED、`validate_evidence`=FAIL 均未改；未注入 manifest、未降阈值 |
| 未执行 | 未重新建模/导出 GLB（SHA256 仍 `e5087d3f…`），未跑 Sculta/Blender/Three.js/WebGL，未改任何冻结脚本与规格 |

## J. FIX-03 修正说明（AᵀA 协方差、精度语义、真实网格测试、独立交叉验证）

| 项 | 值 |
|---|---|
| 分支 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-03` |
| 基线 | `8180c59d61c9b4d5e28d77b55ff49b0736de74e3`（FIX-02 HEAD，merge-base 一致，未重写历史）|
| 修复 1 — 协方差 | 弃用 `RMS/√n`；按 `cov(β)=σ²(AᵀA)⁻¹`、σ²=RSS/(n−2)、Aᵢ=[nyᵢ,−nxᵢ] 计算。GLB：SE_x=0.01124、SE_y=0.00892、cov={xx:1.2634e−4, xy:0, yy:7.964e−5} mm²、cond=1.5863、dof=156、方向覆盖 10/12 bin |
| 修复 2 — 精度语义 | 拆分 A 算法精度（已知真实中心合成基准 ≤0.10 mm）与 B 模型几何偏差（G6 47.962 vs 48，按 ±0.5 mm）。正式 GLB 的 SE 仅为稳定性指标；0.038 mm 偏差不再误判算法精度失败 |
| 修复 3 — 真实网格测试 | 新增 `scripts/mesh_cylinder_bench.mjs`：构造多边形圆柱三角面，法线由面叉积(flat)/相邻面平均(smooth)生成。flat 质心半径=R·cos(π/segs)<R、smooth 面法线位于 π/segs 半分段角 —— 证明非解析法线 |
| 新增测试 | 47/47 PASS（保留 FIX-02 原 28 + 新增 19）：六个真实中心 48.00/48.10/48.20/48.35/48.60/47.80、细分 24/36/48/56/64/96、旋转相位、非均匀采样、法线噪声+位置扰动、错误法线+干扰、X/Y 偏移、稀疏网格→null |
| 基准精度 | `evidence/aux_fit_tests.json` max_center_error_mm=0.0323 ≤0.10；18 个网格用例；测试原始日志 `evidence/aux_fit_tests_run.txt`（逐行真值/实测/误差/样本/状态）|
| 修复 4 — 独立交叉验证 | 新增 `independentCircleFit`（Kàsa 坐标圆拟合，非 LS 重复）：区域由数据驱动法线交点质心 (0,47.98896) 定位；LS 中心 (0,47.9623) vs Kàsa (0,48.0000)，Δ=0.0377 mm ≤0.10，agreement_pass=true。互证，非制造尺寸 |
| G5/G6/G8 | 70.017 / 47.962 / 50.000（数值不变；语义与证据升级）；algorithm_precision_pass=true |
| 历史保留 | FIX-02 → `legacy_fix02`（含 `deprecated_stats` 明示 0.00694 弃用）；FIX-01 → `legacy_fix01`；pre-FIX-01 → `legacy_pre_fix01`；提交历史未改 |
| 统计限制 | 三角网格顶点法线几何相关，`σ²(AᵀA)⁻¹` 假设独立观测 → SE 是稳定性指标，不是认证公差；已写入报告与 JSON caveat |
| 冻结状态保持 | `geometry_check.json`=NOT_TESTED、`validate_evidence`=FAIL 均未改；未注入 manifest、未降 Stage A ±0.5 mm 阈值 |
| 未执行 | 未重新建模/导出 GLB（SHA256 仍 `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89`），未跑 Sculta/Blender/Three.js/WebGL，未改任何冻结脚本/规格；输出确定性（重跑哈希一致）|

## K. FIX-04 修正说明（自动门禁完整性，窄范围）

| 项 | 值 |
|---|---|
| 分支 / 基线 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-04` / `bb28dfadffe0996a80053e089e7b196aaad70537`（FIX-03 HEAD）|
| 修复 1 — 单项状态统一 | `meshCase()` 的控制台断言与 JSON `status` 均由 `evaluateMeshRow()` 计算；新增 `geometry_source_pass`，几何来源断言失败时单项必 FAIL |
| 修复 2 — 禁止过滤失败样本 | 精度汇总不再 `.filter(error != null)`；null/NaN/Infinity/缺失结果均使网格基准失败 |
| 修复 3 — 整体基准 | `fail_count===0`、18 个预期 ID 齐全且唯一、18/18 PASS、误差全有限且 ≤0.10 mm、六中心覆盖/可区分/未量化、声明最大值与逐行重算一致、`pass` 与逐项一致；`benchmark.pass` 由以上共同决定 |
| 修复 4 — 生产二次门禁 | `aux_body_measure.mjs` 用 `evaluateFitBenchmark()` 独立重算完整性；`b.pass=true` 不再单独解锁 G6；任一失败 → `overall_pass=false` → G6 `NOT_TESTED`，G5/G8 状态保留 |
| 修复 5 — 负向测试 | `test_aux_fit_gate.mjs` 15/15 PASS（1 正向 + 14 负向）；使用 `structuredClone` 内存克隆，未篡改正式 `aux_fit_tests.json`，源 SHA256 在日志中登记 |
| 正向回归 | 47/47 原算法测试 PASS；18/18 网格用例 PASS；max error 0.0323 mm；gate reasons=none |
| 生产结果 | `benchmark_gate_pass=true`；G5=70.017 / G6=47.962 / G8=50.000；cross Δ=0.0377 mm（独立报告，未混入合成误差）|
| 历史保留 | `legacy_fix03` 写入 `aux_fit_tests.json` 与 `aux_body_measure.json`，记录 FIX-03 原 SHA256/数值/缺陷；FIX-02/01/pre 段未删 |
| 冻结证明 | GLB SHA256 仍 `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89`；`.sculta`、Sculta 原始输出、`geometry_check.json`、`evidence_manifest.json`、`check_geometry.mjs`、`validate_evidence.mjs`、`aux_cylinder_fit.mjs`、`mesh_cylinder_bench.mjs` 哈希均与 FIX-03 相同 |
| 未执行 | 未重新建模/导出 GLB；未跑 Sculta/Blender/Three.js/WebGL；未改 Stage A 规格/归档/±0.5 mm 容差；未注入冻结 manifest；未启动 Stage C；未归档 Stage B；未改 main |

## L. FIX-05 修正说明（生产失败关闭，窄范围）

| 项 | 值 |
|---|---|
| 分支 / 基线 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-05` / `e6cfb684233396b9eae0a95da1f14dc4e56dce08`（FIX-04 HEAD）|
| 新增纯函数 | `scripts/aux_production_gate.mjs`：`evaluateProductionGate()` 判定 exit 0/非零；`syncG6DeviationStatus()` 同步 G6 与偏差报告；`finalizeProductionResult()` 先定 G6 最终状态再汇总 counts/overall |
| 退出码 | 仅 `overall=OBSERVED` 且 benchmark gate、algorithm precision、fit stability 全通过 → exit 0；FAIL / NOT_TESTED / 基准缺失 / 不可解析 / 门禁失败 / 拟合不可靠 → exit 1 |
| 新增字段 | JSON 与控制台均含 `production_gate_pass`、`production_gate_reasons`、`exit_status`、`exit_code` |
| G6 一致性 | 门禁失败：`checks.G6.status=NOT_TESTED` 且 `modelGeometricDeviation.primary.status=NOT_TESTED`、`measurement_role=diagnostic_only`；门禁通过：两处均 OBSERVED，`role=validated_measurement` |
| 失败路径测试 | `scripts/test_aux_production_gate.mjs` 13/13 PASS；纯内存模拟，未读/改正式 GLB、基准 JSON 或证据；覆盖基准缺失/不可解析、三类门禁失败、overall FAIL/NOT_TESTED、G6 降级/观察同步、G5/G8 保持、G8 缺失 |
| 正常运行 | `node scripts/aux_body_measure.mjs` exit 0；overall=OBSERVED；G5=70.017 / G6=47.962 / G8=50.000；max error=0.0323；cross Δ=0.0377；gate reasons=[] |
| 冻结证明 | GLB SHA 仍 `e5087d3ffc9a6dc0bd0f30c00889ba879b9ba649ca578ac3458b19b21a13af89`；`.sculta`、`evidence/aux_fit_tests.json`、`aux_cylinder_fit.mjs`、`mesh_cylinder_bench.mjs`、`test_aux_cylinder_fit.mjs`、冻结检查器与检查结果均未改 |
| 未执行 | 未重新建模/导出 GLB；未跑 Sculta/Blender/Three.js/WebGL；未改 Stage A 规格/容差；未改 FIX-01~04 分支；未启动 Stage C；未归档 Stage B；未改 main |

## M. FIX-06 独立几何验证说明（不同算法交叉验证）

| 项 | 值 |
|---|---|
| 分支 / 基线 | `tools/sculta-foundation-03-bearing-housing-01-stage-b-01-fix-06` / `e5849837d25a7b225cc7ba07b5e9058515af739c`（FIX-05 HEAD）|
| 新算法 | `scripts/independent_section_measure.mjs`：三角面与固定 Z 截平面相交 → 端点 RANSAC 圆拟合 → 几何精化 → 强候选中取较大半径 → 49 截面 median |
| 与 FIX-05 差异 | 不读 `NORMAL`；不导入 `aux_cylinder_fit.mjs`；不用径向法线投票/LS、不用 Kàsa 结果、不用 70/48/50 作筛选或初值；G8 由聚合圆上的三角面 Z 跨度给出 |
| 共同来源限制 | 两种算法都读同一正式 GLB；属于算法间交叉验证，不是独立模型或仪器验证 |
| 固定规则 | 49 个等距内部截面；RANSAC 4000 次/seed 20261218；inlier 0.25 mm；≥14 inliers；角覆盖≥150°；dominance=0.25；≥5 接受截面 |
| 正式结果 | status=PASS；G5=69.98518、G6=48.00083、G8=50.00000；49/49 截面接受；半径 std=0.00213 mm；中心 Y std=0.00133 mm；RMS median=0.00736 mm |
| 与 FIX-05 差值 | G5 −0.0318 mm、G6 +0.0388 mm、G8 0 mm；G6 由新方法自身截面圆中心导出，未复制 47.962 |
| 合成测试 | 10/10 PASS；覆盖标准圆柱、非整数中心、轴向细分、旋转相位、非均匀采样、位置扰动、不完整截面、连接几何、小圆干扰、退化/无效面；失败用例明确 NOT_TESTED |
| 冻结边界 | `geometry_check.json`、`evidence_manifest.json`、冻结脚本、FIX-05 辅助测量与 Stage A 规格均未改；未注入冻结 manifest，未改 ±0.5 mm 容差 |

## N. FIX-06 WebGL 实际渲染说明

| 项 | 值 |
|---|---|
| 真实上下文 | Chrome 159.0.8154.107 headless=new；WebGL 2.0；Three.js 0.160.0 WebGLRenderer |
| 阶段分离 | GLTFLoader 加载、场景对象、WebGL 上下文、render() 调用、画布内容、WebGL 错误分别记录 |
| 场景 | 1 mesh `housing`，1667 vertices / 1720 triangles，加入实际 `THREE.Scene` |
| 渲染 | front / side / three_quarter 各 `render.calls=1`、`rendered_triangles=1720`、`gl.getError()=0` |
| 画布内容 | 非背景像素 94046 / 68051 / 59482；截图来自 `canvas.toDataURL('image/png')` |
| 软件渲染 | `software_rendering=true`（ANGLE / Vulkan 1.3.0 / SwiftShader Device），明确不是 GPU 硬件加速 PASS |
| 目视 | 三张截图均可打开并能辨认轴承孔、主体、支撑筋和底座孔 |
| 冻结校验器复跑 | `evidence/frozen_validator_fix06_run.txt`：overall=FAIL、exit 1、problems=1；manifest SHA 未变 |
| 边界 | 未用 Blender/SVG/CSS 替代；未改模型/GLB/冻结脚本；WebGL PASS 不代表几何全部合格 |

## O. FIX-07 验证工具失败路径修复说明（窄范围）

| 项 | 值 |
|---|---|
| 目标 A | 独立几何测量 `NOT_TESTED`/输入异常/截面不足/结果不完整一律非零退出；仅完整 3 项 OBSERVED 才 exit 0 |
| 目标 B | WebGL 浏览器 console 404 溯源到 URL 并处理；console/HTTP/页面异常/WebGL API 四类错误分别记录 |
| 门禁纯函数 | `scripts/independent_measure_gate.mjs` `evaluateIndependentMeasureGate()`：检查 status、3 项 checks、counts、measurements、reasons；NOT_TESTED 原样保留 |
| 正常测量 | `independent_section_measure.mjs` exit 0；G5=69.98518/G6=48.00083/G8=50；测量内容与 FIX-06 逐字节一致（仅增门禁字段）|
| 失败路径测试 | `test_independent_measure_gate.mjs` 11/11 PASS；纯函数 + 真实进程退出码双层；NOT_TESTED/FAIL 实测 PROCESS_EXIT=1 |
| 原 10 项回归 | `test_independent_section_measure.mjs` 10/10 PASS；`independent_geometry_tests.json` SHA 未变 |
| 404 真实来源 | `http://127.0.0.1:<port>/favicon.ico`，浏览器自动 favicon 请求；console 文本与 FIX-06 一致；非必要资源、非 Three.js/GLB/WebGL |
| 404 处理 | 正常模式 `<link rel="icon" href="data:,">` + server `/favicon.ico`→204；复跑 console_error=0、http_failure=0 |
| WebGL 复跑 | exit 0，8 阶段全 PASS；三视角 render.calls=1、triangles=1720、gl_error=0；4 条 ReadPixels 性能 warn（非错误）|
| 截图 SHA | front `9a5acba9…`、side `c98a9cc0…`、three_quarter `86aeb003…`，与 FIX-06 逐字节相同 |
| 软件渲染 | `software_rendering=true`（SwiftShader），明确非 GPU 硬件加速 |
| 冻结边界 | 算法/RANSAC/截面规则/统计、原 10 项测试、GLB/`.sculta`、`geometry_check.json`、`evidence_manifest.json`、冻结脚本、Stage A 文档均未改；未重导 GLB、未跑 Sculta/Blender、未改 main、未启动 Stage C、未归档 Stage B |
| 冻结校验器 | 任务书未要求 FIX-07 复跑冻结校验；沿用 FIX-06 `frozen_validator_fix06_run.txt`（overall=FAIL）且未改 manifest |
| 结论 | 本任务仅修复验证工具失败路径与日志完整性；不代表 Stage B 最终验收通过 |
