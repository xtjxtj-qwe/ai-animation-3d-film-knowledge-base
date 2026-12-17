#!/usr/bin/env node
// TASK-DOUBAO-WORK-02 evidence index generator.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const taskRoot = path.resolve(scriptDir, '..');
const outPath = path.join(taskRoot, 'evidence', 'EVIDENCE_INDEX.md');
const descriptions = {
  'evidence/cli/npm_view_doubao_cli.stdout.json': '官方 npm 包当前版本/标签/tarball/integrity 查询原始 JSON',
  'evidence/cli/npm_install_package.stdout.log': '隔离 npm 前缀安装官方包 stdout 日志',
  'evidence/cli/npm_install_package.stderr.log': '隔离 npm 前缀安装官方包 stderr 日志',
  'evidence/cli/runtime_install_isolated.stdout.log': '隔离环境变量下官方运行时安装脚本 stdout',
  'evidence/cli/runtime_install_isolated.stderr.log': '隔离运行时安装 stderr（空）',
  'evidence/cli/doubao_version.stdout.txt': 'CLI 版本 stdout（doubao 2.41.1）',
  'evidence/cli/doubao_version.stderr.txt': 'CLI 版本 stderr（空）',
  'evidence/cli/doubao_help.stdout.txt': '官方 CLI --help 原始输出',
  'evidence/cli/doubao_help.stderr.txt': '官方 CLI --help stderr（空）',
  'evidence/cli/doubao_login_help.stdout.txt': '官方 CLI login --help 原始输出',
  'evidence/cli/doubao_login_help.stderr.txt': 'login --help stderr（空）',
  'evidence/cli/doubao_auth_status_help.stdout.txt': '官方 CLI auth status --help 原始输出',
  'evidence/cli/doubao_auth_status_help.stderr.txt': 'auth status --help stderr（空）',
  'evidence/cli/cli_installation.json': 'CLI 安装结构化记录：命令、时间、退出码、版本、依赖与日志 SHA256',
  'evidence/auth/auth_status_before_login.stdout.txt': '登录前 auth status stdout（已脱敏）',
  'evidence/auth/auth_status_before_login.stderr.txt': '登录前 auth status stderr（exit 4 login_required）',
  'evidence/auth/login_qr_stdout.log': '官方 QR 登录流程 stdout（临时二维码路径已脱敏）',
  'evidence/auth/login_qr_stderr.log': '官方 QR 登录流程 stderr（空）',
  'evidence/auth/auth_status_verify.stdout.txt': '授权后 auth status --verify stdout（账号/设备 ID 已脱敏）',
  'evidence/auth/auth_status_verify.stderr.txt': '授权后验证 stderr（空）',
  'evidence/auth/auth_summary.json': '授权状态结构化记录：流程、时间、退出码、结果与哈希',
  'evidence/usage/model_list.stdout.json': '官方 CLI model list --json 原始输出（真实模型目录与默认模型 ID）',
  'evidence/usage/model_list.stderr.txt': 'model list stderr 运行日志',
  'evidence/usage/minimal_noninteractive.stdout.json': '最小非交互调用原始 JSON 输出（READY + session/log/message ID）',
  'evidence/usage/minimal_noninteractive.stderr.log': '最小非交互调用完整 stderr 运行日志',
  'evidence/usage/minimal_noninteractive_meta.json': '最小非交互调用元信息：命令、时间、退出码、解析结果与哈希',
  'evidence/usage/session_list.stdout.json': '会话列表输出（仅保留本次测试会话，其余 5 条已脱敏计数）',
  'evidence/usage/session_list.stderr.log': '会话列表 stderr 日志',
  'evidence/usage/session_export_38460946894407682.json': '测试会话导出原始 JSON（仅 query/response，无 usage/model）',
  'evidence/usage/session_export_38460946894407682.stderr.log': '会话导出 stderr（空）',
  'evidence/usage/token_usage_audit.json': 'Token 分类审计结果：14/14 合成边界测试 + 真实 A0/B0/C0/D3',
  'evidence/agent/flange_agent_prompt.txt': '法兰干跑独立 Agent 输入提示词原文',
  'evidence/agent/flange_agent.stream.jsonl': 'Agent 原始 stream-json 输出（94 行，路径已脱敏，保留工具调用）',
  'evidence/agent/flange_agent.stderr.log': 'Agent 干跑 stderr 运行日志',
  'evidence/agent/flange_model.sculta': 'Agent 自行编写的 Sculta 法兰模型源文件',
  'evidence/agent/flange_model.glb': 'Sculta CLI 实际导出的法兰 GLB 模型文件',
  'evidence/agent/flange_preview.png': 'Agent 通过 Sculta 渲染的法兰预览图',
  'evidence/agent/sculta_eval.stdout.json': 'Sculta CLI eval 原始 JSON：拓扑、尺寸、体积、特征与截面',
  'evidence/agent/sculta_eval.stderr.txt': 'Sculta CLI eval stderr（空）',
  'evidence/agent/blender_check.json': 'Blender 4.5.10 LTS 实际导入 GLB 检查报告',
  'evidence/agent/blender_import.stdout.log': 'Blender headless 导入 stdout 日志',
  'evidence/agent/blender_import.stderr.log': 'Blender headless 导入 stderr（空）',
  'evidence/agent/three_gltf_check.json': 'Three.js r160 GLTFLoader 实际解析 GLB 报告',
  'evidence/agent/three_gltf_check.stdout.log': 'Three.js 解析 stdout 日志',
  'evidence/agent/three_gltf_check.stderr.log': 'Three.js 解析 stderr（空）',
  'evidence/agent/flange_run_meta.json': '法兰 Agent 干跑结构化记录：session、命令、时间、退出码、指标与哈希',
  'logs/token_usage_audit.log': 'Token 审计运行日志（14/14 合成测试 PASS，真实 D=3）',
  'logs/foundation02_probes.log': '官方 CLI 安装、授权、最小调用、Agent 法兰与下游检查汇总日志',
  'logs/foundation02_validation.log': '自动验证日志（提交前写入；最终提交后以 --no-write 独立复核）',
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
  '# 证据索引（TASK-DOUBAO-WORK-02）',
  '',
  '生成时间：2026-12-18（Asia/Shanghai）',
  '',
  '隐私脱敏说明：本索引中的路径均为仓库/任务目录相对路径；本机用户目录、项目绝对路径、账号/设备 ID 与二维码临时路径已脱敏为 `<USER_PROFILE>` / `<REPO_ROOT>` / `<TASK_ROOT>` / `<TEMP_QR_IMAGE_PATH>` / `<REDACTED_USER_ID>` / `<REDACTED_DEVICE_ID>` 占位符并标记 **REDACTED_FOR_PRIVACY**，占位符不是实际执行路径或凭据。',
  '',
  '说明：本索引只列出 `tools/DoubaoWorkFoundation02/evidence/` 与 `logs/` 下的非敏感原始证据与日志；不包含 `.local/`、CLI 运行时、认证数据、Cookie、Token 或私有配置。索引不包含自身以避免自引用；文件字节数与 SHA256 为索引生成时对最终工作区文件逐项重新计算的值。',
  '',
  '| 文件 | 字节数 | SHA256 | 用途 |',
  '|---|---:|---|---|',
  ...rows,
  '',
  '## 关键结论对应证据',
  '',
  '- 官方 CLI 安装版本与隔离命令：`evidence/cli/cli_installation.json`、`doubao_version.stdout.txt`、`npm_install_package.*.log`、`runtime_install_isolated.*.log`',
  '- 官方 QR 授权与验证：`evidence/auth/auth_summary.json`、`login_qr_stdout.log`、`auth_status_verify.stdout.txt`',
  '- 最小非交互调用与 session 可追踪：`evidence/usage/minimal_noninteractive.stdout.json`、`minimal_noninteractive_meta.json`、`session_list.stdout.json`、`session_export_38460946894407682.json`',
  '- 模型目录与请求级 model_id：`evidence/usage/model_list.stdout.json`、`minimal_noninteractive_meta.json`',
  '- Token usage 为 D 类 UNAVAILABLE：`evidence/usage/token_usage_audit.json`、`logs/token_usage_audit.log`',
  '- 独立 Agent 法兰建模与 Sculta 实测：`evidence/agent/flange_agent_prompt.txt`、`flange_agent.stream.jsonl`、`flange_model.sculta`、`flange_model.glb`、`sculta_eval.stdout.json`、`flange_run_meta.json`',
  '- Blender/Three.js 下游检查：`evidence/agent/blender_check.json`、`three_gltf_check.json`',
  '- 自动验证与汇总：`logs/foundation02_probes.log`、`logs/foundation02_validation.log`',
  '',
];
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`WROTE ${outPath} files=${files.length}`);