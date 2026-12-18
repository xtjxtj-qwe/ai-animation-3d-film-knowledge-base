# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）

任务：TASK-SCULTA-02-AGENT-EXEC-04

当前阶段：环节A（WorkBuddy 准备）。本索引为准备阶段快照；环节B 真实 Agent 会话完成后必须重新运行本脚本并重新验证。
交付状态：PREPARED（未执行真实 Agent；会话/usage/GLB/几何/Blender/Three.js 均为 NOT_TESTED，未伪造）。

排除规则（仅此两项）：
- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。
- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件；结果见 `VALIDATION_REPORT.md`。

除以上两项外，任务目录内所有文件均按真实字节计算字节数与 SHA256，未手工编造。

| 路径（相对任务目录） | 字节数 | SHA256 |
| --- | ---: | --- |
| `.gitignore` | 286 | a991ac55aec866431043ad500716d5124d89d492054dd7801b9fb7f583ad8983 |
| `AGENT_TASK_PROMPT.md` | 3117 | e8c1af864fe477e2fcc40c4184de4e7409419a24a300c6d86e1339294a406875 |
| `BLENDER_VALIDATION.md` | 1418 | ab297ef2ccb2bb11bb326d3dce96d03d420a0b8b6108204704b570d22f57bad1 |
| `ENVIRONMENT.md` | 2332 | b4f5f92f57e7227ff39d29007a0d69f5a9acc68721a8c20bb0162b608c904377 |
| `evidence/agent/attempt_01_failed/run_meta.json` | 931 | 405a13e82da71241c63198b40d87a16fcc377a4044ab6bc4b14ac04fd57778cf |
| `evidence/agent/attempt_01_failed/session_summary.json` | 276 | 77c8a0d580089abdd9f081ad74bd9d3603ad9116f2f019bceac2e600130b8f2e |
| `evidence/agent/flange_model.sculta` | 1037 | f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3 |
| `evidence/agent/permission_blocker.log` | 2867 | 676b774592a507bf55ec31af5aa7154d690f8dbc8f829337d447321950330e20 |
| `evidence/agent/run_meta.json` | 991 | 0ed4f011b09a0edffe2890fa3bb28e0e88c2eb810c3b105caf3810fca68b68b7 |
| `evidence/agent/session_summary.json` | 383 | c10e540b43672003e49414e028761f0609c4e85b429e3a95c0c32c5d581f5145 |
| `evidence/agent/session.jsonl` | 731522 | af1540b7067d197719e8a4bd0a840052b98a95d6fd51889123d979dbd56b1f89 |
| `evidence/agent/stderr.txt` | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |
| `evidence/agent/stdout.txt` | 731522 | af1540b7067d197719e8a4bd0a840052b98a95d6fd51889123d979dbd56b1f89 |
| `evidence/agent/tool_calls.json` | 471 | 089299c7f68a4d98e42922c585a61faf2e25e2a0057935347f0ff2bcd86b934c |
| `evidence/environment/environment_snapshot.json` | 3026 | 34e991749bafc7a13710c53bdcd36c25c5f3f48c88e7ee11d24abc524c2d41ea |
| `evidence/usage/raw_result.json` | 994 | 35acbd036b5cd30114ad85d7faa7479d82cb7f79856cb5c9aa18fcbe1278cf5a |
| `evidence/usage/README.md` | 687 | b9e8753bb1ef6470f077616340aebf344814fc8cb5654c9c30e7057891977f81 |
| `evidence/usage/usage_record.json` | 1797 | b9687c8972ec49876df7cfb635e3f1457fc25a7a9fe61704e4826ea1962814c8 |
| `EXECUTION_GUIDE.md` | 4001 | ee231f56cfbf714d069b2ff20da3a284f89be82e38b5cd91673e18754d057f2f |
| `GAP_REGISTER.md` | 3637 | 8f61730d41d830698b7928ce300b5a08b7c8b2480cf215bfccaa8c5c49c2969f |
| `GEOMETRY_VALIDATION.md` | 1906 | f79a6eb8086920d62be3f7a75354dcb206776bfb3ed533ea04ec7757223f64fd |
| `README.md` | 2682 | 28947da8eab1f453184142add311115063c5dc6ce568c2821b2c9ab3f3c47d1e |
| `scripts/extract_agent_evidence.mjs` | 8215 | 2e4ed10ab99ed01c9f23b10815b2663f36b1dfe4fa9541e3c9fe32274f0ef7f6 |
| `scripts/gen_evidence_index.mjs` | 3065 | 28d1b5fdfafbc45a32e17bb74a1687239f8c3ae32e12bcfffc406ef0d8b03047 |
| `scripts/run_agent.ps1` | 6260 | ddd62fb195a562346cc1c1b30aafeccc2d3af7d499851e9f056a1826cc8b26ce |
| `scripts/validate_agent_exec_04.mjs` | 13247 | 11d2f2b7d47f2f2a71a7e7228751643420e44bc40cd56adba47f6903b52a935b |
| `TASK_REPORT.md` | 4181 | be7a7ff5ae68ade5e7647b32e3c270573b659e7e00237cf4b0614cd00865b34a |
| `THREEJS_VALIDATION.md` | 1459 | ee124a88b2c53e35d60f082e52ac0ae36cfeeb30f6d701945d8ad1b4a84c149e |
| `TOKEN_USAGE.md` | 3541 | 54a71c06636aa4acfab1ea2172b715c8cc09522e32b150b504afbe502feeeb98 |
| `VALIDATION_REPORT.md` | 2576 | 0b11fc9ddd79875b49e21da273137cdeac6382f028ac42d3fc7bd64938d6b1f0 |

合计：30 个文件，1538427 字节。
