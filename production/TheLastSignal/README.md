# THE LAST SIGNAL — 第一部原创 3D 科幻短片

**规格**：1920×1080 / 24fps / 1800 帧 / 75s / MP4 H.264 + AAC stereo。
**分支**：`production/the-last-signal`（从 `knowledge-base-v1.1` 切出；不改知识库 main）。
**范围声明**：本片是知识库真实生产验证，不是 TC-001 最小 Web 用例；技术 PASS 不等于艺术质量 PASS。

**版本**：V6（第四 + 第五轮返工 + 第六轮完整性返工后）。历史：V1 被判 4.6/10、V2 被判 4.1/10、V3 被判 3.4/10、V5 被判 3.4/10、V6 被判 3.1/10（五次均"未通过"）。返工明细见 `PRODUCTION_LOG.md` §3.3–§3.6（#21–#73）。

**V3（按审核点名的帧号逐条修可测量缺陷）**：

- **角色按骨架长度表重建**：身高从 2.30m 的"玩具比例"改为 1.865m，髋/腰/胸/肩/颈/头盔与四段四肢全部有长度表，每段与父关节重叠 ≥0.04m。修掉了三轮都没修对的"膝盖裂开"——根因是胶囊以自身中心为原点、必须在挂到关节时下移半个身长。
- **接地反解**：每帧测两只靴子的世界坐标，把最低者压到 y=0；`metrics.json` 1800 帧 `footContact=0`，并进 QC（TLS-009）。
- **构图占比改为真实包围盒**：头盔心 + 0.145 至接地靴底（实测 1.865m）；主体在机位后方时置 `null` 并附 `subjectInFrame:false`，不再截断成 1.000 冒充满画。
- **玻璃可见**：程序化 equirect → PMREM 作为 `scene.environment`（此前 `envMapIntensity` 空转），并加掠射高光条（必须 `DoubleSide`，S09 机位在玻璃内侧，单面会被背面剔除）。
- **片名**：此前 `titleOpacity` 恒为 0 = 成片没有片名；现为 DOM 字卡，实测 41 帧不透明度 ≥0.95（TLS-010）。
- **声像层级**：此前门体瞬态 -1.0dBFS 是全片最响、指尖接触几乎听不见；现接触 onset -1.0dBFS 为全片最响、门 -4.9dBFS。事件电平改为**实测**写入 `audio_manifest.json`。

**V4（第三轮审核推翻 6 条自述之后）**：

- `footContact` 曾写成 `lowestFoot + root.position.y`，而 `root.position.y = -lowestFoot`，**恒等于 0**——代数恒等式冒充测量。现改为修正后重新读取靴子世界坐标，并新增 `groundSolveDelta` 暴露反解量。
- `subjectFrameRatio` 曾把画外身体算进占比，现拆成画内 `subjectFrameRatio` + 画外 `subjectClippedRatio`。
- S07 揭示段补常亮舱底光；S08 重构图（靴底进画）+ 0.5m 缓推；S03 不再过曝、HUD 提到 640×400、头盔加领圈/眉檐/侧传感器。

**V5（第五轮：停止逐镜调机位，改一次性修资产）**：

- 全套装加程序化 `bumpMap` + `roughnessMap`（织物肋 + 板片缝线 + 磨损斑）。**踩过的坑**：roughnessMap 是相乘的，第一版底调用中灰 0x80 把 0.78 乘成 0.39，角色变成发亮的黑色橡胶。
- 面罩加两片**球面**软箱反射（平面会像贴纸）；肩灯改圆柱灯仓 + 护圈；胸板改凹槽 + 3 枚状态点。
- 新增跟随人物的 `charRim` 轮廓光——背光机位里人物原本是一块纯黑剪影，肩线与头盔边缘全丢。
- S09 接触光由实心小球改为径向渐变叠加片（原来读作"指尖粘了一颗金珠子"）。
- **S06 机位 5.45→5.80m 并下压瞄准点**：原取景把小腿以下 0.48m 切在画外，而占比却"合格"——裁切反而让数字落在阈值里。同步给 `subject_ratio` 规则加 `max_clipped` 判据。

