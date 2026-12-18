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
| `BLENDER_VALIDATION.md` | 1190 | b40e6c443507a0f3ebd11c2fe62be366b6a75deaf559b74fab41840f8e7f49d3 |
| `ENVIRONMENT.md` | 2332 | b4f5f92f57e7227ff39d29007a0d69f5a9acc68721a8c20bb0162b608c904377 |
| `evidence/agent/attempt_01_failed/run_meta.json` | 931 | 405a13e82da71241c63198b40d87a16fcc377a4044ab6bc4b14ac04fd57778cf |
| `evidence/agent/attempt_01_failed/session_summary.json` | 276 | 77c8a0d580089abdd9f081ad74bd9d3603ad9116f2f019bceac2e600130b8f2e |
| `evidence/agent/run_meta.json` | 931 | 405a13e82da71241c63198b40d87a16fcc377a4044ab6bc4b14ac04fd57778cf |
| `evidence/agent/session_summary.json` | 276 | 77c8a0d580089abdd9f081ad74bd9d3603ad9116f2f019bceac2e600130b8f2e |
| `evidence/environment/environment_snapshot.json` | 3026 | 34e991749bafc7a13710c53bdcd36c25c5f3f48c88e7ee11d24abc524c2d41ea |
| `evidence/usage/README.md` | 687 | b9e8753bb1ef6470f077616340aebf344814fc8cb5654c9c30e7057891977f81 |
| `EXECUTION_GUIDE.md` | 4001 | ee231f56cfbf714d069b2ff20da3a284f89be82e38b5cd91673e18754d057f2f |
| `GAP_REGISTER.md` | 2119 | c5dc12d2772f50d1c1bce94fe048bdb3fb3c8da333b9c4a9f49cd375d5ca07a2 |
| `GEOMETRY_VALIDATION.md` | 1567 | 9ac89dd5bf2fc2a0e6257029ab2ee61aed0044542ffb88d9e9c56f64ed044d68 |
| `README.md` | 2659 | 1805f3d5c2b0328957536e526760797aed80cd6ac47828c85ad68dccd72b26a6 |
| `scripts/gen_evidence_index.mjs` | 3065 | 28d1b5fdfafbc45a32e17bb74a1687239f8c3ae32e12bcfffc406ef0d8b03047 |
| `scripts/run_agent.ps1` | 6754 | d70759cff4fb1877405c97eec74e099a187aa363ad4b7743f3f338e8042a7c8e |
| `scripts/validate_agent_exec_04.mjs` | 12559 | 4cd5d26f8be13921a4943498c8952865264c8441d2f5d959a5a03aeefd6cc7e1 |
| `TASK_REPORT.md` | 2268 | 08c46c685a3c9611a590c0c4afadc7c02bf9d4c6630c49a9a76830b1dd58990d |
| `THREEJS_VALIDATION.md` | 1205 | e29d9bca79dbc0fec61d3decb3a67a4fb3c0784da764f66a235e4a88d1294654 |
| `TOKEN_USAGE.md` | 2383 | e2a912181ee32c99b26bc1fca37c47a8a93e88287d58bb3f2a8e110ab1b36a6d |
| `VALIDATION_REPORT.md` | 2085 | 9cc13e28447a1292c6a3a8042b835ce7df238d4a9743e488538df93f59c20d5e |

合计：21 个文件，53717 字节。
