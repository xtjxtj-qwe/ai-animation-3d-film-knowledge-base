# Stage 25 第二轮独立审核证据台账

- 任务：`TASK-STAGE25-INDEPENDENT-REVIEW-02`
- 被审核 SHA：`c6724800350ec4b1cc909396a5e24240e6b4f1e6`
- 审核分支：`audit/stage25-independent-review-02`
- 审核日期：2026-12-20（Asia/Shanghai）
- 审核者：主审核 Agent（Doubao MainAgent，独立第二轮复核）
- 工具版本：Git `2.56.0.windows.3`、Node `v22.23.2`、Chrome `159.0.8154.108`、Blender `4.5.10 LTS`、FFmpeg/ffprobe `9.1-full_build-www.gyan.dev`、PowerShell `7.6.4`
- 审核提交 SHA：不预写入（见最终交付消息 / `git rev-parse HEAD`）
- 全目录文件哈希清单：`evidence/EVIDENCE_MANIFEST.json`（由 `scripts/review02_manifest.mjs` 生成，含所有报告/脚本/日志/JSON/截图/抽帧的 SHA256 与字节数）

## 1. 重要结论 → 证据 → 命令 → 退出码

| 结论 | 证据路径 | 生成/核验命令 | 退出码 | 日期 |
|---|---|---|---|---:|
| 被审核远程 SHA 与任务书一致；无强制改写/额外文件 | `evidence/gap_and_protection_audit.json`、`STAGE25_GIT_AND_PROTECTION_AUDIT.md` | `node experiments/Stage25IndependentReview02/scripts/review02_gap_protection_audit.mjs`（内含 `git ls-remote origin`、`git diff`、`git log`、`git rev-parse`） | `0` | 2026-12-20 |
| GAP 181 条 / 174 OPEN / 7 历史 CLOSED / GAP-174～181 全 OPEN；三处基底文本一致 | `evidence/gap_and_protection_audit.json` | 同上脚本只读解析 `git show <sha>:00_Overview/GAPS.md` | `0` | 2026-12-20 |
| Stage 24 无残留虚假“独立审核通过”；核实报告为跨分支引用 | `evidence/stage24_status_scan.txt` | `git grep -n '独立审核通过'` / `'待正式归档'`（排除前轮报告目录）；`git cat-file -t c672480:...`；`git show 91135816:...` | `0`（grep 命中非空，判定通过） | 2026-12-20 |
| 8 项原始测试全部 PASS | `evidence/logs/stage25_*.out.log`、`evidence/validation_rerun/*.json` | 干净 worktree `E:\stage25-review02-test-wt` @ `c672480` 下逐项执行 `node tests/stage25_*.mjs` 与 Blender `-b --factory-startup --python tests\stage25_blender_check.py` | 全部 `0` | 2026-12-20 |
| 模型结构检查 444/444 applicable，18 运行，1080 总项 | `evidence/logs/stage25_run_model_checks.mjs.out.log`、`evidence/validation_rerun/stage25_model_structure_checks.json` | `node tests/stage25_run_model_checks.mjs` | `0` | 2026-12-20 |
| extra 81/81、fix01 29/29、browser 46/46、文档 45/45 | `evidence/logs/stage25_{extra_tests,fix01_tests,browser_qa,check_documents}.mjs.out.log`、对应 `validation_rerun` JSON | 各 `node tests/<script>` | 各 `0` | 2026-12-20 |
| dump 9 场景 / 1594 构件 / 4,880,395 bytes；重生成视频 3 段哈希一致 | `evidence/logs/stage25_export_model_dump.mjs.out.log`、`evidence/logs/stage25_capture_animations.mjs.out.log`、`evidence/recompute_results.json` | `node tests/stage25_export_model_dump.mjs`、`node tests/stage25_capture_animations.mjs` | 各 `0` | 2026-12-20 |
| Blender 4.5.10 检查 29 项 / 0 几何失败 / 1594 对象 | `evidence/logs/stage25_blender_check.py.out.log`、`evidence/validation_rerun/stage25_blender_geometry_report.json` | `& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py` | `0` | 2026-12-20 |
| F-03～F-10 独立复算；F-07 本轮 8/11 一致、3 张差异；3 MP4 一致 | `evidence/recompute_results.json` | `$env:TEST_WT='E:\stage25-review02-test-wt'; node experiments/Stage25IndependentReview02/scripts/review02_recompute.mjs` | `0` | 2026-12-20 |
| F-06 独立负向变异（C06/T06/E05/A03/OVR/ASM/timeline） | `evidence/recompute_results.json` → `F06_independent_negative`、`F06_pass=true` | 同上脚本内审核自建变异（不复用 fix01 测试） | `0` | 2026-12-20 |
| 提交 blend 只读核对：1594 网格 + 2 Empty / 0 缺失 / 0 多余 / 包围盒最大差 0.001831 mm | `evidence/blender_asset_probe.json` | `blender -b <audit worktree blend> --factory-startup --python experiments/Stage25IndependentReview02/scripts/review02_blender_probe.py -- <dump> <out>` | `0` | 2026-12-20 |
| 9 场景模型构建与 dump 数量/宽变体/hash 全匹配；1594/1689 | `evidence/model_dump_crosscheck.json` | `node experiments/Stage25IndependentReview02/scripts/review02_dump_crosscheck.mjs` | `0` | 2026-12-20 |
| ENVV wide 320 网格真实渲染；CMP 装配位移 209/99/0、拆解 56；ANIM 0/22/0 回位；时间轴边界 | `evidence/browser_probe.json`、`evidence/browser_samples/{ENVV_wide_probe,CMP_assembly_p0,CMP_assembly_p05,CMP_assembly_p1,ANIM_t6.5_object_off}.png` | `$env:TEST_WT=...; node experiments/Stage25IndependentReview02/scripts/review02_browser_probe.mjs` | `0` | 2026-12-20 |
| 相机 on/off 真实影响三维视图（SSIM 0.7471 / PSNR 18.56 dB）；关闭后复位行为观察 | `evidence/camera_probe.json`、`evidence/camera_ssim_psnr.txt`、`evidence/browser_samples/CAM_camera_{on_override,off_default,off_after_reset}.png` | `$env:TEST_WT=...; node experiments/Stage25IndependentReview02/scripts/review02_camera_probe.mjs`；`ffmpeg -lavfi "ssim;[0:v][1:v]psnr"` | 各 `0` | 2026-12-20 |
| 3 段 MP4 实际解码参数、哈希、21 张抽帧哈希 | `evidence/video_ffprobe_raw.json`、`evidence/video_probe.json`、`evidence/video_samples/*.png` | `ffprobe ... -of json` ×3；`ffmpeg -ss <t> -i <mp4> -frames:v 1 <png>` ×21 | 各 `0` | 2026-12-20 |
| 六门课程内容完整、边界声明充分（2 处非阻塞文档观察） | `STAGE25_COURSE_CONTENT_AUDIT.md`、`evidence/logs/stage25_check_documents.mjs.out.log` | 人工Read 原文 + `node tests/stage25_check_documents.mjs` | `0` | 2026-12-20 |

