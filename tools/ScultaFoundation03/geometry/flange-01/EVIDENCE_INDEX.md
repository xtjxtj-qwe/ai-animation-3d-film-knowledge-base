# EVIDENCE_INDEX — TASK-SCULTA-03-GEOMETRY-01

证据分三类，严格区分：**原始执行证据**（用户本机真实运行产物）、**自动生成校验结果**（脚本输出）、**人工说明/回传报告**。校验报告不冒充原始日志。
阶段 B 已由用户本机执行并回传；以下 SHA256 为 Agent 收到证据后实测值。

## A. 原始执行证据（阶段 B 用户本机产生）

| 相对路径 | 类型 | 说明 | 状态 | SHA256（前 12 位）|
|---|---|---|---|---|
| `evidence/raw/sculta/stdout.txt` | 原始执行 | Sculta eval stdout（2066 B，UTF-16LE，含 observation JSON）| PRESENT | `611e2f2d28c5` |
| `evidence/raw/sculta/stderr.txt` | 原始执行 | Sculta stderr（0 B，允许为空）| PRESENT | `e3b0c44298fc` |
| `evidence/raw/sculta/exit_code.txt` | 原始执行 | CLI 退出码 `0` | PRESENT | `5feceb66ffce` |
| `evidence/raw/sculta/run_meta.json` | 原始执行 | 命令/版本/输入 SHA256 元数据（787 B）| PRESENT | `23d3a9ee8390` |
| `evidence/raw/sculta/flange_model.glb` | 原始执行 | 真实生成 GLB 二进制（59180 B，保留原件）| PRESENT | `4b603c7921b4` |
| `evidence/blender/run.log` | 原始执行 | Blender 4.5.10 导入原始日志（514 B）| PRESENT | `edd2b995a3ba` |
| `evidence/threejs/run.log` | 原始执行 | Three.js 解析原始日志（140 B）| PRESENT | `7dd6a874c401` |

> 路径更正：阶段 A 文档曾将 Blender/Three.js 日志写作 `evidence/raw/{blender,threejs}/run.log`；`run_local.ps1` 实际输出到 `evidence/{blender,threejs}/run.log`。以本索引与 Git 树中真实路径为准。

## B. 自动生成校验结果（阶段 B 脚本输出）

| 相对路径 | 类型 | 说明 | 状态 | SHA256（前 12 位）|
|---|---|---|---|---|
| `evidence/geometry_check.json` | 校验结果 | 尺寸/拓扑独立观测：17/17 OBSERVED，overall PASS | PRESENT | `4140677846c8` |
| `evidence/blender_import.json` | 校验结果 | Blender 真实导入统计：status PASS | PRESENT | `77bdf9479914` |
| `evidence/threejs_parse.json` | 校验结果 | GLTFLoader 解析统计：status PASS，webgl=NOT_TESTED | PRESENT | `2461305fa41b` |
| `evidence/evidence_manifest.json` | 校验结果 | 11/11 必需文件 SHA256 清单 + 完整性判定 PASS | PRESENT | `a5cbd9c626a6` |

## C. 人工报告 / 用户回传（非机器原始日志）

| 相对路径 | 类型 | 说明 |
|---|---|---|
| `evidence/stage_b_console_feedback.txt` | 用户回传 | 用户粘贴的终端 STEP 0–5 输出；证明退出码与校验摘要，不可替代 A 类原始文件 |
| `README.md` | 说明 | 任务目标、规格、目录、执行步骤 |
| `flange_model.sculta` | 输入脚本 | 阶段 A 编写的模型源（1402 B，SHA256 `1e5966c5bcc777d4fa9d3563ab768dc0a4c645513ad65a2bbba851da615a2373`）|
| `EVIDENCE_INDEX.md` | 说明 | 本索引 |
| `VALIDATION_REPORT.md` | 说明 | 阶段 B 逐项验收 |
| `TASK_REPORT.md` | 说明 | 任务过程与结论 |

## 完整性复核（Agent 收到证据后）

- `node scripts/check_geometry.mjs`：exit 0，17/17 OBSERVED，overall PASS；未改 GLB/stdout。
- `node scripts/validate_evidence.mjs`：exit 0，`required=11, present=11, missing=0, problems=0`，GLB 头 `glTF/v2/59180`，退出码 `0`，输入哈希三方一致。
- `evidence/geometry_check_run.txt` 为 `.gitignore` 排除的重定向临时文件，不入库、不作为证据。
- 根 `.gitignore` 的 `*.log` 规则会误伤原始日志；任务内 `.gitignore` 已显式白名单 `evidence/blender/run.log` 与 `evidence/threejs/run.log`，二者均入库。
- 验收后修正 `scripts/import_blender.py` 的单位字段名（新增 `bbox_*_m`/`size_m` 并让 `size_mm` 输出真实毫米值）；阶段 B 原始 `evidence/blender_import.json` 未重跑、未覆盖，仍为原字段名。
