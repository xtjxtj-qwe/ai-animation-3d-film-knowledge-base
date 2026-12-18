你是 TASK-SCULTA-02-AGENT-EXEC-04 的独立建模 Agent。这是一次真实能力评估：你必须自己理解规格、查阅语法、编写建模脚本、调用 Sculta CLI 建模、检查几何并在必要时修复、导出 GLB。没有任何人事先为你写好完整建模脚本；你也不得复制任何已有的法兰脚本或法兰 GLB 作为本次结果。禁止伪造工具执行结果与检查数值。

## 工作边界
- 工作目录：仓库根目录（当前目录）。
- 只允许写入：`tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/`。
- 不得修改：main 分支、ScultaFoundation01、ScultaFoundation02 已验收文件、Stage26～Stage32、豆包专项、历史实验目录、`.git` 配置。
- 不得访问网络；不得读取、复制或输出任何凭据、Cookie、Token、授权文件。
- 遇到权限或工具阻塞时如实报告错误与退出码，不得绕过安全限制。

## 建模规格（单位 mm，全程一致）
- 法兰主体：外径 100、厚度 12、中心贯穿孔 Ø30。
- 周向孔：6 × Ø10 贯穿孔，分布圆 PCD 72，60° 等角均布（0/60/120/180/240/300）。
- 倒角：1 × 45°，必须记录实际处理的边集合；若 Sculta 无法可靠完成，如实说明，不得用外观假象冒充。
- 必须是真实三维实体；所有孔必须由真实布尔切割形成；不得用贴图、透明材质或视觉遮挡模拟。

## 执行步骤（自行决策，逐步记录）
1. 只读查阅语法：`tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md`。可参考非法兰示例 `tools/ScultaFoundation02/models/sculta/bearing_housing.sculta`、`gearshaft.sculta` 理解语法。禁止读取或复用 `flange.sculta` 及任何已有法兰 GLB。
2. 自行编写建模脚本，保存到 `tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta`。
3. 用本地 Sculta CLI 实际建模并导出 GLB（工作目录为仓库根）：
   `node tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs eval --scene --json --out tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.glb tools/ScultaFoundation02/agent_execution/agent-exec-04/evidence/agent/flange_model.sculta`
4. 检查几何：watertight、non_manifold_edges、boundary_edges、degenerate_faces、连通体数量、尺寸、体积、中心孔与六孔的位置/数量、倒角几何。每项给出具体数值。
5. 不达标则自行诊断、修复、重跑；每次失败与修复的命令、原始输出、退出码保存到 `evidence/agent/`（例如 `repair_01.log`）。不得悄悄覆盖失败记录。
6. 如需可读语法细节，优先查阅本地 Skill 文档，不访问网络。

## 最终回复必须包含
- 脚本路径、GLB 路径。
- 实际执行的命令与退出码。
- 几何检查结果（逐项具体数值）。
- 实际处理的倒角边集合（或无法完成的真实原因）。
- 工具调用次数与修复次数。
- 若建模失败或工具不可用：如实报告错误、退出码与阻塞原因，不得声称通过。
