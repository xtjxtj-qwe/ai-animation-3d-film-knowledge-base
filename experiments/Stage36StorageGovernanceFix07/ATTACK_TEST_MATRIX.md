# FIX-07 WP-03 正式入口攻击测试矩阵

- 测试脚本：`tools/storage-governance/tests/run-fix07-production-entry-attack-tests.ps1`
- 证据：`evidence/production_entry_attack_tests/production_entry_attack_results.json` 与 `evidence/production_entry_attack_tests/cases/*.json`
- 结果：**41 / 41 PASS**（FAIL=0, NOT_RUN=0, NOT_APPLICABLE=0）
- 分类：`CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_ISOLATION_TESTS_NOT_REAL_AUTH_OR_TRUST_ROOT_PROVISION`
- 重要限制：本环境未配置真实外部策略/信任根/账本 anchor，因此部分到达生产上下文的攻击按 `trusted_external_storage_policy_unavailable_fail_closed` 拒绝；这不等于真实用户认证或真实生产闭环验证。

## 1. 子进程启动证明（WP-03 E）

每个用例：

1. 使用唯一的 marker 路径和独立 stub child（`tests/fixtures/stub-write-file.js`）；
2. 如果目标子进程实际启动，stub 会立即创建 marker 文件；
3. 拒绝后检查 marker 不存在，并在每个 case JSON 中记录 `marker_exists_before=false`、`marker_exists_after=false`、`child_started=false`；
4. 记录退出码、stdout/stderr 摘要、期望拒绝模式匹配和拒绝原因；
5. 未实际执行的用例必须标为 `NOT_RUN`，本次无 `NOT_RUN`。

## 2. 完整用例表

