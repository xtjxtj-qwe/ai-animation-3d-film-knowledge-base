# EVIDENCE_INDEX — 证据清单（路径 / 字节数 / SHA256 / 类型 / 来源）

任务：TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（阶段 A～D）+ FIX-01 原始证据补交

文件集合 = 本任务目录 Git 跟踪文件 − 下列明确排除项；字节数与 SHA256 由真实文件字节重算。

排除项（仅此两项）：
- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。
- `evidence/validation_run.json`：验证脚本动态输出（含时间戳）。

证据类型口径：
- **原始执行证据**：用户本机 / 验证引擎真实运行产生的原始二进制或 stdout 日志，内容未被改写。
- **自动生成的校验结果**：校验脚本对原始证据计算得到的 JSON，含时间戳或校验元数据，非原始日志。
- **人工撰写的说明报告**：人工撰写的过程说明、验收结论与任务报告。
- **原始输入**：从上游真实产物逐字节复制的建模输入。
- **人工撰写的工具脚本 / 项目配置**：校验脚本与忽略规则。

注意：`output/`、`run/` 为本机原始产物目录（.gitignore 排除），其逐字节副本存放于 `evidence/raw/`，以本索引为准；报告中的推测数据不得当作原始日志。

| 路径（相对任务目录） | 字节数 | SHA256 | 证据类型 | 来源说明 |
| --- | ---: | --- | --- | --- |
| `.gitignore` | 523 | 33264167610750adadabac109159fd38f4f1f56870e129cfff898d2a99d2eb39 | 项目配置 | 排除动态输出、本机原始产物与凭据 |
| `BLENDER_VALIDATION.md` | 1108 | 9d70990b4034103ba8d76ff304214d975f2c699dbdc973c7744222e08186646a | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `ENVIRONMENT.md` | 3102 | 38daba127a3229dee1229ec9c6a73a04eb6d6ff63e16dd3215e91d3d7ff70a52 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `evidence/blender/import_result.json` | 1024 | 07e7381fe67aa9a5babd79bef5243abb594ad8384b181167abf783184f9556d1 | 自动生成的校验结果 | import_blender.py 导入结果 JSON（非原始 stdout；原始日志见 evidence/raw/blender/） |
| `evidence/geometry/glb_validation.json` | 3610 | d7752159bdf62501c6c53d4f135314952ad219f351e1eb63c6480c682997c1a3 | 自动生成的校验结果 | validate_glb_geometry.mjs 的真实运行输出 |
| `evidence/raw/blender/run.log` | 1035 | c1fed1dc77edfef98a609f2ff11409d8a39a479427cde48f2061b3a2412110fe | 原始执行证据 | Blender 4.5.10 导入验证的真实 stdout 原始日志 |
| `evidence/raw/raw_evidence_validation.json` | 3622 | 6a424372f3a59bd0cb3aab7137dbc4947e65073c7f4ab0a63b9f6caa6d5836bb | 自动生成的校验结果 | validate_raw_evidence.mjs 对原始证据的只读校验输出（非原始执行日志） |
| `evidence/raw/sculta/exit_code.txt` | 2 | 9a271f2a916b0b6ee6cecb2426f0b3206ef074578be55d9bc94f6f3fe3ab86aa | 原始执行证据 | 用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动） |
| `evidence/raw/sculta/flange_model.glb` | 70520 | 8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837 | 原始执行证据 | 用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动） |
| `evidence/raw/sculta/run_meta.json` | 1056 | ebe6bd01016c9700b972e28a39780951b6f83bfd5b4fbe81a736cad8791b5776 | 原始执行证据 | 用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动） |
| `evidence/raw/sculta/stderr.txt` | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 | 原始执行证据 | 用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动） |
| `evidence/raw/sculta/stdout.txt` | 2114 | 6eda23c59a5765fb15017da15fdb346beb8a2938f21c92c9aa6935f2c253452d | 原始执行证据 | 用户本机 PowerShell 执行 Sculta CLI 的真实原始产物（从 output/、run/ 复制，未改动） |
| `evidence/raw/threejs/run.log` | 616 | 1e278feb79d945eae774bb9fbac7b875a00ee0a2f7cbafafcce2ead0749411fe | 原始执行证据 | Three.js 0.160 GLTFLoader 解析的真实 stdout 原始日志 |
| `evidence/stage_d_summary.json` | 3262 | 54376958ab21020d8bf443e890ffa88ea69f75fc2ae885940ee4a50f4cfdb4c4 | 自动生成的校验结果 | 阶段 D 汇总（三项独立验证结果的机器可读汇总） |
| `evidence/threejs/parse_result.json` | 616 | 1e278feb79d945eae774bb9fbac7b875a00ee0a2f7cbafafcce2ead0749411fe | 自动生成的校验结果 | parse_threejs.mjs 解析结果 JSON（非原始 stdout；原始日志见 evidence/raw/threejs/） |
| `EXECUTION_COMMAND.md` | 3922 | c9a06834f2e5fa770c4d650cb5ea315cce083b0fb2e3c6620cd599cb9dd9dc47 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `GEOMETRY_VALIDATION.md` | 2604 | 0445fa887fa31c6fca0d75cf5c9b2621cf40d8fbfe90f65fae24f2696464a2a9 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `INPUT_INTEGRITY.md` | 1385 | f8223faff0db68c60ac817e6b1f4ccd55c432a59a886f0a8d1963a1361226193 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `input/flange_model.sculta` | 1037 | f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3 | 原始输入 | 从 EXEC-04 真实 Agent 产物逐字节复制；SHA256 与源文件一致 |
| `README.md` | 2668 | 4b82cf5d15ebe69540cc33092bd5ad895ff4b33b4802f953c7a85450f9440070 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `run_sculta_local.ps1` | 3472 | 6c58081f90725af4dd02623b4b49ba5298b631c09ce6fc37444897445797c668 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `scripts/gen_evidence_index.mjs` | 5335 | c633fd29f480e08bba4a2170cdc1a6e118e8250b21bea65c155a81983b1580ff | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `scripts/import_blender.py` | 3948 | 39d22427c46712ccbeb2f6eadae71e649e4b675372f1e89d14b4272344a25853 | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `scripts/parse_threejs.mjs` | 2815 | 4b2b1a40249a2b35df7b0cbc36c36864e336fed09df252a23e4bb76af4ff4ebb | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `scripts/validate_glb_geometry.mjs` | 7363 | d48e249e45cb830598067a50b25b10e176792267866acf9d6f1d5969a9f08749 | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `scripts/validate_local_exec_01.mjs` | 10234 | fc03bcded6a24680ccfb708e94df181dd39ea24d99577ad89273b954b729a377 | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `scripts/validate_raw_evidence.mjs` | 7602 | bdd6c76cff34fd37f080b98a470b9885a493c16f5eedd3f05e6cf3cab0c45e7f | 人工撰写的工具脚本 | 任务内只读校验 / 索引生成脚本（不执行建模） |
| `TASK_REPORT.md` | 8245 | 1810e6e2e19e0ed566cbd412fe934bc62c9778fb11698c731395ebfbfd27024c | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `THREEJS_VALIDATION.md` | 980 | 93f168512c97d84720596bd8e0137791b7c4970db46aaea88fea63a4174eeb38 | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |
| `VALIDATION_REPORT.md` | 5083 | 006edb680823a24fba30946952480b843dbccf0eab43d2d51aaf6ce9b4ff576f | 人工撰写的说明报告 | 人工撰写的任务说明 / 验收报告 |

合计：30 个文件，158903 字节。
