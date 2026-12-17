# TASK-SCULTA-02 结论与证据回答

- 生成日期：2026-12-18
- 结论规则：**只把实际运行并保存证据的结果写为结论；无 Agent Token 数据的问题必须回答“无法确定/UNAVAILABLE”，不得用引擎参考时间或理论推断代替。**

## 结论总表（对应任务第十三节 10 个问题）

| # | 问题 | 本轮回答 | 证据与边界 |
|---|---|---|---|
| 1 | Sculta 冷启动是否节省 Token？ | **无法确定（UNRESOLVED）** | 0/36 Agent 运行完成，真实 usage 全部 `UNAVAILABLE`；见 `TOKEN_RESULTS.md`、`validation/benchmark_results.json` |
| 2 | 预装 Skill 后 Sculta 是否体现 Token 优势？ | **无法确定（UNRESOLVED）** | 同上；无 Skill Prepared Agent 会话数据 |
| 3 | 与 Blender Python 相比实际节省率？ | **UNAVAILABLE（不能给出%）** | 无真实 Token 数值，公式未代入；`scripts/token_analysis/analyze_tokens.mjs` 输出 `INSUFFICIENT_DATA_ALL_UNAVAILABLE` |
| 4 | 哪种几何任务最适合 Sculta？ | **参数化硬表面零件/规则特征** | 参考模型实测：法兰（6 孔+倒角 17/17）、齿轮轴（3 部件+30 齿 23/23）、轴承座（复杂布尔+筋+孔 18/18）全部通过；见 `QUALITY_RESULTS.md`、`ENGINE_COMPARISON.md` §4～§5 |
| 5 | 哪种任务最容易失败或返工？ | **无法给出 Agent 返工统计；引擎级高风险项为倒角边界、齿轮轮廓去重、多部件导出语义** | 无 Agent 修复轮次数据；阶段一 L 支架 `bevel(vertical)` 折叠反例仍保留；本轮参考实现曾遇到 Blender 齿廓重复顶点/退化面并修复；Sculta 必须 `--scene`、辅助体 `_` 前缀（阶段一实测）；这些是风险点而非 Agent 失败率 |
| 6 | Sculta 几何质量是否足以用于机械动画？ | **作为刚体零件的几何基础质量足够；完整动画/渲染链路未验证** | 6/6 参考模型水密/0 非流形/0 边界/0 退化/0 自相交；尺寸/孔径/孔位/角度在公差内；齿轮真实齿形 30 齿；但 GLB 无动画/相机（`animations=0`），未做绑定/关键帧/WebGL 渲染；多部件 pivot 需下游处理 |
| 7 | 多部件模型能否稳定进入 Blender 和 Three.js？ | **本轮参考齿轮轴装配可以；Agent 稳定性未验证** | GLB 含 3 个独立网格（`shaft/gear/ring`），Blender 4.5.10 与 three.js r160 GLTFLoader 均识别 3 对象、世界位置与尺寸正确；注意 Sculta 节点原点全 0、Blender 保留对象原点；三次参考重复一致；尚无 36 次 Agent 重复数据 |
| 8 | Sculta 是否值得纳入知识库正式工具链？ | **不本轮宣布正式纳入；有证据支持作为硬表面候选工具，等待独立审核与真实 Agent 实验** | 几何/导出/下游参考验证全部通过、引擎墙钟更快；但 Token 数据缺失、STEP 未 CAD 回读、WebGL 未验证；按任务停止条件不“正式纳入/不接入生产 Agent” |
| 9 | 是否应建立长期维护的 Sculta Agent Skill？ | **值得作为**草稿/候选**维护，但暂不安装到生产 Agent** | 阶段一 `SCULTA_AGENT_SKILL_DRAFT.md` 经冻结引用支撑参考实现；下一版建议补充：多部件 GLB 原点语义、STEP 未回读边界、材质颜色差异、倒角边界风险；见 `skills/SKILL_MANIFEST.json` 与 `GAP.md` |
| 10 | 下一阶段应研究什么？ | **先解决独立 Agent 会话与真实 usage 采集，再完成 36 次对照；随后扩展壳体/螺纹/扫掠/复杂曲面与 WebGL/动画链路** | 详见 §4 下一步研究边界；本阶段不启动 TASK-SCULTA-03 |

## 1. 已由实测证据支持的事实

1. **双引擎版本与环境固定**：Sculta 0.4.7（WASM CLI，隔离复用第一阶段 `.sculta-env`）、Blender 4.5.10 LTS、three.js r160；Node v22.23.2；参考运行 18 次全部 exit 0。
2. **三个对象统一规格均可被两引擎实现并通过统一验收**：
   - 116/116 自动检查通过；每模型检查项：flange 17、gearshaft 23、bearing_housing 18；见 `validation/quality_results.json`。
   - 法兰体积相对独立解析参考偏差：Sculta -0.0196%，Blender -0.0615%。
   - 齿轮轴 3 部件、齿数 30、齿顶 R=32.0001、齿根 R≈27.495/27.499、反推模数 2.0023/2.0005；挡圈 OD30/ID15/厚 4。
   - 轴承座 100×60×65、孔 Ø42 贯通、4×Ø10 贯穿、加强筋一体、倒角距离 0.7071 mm；两引擎体积 118356.523 vs 118356.526 mm³。
