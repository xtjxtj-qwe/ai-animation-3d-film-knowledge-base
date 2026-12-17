# Stage 32 验证与证据：测试、实验、账本与边界

> 本文件记录 2026-12-17 实际运行结果。日志与 JSON 为原始证据；文档数字均可在对应文件中核对。真实性：P2_EMPIRICAL_PROCESS（连续模型）/ P0_P1_TEACHING_APPROXIMATION（CA 对照）；不构成 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 1. 运行环境

- Node.js v22.23.4（实际执行全部测试、导出与投影）；Python 3.13.14（仅环境探测）。
- 零新增第三方依赖；Three.js 仅使用仓库内 `artifacts/TC-001/node_modules/three` v0.160.1（MIT，r160）。
- Blender 未安装（`blender` 不在 PATH）；未在 Blender 中运行任何脚本。`scripts/verify_blender.py` 已用普通 Python 3.13 执行，仅做只读载荷检查（schema/哈希存在/真实性/网格 schema/7 帧/末帧一致/账本闭合 → 7/7 PASS；非 Blender 运行、非物理验证）。

## 2. 自动化测试（`logs/stage32_tests.log`，`validation/stage32_test_summary.json`）

**总计 50 / 50 PASS，0 FAIL。**

| 组 | 数量 | 覆盖 |
|---|---:|---|
| `W_wind_threshold_flux`（W-01～W-11） | 11/11 | 对数风廓线与摩阻速度互换、阈值公式及 `sqrt(d)` 单调、阈值下/阈值处零通量、Bagnold 公式与随风速单调、体积通量/平衡浓度换算、饱和松弛解析解与 `L_s` 响应、风向转换（西风→东、北风→南等）、迁移速度量级公式、7 类非法输入 |
| `D1_exner_1d_dune`（D1-01～D1-13） | 13/13 | 低于阈值不变；超阈值侵蚀/沉积/流出/迁移/账本；风向反转对称；风力增大响应；`L_s` 响应；有限沙源耗尽与厚度非负；充足 vs 有限沙源；不同初始形态（高斯/非对称）；上游边界入流；`dt` 超限拒绝与步长收敛；8 类非法输入；质心函数；**每步沙量账本（D1-13）** |
| `D2_exner_2d_dune`（D2-01～D2-13） | 13/13 | 非等距单一西风迁移与闭合；风向旋转；风向交替；有限沙源供给上限；NoData 隔断（右侧零厚度、账本闭合）；`grid_nodes` 权重；低于阈值无输运；180° 反转；`dt` 超限拒绝；网格敏感性（粗/细保持方向与守恒）；11 类非法输入；质心与体积权重一致；**每步沙量账本（D2-13）** |
| `CA_slab_cellular_automaton`（CA-01～CA-07） | 7/7 | 整数沙板守恒（`residualSlabs=0`）；风向反转镜像对称；同种子确定/异种子方向稳定；阴影区判定（背风阴影/平坦无阴影）；无沙不输运；与连续模型仅对照方向与真实性标签；8 类非法输入 + PRNG 范围 |
| `V_visualization_consistency`（V-01～V-06） | 6/6 | payload 哈希自洽；HTML 嵌入完整哈希与 10/10 日志及引擎等级；两条剖面与最终网格逐点一致；时间序列末帧与 `final` 一致且账本闭合；重跑同参数模拟确定一致；HTML 含交互控件与“非 WebGL/非 Blender”标注且无 `WebGLRenderer` |

运行命令：

```bash
cd experiments/TerrainFoundation07
node tests/run_all.mjs > logs/stage32_tests.log 2>&1
```

## 3. 1D 实验（`validation/stage32_experiments_1d.json`；`STAGE32_ALGORITHMS.md §2`）

基准：`n=60, dx=2 m, height=4 m, halfWidth=10 m` 高斯沙丘，`u*=0.45 m/s`，`L_s=8 m`，`dt=500 s`，`steps=400`（`subthreshold` 100 步），`beta=0.5`，`u*t=0.2303 m/s`，`q_sat=0.01707 kg m⁻¹ s⁻¹`。

