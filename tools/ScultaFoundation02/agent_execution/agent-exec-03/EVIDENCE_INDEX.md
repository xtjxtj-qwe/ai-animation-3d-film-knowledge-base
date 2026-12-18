# EVIDENCE_INDEX — 证据清单（字节数 + SHA256）

任务：TASK-SCULTA-02-AGENT-EXEC-03

本任务为 BLOCKED 交付（原始 BLOCKED 语义未因 FIX-01 改变）：仅含环境核查与阻塞证据；无 Agent 会话、无 usage、无 GLB。

排除规则（仅此两项，均已明确）：
- `EVIDENCE_INDEX.md`：索引文件自身（自引用会导致哈希不稳定）。
- `evidence/validation_run.json`：验证脚本每次运行动态重写、含时间戳的输出文件，为保证索引哈希稳定而排除；其验证结果见 `VALIDATION_REPORT.md` 与 `POST_COMMIT_VALIDATION.md`。

除以上两项外，本任务目录内所有需跟踪的交付文件（含 `POST_COMMIT_VALIDATION.md` 及本 FIX-01 新增证据）均已纳入。所有字节数与 SHA256 均由脚本从真实文件字节计算，未手工编造。

| 路径（相对任务目录） | 字节数 | SHA256 |
| --- | ---: | --- |
| `.gitignore` | 215 | 847a4bb951b28c0aa65ced6a03a8d1a92068f064f31ac0f65f4cf20f68c3179e |
| `AGENT_EXECUTION.md` | 3143 | 6831fd2cd75043af6c05a49066dd54c32aaa343b50bd16925e5c88d873834982 |
| `BLENDER_VALIDATION.md` | 707 | 17633fb4cc1e3190cf0e66392e4883494dcae02a520d87241f830b533b00f6e9 |
| `evidence/agent/flange_agent_prompt.txt` | 2104 | 1719811afdf2dab2794737eacfb64a674711639f4e7ba52c327cab5476d80373 |
| `evidence/environment/baseline_check.json` | 1486 | cd30b7c6ad3fe0a03b9bd3ef79c912c1fd8b4bba87fc2be478916a7a23275357 |
| `evidence/environment/headless_probe.json` | 1669 | 5b73cba261184792703850689a78e754d20822aac1f7726c0a44f06ab6fc2a26 |
| `evidence/final_validation.json` | 3177 | 472101ba4f6016c699c92b4ec79289559e0fead15e552c66e80603f222d2313c |
| `evidence/session/isolation_probe.stderr.txt` | 78 | 75c3c29150e59fbd8fe70ab04dd0709cc0fccef20507bdbc385a5c8a5d711019 |
| `evidence/session/isolation_probe.stdout.json` | 0 | e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855 |
| `FIX01_REPORT.md` | 2854 | aef482adbeb365e3fdaf3deb9cda5349f1637618dcaadb7e4a9a9f211d1af0ef |
| `GAP.md` | 3482 | 92a83667b0816d45c3b8963a90adf3a85d009285620f5aad965861eb480328a9 |
| `GEOMETRY_VALIDATION.md` | 1792 | a6add9502ba415475dd7bb043addf4eb15af94c4e6fd52598b73b9ea6ee6dd4a |
| `POST_COMMIT_VALIDATION.md` | 3023 | eff1866b077702bc41e2695ee8fa5d7eb468a0d36f5d01ae62bb9af47181522d |
| `README.md` | 4334 | 78e1c3680a8f362666151185a331c74d65701ec8f9f60c6aa59b7e67801e7f11 |
| `scripts/check_baseline.mjs` | 3045 | 245ed80f47826d5a41e7d7a17ac51604e5c97a52a55a87b6fc2f50fe60d12d06 |
| `scripts/gen_evidence_index.mjs` | 3200 | 5129cfb0c547f05d7ef012785b4f381f4ee9a514983cbd5e24f2d152729de71b |
| `scripts/validate_agent_exec_03.mjs` | 8600 | 38415481c7addfa0dbebf92bca0ecf9a82618f685b958c4136564909e932202c |
| `TASK_REPORT.md` | 2945 | e4227867ab2ea5e4405307e3c6529a51984545750ff75a2b2b1b1165bc5f3aa7 |
| `THREEJS_VALIDATION.md` | 895 | 528bc3764a718b3bcb8f9b30ec58e3bdeccc2ce0f44ab410610924e053a77783 |
| `TOKEN_USAGE.md` | 2209 | 007c27592dc103dc7f9fc9e516d7fc7e4a6fc3146f1909fab63fc4032f508ce2 |
| `VALIDATION_REPORT.md` | 4399 | 05f4b901fc0f79c74d6e5d545ca8b8e7c5a5e6477a6f5dcf01ab79b3fdacd4cc |

合计：21 个文件，53357 字节。
