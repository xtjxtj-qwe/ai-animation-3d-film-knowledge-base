# 人工视觉审查记录（Stage 13）

> 审查对象：`renders/multi_mechanism_scene_contact_sheet.png`（12 帧）、
> `renders/stills/` 5 张静帧、`renders/multi_mechanism_scene_6s.mp4`（自研逐帧）、
> `renders/official_multi_mechanism_scene_6s.mp4`（官方 HyperFrames）。
> 审查方式：直接查看图像并逐张核对 HUD 读数与画面是否一致（非自动化断言）。
> 审查人：AI Agent（单次审看，无第二人复核、无观众测试）。

## 1. 联系表（12 帧，主帧 0/7/14/24/36/41/44/50/58/65/95/122）

| 帧 | 画面内容 | HUD 读数 | 判断 |
|---:|---|---|---|
| 0 | 全景：槽轮 + 右侧送料机构，工件在右侧初始位 | `master 000 … phase index … interlock INDEXING clearance=95.8 mm` | 分度已开始，推料面在安全距离外；滑块不与轮盘相接 |
| 7 | 槽轮转动中，驱动销在槽内 | `phase index … INDEXING clearance=129.4 mm` | 分度清楚可见（槽位相对底座转动） |
| 14 | 分度接近结束 | `phase index` | 轮盘完成一次 90° 分度 |
| 24 | 停歇，推料面退回中，工件留在中途位 | `phase dwell … DWELL clearance=131.5 mm` | 两机构同时静止/退回中，符合“分度时送料必须退回” |
| 36 | 送料开始，推料面靠近工件 | `interlock FEEDING clearance=71.0 mm` | 送料只在停歇期发生 |
| 41 | 推进中，工件（白色）明显向轮盘方向移动 | `FEEDING clearance=50.0 mm` | 工件位移可见 |
| 44 | 送达：工件停在工位，推料面贴住工件外端面 | `FEEDING clearance=45.1 mm` | 送达帧与数据一致（`delivered_frame=44`） |
| 50 | 推料面退回，工件留在工位 | `RETRACTING` | 退回方向与间距可见 |
| 58 | 第二次分度开始，工件已在工位，推料面已退开 | `INDEXING clearance=98.0 mm` | 互锁窗口与画面一致（未退回工件而分度） |
| 65 | 第二次分度中段，销-槽啮合 | `phase index … INDEXING clearance=130.8 mm` | 分度特写静帧同帧一致 |
| 95 | 第二次送料 | `FEEDING` | 周期重复、相位正确 |
| 122 | 第三次分度中段 | `phase index` | 三个周期均可见 |

结论：**能看出分度（槽轮转动/销入槽）、能看出送料与退回（白色工件直线推进约 50.75 mm 后推料面退回）、
能看出时间协调（分度期推料面远离、停歇期送料、送料退回后再分度）**。没有用相机运动代替机械运动：
样片相机为固定 `wide` preset（`camera=view`），画面变化全部来自机构与工件位姿。

## 2. 静帧

| 文件 | 视图 / 帧 | 观察 |
|---|---|---|
| `renders/stills/wide_master044.png` | `wide` / 44 | 两机构 + 工件 + HUD 同屏；推料面与工件端面接触，HUD `FEEDING clearance=45.1 mm`；右上方 HUD 不遮挡关键部件 |
| `renders/stills/wide_index_master007.png` | `wide` / 7 | 第一次分度中段全景 |
| `renders/stills/index_closeup_master065.png` | `index_closeup` / 65 | 槽轮占满画面，驱动销在左下槽口；HUD `INDEXING clearance=130.8 mm`；右侧 HUD 面板遮住送料机构右端（特写可接受，但非理想构图） |
| `renders/stills/feed_closeup_master040.png` | `feed_closeup` / 40 | 白色工件左端、推料块（青色）领先面在工件右端后方，蓝色连杆与橙色曲柄在外侧；HUD `FEEDING clearance=53.1 mm`；接触关系清楚 |
| `renders/stills/top_master065.png` | `top` / 65 | 诊断俯视：轮盘、驱动销、送料机构与工件平面关系清楚；右侧 HUD 半透明面板遮住送料机构右半一部分（可读性略降，可移动面板后复拍） |

## 3. 官方成片（`official_multi_mechanism_scene_6s.mp4`）

- 与自研样片同一场景、同一 `wide` 视图、同一 HUD 结构；ffprobe 1280×720 / 24 fps / 144 帧 / 6.000 s。
- 未逐帧观看官方 MP4 全片，只检查了同帧截图的画面与 HUD（`render` 管线与自研逐帧同源页面数据）。

## 4. 发现的问题（如实记录，不掩盖）

1. **特写/俯视 HUD 遮挡**：`index_closeup`、`top` 的右上 HUD 面板遮住画面右侧送料机构的一部分；
   `wide` 不受影响。未做界面精修（避免无必要美术精修）。
2. **工件行程**：主窗口内工件实际平移 50.75 mm（0.2733 → 0.2225 m），不是 100 mm；原因是窗口起始
   送料数据处于退回中段（见 `MASTER_TIMELINE_AND_COORDINATION.md` §5）。720p 全景下约 20 px 量级，
   特写中清楚。
3. **无工件由轮盘槽携带的交接画面**：工件只被直线推送到轮缘外工位（GAP-13-02），因此样片展示的是
   “分度-停歇-送料-退回-再分度”的时序协调，而不是槽内携带。
4. **视觉风格为教学级**：纯色块几何、无倒角/材质纹理/阴影细节、无运动模糊、无音轨；
   不宣称工程级外观或工程级设计。
5. **人工审查局限**：单人（AI）审看，无观众理解度测试、无眼动/问卷证据（沿用 GAP-064/075）。

## 5. 三类证据中的位置

- 本文件 = **人工视觉审查**（第 3 类证据），与官方 HyperFrames render（第 1 类）、自研逐帧测试（第 2 类）分开。
- 自动截帧与视频规格见 `validation/render_results.json`、`qa/qa_report.json`；本文件只记录“看到了什么”。