3. **下游可解析**：6/6 GLB 被 Blender 4.5.10 重导入并焊接后拓扑通过；6/6 被 three.js r160 GLTFLoader.parse 解析；多部件均为 3 个独立对象。
4. **引擎级参考墙钟**：固定参考脚本下 Sculta 进程均值 522～676 ms，Blender 3038～3964 ms（约 0.14～0.21 倍）；**这不是 Agent 思考/脚本生成时间，也不是 Token 结果**。
5. **已观察到的跨引擎语义差异**：
   - Sculta 多部件 GLB 顶点烘焙世界坐标、节点 world_position=(0,0,0)；Blender 齿轮/挡圈节点保留 X 位置 0.012/0.058 m；世界包围盒两者正确。
   - GLB 材质颜色解析：Sculta `#8cadd9` vs Blender `#c4d7ed`（设计参数相同），金属度/粗糙度一致。
   - 齿轮体积差约 0.97%，来自齿廓离散采样方式不同（两者尺寸/齿数/模数均通过公差）。
   - 多边形离散：Blender/Sculta 法兰外径包围盒分别 99.9509/100.0000（采样半径最小值 49.985/49.975，最大 50.0），弦高偏差在 0.1 mm 公差内。

## 2. 未解决事项（不得包装成结论）

- **Token 节省率、冷启动/预装 Skill 差异、每对象 Token 变化、均值/中位数/离散度**：全部无数据，`UNAVAILABLE`；36 次 Agent 实验全部 `BLOCKED`。
- **Agent 首次生成成功率、修复轮数、失败样本分类**：无 Agent 运行数据，不能回答。
- **Sculta 在“壳体/螺纹/扫掠/复杂曲面”正式对象上的 Agent 成功与 Token 成本**：本轮未执行，仅有阶段一能力矩阵/文档依据。
- **STEP 工程级质量**：Sculta 导出 STEP 非空（flange 1,468,267 B、gearshaft 482,150 B、bearing_housing 39,259 B），但未用 OCCT/FreeCAD 回读；不能宣布 CAD 兼容通过。
- **Three.js WebGL 渲染、材质贴图/UV/灯光/相机**：未执行浏览器渲染；`webgl_render_tested=false`。
- **多部件装配的严格体积穿插计算**：本轮以独立对象、名义同径配合与位置检查审查，未做跨对象布尔体积交集；列在 GAP。

## 3. 任务选择答案（可直接引用）

- **适合交给 Sculta**：参数化机械硬表面零件、规则孔阵列/法兰/板/轴/套筒/支架、齿轮/螺纹/放样/扫掠类初模、需要严格水密/边界/非流形/退化/体积自检、要求轻量确定性 CLI 的几何生成任务。依据：本轮三对象参考实现全部通过 + 引擎墙钟更短 + 阶段一能力矩阵。
- **继续使用 Blender**：需要骨骼绑定/动画、灯光/摄影机/渲染、复杂材质节点/贴图、复杂自由曲面/雕刻、完整场景装配与成片；以及需要 Blender 原生修改器/对象层级的工作流。依据：本轮能力矩阵 + 阶段一 Blender 能力探针；Sculta 无这些场景对象。
- **推荐混合流程**：Sculta 生成并严格检查硬表面参数化部件 → 导出 GLB（+STEP/STL 存档）→ Blender 导入（焊接 1e-6、重设多部件 pivot、视觉校准材质、按米单位）→ 场景装配、材质/贴图、绑定、动画、灯光、渲染。注意 Sculta 多部件 GLB 节点原点烘焙在世界坐标，Blender 导入后如要逐件动画需重设 origin/pivot。
- **暂不推荐**：用 Sculta 承担角色雕刻、绑定动画、电影级材质/渲染、或未经 CAD 内核回读的工程级 STEP 认证；也不要因为本轮几何参考全部通过就宣布 Sculta 替代 Blender。

## 4. 下一步研究建议（不自动启动）

1. **前置阻塞解除**：在能提供独立 Agent 会话与真实 usage 记录的平台上，按 `EXPERIMENT_PROTOCOL.md` 完成剩余 36 次 Agent 实验；按 manifest 交错顺序执行并保留失败样本；真实 Token 入 `benchmark_results.json` 后用 `analyze_tokens.mjs` 重算节省率、均值/中位数/离散度。
2. **扩展对象与能力**：壳体/薄壁、螺纹、放样/扫掠、复杂曲面；记录成功率、拓扑边界与 Token 成本。
3. **下游补全**：Three.js 浏览器 WebGL 渲染、材质贴图/UV、多部件 pivot/动画；STEP 用 OCCT/FreeCAD 回读；Blender 导入后自动 pivot 重置流程。
4. **Skill 迭代**：基于真实 Agent 失败案例更新 Sculta Skill（保持第一阶段文件只读，新增版本化 Skill 文件并记录 SHA256），同时维护与 Blender Skill 的信息量对等。
5. **规范边界**：不修改 Stage26～Stage32、不启动 Stage33、不关闭第一阶段 GAP、不自动归档或接入生产 Agent。

**最终结论边界**：本轮用可复现数据证明的是“Sculta 0.4.7 能高质量、可重复地生成这三类参数化硬表面教学模型并进入 Blender/three.js 解析链，且固定参考脚本下引擎墙钟更快”；**尚未证明**的是“Sculta 在真实 Agent 工作流中节省 Token”或“预装 Skill 显著降本”，因此不能把 Sculta 正式纳入工具链的结论提前写入知识库。