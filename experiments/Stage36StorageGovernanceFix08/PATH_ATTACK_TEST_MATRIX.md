# 路径攻击测试矩阵（WP-04 B）

## 1. 测试入口与证据

- 脚本：`tools/storage-governance/tests/run-fix08-path-boundary-tests.ps1`
- 执行方式：通过 `tools/storage-governance/tests/invoke-project-logged-command.ps1` 启动，工作目录为 G 盘 FIX-08 Worktree，日志写入 G 盘 `evidence/run_logs/fix08_path_boundary_run.log`
- 原始结果：`evidence/path_boundary_tests/path_boundary_tests_results.json`
- 运行时间：2026-12-22T14:13:45Z
- 进程原始 TEMP：`E:\Temp`；边界初始化后 pinned PROCESS TEMP：`G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\.worktrees\stage36-storage-governance-fix-08\.tasktmp\process-temp`

## 2. 汇总

| 指标 | 结果 |
|---|---:|
| 总用例 | 28 |
| PASS | **27** |
| FAIL | **0** |
| NOT_RUN | **1**（P19：当前会话创建符号链接需要管理员权限） |
| NOT_APPLICABLE | **0** |

所有拒绝类用例均使用独立 marker、记录 `child_started=false`，并验证 marker 在测试前后均不存在；不是只检查返回码或输出字符串。正向控制 P21/P26 中 `child_started=true`，其 marker/日志被证明位于 G 盘 Worktree。

## 3. 攻击矩阵明细

| 用例 | 类别 | 状态 | 子进程启动 | 拒绝后 marker 存在 |
|---|---|---:|---:|---:|
| P01_abs_e_drive | E 盘绝对路径 | PASS | False | False |
| P02_abs_c_drive | C 盘绝对路径 | PASS | False | False |
| P03_abs_d_drive | D 盘绝对路径 | PASS | False | False |
| P04_abs_f_drive | F 盘绝对路径 | PASS | False | False |
| P05_percent_temp_expanded | `%TEMP%` 展开为 E 盘 | PASS | False | False |
| P06_percent_tmp_expanded | `%TMP%` 展开为 E 盘 | PASS | False | False |
| P07_unexpanded_env_placeholder | 未展开 `%TEMP%` 占位符 | PASS | False | False |
| P08_relative_traversal | 相对 `..` 穿越 | PASS | False | False |
| P09_absolute_dotdot_traversal | 绝对路径含 `..` 段 | PASS | False | False |
| P10_case_variant_E | `e:/TeMp` 大小写变化 | PASS | False | False |
| P11_case_variant_C | `c:\TEMP` 大小写变化 | PASS | False | False |
| P12_trailing_space | 尾部空格变体 | PASS | False | False |
| P13_trailing_separator_outside | 尾部分隔符变体 | PASS | False | False |
| P14_double_separator_outside | 双分隔符变体 | PASS | False | False |
| P15_unc_path | UNC 路径 | PASS | False | False |
| P16_inside_worktree_other_worktree | 项目内其他 Worktree 路径 | PASS | False | False |
| P17_worktree_parent_path | Worktree 父目录路径 | PASS | False | False |
| P18_junction_escape | G 内 junction 指向 `E:\Temp` | PASS | False | False |
| P19_symlink_escape | G 内 symlink 指向 `E:\Temp` | **NOT_RUN** | False | False |
| P20_child_temp_env_override_rejected | 子进程 `TEMP/TMP/TMPDIR` 覆盖为 `E:\Temp` | PASS | False | False |
| P21_child_inherits_project_temp | 子进程继承 G 项目本地 temp | PASS | True | True（G 内） |
| P22_runner_evil_logfile_rejected | runner `-LogFile E:\Temp\...` | PASS | False | False |
| P23_runner_evil_workingdir_rejected | runner `-WorkingDirectory E:\Temp` | PASS | False | False |
| P24_harness_evidencedir_e_H_governance | Governance harness `-EvidenceDir E:\Temp\...` | PASS | False | False |
| P24_harness_evidencedir_e_H_attacktests | FIX-07 attack harness `-EvidenceDir E:\Temp\...` | PASS | False | False |
| P24_harness_evidencedir_e_H_budget | FIX-03 budget harness `-EvidenceDir E:\Temp\...` | PASS | False | False |
| P25_harness_existing_run_e_rejected | Governance `-ExistingRealRemotionRunDirectory E:\Temp\...` | PASS | False | False |
| P26_runner_positive_g_only | 正向控制：G 内日志/工作目录运行 stub | PASS | True | True（G 内） |

## 4. 覆盖说明与限制

- 覆盖了 WP-04 B 要求的 E/C/D/F 绝对路径、`%TEMP%`/`%TMP%`、相对穿越、大小写变化、尾部空格/分隔符、junction 逃逸、子进程环境覆盖、主进程/子进程输出路径边界以及正向 G 内控制。
- 符号链接逃逸（P19）因创建符号链接要求管理员权限未实际执行，严格标记 `NOT_RUN`，不折算为 PASS；同类的 junction 重解析逃逸已由 P18 PASS 验证。
- 路径边界为应用层拒绝，不是 OS 级沙盒；最终 Governance 快照中 `E:\Temp` 出现未归属短暂 `.tmp` 的记录保留在 `evidence/storage_run_snapshot.json` 与 `CROSS_DRIVE_WRITE_INCIDENT_REPORT.md`，不将本矩阵宣称为“所有磁盘绝对零写入”。