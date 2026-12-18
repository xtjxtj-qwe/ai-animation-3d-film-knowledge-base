# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）

任务：TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（阶段 A～C 准备包）

文件集合 = 本任务目录 Git 跟踪文件 − 下列明确排除项；字节数与 SHA256 由真实文件字节重算。

排除项（仅此两项）：
- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。
- `evidence/validation_run.json`：验证脚本动态输出（含时间戳）。

口径：本索引证明准备包文件的存在性与完整性，不代表建模成功。
用户手动执行后产生的 GLB/日志不在阶段 A～C 索引内，将在阶段 D 另行核验。

| 路径（相对任务目录） | 字节数 | SHA256 |
| --- | ---: | --- |
| `.gitignore` | 361 | 5c9adeea87aff1d98c2524963b7058e5f5eec382e0a4c8b56a04def3058a4356 |
| `ENVIRONMENT.md` | 3102 | 38daba127a3229dee1229ec9c6a73a04eb6d6ff63e16dd3215e91d3d7ff70a52 |
| `EXECUTION_COMMAND.md` | 3922 | c9a06834f2e5fa770c4d650cb5ea315cce083b0fb2e3c6620cd599cb9dd9dc47 |
| `INPUT_INTEGRITY.md` | 1385 | f8223faff0db68c60ac817e6b1f4ccd55c432a59a886f0a8d1963a1361226193 |
| `input/flange_model.sculta` | 1037 | f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3 |
| `README.md` | 2277 | 484a208b98c158ce55f3766daa800deb57377d57c687cc8818df4d23a1d3b0ae |
| `run_sculta_local.ps1` | 3470 | 347eec5a21c84c100186dd02dbd5bd2b324eb84c5d6813ab5291edb74bde655d |
| `scripts/gen_evidence_index.mjs` | 2556 | dec991eec61d2d269dd3b45eeac808af558bda2855b758e2b6027ae7a360f6c5 |
| `scripts/validate_local_exec_01.mjs` | 9608 | daf204fee4a10032f930226e168addb3f095c32c571aa27e342ab5cd7c9e5896 |
| `TASK_REPORT.md` | 3588 | ff248b2724b36a4a5a8a750a5bf279f0f0260254a7bf1ce671fda5d37fb23e37 |
| `VALIDATION_REPORT.md` | 2118 | 6ceb8845a2fc0f1ab56e96592eae51eb88e95b9d5cf0a2fa3267179430fbae95 |

合计：11 个文件，33424 字节。
