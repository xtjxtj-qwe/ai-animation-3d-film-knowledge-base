# TASK-SCULTA-03-GEOMETRY-01 — 法兰基础几何复现与验收

基于 `tools/ScultaFoundation03/` 已验收的 Sculta 0.4.7 能力矩阵，开展第一项**真实几何验证**。
本任务建立后续轴承座 / 管道弯头 / 机械壳体可复用的基础验证模板。

## 设计规格（mm）

| 参数 | 规格 |
|---|---:|
| 外径 | 100 |
| 厚度 | 12 |
| 中心通孔 | Ø30 |
| 螺栓孔数量 | 6 |
| 螺栓孔直径 | Ø10 |
| PCD | Ø72 |
| 孔角度间隔 | 60° |
| 孔类型 | 全部贯穿，单一连续实体 |

## 分支与基线

- 研究基线：`2a150c0cd121a4e2049d8d1a7f0aca7e1e99a65d`（Foundation03 FIX-01 HEAD）
- 本分支：`tools/sculta-foundation-03-flange-01`
- Sculta：`sculta-3d@0.4.7`（隔离入口 `tools/ScultaFoundation01/.sculta-env/.../bin/sculta.mjs`）
- Blender：4.5.x（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）
- Three.js：0.160.0（隔离 env，GLTFLoader）

## 执行方式（两阶段）

- **阶段 A（本提交）**：Agent 编写 `.sculta`、独立的尺寸/几何/导入/解析/证据校验脚本与执行包。**未生成 GLB、未运行 Blender/Three.js、未重跑 Agent、未消耗 Token。**
- **阶段 B（用户本机）**：用户本人执行 `run_local.ps1`，在本机真实生成 GLB 并跑完三条验证链，保留全部原始证据后回传；Agent 再补交证据并验收。

## 目录结构

```
flange-01/
├── README.md                     本文件
├── flange_model.sculta           Sculta-Pipe 0.4.7 法兰脚本（阶段 A 编写）
├── run_local.ps1                 用户本机执行入口（阶段 A 编写，未由 Agent 执行）
├── scripts/
│   ├── check_geometry.mjs        独立几何观测：Sculta stdout + GLB 顶点反推孔径/PCD/角度
│   ├── import_blender.py         Blender 4.5 真实 GLB 导入（正确退出码）
│   ├── check_gltf.mjs            Three.js 0.160 GLTFLoader 真实解析（非渲染）
│   └── validate_evidence.mjs     证据完整性 + SHA256 清单
├── evidence/
│   ├── raw/sculta/               [阶段 B] stdout/stderr/exit_code/run_meta/GLB
│   ├── raw/blender/              [阶段 B] Blender 原始日志
│   ├── raw/threejs/              [阶段 B] Three.js 原始日志
│   ├── geometry_check.json        [阶段 B] check_geometry 输出
│   ├── blender_import.json        [阶段 B] Blender 导入结果
│   ├── threejs_parse.json         [阶段 B] Three.js 解析结果
│   └── evidence_manifest.json     [阶段 B] SHA256 清单
├── EVIDENCE_INDEX.md             证据索引
├── VALIDATION_REPORT.md          验收报告
└── TASK_REPORT.md                任务报告
```

## 当前状态（阶段 A 完成）

| 项 | 状态 |
|---|---|
| `flange_model.sculta` 编写 | DONE（authored SHA256 `1e5966c5…a615a2373`，1402 B）|
| 独立尺寸/几何观测脚本 | DONE（算法自检：17/17 OBSERVED，孔径/PCD/角度从 GLB 反推正确）|
| Blender 导入脚本 | DONE（语法通过，含正确退出码）|
| Three.js 解析脚本 | DONE（算法自检：Three.js 0.160.0，1 mesh，PASS）|
| 证据校验脚本 | DONE（语法通过）|
| Sculta 建模 / GLB 生成 | NOT_TESTED（等待用户阶段 B）|
| Blender 实际导入 / Three.js 实际解析（本次） | NOT_TESTED（等待用户阶段 B）|
| WebGL 渲染 | NOT_TESTED（本任务不执行）|

> **本任务的目的不是宣称建模成功**，而是把可复用验证模板搭好，并取得真实、可审计的观测结果。
> 所有阶段 B 项目在用户执行前一律标记 `NOT_TESTED`。

## 用户执行（阶段 B）

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation03\geometry\flange-01'
powershell -ExecutionPolicy Bypass -File .\run_local.ps1
```

脚本会打印每步退出码。`evidence/raw/` 下原始文件与 `evidence/*.json` 保留原样回传。
若系统权限阻止：立即停止，不申请额外权限、不绕过安全限制，记录阻塞证据。
