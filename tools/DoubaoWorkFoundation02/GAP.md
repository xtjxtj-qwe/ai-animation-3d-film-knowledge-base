# GAP 列表（TASK-DOUBAO-WORK-02）

说明：本清单使用独立编号 `DWF02-GAP-01`～`DWF02-GAP-08`，不关闭、不改写、不重编号 TASK-DOUBAO-WORK-01 的 `DWF01-GAP-01～06`。未验证事项与残余限制均保持 **OPEN**，待独立审核或后续任务处理。

| GAP 编号 | 主题 | 状态 | 已验证内容 | 未验证/限制（OPEN 原因） |
|---|---|---|---|---|
| DWF02-GAP-01 | 官方 CLI 安装与版本 | **OPEN** | 官方 `@bytedance/doubao-cli@2.41.1` 安装到 `.local/runner`，运行时 2.41.1 安装到 `.local/profile`，`--version` exit 0，未安装第三方 CLI | 未测试 `doubao update`/升级流程、缓存行为、其他平台/架构；官方安装器要求 `USERPROFILE` 与 `LOCALAPPDATA` 一致，只是本次隔离方案的成功边界 |
| DWF02-GAP-02 | 授权状态 | **OPEN** | 官方 QR `login --qr=png` 由用户本人扫码；`auth status --verify` exit 0，登录成功且账号已验证；认证数据仅在 `.local/profile` 且未提交 | 仅验证当前账号和隔离 profile；会话有效期、刷新、重新登录、退出登录、撤销及多账号场景未测试；未测试桌面客户端与本隔离 profile 的隔离是否覆盖所有共享状态 |
| DWF02-GAP-03 | 非交互运行能力 | **OPEN** | `-p --output-format json` 最小调用 exit 0；`--output-format stream-json` 法兰 Agent 干跑 exit 0；`--list --json`、`--export` 可用 | 仅一次最小提示词和一次干跑；交互 TUI、长任务、流式中断恢复、并发会话、权限拒绝路径、文件上传/图像输入未测试 |
| DWF02-GAP-04 | model / session 可追踪性 | **OPEN** | `session_id` 可获取且可 `--list`/`--export`：`38460946894407682`、`38461048130555138`；`model list --json` 返回真实模型目录，调用显式指定 `person-deepseek-v4-1-flash-261017` | **响应 JSON/stream-json/export 均未回显实际 `model_id` 字段**，当前只能做到请求级/官方目录级追溯；无法从平台输出独立确认服务端实际路由模型或模型版本 |
| DWF02-GAP-05 | Token usage 可获取性 | **OPEN** | Token 审计脚本严格区分缺失/非法字段，14/14 合成边界测试 PASS；真实调用 `minimal`、法兰 `stream-json`、`--export` 均无 usage 字段，按 D 类 `UNAVAILABLE` 记录，不估算 | 当前 CLI 2.41.1 未返回平台原始 usage；未找到可核验 A 类输入/输出/总 Token 的输出通道；正式 Token 对照实验因此保持阻塞 |
| DWF02-GAP-06 | 本地工具调用能力 | **OPEN** | 独立 Agent 经 Bash/Read/Write 实际编写 Sculta 脚本并调用本地 Sculta CLI；Sculta eval/GLB 导出 exit 0；未使用预制脚本代替 Agent | 仅验证 `--permission-mode always_allow` 下 Bash/Read/Write 与本地 CLI；MCP 连接器、权限策略边界、非 always_allow 配置、Windows 沙箱副作用与长命令超时未系统测试 |
| DWF02-GAP-07 | 法兰模型质量 | **OPEN** | Sculta 检查 `ok=true`、`watertight=true`、`non_manifold_edges=0`、`boundary_edges=0`、`components=1`、`genus=7`、尺寸 `100×100×12 mm`、中心孔 Ø30、6×Ø10 位于 PCD72 均布、体积/表面积已记录 | 任务仅规定“倒角 1 mm”，Agent 按 1 mm×45° 应用于外圆/中心孔/6 安装孔的端面边缘；具体倒角边选择、工程公差、表面粗糙度、材料与制造可行性未验证；仅单次干跑，不含质量基线对比 |
| DWF02-GAP-08 | Blender / Three.js 下游兼容性 | **OPEN** | Blender 4.5.10 LTS 实际 headless 导入成功（1 object，尺寸匹配，焊合后 0 非流形/边界边，体积 79478.857 mm³）；Three.js r160 GLTFLoader 解析成功（1 mesh，尺寸匹配） | glTF 导出会在硬边拆分顶点，Blender 原始顶点数 4224、焊合后 2112，拓扑检查依赖焊合步骤；未验证材质/贴图、UV、动画、骨骼、多对象场景或其他版本兼容性 |

## 边界声明

- 本任务只完成最小端到端干跑，不启动正式 12 次或 36 次实验。
- 所有 GAP 均保持 OPEN；未验证事项不宣告通过，不归档 TASK-DOUBAO-WORK-01/02 或 TASK-SCULTA-02。