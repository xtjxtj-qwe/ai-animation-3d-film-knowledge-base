# Stage35 / ERO-07 · 侵蚀沉积过程的三维表现与综合动画

> 任务：`TASK-STAGE35-ERO-07-01`｜分支：`learning/terrain-foundation-10`｜基线：`archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`
> 状态：**开发完成 / WP-00～WP-07 完成 / 等待独立审核（未归档）**；未启动 Stage36。
> 定位：**只读表现层**——不新建侵蚀求解器；通过六个独立适配器把 Stage29～34 已有成果接入统一契约 `stage35-visualization-v1`，由 Three.js、Blender/Cycles、Remotion 消费同一份数据；表现层不修改任何科学数据、不改变真实性等级。

## 1. 核心结果

| 项 | 结果 |
|---|---|
| 统一契约 | `stage35-visualization-v1`（独立 JSON Schema + 通道身份表 + 可执行验证器 + 契约文档） |
| 适配器 | Stage29/30/31/32/33/34 六个只读适配器；6 payload 全部通过验证器且 `payload_hash` 可复算 |
| 主验证案例 | Stage32 风成输运真实快照（7 帧 step 0/20/…/120，物理 0–36000 s，`interpolated=false`），`P2_EMPIRICAL_PROCESS` |
| Three.js | 独立 viewer（r160，vendored）+ 真实 Chromium WebGL2 浏览器 QA **39/39 PASS**，0 控制台错误，URL 随机访问可复现 |
| Blender / Cycles | Blender 4.5.10 LTS 导入同一 payload，7 帧 × 9 对象逐帧显隐，保存 `.blend` 重开校验 **104/104 PASS**；Cycles GPU（CUDA，GTX 1060，48 samples，OIDN，1280×720，AgX）实际渲染 frame 6 与 frame 0 |
| 跨引擎对照 | Three.js ↔ Blender ↔ payload 三向对照 **83/83 PASS**（7 帧 × 12 类量；最大差异：时间 0 s、账本 0 m³、Blender float32 顶点 9.53e-7 m） |
| Remotion 动画 | `Stage35Lesson` 1920×1080 / 30 fps / 1080 帧 / 36.0 s，8 章节数据驱动；代理版（960×540）与正式版均 **RENDERED**；8 帧随机访问 PNG 哈希 8/8 一致 |
| 自动化验证 | WP-01 13/13、WP-02 39/39、WP-03 52/52、WP-04 39/39、WP-05 104/104 + 83/83、WP-07 Gate A–E 38/38 |
| 真实性 | Stage29 `P1_KINEMATIC_MASS_TRANSFER`；Stage30 `R0_RESEARCH`；Stage31 `P2_KINEMATIC_MASS_TRANSFER`；Stage32 `P2_EMPIRICAL_PROCESS`；Stage33 `P2_TEACHING_APPROXIMATION`；Stage34 `P2_EMPIRICAL_PROCESS`（V14 仍 PARTIAL） |

**边界声明**：自动化检查只证明契约、结构、几何投影与跨引擎数值一致，**不是物理验证**；Stage32 为合成教学沙丘、参数未标定；Stage35 不提升任何真实性等级，不可用于预测、工程或决策。

## 2. 目录结构

```
experiments/TerrainFoundation10/
├─ STAGE35_DATA_CONTRACT.md            # 数据契约 + WP-01～WP-06 执行结果
├─ STAGE35_TEST_REPORT.md              # 测试与验证报告（WP-07）
├─ STAGE35_FINAL_ACCEPTANCE_MATRIX.md  # 最终验收矩阵（WP-07）
├─ STAGE35_GAP.md                      # 新增 GAP-215～224（全部 OPEN）
├─ STAGE35_VISUAL_REVIEW.md            # 截图/Cycles/视频帧目视审查
├─ STAGE35_ARCHIVE_PREPARATION.md      # 归档准备（未归档）
├─ STAGE35_BASELINE_AUDIT.md / STAGE35_ASSET_INVENTORY.md / STAGE35_SCOPE_AND_GAP.md  # WP-00
├─ evidence/EVIDENCE_INDEX.md          # 证据索引
├─ src/adapters/                       # 六适配器 + 公共模块 + 注册表（WP-02）
├─ scripts/                            # 构建、WP-03/04/05/06/07 脚本
├─ tests/                              # WP-01 / WP-02 测试
├─ visualization/
│  ├─ schema/                          # Schema、通道身份表、验证器（WP-01）
│  ├─ threejs/                         # 独立 Three.js viewer（WP-04）
│  ├─ blender/                         # import_stage35.py、validate_stage35.py（WP-05）
│  └─ remotion/                        # Remotion 工程（WP-06）
└─ outputs/
   ├─ payloads/                        # 6 个统一 payload + build_report.json
   ├─ wp01_contract_tests.json / wp02_adapter_tests.json
   ├─ wp03/                            # 主案例检查/规格/剖面/账本/清单
   ├─ wp04/                            # 浏览器 QA、URL 访问、10 张截图
   ├─ wp05/                            # .blend、Cycles PNG、导入/校验/对照报告
   ├─ wp06/                            # 代理版/正式版 MP4、渲染报告、静帧、关键帧
   └─ wp07/verification_report.json    # Gate A–E 38/38
```

