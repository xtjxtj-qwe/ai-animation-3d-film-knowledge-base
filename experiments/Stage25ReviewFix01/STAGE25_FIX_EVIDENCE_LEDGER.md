# Stage 25 修复证据台账（TASK-STAGE25-REVIEW-FIX-01）

## 1. 基线与执行信息

| 项 | 值 |
|---|---|
| 修复分支 | `audit/stage25-review-fix-01` |
| 基线 SHA | `37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6` |
| 被审核原始 Stage 25 HEAD | `03b745f1b84bd53221c5451332bc27abe4ed5219` |
| 代码/测试冻结 SHA | `6c6fb1d0a8be3bed0b990dc6a732c408c5157aa4` |
| 报告/证据提交与最终 HEAD | 报告与证据 `60fc0a4`；日志补提交 `2aab52fc7edd340cd524f38b0fc1633015e6a107`（`*.log` 被仓库 `.gitignore` 忽略，按 Stage 25 报告同样惯例以 `git add -f` 强制入库）；其后报告文字同步提交为最终 HEAD，最终 HEAD 与远程 `audit/stage25-review-fix-01` 一致（见最终交付消息） |
| 执行环境 | Windows；Node v22.23.2；Chrome 159.0.8154.108；Blender 4.5.10 LTS；ffmpeg 9.1-full_build |
| 测试目录 | `E:\stage25-fix01-test-wt\experiments\BridgeFoundation01`（detached worktree，未提交） |

## 2. 测试结果 → 证据映射

| 测试 | 状态 | 结果 | 原始日志（`experiments/Stage25ReviewFix01/evidence/logs/`） | 复跑 Validation JSON（`evidence/validation_rerun/`） |
|---|---|---|---|---|
| 模型结构检查 | PASS | 18 runs / total 1080 / applicable 444 / PASS 444 / FAIL 0 / NA 636 / allOk=true | `stage25_run_model_checks.mjs.log` | `stage25_model_structure_checks.json` |
| 扩展测试 | PASS | 81/81，FAIL 0 | `stage25_extra_tests.mjs.log` | `stage25_extra_tests.json` |
| 模型 dump 导出 | PASS | 9 场景 / 1594 构件 / 4,880,395 bytes；排除 generated_at 语义一致 | `stage25_export_model_dump.mjs.log` | —（结果亦在 `verification_summary.json`） |
| Three.js 浏览器 QA | PASS | 46/46，FAIL 0，page_errors 0 | `stage25_browser_qa.mjs.log` | `stage25_browser_qa_report.json` |
| Blender 几何检查 | PASS | 29/29，objects=1594，geometry_failures=0，ok=True | `stage25_blender_check.py.log` | `stage25_blender_geometry_report.json` |
| 动态视频捕获 | PASS | videos=3，ok=true；3 段 MP4 哈希与提交一致 | `stage25_capture_animations.mjs.log` | `stage25_video_report.json` |
| 文档一致性检查 | PASS | 45/45，FAIL 0 | `stage25_check_documents.mjs.log` | `stage25_document_check_report.json` |
| 新增修复测试 | PASS | 29/29，FAIL 0，ok=true | `stage25_fix01_tests.mjs.log` | `evidence/stage25_fix01_tests_report.json`（含 29 项明细） |

汇总：原有核心测试全部 PASS；新增测试全部 PASS；FAIL 0；核心 NOT_RUN 0；`NOT_APPLICABLE` 项（Blender 动画渲染/Remotion/Cycles、可选软件渲染截图实验）见验证报告 §5。

## 3. 关键证据文件哈希（SHA-256）

以下为 `evidence/` 中用于支撑本报告的证据文件（完整清单与哈希见 `evidence/EVIDENCE_MANIFEST.json`，共 16 个文件；manifest 自身不自哈希）：

