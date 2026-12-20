# 生产环境与渲染能力复核（PRODUCTION_ENVIRONMENT_RECHECK）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-03）
- 日期：2026-12-20（Asia/Shanghai）
- 性质：**轻量环境检查**。不制作正式模型/视频，不安装依赖，不把历史 Pipeline Validation 结果冒充本轮新测试。

---

## 1. 结论先行

| 项 | 本轮状态 | 说明 |
|---|---|---|
| Blender 4.5.10 | **PASS** | `4.5.10 LTS`，可运行 |
| Cycles CPU | **PASS** | 插件可用，CPU 设备 `Intel Core i7-7700 CPU @ 3.60GHz`；32×18/1 sample 极小渲染 OK（0.021 s） |
| CUDA GPU | **PASS（极小探测）** | 设备 `NVIDIA GeForce GTX 1060 6GB`；32×18/1 sample 极小渲染 OK（0.333 s）。不是历史 320×180/4 samples 同规格复跑 |
| Chrome | **PASS** | `Google Chrome 159.0.8154.108`，路径存在 |
| FFmpeg | **PASS** | `ffmpeg version 9.1-full_build-www.gyan.dev` |
| Node | **PARTIALLY_MET** | 实测 `v22.23.4`，锁定要求 `22.23.2`（patch 漂移） |
| npm | **PARTIALLY_MET** | 实测 `10.9.9`，锁定要求 `10.9.8`（patch 漂移） |
| Python | **PARTIALLY_MET** | 实测 `3.13.14`，基线要求 `3.13.16`（patch 漂移） |
| Remotion 运行时 | **NOT_RUN** | 本工作树无 `node_modules`；本任务禁止安装依赖 |
| 历史端到端证据 | **PASS（历史）** | 报告、MP4、Cycles 证据、日志、Manifest 均在 |
| Cycles → Remotion 集成 | **NOT_TESTED** | 保持不变，不用历史证据冒充已测 |

---

## 2. 本轮执行的轻量检查

### 2.1 工具版本

```
node --version                  -> v22.23.4
npm --version                   -> 10.9.9
npm config get registry         -> https://registry.npmjs.org/
python --version                -> Python 3.13.14
ffmpeg -version                 -> ffmpeg version 9.1-full_build-www.gyan.dev
chrome.exe --version            -> Google Chrome 159.0.8154.108
blender.exe --version           -> Blender 4.5.10 LTS (hash 6dc0b208d1b5, built 2026-05-19)
```

Blender 可执行文件：`C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`（不在 PATH，已用绝对路径调用）。

### 2.2 Cycles 设备探测

命令（Blender background，`--factory-startup`）：

```python
import bpy, addon_utils
print('BLENDER_VERSION', bpy.app.version_string)
print('CYCLES_AVAILABLE', any(getattr(m,'__name__','')=='cycles' for m in addon_utils.modules()))
bpy.ops.preferences.addon_enable(module='cycles')
p = bpy.context.preferences.addons['cycles'].preferences
p.get_devices()
print('CPU_DEVICES', [(d.type,d.name) for d in p.devices if d.type=='CPU'])
print('CUDA_DEVICES', [(d.type,d.name) for d in p.devices if d.type=='CUDA'])
```

结果：

```
BLENDER_VERSION 4.5.10 LTS
CYCLES_AVAILABLE True
CPU_DEVICES [('CPU', 'Intel Core i7-7700 CPU @ 3.60GHz')]
CUDA_DEVICES [('CUDA', 'NVIDIA GeForce GTX 1060 6GB')]
```

### 2.3 Cycles CPU / CUDA 极小渲染

为避免写文件，使用默认场景、`scene.render.filepath = ''`、32×18、1 sample、2 bounces、不写 PNG：

```
TINY_RENDER CYCLES_CPU OK 0.021 s
TINY_RENDER CYCLES_CUDA OK 0.333 s
Blender exit code 0
```

边界：这不是历史 `320×180 / 4 samples` 的逐项复跑，不是生产能力承诺；CPU 仍是基线，GPU 仅证明极小 smoke 可用。

### 2.4 Remotion 运行条件

```
node_modules in final-readiness worktree = absent
node_modules in historical pipeline worktree = absent
Remotion runtime = NOT_RUN
```

本任务未安装依赖，未执行 `remotion compositions` / `render`。历史 PASS 仅为历史证据。

---

## 3. 历史端到端证据完整性（只读核对）

| 证据 | 路径 | 状态 |
|---|---|---|
| 总报告 | `experiments/Stage36PipelineValidation/STAGE36_PIPELINE_VALIDATION_REPORT.md` | 存在 |
| Remotion/Three.js 报告 | `experiments/Stage36PipelineValidation/REMOTION_THREEJS_PIPELINE_REPORT.md` | 存在 |
| Blender→Three.js 报告 | `experiments/Stage36PipelineValidation/BLENDER_THREEJS_TRANSFER_REPORT.md` | 存在 |
| 成片 | `experiments/Stage36PipelineValidation/outputs/pipeline_validation.mp4` | 存在（12 s / 1080p30 / 360 帧） |
| Cycles smoke | `experiments/Stage36PipelineValidation/evidence/cycles_smoke.json` | 存在 |
| Cycles 静帧 | `experiments/Stage36PipelineValidation/evidence/cycles/cycles_still.png` | 存在 |
| compositions 日志 | `experiments/Stage36PipelineValidation/evidence/logs/remotion_compositions.log` | 存在 |
| npm ci 日志 | `experiments/Stage36PipelineValidation/evidence/logs/npm_ci_reproduction.log` | 存在 |
| 证据 Manifest | `experiments/Stage36PipelineValidation/EVIDENCE_MANIFEST.json` | 存在 |

以上为历史证据；本轮未重新渲染、未重新执行工具链。

---

## 4. 未解决/保持不变

| 项 | 状态 | 说明 |
|---|---|---|
| Cycles → Remotion 集成 | `NOT_TESTED` | Wave 2 末最小样例验证；失败则降级披露 |
| 依赖安装 | `NOT_APPROVED` | 见 WP-02 |
| Node/npm/Python patch 漂移 | `USER_CONFIRMATION_REQUIRED` | 见 WP-02 |
| 中文字体 | 未选定 | L09 前选定开源许可字体并登记 |
| 正式资产 | 9 PENDING / 3 REJECTED | 各波按准入规则创建 |

---

## 5. 限制

- 本轮检查为轻量探测，不构成生产验收。
- 极小 Cycles 渲染不生成文件，不用于视觉质量判断。
- 不因版本漂移自行安装/升级/删除依赖。
- 不修改历史 Pipeline Validation 证据。
- 正式开发仍未启动。