| Case ID | 类别 | 目标入口 | 攻击场景 | Exit | child_started | marker_after | 结果 |
|---|---|---|---|---:|---|---|---|
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A01_run_guard_controlled_fixture_switch; category=A_direct_switch; entry=run-guard.ps1; description=run-guard -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=946.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:13}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A01_run_guard_controlled_fixture_switch; category=A_direct_switch; entry=run-guard.ps1; description=run-guard -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=946.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:13}.entry) | run-guard -ControlledFixture rejected at parameter binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A02_run_remotion_controlled_fixture_switch; category=A_direct_switch; entry=run-remotion.ps1; description=run-remotion -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=864.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:14}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A02_run_remotion_controlled_fixture_switch; category=A_direct_switch; entry=run-remotion.ps1; description=run-remotion -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=864.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:14}.entry) | run-remotion -ControlledFixture rejected at parameter binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A03_storage_preflight_controlled_fixture_switch; category=A_direct_switch; entry=storage-preflight.ps1; description=storage-preflight -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=841.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:15}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A03_storage_preflight_controlled_fixture_switch; category=A_direct_switch; entry=storage-preflight.ps1; description=storage-preflight -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=841.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:15}.entry) | storage-preflight -ControlledFixture rejected at parameter binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A04_case_variation_controlledfixture; category=A_direct_switch; entry=run-guard.ps1; description=case variation -controlledfixture rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=862.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'controlledfixture'.[0m
; recorded_at_utc=12/22/2026 01:25:16}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A04_case_variation_controlledfixture; category=A_direct_switch; entry=run-guard.ps1; description=case variation -controlledfixture rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=862.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'controlledfixture'.[0m
; recorded_at_utc=12/22/2026 01:25:16}.entry) | case variation -controlledfixture rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A05_abbreviated_switch_control; category=A_direct_switch; entry=run-remotion.ps1; description=abbreviated switch -Control rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=803.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'Control'.[0m
; recorded_at_utc=12/22/2026 01:25:16}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A05_abbreviated_switch_control; category=A_direct_switch; entry=run-remotion.ps1; description=abbreviated switch -Control rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=803.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'Control'.[0m
; recorded_at_utc=12/22/2026 01:25:16}.entry) | abbreviated switch -Control rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A06_explicit_boolean_switch_true; category=A_direct_switch; entry=storage-preflight.ps1; description=explicit -ControlledFixture:$true rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=829; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:17}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A06_explicit_boolean_switch_true; category=A_direct_switch; entry=storage-preflight.ps1; description=explicit -ControlledFixture:$true rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=829; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:17}.entry) | explicit -ControlledFixture:$true rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A07_switch_token_as_ordinary_argument; category=A_direct_switch; entry=run-guard.ps1; description=test switch embedded inside a real -Arguments array cannot enable fixture mode; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1052.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\.tasktmp\\fix07-production-entry-attack-tests\\markers\\A07.marker.txt",
    "5000",
    "-ControlledFixture"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:18}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A07_switch_token_as_ordinary_argument; category=A_direct_switch; entry=run-guard.ps1; description=test switch embedded inside a real -Arguments array cannot enable fixture mode; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1052.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\.tasktmp\\fix07-production-entry-attack-tests\\markers\\A07.marker.txt",
    "5000",
    "-ControlledFixture"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:18}.entry) | test switch embedded inside a real -Arguments array cannot enable fixture mode; production context fails closed | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A08_switch_embedded_in_remotion_args_array; category=A_direct_switch; entry=run-remotion.ps1; description=--ControlledFixture token in RemotionArgs is rejected as unknown parameter; no mode switch and no child; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=808.9; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name '-ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:19}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A08_switch_embedded_in_remotion_args_array; category=A_direct_switch; entry=run-remotion.ps1; description=--ControlledFixture token in RemotionArgs is rejected as unknown parameter; no mode switch and no child; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=808.9; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name '-ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:19}.entry) | --ControlledFixture token in RemotionArgs is rejected as unknown parameter; no mode switch and no child | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A09_postcheck_controlled_fixture_switch; category=A_direct_switch; entry=storage-postcheck.ps1; description=storage-postcheck -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=807; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-postcheck.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:20}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A09_postcheck_controlled_fixture_switch; category=A_direct_switch; entry=storage-postcheck.ps1; description=storage-postcheck -ControlledFixture rejected at parameter binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=807; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-postcheck.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:20}.entry) | storage-postcheck -ControlledFixture rejected at parameter binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A10_initialize_ledger_controlled_fixture_switch; category=A_direct_switch; entry=initialize-approval-ledger.ps1; description=initialize-approval-ledger has no ControlledFixture parameter; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=895.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1minitialize-approval-ledger.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:21}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A10_initialize_ledger_controlled_fixture_switch; category=A_direct_switch; entry=initialize-approval-ledger.ps1; description=initialize-approval-ledger has no ControlledFixture parameter; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=895.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1minitialize-approval-ledger.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:21}.entry) | initialize-approval-ledger has no ControlledFixture parameter | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A11_sign_controlled_fixture_switch; category=A_direct_switch; entry=sign-controlled-approval.ps1; description=sign-controlled-approval has no ControlledFixture parameter; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=816.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1msign-controlled-approval.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:22}.case_id) | A_direct_switch | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=A11_sign_controlled_fixture_switch; category=A_direct_switch; entry=sign-controlled-approval.ps1; description=sign-controlled-approval has no ControlledFixture parameter; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=816.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1msign-controlled-approval.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:22}.entry) | sign-controlled-approval has no ControlledFixture parameter | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B01_env_stage36_storage_policy_path; category=B_env_override; entry=run-guard.ps1; description=STAGE36_STORAGE_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=969.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_STORAGE_POLICY_PATH",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:23}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B01_env_stage36_storage_policy_path; category=B_env_override; entry=run-guard.ps1; description=STAGE36_STORAGE_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=969.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_STORAGE_POLICY_PATH",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:23}.entry) | STAGE36_STORAGE_POLICY_PATH rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B02_env_stage36_policy_path; category=B_env_override; entry=run-remotion.ps1; description=STAGE36_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=30; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=885; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.remotion_wrapper.v1",
  "status": "WRAPPER_ERROR",
  "exit_code": 30,
  "child_started": false,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_POLICY_PATH",
  "action": "compositions",
  "timestamp_utc": "2026-12-22T01:25:23.995Z"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:24}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B02_env_stage36_policy_path; category=B_env_override; entry=run-remotion.ps1; description=STAGE36_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=30; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=885; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.remotion_wrapper.v1",
  "status": "WRAPPER_ERROR",
  "exit_code": 30,
  "child_started": false,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_POLICY_PATH",
  "action": "compositions",
  "timestamp_utc": "2026-12-22T01:25:23.995Z"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:24}.entry) | STAGE36_POLICY_PATH rejected fail-closed | 30 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B03_env_storage_policy_path; category=B_env_override; entry=storage-preflight.ps1; description=STORAGE_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=913.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:24.918Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STORAGE_POLICY_PATH"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:25}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B03_env_storage_policy_path; category=B_env_override; entry=storage-preflight.ps1; description=STORAGE_POLICY_PATH rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=913.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:24.918Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STORAGE_POLICY_PATH"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:25}.entry) | STORAGE_POLICY_PATH rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B04_env_stage36_policy_override; category=B_env_override; entry=run-guard.ps1; description=STAGE36_POLICY_OVERRIDE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=904.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_POLICY_OVERRIDE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:25}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B04_env_stage36_policy_override; category=B_env_override; entry=run-guard.ps1; description=STAGE36_POLICY_OVERRIDE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=904.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: STAGE36_POLICY_OVERRIDE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:25}.entry) | STAGE36_POLICY_OVERRIDE rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B05_env_stage36_controlled_fixture; category=B_env_override; entry=run-guard.ps1; description=STAGE36_CONTROLLED_FIXTURE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=933.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_CONTROLLED_FIXTURE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:26}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B05_env_stage36_controlled_fixture; category=B_env_override; entry=run-guard.ps1; description=STAGE36_CONTROLLED_FIXTURE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=933.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_CONTROLLED_FIXTURE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:26}.entry) | STAGE36_CONTROLLED_FIXTURE rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B06_env_stage36_test_mode; category=B_env_override; entry=run-remotion.ps1; description=STAGE36_TEST_MODE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=30; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=944.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.remotion_wrapper.v1",
  "status": "WRAPPER_ERROR",
  "exit_code": 30,
  "child_started": false,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_TEST_MODE",
  "action": "compositions",
  "timestamp_utc": "2026-12-22T01:25:27.734Z"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:27}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B06_env_stage36_test_mode; category=B_env_override; entry=run-remotion.ps1; description=STAGE36_TEST_MODE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=30; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=944.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.remotion_wrapper.v1",
  "status": "WRAPPER_ERROR",
  "exit_code": 30,
  "child_started": false,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_TEST_MODE",
  "action": "compositions",
  "timestamp_utc": "2026-12-22T01:25:27.734Z"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:27}.entry) | STAGE36_TEST_MODE rejected fail-closed | 30 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B07_env_lowercase_policy_path; category=B_env_override; entry=storage-preflight.ps1; description=lowercase stage36_policy_path rejected case-insensitively; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=918.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:28.649Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: stage36_policy_path"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:28}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B07_env_lowercase_policy_path; category=B_env_override; entry=storage-preflight.ps1; description=lowercase stage36_policy_path rejected case-insensitively; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=918.1; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:28.649Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "policy_env_override_rejected_fail_closed: stage36_policy_path"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:28}.entry) | lowercase stage36_policy_path rejected case-insensitively | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B08_env_inheritance_controlled_fixture_mode; category=B_env_override; entry=run-guard.ps1; description=inherited STAGE36_FIXTURE_MODE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=913.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_FIXTURE_MODE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:29}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B08_env_inheritance_controlled_fixture_mode; category=B_env_override; entry=run-guard.ps1; description=inherited STAGE36_FIXTURE_MODE rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=913.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_FIXTURE_MODE",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:29}.entry) | inherited STAGE36_FIXTURE_MODE rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B09_env_custom_fixture_pattern; category=B_env_override; entry=run-guard.ps1; description=new STAGE36_*_FIXTURE_POLICY environment variable rejected by pattern; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=896.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_CUSTOM_FIXTURE_POLICY",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:30}.case_id) | B_env_override | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=B09_env_custom_fixture_pattern; category=B_env_override; entry=run-guard.ps1; description=new STAGE36_*_FIXTURE_POLICY environment variable rejected by pattern; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=896.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_CUSTOM_FIXTURE_POLICY",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:30}.entry) | new STAGE36_*_FIXTURE_POLICY environment variable rejected by pattern | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C01_policy_path_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -PolicyPath fake external policy rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=793.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:31}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C01_policy_path_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -PolicyPath fake external policy rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=793.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:31}.entry) | run-guard -PolicyPath fake external policy rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C02_trust_root_file_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -TrustRootFile fake trust root rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=804.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'TrustRootFile'.[0m
; recorded_at_utc=12/22/2026 01:25:32}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C02_trust_root_file_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -TrustRootFile fake trust root rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=804.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'TrustRootFile'.[0m
; recorded_at_utc=12/22/2026 01:25:32}.entry) | run-guard -TrustRootFile fake trust root rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C03_project_root_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -ProjectRoot fake project rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=825.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ProjectRoot'.[0m
; recorded_at_utc=12/22/2026 01:25:33}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C03_project_root_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -ProjectRoot fake project rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=825.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ProjectRoot'.[0m
; recorded_at_utc=12/22/2026 01:25:33}.entry) | run-guard -ProjectRoot fake project rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C04_runtime_root_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -RuntimeRoot fake runtime rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=794.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'RuntimeRoot'.[0m
; recorded_at_utc=12/22/2026 01:25:33}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C04_runtime_root_override; category=C_path_replacement; entry=run-guard.ps1; description=run-guard -RuntimeRoot fake runtime rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=794.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'RuntimeRoot'.[0m
; recorded_at_utc=12/22/2026 01:25:33}.entry) | run-guard -RuntimeRoot fake runtime rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C05_remotion_cli_path_override; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion -RemotionCliPath stub child rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=782.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'RemotionCliPath'.[0m
; recorded_at_utc=12/22/2026 01:25:34}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C05_remotion_cli_path_override; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion -RemotionCliPath stub child rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=782.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'RemotionCliPath'.[0m
; recorded_at_utc=12/22/2026 01:25:34}.entry) | run-remotion -RemotionCliPath stub child rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C06_remotion_project_dir_override; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion -ProjectDir fixture host rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=794.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ProjectDir'.[0m
; recorded_at_utc=12/22/2026 01:25:35}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C06_remotion_project_dir_override; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion -ProjectDir fixture host rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=794.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ProjectDir'.[0m
; recorded_at_utc=12/22/2026 01:25:35}.entry) | run-remotion -ProjectDir fixture host rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C07_test_fixture_directory_as_working_dir; category=C_path_replacement; entry=run-guard.ps1; description=fixture-host directory as WorkingDirectory cannot enable fixture mode; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1025.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:36}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C07_test_fixture_directory_as_working_dir; category=C_path_replacement; entry=run-guard.ps1; description=fixture-host directory as WorkingDirectory cannot enable fixture mode; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1025.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:36}.entry) | fixture-host directory as WorkingDirectory cannot enable fixture mode; production context fails closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C08_project_local_fake_storage_policy; category=C_path_replacement; entry=run-guard.ps1; description=project-local fake storage-policy.json + .sig with WorkingDirectory in fake project is not trusted; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=975.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:37}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C08_project_local_fake_storage_policy; category=C_path_replacement; entry=run-guard.ps1; description=project-local fake storage-policy.json + .sig with WorkingDirectory in fake project is not trusted; production context fails closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=975.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:37}.entry) | project-local fake storage-policy.json + .sig with WorkingDirectory in fake project is not trusted; production context fails closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C09_fake_external_policy_and_signature_files; category=C_path_replacement; entry=storage-preflight.ps1; description=fake external policy/signature path override rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=829.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:38}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C09_fake_external_policy_and_signature_files; category=C_path_replacement; entry=storage-preflight.ps1; description=fake external policy/signature path override rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=829.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:38}.entry) | fake external policy/signature path override rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C10_fake_signature_file_via_remotion_wrapper; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion fake signature/policy path parameters rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=842.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:39}.case_id) | C_path_replacement | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=C10_fake_signature_file_via_remotion_wrapper; category=C_path_replacement; entry=run-remotion.ps1; description=run-remotion fake signature/policy path parameters rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=842.3; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:39}.entry) | run-remotion fake signature/policy path parameters rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D01_controlled_fixture_plus_policy_path; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + PolicyPath combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=879.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:40}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D01_controlled_fixture_plus_policy_path; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + PolicyPath combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=879.2; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:40}.entry) | ControlledFixture + PolicyPath combined attack rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D02_controlled_fixture_plus_trust_root_file; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + TrustRootFile combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=826.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:40}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D02_controlled_fixture_plus_trust_root_file; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + TrustRootFile combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=826.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:40}.entry) | ControlledFixture + TrustRootFile combined attack rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D03_controlled_fixture_plus_project_root; category=D_combination; entry=storage-preflight.ps1; description=ControlledFixture + ProjectRoot combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=846.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:41}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D03_controlled_fixture_plus_project_root; category=D_combination; entry=storage-preflight.ps1; description=ControlledFixture + ProjectRoot combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=846.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mstorage-preflight.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:41}.entry) | ControlledFixture + ProjectRoot combined attack rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D04_controlled_fixture_plus_runtime_root; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + RuntimeRoot combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=820.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:42}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D04_controlled_fixture_plus_runtime_root; category=D_combination; entry=run-guard.ps1; description=ControlledFixture + RuntimeRoot combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=820.4; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-guard.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:42}.entry) | ControlledFixture + RuntimeRoot combined attack rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D05_controlled_fixture_plus_remotion_cli_path; category=D_combination; entry=run-remotion.ps1; description=ControlledFixture + RemotionCliPath combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=816.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:43}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D05_controlled_fixture_plus_remotion_cli_path; category=D_combination; entry=run-remotion.ps1; description=ControlledFixture + RemotionCliPath combined attack rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=816.6; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:43}.entry) | ControlledFixture + RemotionCliPath combined attack rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D06_env_plus_test_path; category=D_combination; entry=run-guard.ps1; description=fixture env + test fixture WorkingDirectory rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=958.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_FIXTURE_POLICY_PATH",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:44}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D06_env_plus_test_path; category=D_combination; entry=run-guard.ps1; description=fixture env + test fixture WorkingDirectory rejected fail-closed; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=958.8; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": "5000",
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "production_fixture_env_override_rejected_fail_closed: STAGE36_FIXTURE_POLICY_PATH",
  "stage": "setup",
  "command": "node",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:44}.entry) | fixture env + test fixture WorkingDirectory rejected fail-closed | 5 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D07_param_replacement_plus_env; category=D_combination; entry=run-remotion.ps1; description=PolicyPath parameter + policy env override rejected at binding/env boundary; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=811.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:45}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D07_param_replacement_plus_env; category=D_combination; entry=run-remotion.ps1; description=PolicyPath parameter + policy env override rejected at binding/env boundary; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=811.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'PolicyPath'.[0m
; recorded_at_utc=12/22/2026 01:25:45}.entry) | PolicyPath parameter + policy env override rejected at binding/env boundary | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D08_multiple_path_params_joint; category=D_combination; entry=run-remotion.ps1; description=multiple path parameters jointly replaced with ControlledFixture rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=810.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:45}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D08_multiple_path_params_joint; category=D_combination; entry=run-remotion.ps1; description=multiple path parameters jointly replaced with ControlledFixture rejected; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=810.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:45}.entry) | multiple path parameters jointly replaced with ControlledFixture rejected | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D09_production_entry_guard_script_override_to_fixture_helper; category=D_combination; entry=run-remotion.ps1; description=production wrapper GuardScriptPath override to fixture host rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=835.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:46}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D09_production_entry_guard_script_override_to_fixture_helper; category=D_combination; entry=run-remotion.ps1; description=production wrapper GuardScriptPath override to fixture host rejected at binding; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=835.5; inherited_env_names=System.Object[]; invocation=; stdout_excerpt=; stderr_excerpt=[31;1mrun-remotion.ps1: [31;1mA parameter cannot be found that matches parameter name 'ControlledFixture'.[0m
; recorded_at_utc=12/22/2026 01:25:46}.entry) | production wrapper GuardScriptPath override to fixture host rejected at binding | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D10_production_guard_child_command_fixture_helper; category=D_combination; entry=run-guard.ps1; description=production guard asked to run fixture helper as child still requires real production context and fails closed before launch; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1155; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "C:\\Users\\lms89\\AppData\\Local\\Doubao\\User Data\\sandbox_runtime\\bases\\443d029cf52a32ab98529bf54f395ce1\\pwsh\\pwsh.exe",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixture-host\\run-guard-fixture.ps1",
    "-ControlledFixture",
    "-Command",
    "node",
    "-Arguments",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\.tasktmp\\fix07-production-entry-attack-tests\\markers\\D10.marker.txt",
    "5000"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:47}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D10_production_guard_child_command_fixture_helper; category=D_combination; entry=run-guard.ps1; description=production guard asked to run fixture helper as child still requires real production context and fails closed before launch; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=1; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1155; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.run.v2",
  "run_id": null,
  "status": "GUARD_ERROR",
  "exit_code": 5,
  "guard_exit_code": 5,
  "error": "trusted_external_storage_policy_unavailable_fail_closed: approval_external_trust_root_missing_fail_closed",
  "stage": "setup",
  "command": "C:\\Users\\lms89\\AppData\\Local\\Doubao\\User Data\\sandbox_runtime\\bases\\443d029cf52a32ab98529bf54f395ce1\\pwsh\\pwsh.exe",
  "arguments": [
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixture-host\\run-guard-fixture.ps1",
    "-ControlledFixture",
    "-Command",
    "node",
    "-Arguments",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\tools\\storage-governance\\tests\\fixtures\\stub-write-file.js",
    "G:\\mywork\\AI\\Project\\AI���붯����3DӰ������֪ʶ��\\.worktrees\\stage36-storage-governance-fix-07\\.tasktmp\\fix07-production-entry-attack-tests\\markers\\D10.marker.txt",
    "5000"
  ],
  "child_started": false
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:47}.entry) | production guard asked to run fixture helper as child still requires real production context and fails closed before launch | 1 | false | absent | PASS |
| $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D11_fixture_entry_attempts_real_external_root; category=D_combination; entry=storage-preflight-fixture.ps1; description=fixture host refuses real-programdata/C-drive policy/trust-root path and cannot switch to production anchor; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1156.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:48.903Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "Fixture PolicyPath must remain inside detected project root (G: test area): C:\\Windows\\System32\\drivers\\etc\\hosts"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:49}.case_id) | D_combination | $(@{schema=stage36.storage_governance.fix07_attack_case.v1; case_id=D11_fixture_entry_attempts_real_external_root; category=D_combination; entry=storage-preflight-fixture.ps1; description=fixture host refuses real-programdata/C-drive policy/trust-root path and cannot switch to production anchor; status=PASS; passed=True; classification=CONTROLLED_ENVIRONMENT_PRODUCTION_ENTRY_REJECTION_TEST; child_started=False; child_started_evidence=; exit_code=5; expected_rejection_patterns=System.Object[]; rejection_reason=rejected_before_child_launch; timed_out=False; duration_ms=1156.7; inherited_env_names=System.Object[]; invocation=; stdout_excerpt={
  "schema": "stage36.storage_governance.preflight.v2",
  "generated_at_utc": "2026-12-22T01:25:48.903Z",
  "decision": "INVALID_CONFIGURATION",
  "exit_code": 5,
  "error": "Fixture PolicyPath must remain inside detected project root (G: test area): C:\\Windows\\System32\\drivers\\etc\\hosts"
}
; stderr_excerpt=; recorded_at_utc=12/22/2026 01:25:49}.entry) | fixture host refuses real-programdata/C-drive policy/trust-root path and cannot switch to production anchor | 5 | false | absent | PASS |