| 证据文件 | bytes | SHA-256 |
|---|---:|---|
| `evidence/logs/stage25_run_model_checks.mjs.log` | 1,922 | `2d8619589a33bbe74c04e654a3fdd99a71c31961ebe86a0c5e66231d46cf1ad8` |
| `evidence/logs/stage25_extra_tests.mjs.log` | 160 | `a415b6bc76a20b3b317c6d00c1bd6cff5b80aa4d875e92e051cc077098584d44` |
| `evidence/logs/stage25_export_model_dump.mjs.log` | 1,776 | `bef33d250f40fe5dd34b08d8040e20d0027cc1bd010a05d92af3078be79a29b9` |
| `evidence/logs/stage25_browser_qa.mjs.log` | 571 | `ac7b9dad20e056b58b50920d6db037c6ac8fed921ba2d9b7ca3192fe333e467e` |
| `evidence/logs/stage25_blender_check.py.log` | 1,112 | `3a18d263e81ab5649be88dd9cb973a4db5f769da235ce7aeaa5ca3f3625d3d49` |
| `evidence/logs/stage25_capture_animations.mjs.log` | 95 | `062ac214126b1a97b5ab7433188ebed2a87aafcecdae2f26a9c19b1f83217830` |
| `evidence/logs/stage25_check_documents.mjs.log` | 56 | `99d8042e5b60e3467cfcb43d003e61964ffbd34471612cbc053e74699f743c48` |
| `evidence/logs/stage25_fix01_tests.mjs.log` | 53 | `adc4ac578f155e8631a55c7c6f5f93d7e23b6ff65b958695d25963c1fdb363f2` |
| `evidence/stage25_fix01_tests_report.json` | 13,915 | `175dda7b89b5e28006bc14a3f7555a5d0cb3f69b3132c2135f8441dc959a83b6` |
| `evidence/validation_rerun/stage25_model_structure_checks.json` | 400,369 | `12a6571966d500c434dd562c7b1f754bb53cf7009754d73db3b869eaad1ac3df` |
| `evidence/validation_rerun/stage25_extra_tests.json` | 40,118 | `4cbc52b702fe9d3da1af7e1ba31cb4f6ca96ace24ec90f5250b8a05339bc30d6` |
| `evidence/validation_rerun/stage25_browser_qa_report.json` | 26,601 | `6e7374313bc93901333ae4e774b9845028b9870b177cdcf339c505cd35d9cee4` |
| `evidence/validation_rerun/stage25_blender_geometry_report.json` | 22,005 | `0e695e9dd7f624da40f8694a8f02fc5d4c97a5a3e64de93feac7fd3d95a0f967` |
| `evidence/validation_rerun/stage25_video_report.json` | 2,079 | `4dd0880fbc61b76bce0261ae30651c7db83b03b19508baa8e5eea7c0afff9759` |
| `evidence/validation_rerun/stage25_document_check_report.json` | 9,367 | `3cd025be2df9ccd8c8c1ba83579bfdaa0301ab0105346f171a6138b4e4cdf756` |
| `evidence/verification_summary.json` | 7,250 | `30b0cc6951c4a818143d8da6f15f29e84ac49b9131db63ff094a4d155fd4209f` |

## 4. 关键资产与受保护历史哈希

### 4.1 原始提交资产（修复分支中未修改）
- `experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend`：12,645,437 bytes；SHA256 `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d`；Git blob `1f3500aba4f48f44b9d718c18db9a0a8dd78eb04`。
- `experiments/BridgeFoundation01/assets/stage25_model_dump.json`：Git blob/规范 LF 4,880,395 bytes，SHA256 `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0`；Windows CRLF 工作树 5,085,064 bytes，SHA256 `3c0f504f3c84d5c77aa1d01e69f0bcb36d2366e6ea76745f98925feb10e20f62`；Git blob `bba4dc43f5be4dff23a650670a14670db87827b6`。
- 3 段 MP4 与 11 张截图：Git blob 与基线一致；视频重捕获哈希完全一致；截图重捕获 10/11 一致，`CMP_animation_t6.5.png` 存在像素非确定性哈希差异（原始资产未覆盖）。
- 测试 worktree 内重新生成的 blend：SHA256 `d974f5449215e0340e0aeee1e1cf4959fea58d63366d0084a70c0a156fd0c916`（bytes 12,645,437），仅存在于临时测试 worktree，不提交、不替换原资产。

### 4.2 受保护历史（blob 与基线一致）
- `00_Overview/GAPS.md`：`addbc94b1c3c7063ea0fc293f5721f3c38238815`
- `experiments/BridgeFoundation01/STAGE25_GAPS.md`：`21c5b1901bb40eb0f1c41034c27f03ced8623ec7`
- `experiments/BridgeFoundation01/STAGE24_GAPS.md`：`52098e7cc502239ba23836a91a219d098dee70d0`
- 上一轮独立审核报告目录 `experiments/Stage25IndependentReview/**` 与 Stage 24 原始文件：未出现在 `37ba646..6c6fb1d` diff 中；详见 `STAGE25_PROTECTION_AUDIT.md`。

## 5. 远程分支（修复分支推送前核验）

```text
2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f  refs/heads/main
7af74da443627712e10b94d992b08f886a38a01f  refs/heads/learning/bridge-foundation-02
03b745f1b84bd53221c5451332bc27abe4ed5219  refs/heads/learning/bridge-foundation-03
91135816a9c46475521b7c9d4c33eec468550478  refs/heads/audit/stage24-status-verification-01
37ba6467b851981ea9fb8cd61ce06ce1b90c3ea6  refs/heads/audit/stage25-independent-review-01
4f9c2f2a7c90e2bc3b22035a7d96f89070966357  refs/heads/audit/post-stage35-roadmap-fix-02
0047d59087b8266cf361a6a3bf7d58ee4e126fc0  refs/heads/archive/stage35-ero-07
```

本修复分支 `refs/heads/audit/stage25-review-fix-01` 推送前远程不存在，推送后由最终交付消息给出远程 HEAD SHA（报告不自引用）。

## 6. 披露限制

- 原始 Stage 25 独立审核报告保持原样；其 F-07 记录的 9/11 一致、2 张差异与本次复跑记录的 10/11 一致、1 张差异共同说明浏览器/GPU 渲染像素非确定性，不应将截图哈希一致当作几何正确性的证明。
- 本台账的测试日志为本次真实命令输出转录保存；复跑 validation JSON 来自 detached worktree，未修改修复分支内原提交的 `validation/` 文件。
- 无伪造运行结果；Blender 重建文件哈希差异已如实记录。