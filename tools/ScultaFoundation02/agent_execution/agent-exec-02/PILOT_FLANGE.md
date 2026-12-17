# PILOT_FLANGE：单次法兰建模端到端干跑

## 当前状态

**NOT_EXECUTED_BLOCKED_BY_AUTH。**

- 真实 Agent 运行次数：0
- session_id：`UNAVAILABLE`
- 输出模型：无（未生成 GLB，未运行任何参考模型脚本冒充 Agent 产出）
- 几何验证 / Blender 导入 / Three.js GLTFLoader：不适用
- WebGL 渲染：**NOT_TESTED**
- `logs/pilot_agent.log` 记录了未执行原因

阻塞原因：官方 WorkBuddy Code CLI 尚未在隔离 profile 中完成用户授权，无法启动真实 Agent 会话；本任务明确禁止用人工编写参考脚本运行冒充 Agent 建模。

## 已冻结的法兰规格（复用 TASK-SCULTA-02）

| 项目 | 规格 |
| --- | --- |
| 外径 | 100 mm |
| 厚度 | 12 mm |
| 中心孔 | Ø30 mm |
| 安装孔 | 6 × Ø10 mm |
| 孔中心分布圆 | PCD72 mm |
| 孔位角度 | 60° 均布 |
| 边缘倒角 | 1 mm |
| 单位 | mm |

不得降低建模要求；不得只生成外观占位模型。

## 授权后计划执行链

1. 真实 Agent 在独立新会话中读取规格，制定建模计划；
2. Agent 编写/生成 Sculta 0.4.7 建模操作（优先使用已有 Sculta CLI：`tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs`）；
3. Agent 实际调用 CLI 并记录完整命令、stdout/stderr、退出码、工具调用次数与重试；
4. Agent 检查几何结果，如有错误自行修复并保留真实过程；
5. 导出 GLB，保存原始 JSON 输出、GLB 文件与 SHA256；
6. 独立运行几何验证、Blender 4.5.10 导入检查、Three.js GLTFLoader 解析检查；
7. 保存完整会话轨迹与 A 类 usage 到 `evidence/pilot/` 与 `evidence/usage/`。

## 待执行的几何质量标准（硬性）

- 外径 100 mm、厚度 12 mm、中心孔 Ø30 mm；
- 6 个 Ø10 mm 安装孔，PCD72，60° 均布；
- 倒角 1 mm；
- 几何封闭、水密、正体积；
- 非流形边、边界边、退化面、自相交检查；
- GLB 文件大小与 SHA256；
- Blender 导入成功；
- Three.js GLTFLoader 解析成功；
- WebGL 渲染若未实际运行，必须继续标记未测试。

现有参考模型与验证脚本只用于验证标准制定，不得直接复制参考模型充当本次 Agent 输出。

## 当前阻塞证据

- `evidence/pilot/pilot_status.json`
- `logs/pilot_agent.log`
- `evidence/auth/auth_status.json`

在授权及前置的 usage/会话隔离验证通过前，不启动本干跑，也不启动完整 12 次/36 次实验。