## 3. 复现方式

```bash
cd experiments/TerrainFoundation10

# WP-01 / WP-02
node tests/test_wp01_contract.mjs
node tests/test_wp02_adapters.mjs
node scripts/build_payloads.mjs          # 重新生成 payloads（会更新 generated_at 与 payload_hash，非必要勿重跑）

# WP-03
node scripts/wp03_stage32_case.mjs

# WP-04（需本地静态服务器 + playwright-cli 会话）
python -m http.server 8791 --bind 127.0.0.1   # 在 experiments/TerrainFoundation10 下
# 打开 http://127.0.0.1:8791/visualization/threejs/index.html?payload=stage32_payload.json&frame=6
# 通过 playwright-cli 执行 scripts/qa_eval.js，再 node scripts/wp04_qa_report.mjs

# WP-05
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --factory-startup \
  --python visualization/blender/import_stage35.py -- \
  --payload outputs/payloads/stage32_payload.json \
  --blend outputs/wp05/stage35_stage32.blend \
  --report outputs/wp05/blender_import_report.json \
  --render-dir outputs/wp05 --frame 6 --samples 48 --device GPU
"C:/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background outputs/wp05/stage35_stage32.blend \
  --python visualization/blender/validate_stage35.py -- \
  --payload outputs/payloads/stage32_payload.json \
  --import-report outputs/wp05/blender_import_report.json \
  --report outputs/wp05/blender_validate_report.json
node scripts/wp05_cross_engine.mjs

# WP-06
node scripts/wp06_prepare.mjs
cd visualization/remotion
node node_modules/@remotion/cli/remotion-cli.js render src/index.tsx Stage35Lesson ../../outputs/wp06/stage35_lesson_proxy.mp4 \
  --public-dir=public --browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe" --codec=h264 --crf=28 --concurrency=1 --scale=0.5
node node_modules/@remotion/cli/remotion-cli.js render src/index.tsx Stage35Lesson ../../outputs/wp06/stage35_lesson_full.mp4 \
  --public-dir=public --browser-executable="C:/Program Files/Google/Chrome/Application/chrome.exe" --codec=h264 --crf=18 --concurrency=2
cd ../.. && node scripts/wp06_stills_check.mjs && node scripts/wp06_verify.mjs

# WP-07
node scripts/wp07_verify_all.mjs
```

> 说明：`visualization/remotion/node_modules` 是指向 `experiments/ArchitectureFoundation05/node_modules` 的目录联接（Remotion 4.0.550 + React 18.3.1），已被仓库 `.gitignore` 忽略；不安装新依赖。

## 4. 主案例关键数值（Stage32 真实快照）

- 网格：20×20 `cell_centered`，dx=10 m，dy=30 m，单元面积 300 m²，范围 x∈[0,190] m、y∈[0,570] m，高程 20–25.703 m。
- 时间：7 帧 step 0/20/40/60/80/100/120，物理 0–36000 s（每帧 6000 s，求解器 dt=300 s，20 步/帧），动画时间 `frame_index/2` s（7 帧 = 3.5 s）。
- 账本：initial 27369.305 m³ → output 190.820 m³ → final 27178.485 m³，residual 2.91e-11 m³；erosion 202.752 m³ / deposition 11.932 m³ 为过程总量，不进入闭合式。
- 侵蚀/沉积单元数：0/0、352/48、238/46、210/44、206/44、200/44、200/40；质心 x 94.9998 → 95.3176 m。
- 剖面：y=300 m（j=10）20 点，frame 0 与 frame 6 变化量在 x=30 m 处最大 -35.487 mm。

## 5. 文档导航

- 契约与实现细节：`STAGE35_DATA_CONTRACT.md`
- 测试与环境：`STAGE35_TEST_REPORT.md`
- 验收结论：`STAGE35_FINAL_ACCEPTANCE_MATRIX.md`
- 开放问题：`STAGE35_GAP.md`
- 视觉审查：`STAGE35_VISUAL_REVIEW.md`
- 归档准备（未归档）：`STAGE35_ARCHIVE_PREPARATION.md`
- 证据索引：`evidence/EVIDENCE_INDEX.md`
