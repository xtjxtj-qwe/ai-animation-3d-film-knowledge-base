# TerrainFoundation09 · Stage34 / ERO-06 海岸侵蚀、岸线变化与沉积

> 真实性：**P2_EMPIRICAL_PROCESS**（CERC 经验模型 + 一线岸线降阶模型；未标定；非工程岸线预测）
> 工作分支：`learning/terrain-foundation-09`（基线 Stage33 归档 HEAD `7ff90d107b3819971a33a65f6aa85fe64b6769c7`）
> 状态：**开发完成，等待独立审核**（未归档；不启动 Stage35）

## 1. 目录结构

```
00_Overview/         （概览入口）
src/                 wave / transport / shoreline / beach / ledger / validation 核心模块
tests/               run_all.mjs（V1–V14）
configs/             default / wave_shift / wave_height JSON 配置
scripts/             run_example / run_visualization_example
outputs/             example_*.json 数据帧、test_log.json、blender/*.blend
visualization/       viewer（Three.js）/ blender（导入接口）/ schema（JSON Schema）
evidence/            viz_qa.json、blender_qa.json、截图（viewer_*.png、cycles_test.png）
reports/ logs/ validation/ data/
```

## 2. 快速运行

```bash
cd experiments/TerrainFoundation09
node tests/run_all.mjs                    # V1–V14，输出 outputs/test_log.json
node scripts/run_example.mjs              # 生成示例数据帧
node scripts/run_visualization_example.mjs# 生成短岸段可视化数据
python visualization/blender/import_stage34.py --static-check outputs/example_viz_short.json
```

浏览器可视化：在实验根目录启动静态 HTTP 服务，访问 `visualization/viewer/index.html`（ consumption of `outputs/*.json`）。

## 3. 核心结论

- CERC 沿岸输沙 + 一线岸线模型 + 简化海滩剖面（几何表达层）+ 泥沙账本，确定性、SI 单位、守恒。
- 自动化验证 V1–V14 全部 PASS；解析解 L2=1.27e-4；封闭/开放边界误差 ≤1e-11；网格细化经验收敛。
- Three.js 动态展示（岸线/剖面/波向/输沙/收支）；Blender 同源导入 + Cycles 视觉渲染均实跑。

## 4. 边界与限制（必读）

P2 经验降阶模型，**未标定、无真实波浪数据、无波浪传播/折射、无跨岸输沙、无工程岸线/风暴/SLR 预测能力**；Bruun 类海平面关系仅条件性几何表达。Stage27 海岸几何只读且 `GEOMETRY_VALIDATED` 不传递。所有历史 GAP 保持 OPEN。详见 `STAGE34_FINAL_REPORT.md`、`STAGE34_FINAL_OPEN_ITEMS.md`、`STAGE34_GAP.md`。

## 5. 文档索引

`STAGE34_BASELINE_AUDIT.md`、`STAGE34_ASSET_INVENTORY.md`、`STAGE34_THEORY.md`、`STAGE34_ALGORITHMS.md`、`STAGE34_TOOLS.md`、`STAGE34_REFERENCES.md`、`STAGE34_MODEL_DESIGN.md`、`STAGE34_DATA_CONTRACT.md`、`STAGE34_VALIDATION_PLAN.md`、`STAGE34_IMPLEMENTATION.md`、`STAGE34_TEST_REPORT.md`、`STAGE34_VISUALIZATION.md`、`STAGE34_BLENDER.md`、`STAGE34_GAP.md`、`STAGE34_FINAL_ACCEPTANCE_MATRIX.md`、`STAGE34_FINAL_OPEN_ITEMS.md`、`STAGE34_FINAL_REPORT.md`。