## 2. 被审核关键资产的提交态哈希（与原始开发/首轮审核一致）

| 资产 | 字节数 | SHA256 | Git blob（03b745f/37ba646/c672480 相同） |
|---|---:|---|---|
| `assets/BRIDGE01_stage25_library.blend` | 12,645,437 | `1bfb62a4729b431c94e021102bfd6bfbb204a1bf70749777ecab05f1b1a5d51d` | `1f3500ab…` |
| `assets/stage25_model_dump.json`（LF/blob） | 4,880,395 | `46671bcab20bf30eccc5354aa9e0d2d540de0e65edcf787147264c05ff42dec0` | `bba4dc43…` |
| `renders/stage25/stage25_anim_showcase.mp4` | 995,037 | `1950e1192b4bbb3207d3ca0dc32b2bb6c78f48e54710d884f56edf309aefa01c` | `ecdd35fe…` |
| `renders/stage25/stage25_construction_beam_demo.mp4` | 283,322 | `932cec8fe7788f3c3e99f7f474c1976ed40add09779edae1694202b0b0cacf0b` | `06208ab1…` |
| `renders/stage25/stage25_assembly_demo.mp4` | 151,597 | `7fbb2da949919f6c3c0bf9b8ca090d8b37847c0ab860f382e75a8f42b241f722` | `b4fcbadd…` |
| 测试 worktree 重建 `blend`（非提交资产） | 12,645,437 | `d974f5449215e0340e0aeee1e1cf4959fea58d63366d0084a70c0a156fd0c916` | —（仅临时 worktree） |
| `GAPS.md`（候选） | 109,668 | 见 manifest | 与 03b745f/37ba646 相同 |

