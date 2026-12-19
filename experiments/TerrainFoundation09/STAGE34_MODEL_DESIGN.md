# Stage34 模型设计（Gate 2）

> 任务：`TASK-STAGE34-01`｜日期：2026-12-19
> 推荐路线：**CERC 沿岸输沙 + 一线岸线模型 + 简化海滩剖面**（Gate 1 研究后确认，无调整）。
> 真实性：`P2_EMPIRICAL_PROCESS`；核心用 Node.js 零外部依赖；可视化不混入物理核心。

## 1. 模块架构与依赖关系

```
wave (M1) ──wave state(Hs,T,alpha_b,Hb,cgb)──> transport (M2) ──Q(y)──> shoreline (M3)
                                                                        │
                                                                        │ xs(y,t), dV_i
                                                                        v
                                          beach (M4) <──Δxs, SL──   ledger (M5) <──所有通量/源汇
                                                                        │
                                                                        v
                                                           统一导出器 (JSON + SHA256)
                                                                        │
                                                     ┌──────────────────┴──────────────────┐
                                                     v                                     v
                                          Three.js viewer (Gate 5)              Blender importer (Gate 6)
```

- `src/wave/`：波浪边界时间序列插值、角度计算、破碎近似（纯函数）。
- `src/transport/`：CERC `I→Qbulk→Qsolid→mdot`、单位/参数检查（纯函数）。
- `src/shoreline/`：1D 网格、面通量、边界、显式推进、稳定性上限（核心状态机）。
- `src/beach/`：横剖面几何表达（消费 `xs`/`SL`，不产生物理反馈）。
- `src/ledger/`：逐步泥沙收支账本与守恒核对（独立模块）。
- `src/validation/`：`metrics.js` 提供解析解/误差/哈希；FIX-11 新增 `contract.js` 逐帧执行输出数据契约的跨字段规则（不修改物理输出）。
- `visualization/`、`visualization/blender/`：只读消费导出 JSON。

## 2. 数据流（每时间步）

1. `waveAt(cfg,t)` → `{Hs,T,theta_wave_deg,alpha_b,Hb,cgb,source,authenticity}`；`wave_series.t` 严格递增，角度最短路径插值。
2. 对每个面 `i+1/2`：`faceFluxes()` → `Qbulk_i`（含方向）；`cerc()` 负责单位与参数检查。
3. `shoreline.step()` 应用 `closed/flux/open` 三类边界；`open` 用相邻内部面通量一侧外推，不静默置零。返回新 `xs`、`dV_i`、边界通量与 `boundary_method`。
4. `ledger.recordStep()` 累积输入/输出/源汇/侵蚀/沉积；**导出帧时**再调用 `ledgerSnapshot(ledger, xs)` 固化该时刻快照，快照不可变。
5. `buildProfile(cfg, xs, t, {xs0})` → 剖面几何 + `shoreline_shift_m`（向陆为正的整体位移）；海平面只改高程。
6. 导出帧 + 元数据（单位/来源/真实性/限制），并由 `contract.js` 验证逐帧跨字段规则。

## 3. 数据契约要点（详见 `STAGE34_DATA_CONTRACT.md`）

- **SI 单位**：长度 m、时间 s、体积 m³、质量 kg、输沙率 m³/s 或 kg/s。
- **坐标方向**：`y` 沿岸正方向；`xs` 横岸位置向海为正；`xc` 剖面横岸坐标，水线为 0、向海为负、向陆为正。
- **方向约定**：`theta_wave`＝波浪传播方向方位角（自 +x 轴逆时针，度）；`theta_shore`＝岸线切线方位角（自 +x 轴逆时针，度，指向 +y）；陆向法线方位角 `= theta_shore + 90`；`alpha_b = wrapTo90(theta_normal_landward − theta_wave)`；`Q>0` 表示向 +y 输沙。所有角度在输出中以度与弧度双记。
- **体积口径**：`Qbulk` 含孔隙（bulk volume），`Qsolid=(1−λ)Qbulk`；账本分别记录 bulk/solid/mass，禁止混用。
- **真实性等级**：`P2_EMPIRICAL_PROCESS`；波浪边界 `SYNTHETIC_TEACHING`；全部参数 `calibrated=false`。
- **边界**：`closed` 零通量；`flux` 显式 q；`open` 相邻面外推，逐帧记录 `boundary_method` 并进入账本。
- **账本**：每帧独立冻结快照，bulk/solid/mass 三口径按配置 `lambda/rho_s` 实算。
- **缺省/拒绝**：可选字段有默认值；NaN/Inf/负波高/负周期/非法角度/非法网格/重复或倒序时间序列/非有限初始岸线/非法单位 → 配置层拒绝并记 `REJECTED`；输出中 `limitations` 必填。

## 4. 参数配置样例

- `configs/default.json`：恒定波浪、`N=41`、`dy=100 m`、`Dc=8 m`、`dt` 自适应、`closed` 边界。
- `configs/wave_shift.json`：波向分段变化（验证 V7）。
- `configs/wave_height.json`：波高分档（验证 V8）。

## 5. 模型流程图（Mermaid）

```mermaid
flowchart LR
  W["M1 wave<br/>Hs,T,θ → αb,Hb,cgb"] --> T["M2 transport<br/>CERC Q(y)"]
  T --> S["M3 shoreline<br/>∂xs/∂t = -(1/Dc)∂Q/∂y + S/Dc"]
  S --> L["M5 ledger<br/>输入/输出/侵蚀/淤积/误差"]
  S --> B["M4 beach<br/>剖面几何表达 + SL"]
  B --> E["Exporter<br/>JSON + SHA256"]
  L --> E
  E --> C["contract.js<br/>逐帧可执行校验"]
  C --> V["Three.js / Blender<br/>同源只读消费"]
```

## 6. 调整记录（Gate 1 → Gate 2）

- 未改变推荐路线。明确两处工程化约定：① `theta_wave/theta_shore` 用"自 +x 轴逆时针方位角"统一，避免不同文献角定义混用；② 剖面层固定为"受一线模型驱动的几何表达层"，不引入横向动力学反馈（与任务书"If 无法建立可信横向动力学"分支一致），并在导出 `limitations` 中标注。
