# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）

任务：TASK-SCULTA-02-AGENT-EXEC-04

本索引记录当前提交中的实际证据文件。文件集合 = 本任务目录的 Git 跟踪文件 − 下列明确排除项；
字节数与 SHA256 均由真实文件字节重新计算，未手工编造。

排除项（仅此两项）：
- `EVIDENCE_INDEX.md`：索引文件自身（自引用导致哈希不稳定）。
- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件；结果见 `VALIDATION_REPORT.md`。

口径说明：未跟踪的本地原始文件（如 `evidence/agent/permission_blocker.log`）不属于本索引；
其可提交等价证据为 `evidence/agent/permission_blocker.txt`（已纳入下表，见 FIX-01）。
端到端建模状态见 `TASK_REPORT.md`；索引仅证明证据文件的存在性与完整性，不代表端到端 PASS。

| 路径（相对任务目录） | 字节数 | SHA256 |
| --- | ---: | --- |
| `.gitignore` | 501 | 1cc0fddf1c87b045d232020cc0ec58559b62ccedbe42fe315060f7ff21123558 |
| `AGENT_TASK_PROMPT.md` | 3117 | e8c1af864fe477e2fcc40c4184de4e7409419a24a300c6d86e1339294a406875 |
| `BLENDER_VALIDATION.md` | 1642 | 86590a79147e5c706723a7f127be66f6ce6815f6c6873aaa5c7af97f352a967d |
| `ENVIRONMENT.md` | 2332 | b4f5f92f57e7227ff39d29007a0d69f5a9acc68721a8c20bb0162b608c904377 |
| `evidence/agent/attempt_01_failed/run_meta.json` | 931 | 405a13e82da71241c63198b40d87a16fcc377a4044ab6bc4b14ac04fd57778cf |
| `evidence/agent/attempt_01_failed/session_summary.json` | 276 | 77c8a0d580089abdd9f081ad74bd9d3603ad9116f2f019bceac2e600130b8f2e |
| `evidence/agent/flange_model.sculta` | 1037 | f32643432943da2d29066cab8c6ec68774e34c29c7e2bf5e8ea0d3b9dd31edd3 |
| `evidence/agent/permission_blocker.txt` | 3462 | 02617863173fc4ad67d3ce2567d80290affed5b9ae2c4683984da0ee70ba1cec |
| `evidence/agent/run_meta.json` | 1921 | 5fac247eb0fe4caea0d2ad294cb0bf07a2f0e21a24436317f088fb7a953f6dcd |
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
| `GAP_REGISTER.md` | 5901 | a27d6ccf115c802f681f8b7c28bed5bce0c1a123bbe31422a7b8477ad8104d3a |
| `GEOMETRY_VALIDATION.md` | 2300 | 5c29f6a30f661e9244ed5450fe63aa7e3bc316746a990557e2c34f168e29176b |
| `README.md` | 3424 | 2a74bec983889d8b02d06bc7ad3b65d18be5bcc0648070b9d1520c28f7b4a3e2 |
| `scripts/extract_agent_evidence.mjs` | 8215 | 2e4ed10ab99ed01c9f23b10815b2663f36b1dfe4fa9541e3c9fe32274f0ef7f6 |
| `scripts/gen_evidence_index.mjs` | 3532 | fbe9bc187d8075ec8936b51ed596597ee096e3d5a57638b97928c5a9736aba6f |
| `scripts/run_agent.ps1` | 6926 | caeb0262e747267ef5567c486886b1018178e68af00b4313f9740b718c7575fd |
| `scripts/validate_agent_exec_04.mjs` | 22451 | f3d66a294f36aa051df7d29b79f606cc4d486e4113aacd3bed1f45b0f174dbd2 |
| `TASK_REPORT.md` | 6238 | 5185fc7f7327621cd13cb16faa345d7627ae50682cbe4e7fef88e9e51691fd76 |
| `THREEJS_VALIDATION.md` | 1609 | 8fe6a7de0775dc380c41c734bed331828b426bd147c2999a31590721e7d6256f |
| `TOKEN_USAGE.md` | 3982 | a38b26d5450c8e3798f3e68be4749da4080d44a9bb26472d330fa47b19eda138 |
| `VALIDATION_REPORT.md` | 4164 | db92fc06f2a4333c3eb5cebfa95c9041bfd7bbb763189e50a6b5bf8f05b7cceb |

合计：30 个文件，1558364 字节。
