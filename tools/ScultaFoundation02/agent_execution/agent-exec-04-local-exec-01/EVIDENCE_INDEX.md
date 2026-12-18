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
| `BLENDER_VALIDATION.md` | 1108 | 9d70990b4034103ba8d76ff304214d975f2c699dbdc973c7744222e08186646a |
| `ENVIRONMENT.md` | 3102 | 38daba127a3229dee1229ec9c6a73a04eb6d6ff63e16dd3215e91d3d7ff70a52 |
| `evidence/blender/import_result.json` | 1024 | 07e7381fe67aa9a5babd79bef5243abb594ad8384b181167abf783184f9556d1 |
| `evidence/geometry/glb_validation.json` | 3610 | d7752159bdf62501c6c53d4f135314952ad219f351e1eb63c6480c682997c1a3 |
| `evidence/stage_d_summary.json` | 3262 | 54376958ab21020d8bf443e890ffa88ea69f75fc2ae885940ee4a50f4cfdb4c4 |
| `evidence/threejs/parse_result.json` | 616 | 1e278feb79d945eae774bb9fbac7b875a00ee0a2f7cbafafcce2ead0749411fe |
| `EXECUTION_COMMAND.md` | 3922 | c9a06834f2e5fa770c4d650cb5ea315cce083b0fb2e3c6620cd599cb9dd9dc47 |
| `GEOMETRY_VALIDATION.md` | 2604 | 0445fa887fa31c6fca0d75cf5c9b2621cf40d8fbfe90f65fae24f2696464a2a9 |
| `INPUT_INTEGRITY.md` | 1385 | f8223faff0db68c60ac817e6b1f4ccd55c432a59a886f0a8d1963a1361226193 |
| `input/flange_model.sculta` | 1037 | f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3 |
| `README.md` | 2668 | 4b82cf5d15ebe69540cc33092bd5ad895ff4b33b4802f953c7a85450f9440070 |
| `run_sculta_local.ps1` | 3472 | 6c58081f90725af4dd02623b4b49ba5298b631c09ce6fc37444897445797c668 |
| `scripts/gen_evidence_index.mjs` | 2556 | dec991eec61d2d269dd3b45eeac808af558bda2855b758e2b6027ae7a360f6c5 |
| `scripts/import_blender.py` | 2221 | 2e782f681b0d0666fd8fff0c88d1d058ba17c38ca76e22a9fc5efce18407ce50 |
| `scripts/parse_threejs.mjs` | 2815 | 4b2b1a40249a2b35df7b0cbc36c36864e336fed09df252a23e4bb76af4ff4ebb |
| `scripts/validate_glb_geometry.mjs` | 7363 | d48e249e45cb830598067a50b25b10e176792267866acf9d6f1d5969a9f08749 |
| `scripts/validate_local_exec_01.mjs` | 10218 | 4dba203203b8ee4ef3a21d958d24404e56fa177f771763fffd464fda3bfe82b8 |
| `TASK_REPORT.md` | 5088 | b5a39241a25de2a92cdf7ab8bd0fabb21aeb4469e3f6bcd4c63a93b27c8f80aa |
| `THREEJS_VALIDATION.md` | 980 | 93f168512c97d84720596bd8e0137791b7c4970db46aaea88fea63a4174eeb38 |
| `VALIDATION_REPORT.md` | 3063 | ffd01fe4fc63cb32108d46205e217072c4b75d899fcb0f6ad98423be8596ae5c |

合计：21 个文件，62475 字节。