## 3. 证据目录结构

```text
experiments/Stage25IndependentReview02/
├── README.md
├── STAGE25_INDEPENDENT_REVIEW_02_REPORT.md
├── STAGE25_GIT_AND_PROTECTION_AUDIT.md
├── STAGE25_CODE_AND_TEST_AUDIT.md
├── STAGE25_ASSET_AND_SCENE_AUDIT.md
├── STAGE25_VIDEO_AND_VISUAL_AUDIT.md
├── STAGE25_COURSE_CONTENT_AUDIT.md
├── STAGE25_FIX01_EFFECTIVENESS_AUDIT.md
├── STAGE25_ARCHIVE_READINESS.md
├── STAGE25_EVIDENCE_LEDGER.md
├── scripts/
│   ├── review02_recompute.mjs
│   ├── review02_browser_probe.mjs
│   ├── review02_camera_probe.mjs
│   ├── review02_blender_probe.py
│   ├── review02_gap_protection_audit.mjs
│   ├── review02_dump_crosscheck.mjs
│   └── review02_manifest.mjs
└── evidence/
    ├── EVIDENCE_MANIFEST.json
    ├── recompute_results.json
    ├── model_dump_crosscheck.json
    ├── blender_asset_probe.json
    ├── browser_probe.json
    ├── camera_probe.json
    ├── camera_ssim_psnr.txt
    ├── gap_and_protection_audit.json
    ├── stage24_status_scan.txt
    ├── video_ffprobe_raw.json
    ├── video_probe.json
    ├── logs/（8 份原始测试日志 + 4 份独立探针/审计日志，共 12 份）
    ├── validation_rerun/（6 份复跑 validation JSON）
    ├── browser_samples/（独立浏览器/相机探针截图 11 张）
    └── video_samples/（实际解码抽帧 21 张 PNG）
```

## 4. 未执行项及原因

- 未做工程/物理计算验证：Stage 25 超出结构与运动学声明范围，GAP-174～181 保留 OPEN，禁止以测试或跨引擎一致替代物理/工程验证。
- 未做 Blender 动画驱动/渲染验证：GAP-179 已声明未实现，本阶段资产为静态几何库；已用 Blender 只读打开核对资产。
- 未做固定渲染器截图像素复现实验：属可选，非归档阻塞；三次不同观测比例已证明并披露像素非确定性。
- 未运行 Stage 36、未创建/执行 Stage 25 归档分支或归档提交：任务书禁止，等待用户与 ChatGPT 决策。
- 未做远程 reflog 级强制推送审计：无服务器 reflog 访问权限；改用远程 refs 当前 SHA + 本地祖先/单父链/任务书锚点交叉核对，无历史重写迹象。

## 5. 台账完整性

- 本台账所列证据均在 `experiments/Stage25IndependentReview02/` 内；完整文件级 SHA256/字节清单由 `scripts/review02_manifest.mjs` 在报告写完后生成至 `evidence/EVIDENCE_MANIFEST.json`。
- 原始证据均来自实际运行输出；无手写伪造日志；报告数字均直接读取对应 JSON/日志或由审核脚本重新计算。