**V6（第六轮：完整性返工——这轮几乎没动画面，动的是"交付的到底是哪一份"）**：

- **上一版成片是两份源码拼的**：帧目录 mtime 显示 0–539 帧渲染于 12:15，而"控制台支架"这条改动 15:49 才进代码。
  用当前源码重渲 f200 与旧帧逐字节对比，差异正好落在支架上——**同一台控制台在 22.5s 处长出了支架**，而两边各自都通过了全部自动检查。
  现改为整片 1800 帧、单进程、单源码一次渲染，并给 `render.mjs` 加源码指纹（页面实际加载的 4 个文件 sha256），
  `merge_metrics.mjs` 见到不同指纹**直接拒绝合并**。交付帧与当前源码的一致性是可验证的：f600/f1500 独立重渲后与交付帧 PNG 字节相同。
- **核心球在同一镜头内变色**：`col = mix(cold, warm, 0.12 + 0.78*uPulse)`，脉冲周期 36 帧，于是 S07 的 f1080 是橙球、f1170 是青球。
  现色相由材质固定（暖琥珀，与门缝光同族），脉冲只驱动亮度与菲涅尔边缘；同时删掉按脉冲做的顶点位移（造成锯齿轮廓）与 34 频等宽波纹。
- **S07 机位回归**：修台阶时把起点放到 20.35，而人物 z=20.50，等于把机位放到人物**前面** 0.15m（`clipped=459.53`，只剩 75/180 帧有主体）。改 20.65→20.95。
- **指标语义**：`subjectOffLateral` 在主体位于机位后方时是投影退化值（`ndcX=-2.50`），同一状态前后半段给出两种互斥结论；现置 `null` 并新增 `subjectBehind`。
- **文档纠错**：此前报告里 S10 的占比区间是旧构建数字（0.5077–0.5464），同源重算是 0.5300–0.5901；分镜表 S05/S07/S10 三行机位也滞后于代码，已改正。

**已知缺陷（不掩盖）**：10 镜各 180 帧等长切分未改；过门处 3.18m 瞬移（f1079→f1080）仍在；角色仍是基础几何拼接（肩/肘/膝都是球体），无面部表演与布料细节；玻璃无真实折射；核心仍是"球 + 环"结构。详见 `04_QC/GAP_LIST.md`（26 条）。

## 目录

| 路径 | 内容 |
|---|---|
| `00_PreProduction/` | 故事、导演阐述、风格/色彩、世界观与角色、分镜与运镜、灯光/声音、资产/技术架构、Knowledge Application Matrix、beat 表、SVG 图纸 |
| `01_Production/` | `index.html` + `src/*.js`：唯一 frame 输入的程序化 3D 影片 |
| `02_Render/frames/` | 1800 张 1920×1080 PNG |
| `02_Render/audio/` | 原创程序化 WAV + 音频事件清单 |
| `03_Post/` | 最终 MP4 |
| `04_QC/` | 项目 QC Profile、自动报告、媒体 QC、GAP 清单、独立评估 |
| `scripts/` | `render.mjs` / `make_audio.mjs` / `compose.mjs` / `qc_media.mjs` / `determinism_check.mjs` |
| `PRODUCTION_LOG.md` | 返工记录与技术取舍 |

## 复现（本机已具备 Chrome + ffmpeg + TC-001 已安装依赖）

```bash
# 渲染帧序列（CHROME_PATH 指向本机 Chrome）
CHROME_PATH="..." node scripts/render.mjs --width 1920 --height 1080

# 生成原创音频
node scripts/make_audio.mjs

# 合成成片
node scripts/compose.mjs

# 通用 QC runner（项目 Profile 与知识库通用规则分离）
node ../../artifacts/TC-001/src/validate_qc.mjs \
  --project THE_LAST_SIGNAL \
  --profile 04_QC/profile.json \
  --report 04_QC/qc-threshold-report.json

# 媒体 QC
node scripts/qc_media.mjs
```

`render.mjs` 使用 `CHROME_PATH` 环境变量，不写入本机绝对路径。
完整帧序列体积较大，保留在本地 `02_Render/frames/` 并由 `.gitignore` 排除；确定性样张与低清联系表仍在仓库中，用于复核。
