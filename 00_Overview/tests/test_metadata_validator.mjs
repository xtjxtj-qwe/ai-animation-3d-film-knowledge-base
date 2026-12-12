import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEntry, validateReferences } from "../metadata_validator.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");

const base = () => ({
  id: "TS-001",
  title: "测试用例",
  category: "01_Animation_Principles",
  status: "REVIEWED",
  evidence_level: "E1",
  project_validated: false,
  verification_scope: ["已验证：测试范围", "未验证：生产环境"],
  applicable_tools: ["测试工具 1.0"],
  applicable_scenarios: ["测试场景"],
  principles: ["测试原则"],
  exceptions: ["测试例外"],
  implementation_methods: ["测试步骤"],
  acceptance_criteria: ["测试验收"],
  common_failures: ["测试失败模式"],
  source: ["https://docs.example.org/spec"],
  last_reviewed: "2026-12-12"
});

const cases = [];
function add(name, mutate, expectCodes, opts = {}) {
  const fm = base();
  if (mutate) mutate(fm);
  const found = validateEntry(fm, { dir: opts.dir ?? "01_Animation_Principles" });
  if (opts.allIds) found.push(...validateReferences(fm, opts.allIds));
  const codes = found.map((x) => x.code);
  const expected = expectCodes || [];
  const pass = expected.length === 0
    ? codes.length === 0
    : expected.every((c) => codes.includes(c));
  cases.push({ name, expect: expected, actual: codes, pass, detail: found });
}

// --- Correct combinations (must produce zero errors) ---
add("正确组合 REVIEWED/E1", (f) => { f.status = "REVIEWED"; f.evidence_level = "E1"; }, []);
add("正确组合 VERIFIED/E2", (f) => { f.status = "VERIFIED"; f.evidence_level = "E2"; }, []);
add("正确组合 LIMITED_PRODUCTION/E3", (f) => { f.status = "LIMITED_PRODUCTION"; f.evidence_level = "E3"; f.project_validated = true; }, []);
add("正确组合 PRODUCTION/E4", (f) => { f.status = "PRODUCTION"; f.evidence_level = "E4"; f.project_validated = true; }, []);
add("正确组合 DRAFT/E0", (f) => { f.status = "DRAFT"; f.evidence_level = "E0"; }, []);
add("正确组合 DEPRECATED + 有效 supersedes", (f) => { f.status = "DEPRECATED"; f.evidence_level = "E1"; f.supersedes = "AP-001"; }, [], { allIds: new Set(["TS-001", "AP-001"]) });

// --- Required error combinations (each must be detected) ---
add("错误组合 VERIFIED/E1", (f) => { f.status = "VERIFIED"; f.evidence_level = "E1"; }, ["STATUS_EVIDENCE_MISMATCH"]);
add("错误组合 LIMITED_PRODUCTION/E2", (f) => { f.status = "LIMITED_PRODUCTION"; f.evidence_level = "E2"; f.project_validated = true; }, ["STATUS_EVIDENCE_MISMATCH"]);
add("错误组合 PRODUCTION/E3", (f) => { f.status = "PRODUCTION"; f.evidence_level = "E3"; f.project_validated = true; }, ["STATUS_EVIDENCE_MISMATCH"]);
add("错误组合 REVIEWED/E2", (f) => { f.status = "REVIEWED"; f.evidence_level = "E2"; }, ["STATUS_EVIDENCE_MISMATCH"]);
add("错误组合 DRAFT/E4", (f) => { f.status = "DRAFT"; f.evidence_level = "E4"; }, ["STATUS_EVIDENCE_MISMATCH"]);

// --- Additional consistency checks ---
add("project_validated=true 但 REVIEWED", (f) => { f.project_validated = true; }, ["PROJECT_VALIDATED_STATUS"]);
add("production 状态但 project_validated=false", (f) => { f.status = "PRODUCTION"; f.evidence_level = "E4"; f.project_validated = false; }, ["PROJECT_VALIDATED_STATUS"]);
add("DEPRECATED 缺 supersedes", (f) => { f.status = "DEPRECATED"; f.evidence_level = "E1"; }, ["DEPRECATED_SUPERSEDES"]);
add("supersedes 指向不存在 ID", (f) => { f.status = "DEPRECATED"; f.evidence_level = "E1"; f.supersedes = "AP-999"; }, ["SUPERSEDES_MISSING"], { allIds: new Set(["TS-001"]) });
add("related 指向不存在 ID", (f) => { f.related = ["RC-999"]; }, ["RELATED_MISSING"], { allIds: new Set(["TS-001"]) });
add("category 与目录不一致", (f) => { f.category = "02_Cinematography"; }, ["CATEGORY_DIR"]);
add("必填字段为空数组", (f) => { f.principles = []; }, ["MISSING_REQUIRED"]);
add("必填字段为空字符串", (f) => { f.title = "   "; }, ["MISSING_REQUIRED"]);
add("source 为占位文字", (f) => { f.source = ["待补充"]; }, ["SOURCE_PLACEHOLDER"]);
add("source 为 N/A 占位", (f) => { f.source = ["N/A"]; }, ["SOURCE_PLACEHOLDER"]);
add("production 缺 verification_scope", (f) => { f.status = "PRODUCTION"; f.evidence_level = "E4"; f.project_validated = true; f.verification_scope = []; }, ["MISSING_REQUIRED", "SCOPE_REQUIRED"]);

const passed = cases.filter((c) => c.pass).length;
const report = {
  schema: "metadata-validator-tests/v1.2",
  generated: new Date().toISOString(),
  summary: { total: cases.length, passed, failed: cases.length - passed },
  cases
};
const out = path.join(ROOT, "artifacts/V1.1/metadata-validator-tests.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
for (const c of cases) console.log(`${c.pass ? "PASS" : "FAIL"} ${c.name} expect=${JSON.stringify(c.expect)} actual=${JSON.stringify(c.actual)}`);
console.log(`\nmetadata validator tests: ${passed}/${cases.length} -> ${path.relative(ROOT, out)}`);
if (passed !== cases.length) process.exit(1);
