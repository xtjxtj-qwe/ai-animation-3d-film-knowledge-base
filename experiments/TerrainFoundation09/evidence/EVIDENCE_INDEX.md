# Stage34 证据索引（FIX-02 更新）

> 所有文件均由真实运行生成；PASS / PARTIAL / NOT_RUN 以 `outputs/test_log.json` 为准。
> 三层状态不得互相继承：A Stage27 原始几何自身验证；B Stage27→Stage34 映射一致性；C Stage34 海岸侵蚀过程模型（P2_EMPIRICAL_PROCESS）。

| 证据文件 | 来源 | 证明范围 | 状态 |
|---|---|---|---|
| `../outputs/test_log.json` | `node tests/run_all.mjs` | V1–V14、FA/FB/FC/FD/FH/DC、V14-N1…N6 全量逐项结果 | 50 项：49 PASS / 1 PARTIAL / 0 FAIL / 0 NOT_RUN |
| `../outputs/test_summary.md` | 同上 | 人读测试汇总，逐项 ID/状态/详情 | 与 test_log.json 同源 |
| `../outputs/fix02_regression.txt` | FIX-02 回归终端重定向 | FIX-02 原始运行日志（含 V14 详情与六个负向结果） | 真实运行记录 |
| `../outputs/contract_validation.json` | `src/validation/contract.js` | 逐帧输出契约跨字段规则 | PASS |
| `v14_geometry_mapping_fix02.json` | V14 正向 + V14-N1…N6 同一验证器实跑 | Stage27 SHA/接口/网格、Stage34 网格、映射公式、特征点、目标几何基准、偏差、负向结果、最终状态 | V14 总状态 PARTIAL；特征点映射 26 项断言 PASS；6/6 负向按预期拒绝 |
| `viz_qa.json` | Three.js 浏览器烟测 | 波向 155/205、Q 箭头独立、剖面位移、数据集切换、控制台 0 错误 | 13/13 PASS |
| `viz_qa_fix01.json` | FIX-01 专项浏览器烟测 | 波向/剖面修复的补充检查 | PASS |
| `viewer_main.png` / `viewer_profile.png` / `viewer_profile_fix01.png` | 浏览器截图 | 主视图、剖面视图与 FIX-01 后剖面位移 | 视觉证据 |
| `blender_qa.json` | Blender 静态 + 实际导入 | SI/尺度、剖面与侵蚀沉积消费、逐帧显隐、重开、元数据 | 10/10 PASS |
| `blender_verify_fix01.json` | Blender 保存重开逐帧检查 | 首/中/末帧唯一显隐 | PASS |
| `cycles_fix01.png` | Blender Cycles 实际渲染 | 海岸带视觉表达；不参与物理真实性判断 | PASS（仅视觉） |

## FIX-02 特别说明

- V14 恒真断言 `|| true` 已删除；正向与负向均调用 `tests/v14_mapping.mjs::verifyStage27Stage34Mapping()`。
- Stage27 实际 `coast_type` 仅 `beach`、`rock_cliff`；第三类不存在，未伪造，登记为 OPEN_GAP。
- Stage27 10 m 网格/470 m 合成岸段与 Stage34 dy=100 m/4000 m 岸段不存在一一单元对应；V14 跨模块一致性保持 PARTIAL。
- 真实性保持 `P2_EMPIRICAL_PROCESS`；Stage27 `GEOMETRY_VALIDATED` 不向 Stage34 过程模型传递。
