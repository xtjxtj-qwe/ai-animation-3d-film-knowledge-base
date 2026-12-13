# 交付清单（对照任务要求逐项落位）

> 本文件只做索引与状态标注，不复述结论。所有数值以对应文件为准。
> 构建：分支 `production/the-last-signal`，成片 md5 `06b2d0274c4f2722d1ee18a0234f9abb`，源码指纹 `5bb980ce6606afeb`。

| 任务要求 | 交付物 | 状态 |
|---|---|---|
| 60–90 秒原创 3D 科幻短片 | `03_Post/THE_LAST_SIGNAL.mp4`（75.000s / 1800 帧） | 已交付 |
| 1920×1080 · 16:9 · 固定帧率 · MP4 H.264 + 立体声 | 同上；ffprobe 实测 1920×1080 / 24fps / H.264 / AAC 48kHz stereo | 已交付（`04_QC/media-qc.json` 12/12） |
| 源工程 | `01_Production/index.html` + `src/film.js` `ease.js` `signal.js` | 已交付 |
| 素材 | 全部程序化生成（几何 / 贴图 / 音频），无外部素材；清单见 `00_PreProduction/07_Asset_List_and_Tech_Architecture.md` | 已交付 |
| 渲染配置 | `scripts/render.mjs`（含源码指纹）+ `04_QC/profile.json` + `PRODUCTION_LOG.md` §2 | 已交付 |
| 音频 | `02_Render/audio/soundtrack.wav` + `audio_manifest.json`（每事件实测 onset/RMS） | 已交付 |
| 镜头预览 | `02_Render/contact-sheet-v8.png`（20 帧联系表）；单帧见 `02_Render/frames/` | 已交付 |
| 最终 QC 报告 | `04_QC/qc-report.md` + `qc-threshold-report.json`（24/24）+ `media-qc.json`（12/12）+ `determinism/determinism.json`（DETERMINISTIC） | 已交付 |
| 12 维度独立评估表（含帧证据） | `04_QC/independent_review_v5.md`（独立审核人，非制作方） | 见该文件 |
| 三个最成功 / 三个最失败镜头 | 同上 §5 §6 | 见该文件 |
| 五条最优先改进 | 同上 §7 | 见该文件 |
| 哪些知识库规范起了作用 | `00_PreProduction/08_Knowledge_Application_Matrix.md`（每条含"改了哪个决策 + 证据"） | 已交付 |
| 哪些问题知识库没解决 | `04_QC/GAP_LIST.md`（26 条，含本片真实踩坑） | 已交付 |
| Agent 自己的制作错误 | `04_QC/self_assessment_and_errors.md`（18 条） | 已交付 |
| 返工日志 | `PRODUCTION_LOG.md` §3（#1–#68，每轮附自测数据与"不做"清单） | 已交付 |
| 前期文档 | `00_PreProduction/01–09` + `visual/` SVG 图纸 | 已交付 |
| 分镜表 | `00_PreProduction/05_Shot_List_and_Camera_Plan.md`（V2 原案 + V3/V5 执行版 + 本版改正） | 已交付 |
| 设计文档 | `00_PreProduction/03_Visual_Style_and_Color.md`、`04_World_Character_Environment.md`、`06_Lighting_and_Sound_Plan.md` | 已交付 |
| 素材表 | `00_PreProduction/07_Asset_List_and_Tech_Architecture.md` | 已交付 |
| 知识应用矩阵 | `00_PreProduction/08_Knowledge_Application_Matrix.md`（27 行，其中 9 行是"知识库没有、本片自建"） | 已交付 |
| 制作日志 | `PRODUCTION_LOG.md` | 已交付 |
| 独立评估报告（不得由制作者自评代劳） | `04_QC/independent_review_v5.md` | 见该文件 |
| GitHub Commit SHA | 见本文件末尾与对话内交付说明 | 已推送 |

## 版本与审核历史

| 版本 | 审核文件 | 分数 | 结论 |
|---|---|---|---|
| V1 | `04_QC/independent_review.md` | 4.6/10 | 未通过 |
| V2 | `04_QC/independent_review_v2.md` | 4.1/10 | 未通过（角色与表演 2/10） |
| V3 | `04_QC/independent_review_v3.md` | 3.4/10 | 未通过（推翻 6 条自述） |
| V5 | `04_QC/independent_review_v4.md` | 3.4/10 | 未通过（"证据链干净了，画面没变好"） |
| V6 | `04_QC/independent_review_v5.md` | 见该文件 | 见该文件 |

## 不得混淆的三件事

1. **自动化 PASS ≠ 艺术合格**。24/24 与 12/12 只说明技术门槛通过。
2. **本版几乎没有改画面**。V6 改的是"交付的到底是哪一份"（上一版成片由两份源码拼成）与一处色相稳定性；分镜、动画、灯光、材质未动。
3. **制作方的自评不能替代独立审核**。`self_assessment_and_errors.md` 里的自评只用于对照，不作为结论。
