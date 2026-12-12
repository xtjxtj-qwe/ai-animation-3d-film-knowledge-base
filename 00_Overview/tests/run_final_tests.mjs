import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const rel = (p) => path.join(ROOT, p);
const results = [];

function run(name, file, args = []) {
  const started = new Date().toISOString();
  try {
    const stdout = execFileSync(process.execPath, [rel(file), ...args], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const lines = stdout.trim().split(/\r?\n/);
    results.push({ name, status: "PASS", command: `node ${file} ${args.join(" ")}`.trim(), exit_code: 0, started, evidence: lines[lines.length - 1] || "" });
  } catch (e) {
    results.push({ name, status: "FAIL", command: `node ${file} ${args.join(" ")}`.trim(), exit_code: e.status ?? null, started,
      evidence: String(e.stderr || e.stdout || e.message).slice(-800) });
  }
}

// 1-2: metadata combination tests + full-library validation
run("Metadata 正确/错误状态组合测试", "00_Overview/tests/test_metadata_validator.mjs");
run("Metadata 全库检查", "00_Overview/metadata_validator.mjs");

// 3-8: QC boundary cases from the boundary suite (run it first)
run("QC 边界测试套件（生成用例结果）", "00_Overview/tests/test_validate_qc.mjs");
const boundary = JSON.parse(fs.readFileSync(rel("artifacts/V1.1/qc-boundary-tests.json"), "utf8"));
const pick = (name) => boundary.cases.find((c) => c.name === name);
const qcCase = (name, target) => {
  const c = pick(name);
  results.push({
    name: target, status: c?.pass ? "PASS" : "FAIL",
    command: "node 00_Overview/tests/test_validate_qc.mjs",
    exit_code: c?.pass ? 0 : 1,
    evidence: c ? `expect=${JSON.stringify(c.expect)} actual=${JSON.stringify(c.actual)}` : "case not found"
  });
};
qcCase("QC 空帧目录必须失败", "QC 空目录测试");
qcCase("QC 缺帧必须失败", "QC 缺帧测试");
qcCase("QC 非预期黑帧失败", "QC 黑帧测试");
qcCase("QC 有意黑场逐帧豁免", "QC 有意黑场豁免测试");
qcCase("QC 多主体多镜头检测", "QC 多镜头主体位置测试");
qcCase("QC 非硬性音画规则失败产生 REVIEW", "QC 非硬性规则 REVIEW 测试");

// 4-6 (V1.3): 防假通过专项测试，逐项列明证据
for (const name of [
  "追踪数据完整时 PASS",
  "追踪字段完全不存在不能 PASS",
  "追踪字段部分帧缺失不能 PASS",
  "追踪字段包含 NaN 不能 PASS",
  "追踪字段包含 Infinity 不能 PASS",
  "只有一个有效采样点不能 PASS",
  "两个主体一正常一缺数据必须单独报告",
  "两个主体一正常一空间跳变必须单独报告"
]) qcCase(name, `新增主体追踪完整性测试 · ${name}`);
for (const name of [
  "metrics 正常连续帧 PASS",
  "metrics 重复帧号 FAIL",
  "metrics 缺失帧号 FAIL",
  "metrics 越界帧号 FAIL",
  "metrics 文件不存在 FAIL"
]) qcCase(name, `新增 metrics 帧号完整性测试 · ${name}`);
for (const name of [
  "consoleErrors 空数组 PASS",
  "consoleErrors 存在错误 FAIL",
  "consoleErrors 缺失 FAIL",
  "consoleErrors 类型错误 FAIL",
  "metrics 损坏不得把空数组当零错误"
]) qcCase(name, `新增控制台错误测试 · ${name}`);

// 9: TC-001 regression with original identity preserved
run("TC-001 原配置完整回归", "artifacts/TC-001/src/validate_qc.mjs", ["--project", "TC-001"]);
const tcReport = JSON.parse(fs.readFileSync(rel("artifacts/TC-001/qc-threshold-report.json"), "utf8"));
const legacyIds = Array.from({ length: 21 }, (_, i) => `TH-${String(i + 1).padStart(3, "0")}`);
const missingLegacy = legacyIds.filter((id) => !tcReport.results.some((r) => r.id === id));
results.push({
  name: "TC-001 原 21 项 ID 全部存在", status: missingLegacy.length ? "FAIL" : "PASS",
  command: "inspect artifacts/TC-001/qc-threshold-report.json", exit_code: missingLegacy.length ? 1 : 0,
  evidence: `missing=${JSON.stringify(missingLegacy)} summary=${JSON.stringify(tcReport.summary)}`
});

// 10: internal markdown links
run("Markdown 内部链接检查", "00_Overview/link_checker.mjs");

// 11: JSON parse checks
const jsonFiles = [
  "00_Overview/QC_THRESHOLDS.json",
  "00_Overview/QC_PROFILES/TC-001.json",
  "00_Overview/aliases.json",
  "00_Overview/QC_THRESHOLDS.json",
  "artifacts/TC-001/qc-threshold-report.json",
  "artifacts/V1.1/metadata-validation.json",
  "artifacts/V1.1/metadata-validator-tests.json",
  "artifacts/V1.1/qc-boundary-tests.json",
  "artifacts/V1.1/link-validation.json"
];
const badJson = [];
for (const f of jsonFiles) {
  try { JSON.parse(fs.readFileSync(rel(f), "utf8")); } catch (e) { badJson.push(`${f}: ${e.message}`); }
}
results.push({ name: "JSON 解析检查", status: badJson.length ? "FAIL" : "PASS", command: `parse ${jsonFiles.length} JSON files`,
  exit_code: badJson.length ? 1 : 0, evidence: badJson.join(" | ") || `${jsonFiles.length} files OK` });

// 12: private memory cleanup
let tracked = "";
try { tracked = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }); } catch (e) { tracked = String(e.stdout || ""); }
const gitignore = fs.readFileSync(rel(".gitignore"), "utf8");
const leaks = tracked.split(/\r?\n/).filter((f) => f.includes(".workbuddy/") || /memory\/(?:MEMORY|\d{4}-\d{2}-\d{2})\.md$/.test(f));
const ignored = gitignore.split(/\r?\n/).some((l) => l.trim() === ".workbuddy/");
results.push({ name: "个人记忆文件清理检查", status: leaks.length === 0 && ignored ? "PASS" : "FAIL",
  command: "git ls-files + .gitignore", exit_code: leaks.length === 0 && ignored ? 0 : 1,
  evidence: `tracked_leaks=${JSON.stringify(leaks)} gitignore_has_workbuddy=${ignored}` });

const passed = results.filter((r) => r.status === "PASS").length;
const report = {
  schema: "v1.2-final-tests/v2",
  generated: new Date().toISOString(),
  branch: "knowledge-base-v1.1",
  summary: { total: results.length, passed, failed: results.length - passed, tc001_scope: "最小 Web 用例；不代表完整短片或艺术质量验证" },
  results
};
const out = rel("artifacts/V1.1/v1.2-final-tests.json");
fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
for (const r of results) console.log(`${r.status} ${r.name} :: ${r.evidence}`);
console.log(`\nfinal tests: ${passed}/${results.length} -> ${path.relative(ROOT, out)}`);
if (passed !== results.length) process.exit(1);