| 实验 | 初始 m³ | 最终 m³ | 边界流出 m³ | 侵蚀 m³ | 沉积 m³ | 残差 m³ | 质心位移 m | 供给截断次数 | 步账本最大绝对残差 m³ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| baseline | 100.265 | 98.240 | 2.0247 | 3.0203 | 0.9956 | −2.84e−14 | +0.5081 | 11024 | 8.53e−14 |
| subthreshold (u*=0.2) | 100.265 | 100.265 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| high_wind (u*=0.5) | 100.265 | 97.513 | 2.7517 | 4.1059 | 1.3542 | 1.42e−14 | +0.6777 | 11508 | 7.11e−14 |
| short_saturation (Ls=3) | 100.265 | 98.141 | 2.1239 | 3.5795 | 1.4556 | 1.42e−14 | +0.5244 | 10487 | 8.53e−14 |
| long_saturation (Ls=40) | 100.265 | 98.565 | 1.6999 | 1.7056 | 0.0056 | 0 | +0.2016 | 10032 | 7.11e−14 |
| reverse_wind (方向 −x) | 100.265 | 98.240 | 2.0247 | 3.0203 | 0.9956 | −2.84e−14 | −0.5081 | 11024 | 8.53e−14 |
| asymmetric_dune | 130.075 | 128.267 | 1.8079 | 2.7505 | 0.9426 | −8.53e−14 | +0.7187 | 8916 | 1.14e−13 |
| finite_supply (0.05 m 薄层, β=0) | 10.000 | 9.122 | 0.8780 | 0.8780 | 0 | −2.13e−14 | +8.7104 | 269 | 1.24e−14 |
| abundant_supply (基底 5 m) | 700.265 | 699.201 | 1.0640 | 1.6114 | 0.5474 | 1.14e−13 | +0.0813 | 0 | 6.82e−13 |
| limited_supply (基底 0.02 m) | 102.665 | 101.601 | 1.0640 | 1.5980 | 0.5340 | 2.84e−14 | +0.3930 | 1587 | 9.95e−14 |

要点：风向反转严格对称（`+0.5081 / −0.5081`）；短 `L_s` 输运更强；阈值以下全零；有限沙源下侵蚀不超过可用沙量；`abundant` 与 `limited` 边界流出相同（1.0640）但侵蚀、质心位移与截断次数不同，说明“流量相同 ≠ 沉积/迁移相同”。

## 4. 2D 实验（`validation/stage32_experiments_2d.json`；`STAGE32_ALGORITHMS.md §3`）

网格：20×20，`dx=10 m`、`dy=30 m`，`cell_centered`，基底 20 m，高斯沙丘 `height=3 m`、`sigma=2.2` 格，`u*=0.45`，`L_s=10 m`，`dt=300 s`（交替实验 `dt=200 s`），`beta=0.5`；主实验 120 步（36000 s），`dtMax_s=24728.0 s`。

| 实验 | 初始 m³ | 最终 m³ | 边界流出 m³ | 侵蚀 m³ | 沉积 m³ | 残差 m³ | 质心位移 (Δx, Δy) m | 供给截断 | 步账本最大绝对残差 m³ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| main_single_east（西风 270°） | 27369.305 | 27178.485 | 190.8203 | 202.7521 | 11.9318 | 2.91e−11 | (+0.3176, 0.0000) | 17130 | 4.73e−11 |
| rotated_north（北风 0°，吹向南） | 27369.305 | 27333.856 | 35.4494 | 36.2521 | 0.8026 | 7.28e−12 | (0.0000, −0.2209) | 6066 | 5.46e−11 |
| alternating（东风 20 步 + 北风 20 步） | 27369.305 | 27337.708 | 31.5973 | 33.1414 | 1.5441 | 1.09e−11 | (+0.0464, −0.0518) | 4518 | 4.73e−11 |

- 单一西风质心速度 `8.82e−6 m/s`（总时长 36000 s，由位移/总时长定义；开边界质量流出时不等同真实波速）。
- `tests` 中另覆盖（未导出到 experiments JSON）：NoData 隔断、`grid_nodes` 面积加权、180° 反转、网格敏感性（粗/细）、风向序列非法输入、`dt` 拒绝等（`D2-05`、`D2-06`、`D2-08`～`D2-11`）。
- 每步账本完整数组：`validation/stage32_step_ledgers.json`（1D `baseline`、`finite_supply`；2D `single_east`、`rotated_north`、`alternating_east_then_north`）；全部导出实验的逐步汇总见 `validation/stage32_ledgers.json` 与 `experiments_*.json` 的 `stepLedgerSummary`。

## 5. CA 对照（`validation/stage32_ca_comparison.json`）

80 格，`dx=2 m`，`slabThickness_m=0.2 m`，高斯初始（与 1D 连续实验剖面同高/同宽），`θ_s=15°`，`p_sand=0.6`，`p_bare=0.4`，`hop=1`，`maxHops=12`，500 轮，每轮 80 次有放回轮询。

