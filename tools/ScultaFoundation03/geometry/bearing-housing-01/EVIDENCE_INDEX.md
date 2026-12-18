# EVIDENCE_INDEX — TASK-SCULTA-03-GEOMETRY-02（阶段 A 登记）

> **归档状态（ARCHIVE-01）**：阶段 A 为 `ACCEPTED / ARCHIVED`，最终归档基线 `a068e886bad6c0c1a49e3d9a1681def07b7f579f`；FIX-01～FIX-04 全部通过。下表 A/B 类阶段 B 证据全部保持 `NOT_TESTED`（C 类 authored_input 文档已存在但不构成实测证据），阶段 B 未启动、无正式 GLB、无新增模型产物。以下登记内容原样保留。

阶段 A 不产生正式证据。下表登记阶段 B 必须生成的文件、类型与校验方式；状态均为 `NOT_TESTED`。
人工回传摘要必须单独标记，不得冒充机器原始输出。

## A. 原始机器证据（阶段 B 用户本机执行）

| 相对路径 | 证据类型 | 生成方式 | 是否原始机器输出 | 当前状态 |
|---|---|---|---|---|
| `evidence/raw/sculta/stdout.txt` | raw_machine | `sculta eval --strict --json --critique --scene --out` | 是 | NOT_TESTED |
| `evidence/raw/sculta/stderr.txt` | raw_machine | 同上 | 是（可为空）| NOT_TESTED |
| `evidence/raw/sculta/exit_code.txt` | raw_machine | `run_local.ps1` 捕获 `$LASTEXITCODE` | 是 | NOT_TESTED |
| `evidence/raw/sculta/run_meta.json` | raw_machine | `run_local.ps1` 写入命令/版本/输入 SHA | 是 | NOT_TESTED |
| `evidence/raw/sculta/bearing_housing.glb` | raw_machine | Sculta `--out` 实际导出 | 是 | NOT_TESTED |
| `evidence/blender/run.log` | raw_machine | Blender 4.5.10 导入重定向日志 | 是 | NOT_TESTED |
| `evidence/threejs/run.log` | raw_machine | Three.js 0.160 解析重定向日志 | 是 | NOT_TESTED |

## B. 自动校验结果（阶段 B 脚本输出）

| 相对路径 | 证据类型 | 生成方式 | 是否原始机器输出 | 当前状态 |
|---|---|---|---|---|
| `evidence/geometry_check.json` | generated_check | `scripts/check_geometry.mjs` | 否 | NOT_TESTED |
| `evidence/blender_import.json` | generated_check | `scripts/import_blender.py` | 否 | NOT_TESTED |
| `evidence/threejs_parse.json` | generated_check | `scripts/parse_threejs.mjs` | 否 | NOT_TESTED |
| `evidence/evidence_manifest.json` | generated_check | `scripts/validate_evidence.mjs` | 否 | NOT_TESTED |

## C. 人工报告 / 输入

| 相对路径 | 类型 | 说明 |
|---|---|---|
| `bearing_housing.sculta` | authored_input | authored SHA256 `287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8`；阶段 A 编写，未执行 |
| `MODEL_SPEC.md` | 人工报告 | 参数、结构、倒角归属、理论拓扑 |
| `VALIDATION_PLAN.md` | 人工报告 | 指标、容差、判定规则 |
| `VALIDATION_REPORT.md` | 人工报告 | 阶段 B 后填写实测结果（当前不存在）|
| `TASK_REPORT.md` | 人工报告 | 阶段 A 准备记录 |
| `EVIDENCE_INDEX.md` | 人工报告 | 本登记表 |
| `evidence/stage_b_console_feedback.txt` | 人工回传 | 如用户粘贴终端摘要，必须标为人工回传，不可替代 A 类原始证据 |

## D. 校验要求（阶段 B 后执行）

- 11 项必需文件存在、SHA256 真实计算；**唯一允许为空的是 `stderr.txt`**（登记 `bytes=0`、`empty_allowed=true`），其余 10 项必须 `bytes>0`，否则 FAIL（FIX-01-A）。
- GLB 头：`magic=glTF`、`version=2`、`declared=actual`。
- Sculta `exit_code=0`；`run_meta.input_sha256` 必须等于 authored SHA。
- stdout 必须含 `"ok":true` 与 `"parts"` observation。
- `geometry_check.overall=PASS`、`blender_import.status=PASS`、`threejs_parse.status=PASS`、`threejs_parse.webgl_render=NOT_TESTED`。
- **版本门禁（FIX-01-B 建立 / FIX-03 严格边界）**：`blender_import.json` 的实际 `blender_version` triplet 必须为 `4.5.10`；`threejs_parse.json` 的实际 `three_version` triplet 必须为 `0.160.0`。两侧策略模块均要求**整串完整匹配 + ASCII `[0-9]` 数字**：Python `re.fullmatch()`、JS `fullConsume()`（`m.index===0 && m[0]===value`），拒绝末尾换行、前后空白、全角/阿拉伯-印度数字。`validate_evidence.mjs` 用同一策略复核两者，任一不符即 FAIL。`import_blender.py` / `parse_threejs.mjs` 自身在版本不符时写 `status=FAIL` 并返回非零退出码（4 / 2），记录实际版本与要求版本。
- GLB 必须进入 Git 证据目录；根 `.gitignore` 的 `*.log` 规则由本目录 `.gitignore` 白名单覆盖。
- 任何缺失项保持 `NOT_TESTED` / `FAIL`，不写入虚构值。

## E. 测试产物与工具文件（不混入阶段 B 证据）

| 文件 | 类型 | 状态 |
|---|---|---|
| `scripts/version_policy.py` / `.mjs` | 生产版本策略模块（纯函数）| FIX-03 整串匹配 + ASCII 数字，版本门禁唯一实现，生产脚本与单测共同导入 |
| `scripts/test_version_policy.py` / `.mjs` | 版本策略单元测试 | 直导生产模块，各 30/30 PASS（原 16 + FIX-03 边界 14）；FIX-04 由 A26 精确锁定为恰好 30 项、ID 唯一连续、逐项 expected 校验 |
| `scripts/synthetic_test.mjs` | FIX-01 十场景合成测试 | 10/10 PASS；输出 `.synthetic_test_output.json`（gitignored）|
| `.synthetic-test/` | 合成临时目录 | 测试后清理，gitignored |
| `.fix04-neg/` | FIX-04 A26 负向测试临时副本 | 验证缺失/重复 ID、篡改 expected 均触发 A26 FAIL；测试后删除，不提交 |

**FIX-04 A26 完整性锁定**：静态检查 A26 解析两侧 `CASES`，断言数量恰好 30、ID 唯一且 P1–P30/J1–J30 连续完整、FIX-02 原 16 项与 FIX-03 新增 14 边界逐项存在且 expected 值正确。三项负向测试（临时副本，正式文件未改）均触发 A26 FAIL，证明检查可识别任意测试项缺失、重复、数量错误或 expected 篡改。历史 FIX-02 16/16 记录保留，未篡改为 30/30。

以上均为验证工具与测试结果，不是阶段 B 原始证据，不登记 A/B 类证据表。阶段 B 正式证据仍为 `NOT_TESTED`。
