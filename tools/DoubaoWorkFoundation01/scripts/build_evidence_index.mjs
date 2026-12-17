#!/usr/bin/env node
// TASK-DOUBAO-WORK-01 evidence index generator.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const outPath = path.join(taskRoot, 'evidence', 'EVIDENCE_INDEX.md');
const descriptions = {
  'evidence/environment/environment_probe.json': '本机 OS、工具版本、路径存在性、Three.js 导入与 npm 查询原始结构记录',
  'evidence/environment/environment_probe.log': '环境探测可读摘要日志',
  'evidence/environment/sculta_mcp_stdio_probe.json': 'Sculta MCP Server 原始 stdio JSON-RPC 探针完整响应（非客户端 MCP 连接）',
  'evidence/environment/sculta_mcp_stdio_probe.log': '原始 stdio MCP 探针摘要',
  'evidence/environment/sculta_mcp_stdio_probe.stdout.txt': '原始 stdio MCP 探针 stdout 原文',
  'evidence/environment/sculta_mcp_stdio_probe.stderr.txt': '原始 stdio MCP 探针 stderr 原文',
  'evidence/environment/three_probe_glb_check.json': 'Three.js r160 GLTFLoader 解析探针 GLB 的结果',
  'evidence/client/client_probe.json': '豆包客户端进程/版本、安装目录结构迹象、CLI 缺失与 Skill 目录探测原始结构',
  'evidence/client/client_probe.log': '客户端与独立 CLI 探测摘要日志',
  'evidence/client/session_trace_audit.json': '当前本地 Agent 轨迹 schema 审计（只含键名/类型/计数，不含正文）',
  'evidence/client/session_trace_audit.log': '轨迹 schema 审计摘要日志',
  'evidence/official_docs/sources.json': '官方公开文档核对来源与要点（结构化）',
  'evidence/official_docs/sources.md': '官方公开文档核对摘要与边界说明',
  'evidence/minimal_tests/minimal_tests.json': '最小真实工具调用测试完整结果与退出码/SHA256',
  'evidence/minimal_tests/minimal_tests.log': '最小工具调用测试摘要日志',
  'evidence/minimal_tests/input/specimen_read.txt': '本地读取测试非敏感夹具（126 B）',
  'evidence/minimal_tests/output/created_by_doubao_work.txt': '本地写入测试生成的非敏感文件（100 B）',
  'evidence/minimal_tests/geometry_probe/probe_model.sculta': 'Sculta CLI 能力探针输入场景（非正式建模模型）',
  'evidence/minimal_tests/geometry_probe/probe_model.glb': 'Sculta CLI 导出的探针 GLB（5580 B，magic glTF）',
  'evidence/minimal_tests/geometry_probe/sculta_eval.stdout.txt': 'Sculta eval 原始 stdout JSON',
  'evidence/minimal_tests/geometry_probe/sculta_eval.stderr.txt': 'Sculta eval 原始 stderr（空）',
  'logs/foundation01_probes.log': '环境/客户端/MCP/最小测试/轨迹审计日志汇总',
  'logs/foundation01_validation.log': '受保护目录、交付文件与证据一致性自动验证日志',
};

function walk(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

const files = [];
for (const sub of ['evidence', 'logs']) {
  const dir = path.join(taskRoot, sub);
  if (fs.existsSync(dir)) {
    for (const full of walk(dir)) {
      const rel = path.relative(taskRoot, full).replace(/\\/g, '/');
      if (rel === 'evidence/EVIDENCE_INDEX.md') continue;
      files.push(rel);
    }
  }
}
files.sort();
const rows = files.map((rel) => {
  const full = path.join(taskRoot, rel);
  const stat = fs.statSync(full);
  return `| \`${rel}\` | ${stat.size} | \`${sha256(full)}\` | ${descriptions[rel] || '原始证据文件'} |`;
});
const lines = [
  '# 证据索引（TASK-DOUBAO-WORK-01）',
  '',
  `生成时间：2026-12-18（Asia/Shanghai）`,
  '',
  '隐私脱敏说明：本索引中的路径均为仓库相对路径；本机用户目录与项目绝对路径已脱敏为 `<USER_PROFILE>` / `<REPO_ROOT>` 占位符并标记 **REDACTED_FOR_PRIVACY**，占位符不是实际执行路径。',
  '',
  '说明：本索引只列出 `tools/DoubaoWorkFoundation01/evidence/` 与 `logs/` 下的非敏感原始证据；不包含凭据、Cookie、Token 或私有配置。文件 SHA256 为本文件生成时快照。',
  '',
  '| 文件 | 字节数 | SHA256 | 用途 |',
  '|---|---:|---|---|',
  ...rows,
  '',
  '## 关键结论对应证据',
  '',
  '- 本地环境与版本：`evidence/environment/environment_probe.json`、`environment_probe.log`',
  '- 豆包客户端版本与独立 CLI 缺失：`evidence/client/client_probe.json`、`client_probe.log`',
  '- 无平台 usage/model/session 字段：`evidence/client/session_trace_audit.json`、`.log`',
  '- 本地文件读写/命令/Sculta CLI 导出实测：`evidence/minimal_tests/minimal_tests.json`、`.log`、`geometry_probe/sculta_eval.stdout.txt`、`geometry_probe/probe_model.glb`',
  '- Three.js 依赖可访问：`evidence/environment/three_probe_glb_check.json`',
  '- Sculta MCP 仅原始 stdio 可达、非客户端连接：`evidence/environment/sculta_mcp_stdio_probe.json`、`.log`',
  '- 官方文档依据：`evidence/official_docs/sources.json`、`sources.md`',
  '- 自动验证与保护：`logs/foundation01_validation.log`',
  '',
];
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`WROTE ${outPath} files=${files.length}`);