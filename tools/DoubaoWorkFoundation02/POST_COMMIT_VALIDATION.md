# TASK-DOUBAO-WORK-02 最终 HEAD 提交后验证记录

## 1. 验证对象

| 项目 | 值 |
|---|---|
| 任务 | TASK-DOUBAO-WORK-02-FIX-01 |
| 仓库 | `xtjxtj-qwe/ai-animation-3d-film-knowledge-base` |
| 分支 | `tools/doubao-work-foundation-02` |
| 验证时 HEAD | `15417813e1f914199dd6cbf31a28ccf6a3fe03ca` |
| 任务基线 | `15417813e1f914199dd6cbf31a28ccf6a3fe03ca` |
| HEAD 与基线一致 | 是（`git rev-parse HEAD` 实测相等） |
| 工作目录 | `tools/DoubaoWorkFoundation02/` |
| 任务目录工作区状态 | 干净：`git status --short -- tools/DoubaoWorkFoundation02` 输出为空（无已暂存、未暂存或未跟踪变更） |
| 仓库根其他状态 | 存在与本任务无关的既有未跟踪项（`.workbuddy-ai/`、`.workbuddy/memory/*.md`、`experiments/`、`production/`、`*.miora`），本次未触碰 |

说明：本次验证只针对父提交 `15417813e1f914199dd6cbf31a28ccf6a3fe03ca`；未重新执行 CLI 安装、登录授权、Agent 建模、Blender/Three.js 导入，也未修改原有 69 个任务文件、原始运行证据、模型文件、Token 审计或原有证据索引。保存本记录的提交是独立的新提交，其父提交为上述基线。

## 2. 验证命令与结果摘要

### 2.1 完整验证（`--no-write`）

- 工作目录：`tools/DoubaoWorkFoundation02/`
- 命令：`node scripts/validate_doubao_work_foundation_02.mjs --no-write`
- 开始时间（UTC）：`2026-12-17T23:42:05.925Z`
- 结束时间（UTC）：`2026-12-17T23:42:10.918Z`
- 开始时间（本地，UTC+8）：`2026-12-18T07:42:05.941+08:00`
- 结束时间（本地，UTC+8）：`2026-12-18T07:42:10.918+08:00`
- 退出码：`0`
- 验证结果：**109/109 PASS, 0 FAIL**
- 证据索引独立验证：**50/50 PASS, 0 FAIL**（TOTAL=50，EXPECTED_TOTAL=50，PASS=50，FAIL=0，FAILED_FILES=none）
- 验证时 HEAD：`15417813e1f914199dd6cbf31a28ccf6a3fe03ca`（运行后再次读取一致）
- 写入行为：`--no-write` 模式，未写入任何文件

### 2.2 独立证据索引验证

- 工作目录：`tools/DoubaoWorkFoundation02/`
- 命令：`node scripts/verify_evidence_index.mjs`
- 开始时间（UTC）：`2026-12-17T23:42:10.918Z`
- 结束时间（UTC）：`2026-12-17T23:42:11.137Z`
- 退出码：`0`
- 结果：**TOTAL=50，EXPECTED_TOTAL=50，PASS=50，FAIL=0，FAILED_FILES=none，RESULT=PASS**

## 3. 完整验证原始输出（`validate_doubao_work_foundation_02.mjs --no-write`）