| 运行 | 初始板 | 最终板 | 流出板 | 侵蚀板次 | 沉积板次 | 残差板 | 质心位移 m |
|---|---:|---:|---:|---:|---:|---:|---:|
| 风向 +x（seed 42） | 250 | 250 | 0 | 1966 | 1966 | 0 | +21.064 |
| 风向 −x（seed 42） | 250 | 250 | 0 | 1966 | 1966 | 0 | −21.064 |
| 风向 +x（seed 8） | 250 | 250 | 0 | 2108 | 2108 | 0 | +22.992 |

- 与连续 1D 基准对照：两者在同风向下均向下风向迁移；CA 位移（~21 m）与连续模型（0.508 m）**不可直接比较**（CA 无物理时间/风速、单板尺寸与轮询次数均为合成；连续模型为 0.45 m/s 摩阻速度下 200000 s 的弱迁移）。
- CA 为 `P0_P1_TEACHING_APPROXIMATION`；无休止角、无植被、无横向耦合；不能作为真实沙输运或工程证据。

## 6. 三维同源验证（`logs/stage32_render.log`、`validation/stage32_cross_engine_report.json`）

- 载荷 `data/stage32_visualization_payload.json`：20×20、dx=10 m、dy=30 m、`cell_centered`，7 帧（step 0/20/…/120），最终床面高程 20.000～22.851 m，最大沙层厚度 2.851 m；`sourceDataHash_sha256=daf6b1f8983ac7939c24b87eea503bf2ec7fa942ae7a45520955b5edb80325eb`。
- `scripts/render_stage32_3d.mjs` 在 Node 侧导入本地 Three.js r160（`REVISION=160`），用 `PerspectiveCamera(38)` 与 `Vector3.project` 做真实几何投影，输出 `renders/stage32_dune_3d.html`（439154 字节；sha256 `0cc9fc054baebde62d7e63b7e7ba14dc5d57815eb7c9f831e1dc3d3e9a7dc165`），页面用 Canvas 2D 绘制。
- 一致性检查 **10/10 PASS**：`P-01` Three.js 修订号；`P-02` schema 与帧数；`P-03` 重算哈希一致；`P-04` 时间步单调且末帧等于 `final`；`P-05` 账本闭合（`initial−outflow−final=2.9103830456733704e−11`）；`P-06` 两条剖面逐点一致；`P-07` 重算质心与沙量一致；`P-08` 风向量单位长度、垂直夸张=1、范围 190×570 m；`V-01` 7 帧 × 361 四边形投影有限；`V-02` HTML 内嵌完整哈希与 428.9 KiB 场景数据。
- 浏览器端仅做静态语法检查（提取 `<script>` 后 `node --check` 通过，临时文件已删除）；未运行无头浏览器截图/像素比对，**未执行 WebGL 光栅渲染**。
- Blender：`executed=false`，`obstacle="blender executable not found in PATH; Blender is not installed in this environment"`；无 Blender 截图/对照；GAP-197 保持 OPEN。

## 7. 验证边界与未解决问题

1. 未做真实风洞/野外观测对照；参数全部合成教学值（`STAGE32_PARAMETERS.md`），GAP-198 保持 OPEN。
2. 坡度—风速反馈 `beta=0.5` 为合成启发式；无它则均匀风场下只侵蚀不沉积、沙丘不迁移（开发中实际观测）；该依赖已在文档与参数台账声明，不代表真实物理闭合。
3. `q_sat` 在 `u*=u*t` 处硬阈值跳变；`L_s` 常数；2D 方向通量按网格轴分解与平均弦长近似，非严格二维矢量平流；无隐式求解/TVD。
4. 2D 无边界入流、无外部持续沙源；1D 仅上游入流标量；未建活性层厚度演化、多粒径组分、湿度/黏结/植被/结皮、悬移与粉尘。
5. CA 仅 1D 简化子集，无休止角/横向耦合/物理时间；随机结果只作结构对照。
6. 无 Blender 运行、无 WebGL 渲染、无跨引擎像素对照；Three.js 用于几何投影而非光照/材质渲染。
7. 沙丘类型（横向/纵向/抛物线/新月形）仅理论整理，未逐一复现。

## 8. 保护与未变更核对

- `main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（V1.0）；未修改 Stage26～31 任何文件；Stage31 归档状态/证据未改；历史 GAP 全部保持 OPEN（未关闭/合并/重编号）；未创建 Stage33 目录；Stage32 未归档（等待独立审核）。
- 用户 3 个 `.miora` 文件仍未跟踪、未提交。
