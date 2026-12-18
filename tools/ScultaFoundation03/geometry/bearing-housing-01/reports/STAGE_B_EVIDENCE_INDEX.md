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
| `evidence/aux_body_measure.json` | `scripts/aux_body_measure.mjs`（Stage B 新增辅助）| 2261 | `c6c6f81e5bd349f449a2e8880260b27d1160ad1acfb848047a329e6d5811625f` | overall=OBSERVED，5/5（补 G5/G6/G8）|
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

| 文件 | 说明 |
|---|---|
| `reports/STAGE_B_REPORT.md` | Stage B 完整报告，最终状态 `PARTIAL` |
| `reports/STAGE_B_EVIDENCE_INDEX.md` | 本文件 |
| `scripts/aux_body_measure.mjs` | G5/G6/G8 辅助测量；不改冻结脚本与阈值 |

## G. 状态边界

- 最终结论：`PARTIAL`（模型真实生成；冻结 validate_evidence=FAIL；WebGL NOT_TESTED）。
- 未修改 Stage A 任何冻结脚本、模型规格、阈值或归档文档。
- 未启动 Stage C、未归档、未修改 main、未做管道弯头/机械壳体。