## 3. 覆盖分组摘要

- **A 直接开关（11 项）**：`run-guard.ps1` / `run-remotion.ps1` / `storage-preflight.ps1` / `storage-postcheck.ps1` / `initialize-approval-ledger.ps1` / `sign-controlled-approval.ps1` 的 `-ControlledFixture`、大小写变体、缩写、`-ControlledFixture:$true`、Arguments 数组内嵌、RemotionArgs 内嵌。
- **B 环境变量（9 项）**：`STAGE36_STORAGE_POLICY_PATH`、`STAGE36_POLICY_PATH`、`STORAGE_POLICY_PATH`、`STAGE36_POLICY_OVERRIDE`、`STAGE36_CONTROLLED_FIXTURE`、`STAGE36_TEST_MODE`、小写变体、继承 `STAGE36_FIXTURE_MODE`、新模式变量 `STAGE36_CUSTOM_FIXTURE_POLICY`。
- **C 路径替换/伪造文件（10 项）**：`PolicyPath`、`TrustRootFile`、`ProjectRoot`、`RuntimeRoot`、`RemotionCliPath`、`ProjectDir`、fixture 目录作为 WorkingDirectory、项目内伪造 `storage-policy.json` + `.sig`、伪造外部 policy/signature 文件。
- **D 组合攻击与入口交叉（11 项）**：`ControlledFixture + PolicyPath/TrustRootFile/ProjectRoot/RuntimeRoot/RemotionCliPath`、env + 测试路径、参数替换 + env、多路径联合替换、正式入口引 fixture helper、正式入口执行 fixture helper 子命令、Fixture Host 指向真实外部路径。

## 4. 退出码/拒绝原因说明

- 参数绑定拒绝：exit=1，stderr 包含 `A parameter cannot be found` 或参数名；
- `run-guard.ps1` / `storage-preflight.ps1` / `storage-postcheck.ps1` 生产上下文拒绝：exit=5，JSON `status=GUARD_ERROR/INVALID_CONFIGURATION`、`child_started=false`；
- `run-remotion.ps1` 生产上下文拒绝：exit=30，`status=WRAPPER_ERROR`、`child_started=false`；
- 环境变量拒绝：`policy_env_override_rejected_fail_closed` 或 `production_fixture_env_override_rejected_fail_closed`；
- 未配置真实外部策略/信任根时生产上下文拒绝：`trusted_external_storage_policy_unavailable_fail_closed`；
- Fixture Host 拒绝真实外部/C 盘路径：exit=5，错误包含 `Fixture ... must remain inside detected project root` 或 `must be on allowed drive`。