```text
PASS | current branch is task branch | tools/doubao-work-foundation-02
PASS | baseline commit is ancestor of HEAD | baseline=002cef5164aac90f179b925fa5e22651c4d12c05 head=15417813e1f914199dd6cbf31a28ccf6a3fe03ca
PASS | main branch unchanged | 2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-01 | bb775ff7ad267064d7d2550829d5de1f02264aad
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-02 | 4de651edad276a6929c2a1520d9ae227efaaef53
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-03 | 2339c06f8b8953967c77b45e996d132cfea07b8c
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-04 | d93430a4e1ce7442d3448a551a1121145c8e88aa
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-05 | e8a46fa46f863d105dab94d8ee3ae86402794953
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-06 | 269378bdda0055d79ab56f6ecce7f8f4a691939f
PASS | protected ref unchanged: refs/remotes/origin/learning/terrain-foundation-07 | b4a9de7d637454105a6c7318a226e4d0f45a3625
PASS | tracked changes since baseline only inside task directory | none
PASS | ScultaFoundation01/02 unchanged since baseline | none
PASS | DoubaoWorkFoundation01 historical evidence unchanged since baseline | none
PASS | required file exists: README.md
PASS | required file exists: CLI_INSTALLATION.md
PASS | required file exists: AUTHORIZATION_STATUS.md
PASS | required file exists: RUNTIME_CAPABILITY_REPORT.md
PASS | required file exists: MINIMAL_NON_INTERACTIVE_TEST.md
PASS | required file exists: TOKEN_USAGE_AUDIT.md
PASS | required file exists: FLANGE_AGENT_DRY_RUN.md
PASS | required file exists: GAP.md
PASS | required file exists: evidence/EVIDENCE_INDEX.md
PASS | required file exists: .gitignore
PASS | required file exists: .gitattributes
PASS | required file exists: evidence/cli/cli_installation.json
PASS | required file exists: evidence/cli/doubao_version.stdout.txt
PASS | required file exists: evidence/auth/auth_summary.json
PASS | required file exists: evidence/auth/auth_status_verify.stdout.txt
PASS | required file exists: evidence/usage/minimal_noninteractive.stdout.json
PASS | required file exists: evidence/usage/minimal_noninteractive_meta.json
PASS | required file exists: evidence/usage/token_usage_audit.json
PASS | required file exists: evidence/usage/model_list.stdout.json
PASS | required file exists: evidence/agent/flange_agent.stream.jsonl
PASS | required file exists: evidence/agent/flange_agent_prompt.txt
PASS | required file exists: evidence/agent/flange_model.sculta
PASS | required file exists: evidence/agent/flange_model.glb
PASS | required file exists: evidence/agent/flange_preview.png
PASS | required file exists: evidence/agent/sculta_eval.stdout.json
PASS | required file exists: evidence/agent/blender_check.json
PASS | required file exists: evidence/agent/three_gltf_check.json
PASS | required file exists: evidence/agent/flange_run_meta.json
PASS | required file exists: scripts/redact_evidence.mjs
PASS | required file exists: scripts/token_usage_audit.mjs
PASS | required file exists: scripts/check_flange_blender.py
PASS | required file exists: scripts/check_flange_three.mjs
PASS | required file exists: scripts/build_records.mjs
PASS | required file exists: scripts/build_evidence_index.mjs
PASS | required file exists: scripts/verify_evidence_index.mjs
PASS | required file exists: scripts/validate_doubao_work_foundation_02.mjs
PASS | required file exists: logs/foundation02_probes.log
PASS | required file exists: logs/token_usage_audit.log
PASS | .gitignore ignores .local/ and node_modules/ | .local + node_modules
PASS | .local/profile is git-ignored | git check-ignore exit 0
PASS | .local/runner/node_modules is git-ignored | git check-ignore exit 0
PASS | no .local files tracked by git | none
PASS | CLI: official npm package and version 2.41.1 | @bytedance/doubao-cli@2.41.1
PASS | CLI: task-local isolated paths only (no absolute path) | tools/DoubaoWorkFoundation02/.local/runner
PASS | CLI: install commands recorded with exit code 0 | commands=4
PASS | CLI: version probe stdout is doubao 2.41.1 | doubao 2.41.1
PASS | CLI: official runtime install log confirms 2.41.1 | evidence/cli/runtime_install_isolated.stdout.log
PASS | CLI: npm package install exit 0 records isolated prefix command | prefix .local\runner
PASS | auth: official CLI QR method used | official CLI built-in device QR login: doubao login --qr=png
PASS | auth: pre-login status exit 4 login_required | exit=4
PASS | auth: post-login verify exit 0 and verified | 登录成功，账号已通过验证
PASS | auth: verify stdout proves official account verified (redacted IDs) | REDACTED_USER_ID present
PASS | auth: isolated profile is git-ignored | tools/DoubaoWorkFoundation02/.local/profile
PASS | auth: no credentials/cookies/tokens committed in evidence | filename scan
PASS | minimal: exit 0 and READY result | type=result result=READY
PASS | minimal: tool_calls empty | count=0
PASS | minimal: real session_id available | 38460946894407682
PASS | minimal: model_id request-level recorded with explicit boundary | person-deepseek-v4-1-flash-261017; response_echo=false
PASS | minimal: no model/usage keys present in raw JSON result | none
PASS | minimal: raw stdout and stderr evidence retained | stderr_bytes=6399
PASS | minimal: session export contains query/response only, no usage/model | query/response only
PASS | model list: official catalog contains selected model ID | person-deepseek-v4-1-flash-261017
PASS | token audit: 14/14 synthetic boundary tests PASS | 14/14
PASS | token audit: real runs A=0 B=0 C=0 D=3 | {"real_A_class_runs":0,"real_B_class_runs":0,"real_C_class_estimates":0,"real_D_class_runs":3,"token_usage_available":false,"status":"D_UNAVAILABLE"}
PASS | token audit: conclusion D_UNAVAILABLE and no estimates | D_UNAVAILABLE
PASS | token audit: audit log records PASS and 14/14 | logs/token_usage_audit.log
PASS | flange: Agent execution exit 0 with independent session | session=38461048130555138
PASS | flange: stream-json 94 lines valid JSONL and 20 tool calls | lines=94 tool_use=20 parse_errors=0
PASS | flange: stream contains no usage/token keys | none
PASS | flange: token usage remains D UNAVAILABLE | D/UNAVAILABLE
PASS | flange: prompt file present and non-empty | prompt
PASS | flange: Sculta eval ok, watertight, single component, genus 7 | {"ok":true,"watertight":true,"genus":7,"components":1}
PASS | flange: topology non-manifold=0 boundary=0 degenerate=0 | NM=0 B=0
PASS | flange: bbox size [100,100,12] mm, volume ~79478.856 | size=[100,100,12] vol=79478.85613209145
PASS | flange: center bore d30 and six d10 bores on PCD72 | 7 bore features + PCD coords
PASS | flange: three z-sections all loops=8 | loops=8 count=3
PASS | flange: GLB exists with glTF magic and expected size | glTF 127916 B
PASS | flange: .sculta source retained (1815 B) | 1815 B
PASS | Blender: actual import ok, 1 object flange, dimensions 100x100x12 mm | version=4.5.10 LTS size=[12,100,100]
PASS | Blender: welded topology 0 non-manifold / 0 boundary, volume matches | NM=0 B=0 vol=79478.857
PASS | Three.js: r160 GLTFLoader parsed GLB, 1 mesh, dimensions 100x100x12 mm | rev=160 size=[12,100,100]
PASS | GAP: DWF02-GAP-01..08 all present | DWF02-GAP-01,DWF02-GAP-02,DWF02-GAP-03,DWF02-GAP-04,DWF02-GAP-05,DWF02-GAP-06,DWF02-GAP-07,DWF02-GAP-08
PASS | GAP: all DWF02 GAP rows remain OPEN | OPEN_markers=9
PASS | GAP: DWF01 GAPs untouched in DWF01 directory | DWF02 independent numbering
PASS | README: records A-J acceptance matrix and statuses | A-J rows
PASS | README: states D-class token unavailable and no formal 12/36 experiments | boundary
PASS | README: states stop and await independent review | stop notice
PASS | privacy: no unredacted Windows user path or project absolute path in task text files | none
PASS | privacy: every placeholder file carries REDACTED_FOR_PRIVACY marker | none
PASS | privacy: redaction/index scripts include REDACTED_FOR_PRIVACY safeguards | scripts/redact_evidence.mjs, scripts/build_records.mjs, scripts/build_evidence_index.mjs, scripts/verify_evidence_index.mjs
PASS | privacy: evidence index includes REDACTED_FOR_PRIVACY note | note
PASS | privacy: evidence does not include .local/qrcode or auth raw credential files | no qrcode/credential files tracked
PASS | privacy: flange source model contains no personal/absolute paths | clean
PASS | evidence index: independent verification covers all files and matches bytes+SHA256 | exit=0 TOTAL=50 EXPECTED_TOTAL=50 PASS=50 FAIL=0 FAILED_FILES=none
PASS | evidence index: excludes itself and uses relative paths | no self-row/no absolute path
PASS | no tracked modifications outside task dir (final) | none
SUMMARY 109/109 PASS, 0 FAIL (no-write)
```

