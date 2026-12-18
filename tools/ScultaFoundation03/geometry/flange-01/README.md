# TASK-SCULTA-03-GEOMETRY-01 — 法兰基础几何复现与验收

基于 `tools/ScultaFoundation03/` 已验收的 Sculta 0.4.7 能力矩阵，完成第一项**真实几何验证**。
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
- Blender：4.5.10 LTS（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）
- Three.js：0.160.0（隔离 env，GLTFLoader）

## 执行方式（两阶段，均已完成）

- **阶段 A**：Agent 编写 `.sculta`、独立的尺寸/几何/导入/解析/证据校验脚本与执行包。未生成 GLB、未运行 Blender/Three.js、未重跑 Agent、未消耗 Token。
- **阶段 B**：用户在本机 PowerShell 执行 `run_local.ps1`，真实生成 GLB 并跑完三条验证链；原始证据回传后由 Agent 补交、复跑只读校验并验收。

## 目录结构

```
flange-01/
├── README.md                     本文件
├── flange_model.sculta           Sculta-Pipe 0.4.7 法兰脚本（阶段 A 编写）
├── run_local.ps1                 用户本机执行入口（阶段 A 编写，Agent 未执行）
├── scripts/
│   ├── check_geometry.mjs        独立几何观测：Sculta stdout + GLB 顶点反推孔径/PCD/角度
│   ├── import_blender.py         Blender 4.5 真实 GLB 导入（正确退出码）
│   ├── check_gltf.mjs            Three.js 0.160 GLTFLoader 真实解析（非渲染）
│   └── validate_evidence.mjs     证据完整性 + SHA256 清单
├── evidence/
│   ├── raw/sculta/               [阶段 B] stdout/stderr/exit_code/run_meta/GLB
│   ├── blender/run.log            [阶段 B] Blender 原始日志
│   ├── threejs/run.log            [阶段 B] Three.js 原始日志
│   ├── stage_b_console_feedback.txt [阶段 B] 用户回传终端输出（人工粘贴，非机器原始日志）
│   ├── geometry_check.json        [阶段 B] check_geometry 输出
│   ├── blender_import.json        [阶段 B] Blender 导入结果
│   ├── threejs_parse.json         [阶段 B] Three.js 解析结果
│   └── evidence_manifest.json     [阶段 B] SHA256 清单
├── EVIDENCE_INDEX.md             证据索引
├── VALIDATION_REPORT.md          验收报告
└── TASK_REPORT.md                任务报告
```

## 当前状态（阶段 B 完成，等待独立审核）

| 项 | 状态 | 实测摘要 |
|---|---|---|
| `flange_model.sculta` 编写 | DONE | SHA256 `1e5966c5…a615a2373`，1402 B，输入哈希与 run_meta 一致 |
| 独立尺寸/几何观测 | DONE | 17/17 OBSERVED，overall PASS；Ø100/厚12/中心孔Ø30/螺栓孔Ø10/PCD72/6孔/60° |
| Sculta 建模 / GLB 生成 | DONE | 用户本机执行，exit 0；GLB 59180 B，SHA256 `4b603c79…2b192963`，glTF v2 |
| Blender 实际导入 | DONE | Blender 4.5.10 LTS，真实 bpy 导入，1 mesh（1925 顶点 / 1954 面），exit 0 |
| Three.js 实际解析 | DONE | three 0.160.0 GLTFLoader.parse 成功，1 mesh，0 warnings，exit 0 |
| 证据完整性校验 | DONE | 11/11 必需文件存在，0 缺失，0 问题，overall PASS |
| WebGL 渲染 | NOT_TESTED | 本任务不执行；解析成功 ≠ 画面渲染成功 |

> 所有阶段 B 数值来自用户本机真实执行产物；Agent 仅复跑只读校验脚本，未重新建模、未运行 Blender/Three.js、未重跑 Agent、未消耗 Token。
> 详细观测值、误差与口径见 `VALIDATION_REPORT.md`；证据来源与哈希见 `EVIDENCE_INDEX.md`。

## 用户执行记录（阶段 B，已由用户完成）

```powershell
Set-Location 'G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\tools\ScultaFoundation03\geometry\flange-01'
powershell -ExecutionPolicy Bypass -File .\run_local.ps1
```

用户回传终端输出：Sculta 0.4.7、输入 SHA256 一致、STEP 1–5 退出码全 0、`validate_exit=0`。
原始回传文本保存于 `evidence/stage_b_console_feedback.txt`。
