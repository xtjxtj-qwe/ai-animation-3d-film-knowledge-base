# Stage 31 · ERO-03 坡面重力再分配与休止角松弛

> 分支：`learning/terrain-foundation-06`（从 Stage30 归档 HEAD `e8a46fa46f863d105dab94d8ee3ae86402794953` 创建）
> 技术验收：**通过（2026-12-17）**；最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`。
> 阶段状态：**已通过技术验收，正式归档（归档日期 2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档））**；基线：Stage30 正式归档分支；修正对比 `evidence/REVIEW_FIX_DIFF.md`。
> 真实性与物理验证状态：逐项 P1/P2；**物理模型验证未完成、未做真实参数标定、未做多过程物理耦合**；正式归档不代表物理或工程验证。
> 阶段性质：可复现数值技术实验；不是滑坡视频制作，不是物理/工程验证。

## 0. 一句话范围

在 Stage29 非等距网格契约上，实现并验证休止角松弛、坡面扩散对照、无限斜坡 FS 与受控滑移—堆积运动学账本，建立同源数据层；**不启动 Stage32**。

## 1. 目录导航

| 路径 | 内容 |
|---|---|
| `STAGE31_ALGORITHMS.md` | 公式、离散方法、伪代码、边界、稳定性、真实性 |
| `STAGE31_PARAMETER_REGISTER.md` / `config/defaults.json` | 合成参数台账与默认配置 |
| `STAGE31_REFERENCES.md` | Stage28 引用沿用与工具状态（未安装=未运行） |
| `STAGE31_GAP.md` | 相关 GAP 进展，全部 OPEN |
| `knowledge/TERMS.md` | 术语速查 |
| `src/grid31.js` | 只读复用 Stage29 契约 + Stage31 网格助手 |
| `src/relaxation.js` | 休止角松弛（多邻居 cap、开放/封闭边界、账本） |
| `src/diffusion.js` | 线性/非线性扩散、clamp、稳定性检查 |
| `src/infinite_slope.js` | 无限斜坡 FS 与栅格 FS |
| `src/slide_deposit.js` | 运动学滑移—堆积与账本验证 |
| `src/visualization_export.js` | 同源 payload 构建与静态检查 |
| `tests/` | A～F 测试组与 `run_all.mjs` |
| `validation/` | 测试汇总、分账本、跨引擎静态检查 |
| `data/stage31_visualization_payload.json` | Blender/Three.js 唯一同源数据 |
| `evidence/EVIDENCE_INDEX.md` | 证据索引与工具运行边界 |
| `logs/stage31_tests.log` | 全量测试真实运行日志 |
| `logs/stage31_render.log` | 三维几何投影真实运行日志（Three.js r160、8/8 检查） |
| `renders/` | Three.js 几何投影页；WebGL/Blender 未完成，原因见目录 README |

## 2. 可执行复现

```bash
cd experiments/TerrainFoundation06
node tests/run_all.mjs > logs/stage31_tests.log 2>&1
node scripts/render_stage31_svg.mjs
```

环境：Node v22.23.4，零第三方包。结果：`validation/stage31_test_summary.json` → **86/86 PASS**（原 50 + FIX-01～05 新增 23 + FIX-06 新增 13）。三维几何投影：`renders/stage31_terrain_3d.html`（Three.js r160，非 WebGL）；日志 `logs/stage31_render.log`，8/8 一致性检查 PASS，HTML/日志/payload 同源哈希一致（`412465db…`）。数值测试 ≠ 几何投影 ≠ WebGL 光栅渲染 ≠ 物理验证。

## 3. 关键边界

1. Thermal Relaxation 是图形学别名，不是地貌热侵蚀。
2. FS<1 只是判据，不生成滑速/滑距/堆积范围。
3. 滑移—堆积是运动学质量转移，不是完整滑坡或泥石流动力学。
4. 无 Blender/WebGL 实际光栅渲染；Three.js 仅做几何投影可查看页（`renders/stage31_terrain_3d.html`），非物理验证。
5. 所有参数为合成教学值，未标定、未现场验证；GAP 全部保持 OPEN。
6. main 与 Stage26～30 未修改；Stage30 归档状态与证据未改；未创建 Stage32。

## 4. 正式归档记录（2026-12-17）

- **技术验收通过**：最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`；`logs/stage31_tests.log` 86/86 PASS、0 FAIL；`logs/stage31_render.log` Three.js r160 几何投影 8/8 CHECK PASS。
- **正式归档完成**：2026-12-17；仅同步阶段状态、索引与证据引用，不修改已验收算法、数值参数、数据契约、测试、历史日志、GAP 或其他阶段。
- **物理模型验证状态**：未完成；完整滑坡物理验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照均未完成。归档只固化技术验收结果，不改变 P1/P2 真实性等级。
- 归档后 Stage32 未启动，等待用户审核。