## 4. 独立证据索引验证原始输出（`verify_evidence_index.mjs`）

```text
PASS evidence/agent/blender_check.json bytes=1645 sha256=a86cfad8c2b532dce86d890965cb223322773dea691c1580ade7006d1436d991
PASS evidence/agent/blender_import.stderr.log bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/agent/blender_import.stdout.log bytes=1481 sha256=a9fb81bd1ba199b13193ca3f15e5a07c89197d50210a5606d2f93a44bb06f41d
PASS evidence/agent/flange_agent.stderr.log bytes=6511 sha256=e70454cfb4d7267b4ddb6af40dd8e8a220c8f8045e9b1640081d6e23ee9ee9fe
PASS evidence/agent/flange_agent.stream.jsonl bytes=161891 sha256=6fc459688f07b2dd021f53a0bc9702b7f156c355cca46319ee4cfb5822a6ac58
PASS evidence/agent/flange_agent_prompt.txt bytes=1641 sha256=60d8b79736a34e50036709fcf14d4f40e798bc8f8ab73fa35ff01f93f7c9e1ba
PASS evidence/agent/flange_model.glb bytes=127916 sha256=a43adf919cf08278dd47a56d3313f50d3f527a713974960e2ed2074f18605791
PASS evidence/agent/flange_model.sculta bytes=1815 sha256=cc379f5eace1c67e6923af4f1392d2a7858c6d202d43ccf79c2b21ab84fbb15d
PASS evidence/agent/flange_preview.png bytes=69464 sha256=477e5f7ebe8c20334f45d8ee148fb0a510f94bf8aeb1636c62d4e578cf8aa03a
PASS evidence/agent/flange_run_meta.json bytes=7086 sha256=a1fd44a224cd283b819e083914ea8fe2096eea12476a5057a9903d4cf5879e22
PASS evidence/agent/sculta_eval.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/agent/sculta_eval.stdout.json bytes=2654 sha256=c6e432c80239aee2f65a3ca2338ed8bd11e2d3c4db01de3d81c79f3b395e0cd7
PASS evidence/agent/three_gltf_check.json bytes=723 sha256=5ce13fa21dd6496c43853a298e295573e20cbafe1830ba124759eee7ecf2e27b
PASS evidence/agent/three_gltf_check.stderr.log bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/agent/three_gltf_check.stdout.log bytes=567 sha256=2cd0a144381fa6731701efd91984d087a0290a11497454160eef139b87e882f9
PASS evidence/auth/auth_status_before_login.stderr.txt bytes=148 sha256=51351beeb9c1750d1a7e0306e5baf7d1dc5707323b1d84900f9e9a3f65f36025
PASS evidence/auth/auth_status_before_login.stdout.txt bytes=81 sha256=38940156b79df10d8607c98a2ae5899854da46b6885f5515d720233af11466dd
PASS evidence/auth/auth_status_verify.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/auth/auth_status_verify.stdout.txt bytes=203 sha256=6f043d2c4c1dae76fdf9a6a7bda5aa8d353b3d417610f3e2f5ec112c77df54ba
PASS evidence/auth/auth_summary.json bytes=2484 sha256=2f48b5b7c1b72f3e199561c1c0983eff6aade1f73dd84fa252f493ea370200e4
PASS evidence/auth/login_qr_stderr.log bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/auth/login_qr_stdout.log bytes=229 sha256=c7f1aefa74c8f45963e059ee48162e37cb2e5034b1ee0dfd35aefb488b0070fa
PASS evidence/cli/cli_installation.json bytes=4199 sha256=d10341bb3acff5f907ba447874e87aaa20f709b2765d611acca6eb6b12c86101
PASS evidence/cli/doubao_auth_status_help.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/doubao_auth_status_help.stdout.txt bytes=259 sha256=9e7611972e9f9bc33e43a96d5dd718e446645725f387b7d2be80f83819cfc829
PASS evidence/cli/doubao_help.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/doubao_help.stdout.txt bytes=5890 sha256=90590229267a367899346385de86dea2701c60fce425a56a19b7b814ef45f6b1
PASS evidence/cli/doubao_login_help.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/doubao_login_help.stdout.txt bytes=302 sha256=418226034a92675310d20f33320f202728a7c919a1835f322a77fbd328c0139a
PASS evidence/cli/doubao_version.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/doubao_version.stdout.txt bytes=14 sha256=0f47777f6d7a0d88b52bcd2f55ac959ead43ccbc5d885d741e25700e9d748642
PASS evidence/cli/npm_install_package.stderr.log bytes=281 sha256=7431bcaf4be3a053487120570bde91a421da2d0a267bfb01b4fe7a76a3046ca5
PASS evidence/cli/npm_install_package.stdout.log bytes=25 sha256=b87b389328a7d37b315dc1ab7170b6bfc3d2d7545f674c33c46a72318484f5f4
PASS evidence/cli/npm_view_doubao_cli.stderr.txt bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/npm_view_doubao_cli.stdout.json bytes=292 sha256=ec61e6657e72b4310a03a6faebd625f48804139049586a87d2e38902309463d7
PASS evidence/cli/runtime_install_isolated.stderr.log bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/cli/runtime_install_isolated.stdout.log bytes=124 sha256=4400b098c543a87fe13f631e38b2f0bfe09337283d81cb25ee28ab2ee179b125
PASS evidence/usage/minimal_noninteractive.stderr.log bytes=6399 sha256=a2d96d15f9f32b24f9ee9a605d0e05be15e0330c3969391443ec55477e9bf690
PASS evidence/usage/minimal_noninteractive.stdout.json bytes=255 sha256=07b757a1441810e4d07194535baef969f331a7ce28ae7469784c3dcb061b8eee
PASS evidence/usage/minimal_noninteractive_meta.json bytes=2536 sha256=728f31d7ef47312cf9baecaf98db22c7db875760892dde7309f3db0d384b6215
PASS evidence/usage/model_list.stderr.txt bytes=369 sha256=5cf54ae94d7dd3516bb38459d3d8530498cb4e9e6794af6baac09e15badcba36
PASS evidence/usage/model_list.stdout.json bytes=2784 sha256=31c73da13774931e12c3ac89d8c2a695fcc758fb1a8fbb56ba6edf6d2ac4725f
PASS evidence/usage/session_export_38460946894407682.json bytes=131 sha256=cc164ae8a54c494dc3d3802498408b2a34770cc1f063680b6ca31b2676151347
PASS evidence/usage/session_export_38460946894407682.stderr.log bytes=0 sha256=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
PASS evidence/usage/session_list.stderr.log bytes=890 sha256=038f2073f112b72f0b7779a67d8479024fe3d4fea53052f7399567bf70a58c25
PASS evidence/usage/session_list.stdout.json bytes=503 sha256=ccc413e4043be1ccbd2c4b74151675dc5cf13a90c83c1e621aa09ec4d22dc3f5
PASS evidence/usage/token_usage_audit.json bytes=10539 sha256=93376e316a12ac0c196316e84dc7eb5d2d87e1d572f84cd880bd892247e71fe5
PASS logs/foundation02_probes.log bytes=3184 sha256=0b22acf3895372240311aec37ef36bc9e1b15a7eb18d90e4f55ec4205bd3661a
PASS logs/foundation02_validation.log bytes=9423 sha256=02cf725f70877bf7712c180f8ce6d6edadb426b41c73d72bb949bb461e52b34b
PASS logs/token_usage_audit.log bytes=1299 sha256=9d2b4304f14576979677fb6434ffbdcb5c8691b3a5e87419fcd85017efbd9eef
TOTAL=50
EXPECTED_TOTAL=50
PASS=50
FAIL=0
FAILED_FILES=none
RESULT=PASS
```

## 5. 结论

- 验证在最终 HEAD `15417813e1f914199dd6cbf31a28ccf6a3fe03ca` 上实际执行，退出码 0。
- 自动验证：**109/109 PASS，0 FAIL**。
- 证据索引逐项检查：**50/50 PASS，0 FAIL**。
- 本记录文件 `POST_COMMIT_VALIDATION.md` 单独提交，父提交必须为 `15417813e1f914199dd6cbf31a28ccf6a3fe03ca`；未改动原有 69 个任务文件与 `.local/`。