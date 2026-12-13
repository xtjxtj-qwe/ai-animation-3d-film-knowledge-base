# THE LAST SIGNAL · 自动 QC 报告（V3 成片）

自动检查：无 P0/P1 问题。24 项通用+项目检查全部 PASS，0 REVIEW、0 SKIPPED、0 硬失败；媒体 QC 12/12 PASS。

**本报告只覆盖技术门槛，不覆盖艺术质量。** 艺术结论见 `04_QC/independent_review_v3.md`（独立审核人，非制作方）。

## 数据来源（均为本轮实测，不沿用旧报告）

| 证据文件 | 内容 |
|---|---|
| `04_QC/qc-threshold-report.json` | 24/24 PASSED（`validate_qc.mjs --project THE_LAST_SIGNAL --profile 04_QC/profile.json`） |
| `04_QC/media-qc.json` | 12/12 PASS（ffprobe + ffmpeg 实测） |
| `02_Render/determinism/determinism.json` | f600 / f1500 两个独立浏览器实例渲染，解码后 rgb24 像素 sha256 完全一致（各 6,220,800 字节），`DETERMINISTIC` |
| `02_Render/metrics.json` | 1800 条逐帧指标，帧号 0–1799 连续唯一（`merge_metrics.mjs` 合并两段渲染后自检：`entries=1800, unique=1800, dup=0, gap=null`） |

成片：`03_Post/THE_LAST_SIGNAL.mp4`，md5 `1b370c1738dcc73b1e0b257ed1b9f643`，26,336,623 字节。

## 关键实测值

| 项 | 结果 |
|---|---|
| 分辨率 / 帧率 / 帧数 / 时长 | 1920×1080 / 24fps / 1800 / 75.000s |
| 缺帧 / 重复帧 / 越界帧 | 0 / 0 / 0 |
| 控制台错误 | 0（真实读取 `consoleErrors`，非回退空数组） |
| 非预期黑帧 | 0（片尾 1770–1799 为 Profile 声明的故事性渐黑豁免） |
| 支撑脚接地 | **1800/1800 帧 `footContact = 0.00000`**（接地反解实测；TLS-009 抽样 6 帧断言 ±0.01m） |
| 焦距（逐镜实测） | S01 35 / S02 50 / S03 85 / S04 50 / S05 35 / S06 **50** / S07 **35** / S08 **35** / S09 50 / S10 35，与分镜表 V3 一致（TLS-001/002 锁定 S07/S09） |
| 构图占比（真实包围盒口径） | S05 0.593–0.603、S06 0.673–0.695、S08 0.669、S10 0.535–0.596；S03/S09 = 1.000（85mm 面罩近景与手部插入镜，主体出画属**预期裁切**）；S04/S07 = `null`（主体在机位后方，`subjectInFrame:false`，不再用 1.000 冒充满画） |
| 片名字卡 | f11–f103 共 93 帧，其中 41 帧不透明度 ≥0.95（TLS-010） |
| 主体追踪 | explorerZ(S05) 最大帧间位移 0.08m、handZ(S09) 0.0918m、camDist(S07) 0.0072m，均 ≤0.2m 阈值且为镜头内比较 |
| 音频 | PCM 48kHz 立体声 → AAC；峰值 −1 dBFS；削波采样 0 |
| 声音层级（实测） | 指尖接触 onset **−1.00 dBFS**（全片最响瞬态）；门体瞬态 −4.91 dBFS；两者 RMS 差 −0.36 dB（`contact_vs_door_db`） |
| 音画同步 | 7 个事件帧（48/900/1000/1080/1440/1506/1740）能量比 1.13–2.20，同帧起音，容差 ±1 帧全通过 |

## 本轮修掉的"假 PASS 风险"

1. **构图占比曾用固定 `y=1.98/0` 投影**，而角色实际头顶 1.865m、靴底 0，旧口径把身高算错并截断成 1.000。现改为真实包围盒（头盔心 + `headR` 至接地靴底），主体在机位后方返回 `null`。
2. **`footContact` 是新增字段**，直接把"脚是否接地"变成可断言数值，而不是靠看图判断。
3. **片名曾 `titleOpacity` 恒为 0**（等于成片没有片名），现在该字段是真实曲线，并有 `opacity_plateau` 阈值消费它。
4. **音频 manifest 曾只写意图电平**，现在写入 `measured_onset_peak_dbfs` / `measured_rms_dbfs` / `contact_vs_door_db`，"声像层级"成为可复核数值。

## 分镜表与实测的一致性

`00_PreProduction/05_Shot_List_and_Camera_Plan.md` 的"执行版修订 V3"表中所有焦距、机位、构图占比均来自 `metrics.json`，不手写。V2 表中被覆盖的行已标注为历史记录。

## 过程事故（如实记录）

- 全片一次性渲染在 2026-12-13 03:29 停在第 883 帧（机器休眠 5h45m，Chrome 渲染进程冻结）。改为**分段渲染**（0–899 / 900–1799）并用 `scripts/merge_metrics.mjs` 合并，自检 1800 条连续唯一、无重复无缺口。分段不影响确定性：每帧都是 `frame` 的纯函数，且 f600/f1500 的双实例像素比对在分段后仍然完全一致。

## 本文件不覆盖的范围

艺术质量、叙事可读性、镜头空间连续性、动作质量、声音主观评价均不在本文件结论范围内。

- 第一轮独立审核：`04_QC/independent_review.md`（4.6/10，未通过）
- 第二轮独立审核：`04_QC/independent_review_v2.md`（4.1/10，未通过，最低维度"角色与表演 2/10"）
- 第三轮独立审核：`04_QC/independent_review_v3.md`（本版成片）

**自动化 24/24 + 媒体 12/12 + 确定性 PASS 只代表技术门槛，不构成艺术放行。**
