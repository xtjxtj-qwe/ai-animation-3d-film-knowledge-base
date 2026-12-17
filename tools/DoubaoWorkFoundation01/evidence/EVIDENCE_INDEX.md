# 证据索引（TASK-DOUBAO-WORK-01）

生成时间：2026-12-18（Asia/Shanghai）

说明：本索引只列出 `tools/DoubaoWorkFoundation01/evidence/` 与 `logs/` 下的非敏感原始证据；不包含凭据、Cookie、Token 或私有配置。文件 SHA256 为本文件生成时快照。

| 文件 | 字节数 | SHA256 | 用途 |
|---|---:|---|---|
| `evidence/client/client_probe.json` | 6918 | `2ddc19ba7be54fe88cb877b361b68f86c88c85cf99aba6e37866a29679f062e5` | 豆包客户端进程/版本、安装目录结构迹象、CLI 缺失与 Skill 目录探测原始结构 |
| `evidence/client/client_probe.log` | 1553 | `1256724a14c05223a2d2b3b24a1ddbd7a66f3aac52050dbf85dc8f3f46e125c7` | 客户端与独立 CLI 探测摘要日志 |
| `evidence/client/session_trace_audit.json` | 1181 | `279bc58af540aec38142fc6862108b9c7aa4a20d9c164b5f6e74a7a37c7565f1` | 当前本地 Agent 轨迹 schema 审计（只含键名/类型/计数，不含正文） |
| `evidence/client/session_trace_audit.log` | 606 | `5e2048e77aa7019abd8311a5a5cf4d7296d7949703ee979f7419c82ef2f4225d` | 轨迹 schema 审计摘要日志 |
| `evidence/environment/environment_probe.json` | 11402 | `97fe9748a8121fd5c1e06cb4d8189ef7c437a23555cf042d5bf06dd1bc32c09c` | 本机 OS、工具版本、路径存在性、Three.js 导入与 npm 查询原始结构记录 |
| `evidence/environment/environment_probe.log` | 2499 | `dec9dd2a24e9320db4db3803e5563ee951e15803992392e818bb09cea31b132e` | 环境探测可读摘要日志 |
| `evidence/environment/sculta_mcp_stdio_probe.json` | 7671 | `7e3549417f566b2d63dc5e70ab842bac45f644abca794650a508c21324d573d1` | Sculta MCP Server 原始 stdio JSON-RPC 探针完整响应（非客户端 MCP 连接） |
| `evidence/environment/sculta_mcp_stdio_probe.log` | 249 | `8e7c92472b39edfe29b46ae9f0ac1669e213a7602e4f5592f27c9982fac09e8e` | 原始 stdio MCP 探针摘要 |
| `evidence/environment/sculta_mcp_stdio_probe.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | 原始 stdio MCP 探针 stderr 原文 |
| `evidence/environment/sculta_mcp_stdio_probe.stdout.txt` | 3795 | `055e0934334069867ab5bd6aaf24aa6bb9a62c2bc11516979e233a80363993a8` | 原始 stdio MCP 探针 stdout 原文 |
| `evidence/environment/three_probe_glb_check.json` | 370 | `611c5c2934c2fe1217785e75318d80cc7746df9ca614ed714aff3348e15c90be` | Three.js r160 GLTFLoader 解析探针 GLB 的结果 |
| `evidence/minimal_tests/geometry_probe/probe_model.glb` | 5580 | `94c4af971a576030e1bdfc22cdebc395d00d4e81cae370416263f1cf62231264` | Sculta CLI 导出的探针 GLB（5580 B，magic glTF） |
| `evidence/minimal_tests/geometry_probe/probe_model.sculta` | 202 | `ee367d69d44624a1dbee631cb282d9b053f2f75820d80cd1efd9121a14912a35` | Sculta CLI 能力探针输入场景（非正式建模模型） |
| `evidence/minimal_tests/geometry_probe/sculta_eval.stderr.txt` | 0 | `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855` | Sculta eval 原始 stderr（空） |
| `evidence/minimal_tests/geometry_probe/sculta_eval.stdout.txt` | 888 | `234667f4a58033eb2a40c18bdba4885389988e986c8cb48c2459542c44d3db71` | Sculta eval 原始 stdout JSON |
| `evidence/minimal_tests/input/specimen_read.txt` | 126 | `78ae771360e6d7331ccbd48400ce137787046a5079554452141d8200bf00c996` | 本地读取测试非敏感夹具（126 B） |
| `evidence/minimal_tests/minimal_tests.json` | 7232 | `99ffa19bc77fedb5ebbdb5c733fbfaf465d3ca7d23cf181253d9cadb11ac2afa` | 最小真实工具调用测试完整结果与退出码/SHA256 |
| `evidence/minimal_tests/minimal_tests.log` | 993 | `79c0a0128bca58d0f192e155bcc56507aa8cb05d883e95d5a9cc6e138f826360` | 最小工具调用测试摘要日志 |
| `evidence/minimal_tests/output/created_by_doubao_work.txt` | 100 | `08fd7793e0f351afc1048bcffa1f2f2d6eb76522296606fc1ae77eff933375bb` | 本地写入测试生成的非敏感文件（100 B） |
| `evidence/official_docs/sources.json` | 5763 | `2f978846f7c69ab2e2e51c4a2164323df28ce12bb93272d4fc4a1bc47b50bac2` | 官方公开文档核对来源与要点（结构化） |
| `evidence/official_docs/sources.md` | 4675 | `8af53846371feecff80e1e634c23740632db0631a81c4b5cded4756f7ae50ccb` | 官方公开文档核对摘要与边界说明 |
| `logs/foundation01_probes.log` | 6331 | `75e2c5fdd05f3544df28e2342eab9dd137885fa28920ba12bb98737ebf99517b` | 环境/客户端/MCP/最小测试/轨迹审计日志汇总 |
| `logs/foundation01_validation.log` | 5768 | `2e460683368f53df32379104f1d976ba8db48cb514703cd937a15243ac081e79` | 受保护目录、交付文件与证据一致性自动验证日志 |

## 关键结论对应证据

- 本地环境与版本：`evidence/environment/environment_probe.json`、`environment_probe.log`
- 豆包客户端版本与独立 CLI 缺失：`evidence/client/client_probe.json`、`client_probe.log`
- 无平台 usage/model/session 字段：`evidence/client/session_trace_audit.json`、`.log`
- 本地文件读写/命令/Sculta CLI 导出实测：`evidence/minimal_tests/minimal_tests.json`、`.log`、`geometry_probe/sculta_eval.stdout.txt`、`geometry_probe/probe_model.glb`
- Three.js 依赖可访问：`evidence/environment/three_probe_glb_check.json`
- Sculta MCP 仅原始 stdio 可达、非客户端连接：`evidence/environment/sculta_mcp_stdio_probe.json`、`.log`
- 官方文档依据：`evidence/official_docs/sources.json`、`sources.md`
- 自动验证与保护：`logs/foundation01_validation.log`
