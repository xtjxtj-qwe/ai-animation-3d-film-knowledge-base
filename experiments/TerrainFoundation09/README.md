# TerrainFoundation09 · Stage34 / ERO-06 海岸侵蚀、岸线变化与沉积

> 真实性：**P2_EMPIRICAL_PROCESS**（CERC 经验模型 + 一线岸线降阶模型；未标定；非工程岸线预测）
> 工作分支：`learning/terrain-foundation-09`（初版基线 `7ff90d1`；FIX-01 基线 `9a3b6927eaa5e4ed4ef54d2ebd476852c452fbd6`；FIX-02 基线 `d8263ccb74f11f11e709160ec8c93a6528365425`）
> 状态：**ARCHIVED**（`TASK-STAGE34-ARCHIVE-01` 于 2026-12-19 正式归档；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；归档分支 `archive/stage34-ero-06`；后续只读引用；不启动 Stage35）

## 1. 目录结构

```
00_Overview/         （概览入口）
src/                 wave / transport / shoreline / beach / ledger / validation 核心模块
                    （validation/contract.js 为逐帧可执行输出契约验证器）
tests/               run_all.mjs（V1–V14 + FA/FB/FC/FD/FH/DC + V14-N1…N6，共 50 项）+ v14_mapping.mjs（共用可失败验证器）
configs/             default / wave_shift / wave_height JSON 配置
scripts/             run_example / run_visualization_example（含波向 155/205 与 flux 位移数据集）
outputs/             example_*.json、test_log.json、contract_validation.json、stage34_fix01.blend
visualization/       viewer（Three.js）/ blender（导入接口）/ schema（JSON Schema）
evidence/            viz_qa.json、blender_qa.json、v14_geometry_mapping_fix02.json、EVIDENCE_INDEX.md、截图（viewer_*.png、cycles_fix01.png）
reports/ logs/ validation/ data/
```

## 2. 快速运行

```bash
cd experiments/TerrainFoundation09
node tests/run_all.mjs                     # 50 项，输出 outputs/test_log.json 与 V14 映射证据
node scripts/run_example.mjs               # 生成示例数据帧
node scripts/run_visualization_example.mjs # 生成短岸段/波向/边界流入可视化数据
python visualization/blender/import_stage34.py --static-check outputs/example_viz_short.json
```

浏览器可视化：在实验根目录启动静态 HTTP 服务，访问 `visualization/viewer/index.html`（只读消费 `outputs/*.json`）。

Blender 实际导入与重开检查：

```bash
blender -b --python visualization/blender/import_stage34.py -- \
  outputs/example_viz_flux.json outputs/stage34_fix01.blend --frames 6
blender -b --python visualization/blender/import_stage34.py -- \
  --verify outputs/stage34_fix01.blend --expected-frames 6
```

## 3. 核心结论

- CERC 沿岸输沙 + 一线岸线模型 + 简化海滩剖面（几何表达层）+ 泥沙账本，确定性、SI 单位、守恒。
- FIX-02 后自动化验证 **50 项 = 49 PASS + 1 PARTIAL（V14 跨模块一致性）**；V14-N1…N6 全部拒绝错误映射；浏览器烟测 **13/13 PASS**；Blender/Cycles **10/10 PASS**。
- V14 映射：`y34 = x27 − min(x27)`，`xs34 = mean(y27) − y27`（m→m）；特征点 beach (140,155.062)→(130,−2.099)、rock_cliff (390,163.673)→(380,−10.710)；Stage27 无第三类 coast_type、无一一单元对应，保留 PARTIAL/OPEN_GAP。
- 解析解 L2=1.27e-4（阈值 5e-4）；V11 三组 L1/L2/L∞ 严格单调；封闭/开放边界误差 ≤1e-11；账本逐帧独立冻结。
- Three.js 波向箭头来自 `theta_wave_deg`、Q 箭头来自 `Q_bulk`；剖面应用 `shoreline_shift_m`，显示缩放仅记录。
- Blender 真正消费剖面/侵蚀沉积，逐帧显隐不叠加，保存重开后逐帧验证通过。

## 4. 边界与限制（必读）

P2 经验降阶模型，**未标定、无真实波浪数据、无波浪传播/折射、无跨岸输沙、无工程岸线/风暴/SLR 预测能力**；Bruun 类海平面关系仅条件性几何表达。Stage27 海岸几何只读且 `GEOMETRY_VALIDATED` 不传递。所有历史 GAP 保持 OPEN。详见 `STAGE34_FINAL_REPORT.md`、`STAGE34_FINAL_OPEN_ITEMS.md`、`STAGE34_GAP.md`。

## 5. 文档索引

`STAGE34_BASELINE_AUDIT.md`、`STAGE34_ASSET_INVENTORY.md`、`STAGE34_THEORY.md`、`STAGE34_ALGORITHMS.md`、`STAGE34_TOOLS.md`、`STAGE34_REFERENCES.md`、`STAGE34_MODEL_DESIGN.md`、`STAGE34_DATA_CONTRACT.md`、`STAGE34_VALIDATION_PLAN.md`、`STAGE34_IMPLEMENTATION.md`、`STAGE34_TEST_REPORT.md`、`STAGE34_VISUALIZATION.md`、`STAGE34_BLENDER.md`、`STAGE34_GAP.md`、`STAGE34_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE34_FINAL_OPEN_ITEMS.md`、`STAGE34_FINAL_REPORT.md`。

## 6. 正式归档记录（2026-12-19）

- 归档任务：`TASK-STAGE34-ARCHIVE-01`；归档分支：`archive/stage34-ero-06`（从开发 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc` 创建）。
- 归档结论：`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`；阶段状态 `ARCHIVED`；主题 `ERO-06：海岸侵蚀、岸线变化与沉积`。
- 归档记录：`STAGE34_ARCHIVE_REPORT.md`、`STAGE34_ARCHIVE_MANIFEST.md`、`STAGE34_FIX_RECORDS.md`。归档成果只读引用；V14 保持 `PARTIAL`，真实性保持 `P2_EMPIRICAL_PROCESS`，历史 GAP 全 OPEN；不启动 Stage35。
