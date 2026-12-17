// Build manifest, benchmark_results (all Agent runs BLOCKED/UNAVAILABLE) and quality_results
// from actual reference engine evidence. No token values are invented.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const repoRoot = path.resolve(root, "../..");

const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const sha256 = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");

const geo = readJson(path.join(root, "evidence/geometry_checks/geometry_results.json"));
const downstream = readJson(path.join(root, "validation/downstream_summary.json"));
const ref = readJson(path.join(root, "evidence/raw/reference_engine_runs/reference_summary.json"));

const engines = ["sculta", "blender"];
const modes = ["COLD", "SKILL"];
const objects = ["flange", "gearshaft", "bearing_housing"];

// Interleaved execution order: repeat outer, object middle, mode, alternate engine first.
const combos = [];
for (let rep = 1; rep <= 3; rep++) {
  for (const obj of objects) {
    for (const mode of modes) {
      for (const engine of engines) {
        combos.push({ engine, mode, object: obj, repeat: rep });
      }
    }
  }
}
// Reorder inside each (rep, obj) block so SCULTA-SKILL / BLENDER-SKILL / SCULTA-COLD / BLENDER-COLD alternate engines;
// COLD always precedes SKILL for each engine? Keep natural pairing but interleave engine and mode by sorted key:
const orderKey = (c) => [
  c.repeat,
  objects.indexOf(c.object),
  // interleave modes and engines: BLENDER COLD, SCULTA COLD, BLENDER SKILL, SCULTA SKILL pattern
  c.mode === "COLD" ? 0 : 1,
  c.engine === "blender" ? 0 : 1,
];
// More balanced order: rotate engine/mode pairing per repeat to mitigate order bias.
const ordered = [...combos].sort((a, b) => {
  const ka = [a.repeat, a.mode === "COLD" ? 0 : 1, a.engine === "blender" ? (a.repeat % 2) : 1 - (a.repeat % 2), objects.indexOf(a.object)];
  const kb = [b.repeat, b.mode === "COLD" ? 0 : 1, b.engine === "blender" ? (b.repeat % 2) : 1 - (b.repeat % 2), objects.indexOf(b.object)];
  for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i];
  return 0;
});

const blockedReason = "本执行环境为单一 MainAgent 会话，无法为每次运行创建相互隔离的独立 Agent 会话并获取模型提供商/Agent 平台真实 usage Token 数据；按任务要求不得估算或编造 Token，也不得用预写脚本冒充 Agent 冷启动/预装 Skill 结果。因此 36 次 Agent 实验全部标记为 BLOCKED，仅完成可复现的引擎级参考模型与验证。";

const agentRuns = ordered.map((c, idx) => {
  const code = `${c.engine.toUpperCase()}-${c.mode}-${c.object.toUpperCase().replace("BEARING_HOUSING", "HOUSING")}-0${c.repeat}`;
  const runId = code;
  return {
    run_id: runId,
    order: idx + 1,
    engine: c.engine,
    mode: c.mode === "COLD" ? "A-Cold" : "B-Skill",
    mode_code: c.mode,
    object: c.object,
    repeat: c.repeat,
    status: "BLOCKED",
    blocker_code: "AGENT_SESSION_AND_TOKEN_USAGE_UNAVAILABLE",
    blocker_reason: blockedReason,
    expected_artifacts_dir: `evidence/agent_runs/${runId}/`,
    tokens: {
      input_tokens: "UNAVAILABLE",
      output_tokens: "UNAVAILABLE",
      total_tokens: "UNAVAILABLE",
      cache_tokens: "UNAVAILABLE",
      tool_call_tokens: "UNAVAILABLE",
    },
    timing: {
      first_script_ms: "UNAVAILABLE",
      first_run_ms: "UNAVAILABLE",
      geometry_check_ms: "UNAVAILABLE",
      repair_ms: "UNAVAILABLE",
      export_ms: "UNAVAILABLE",
      blender_import_ms: "UNAVAILABLE",
      threejs_parse_ms: "UNAVAILABLE",
      full_task_ms: "UNAVAILABLE",
    },
    repair: { rounds: null, first_model_ok: null, first_geometry_check_pass: null, final_pass: null },
    model_quality: null,
  };
});

const skillFiles = {
  sculta: {
    path: "tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md",
    version: "phase1-SCULTA_AGENT_SKILL_DRAFT",
    sha256: sha256(path.join(repoRoot, "tools/ScultaFoundation01/knowledge/SCULTA_AGENT_SKILL_DRAFT.md")),
    read_only_reference: true,
  },
  blender: {
    path: "tools/ScultaFoundation02/skills/BLENDER_AGENT_SKILL_DRAFT.md",
    version: "sculta02-blender-skill-draft-v1",
    sha256: sha256(path.join(root, "skills/BLENDER_AGENT_SKILL_DRAFT.md")),
    read_only_reference: false,
  },
};

const frozen = {
  frozen_date: "2026-12-18",
  base_branch: "tools/sculta-foundation-01",
  base_commit: "6f0cfdf88e8432bd561bb62571f0415e736bce58",
  versions: {
    sculta_3d_npm: "0.4.7",
    blender: "4.5.10 LTS",
    three_js: "0.160.0 (r160)",
    node: process.version.replace(/^v/, ""),
  },
  skills: skillFiles,
  model_spec_file: {
    path: "tools/ScultaFoundation02/MODEL_SPECIFICATIONS.md",
    sha256: fs.existsSync(path.join(root, "MODEL_SPECIFICATIONS.md")) ? sha256(path.join(root, "MODEL_SPECIFICATIONS.md")) : "NOT_YET_WRITTEN",
  },
  protocol_file: {
    path: "tools/ScultaFoundation02/EXPERIMENT_PROTOCOL.md",
    sha256: fs.existsSync(path.join(root, "EXPERIMENT_PROTOCOL.md")) ? sha256(path.join(root, "EXPERIMENT_PROTOCOL.md")) : "NOT_YET_WRITTEN",
  },
};

const referenceRuns = ref.runs.map((r) => ({
  run_id: r.run_id,
  kind: "REFERENCE_ENGINE_ONLY",
  engine: r.engine,
  model: r.model,
  repeat: r.repeat,
  exit_code: r.exit_code,
  wall_ms: r.wall_ms,
  outputs: r.outputs,
  counted_in_36_agent_runs: false,
  note: "Engine-only scripted reference run; mode A/B not applicable; not an Agent Token benchmark.",
}));

const manifest = {
  task: "TASK-SCULTA-02",
  schema_version: "sculta02-manifest-v1",
  generated_date: "2026-12-18",
  frozen,
  naming_rule: "ENGINE-MODE-OBJECT-REPEAT, e.g. SCULTA-COLD-FLANGE-01",
  experiment_matrix: { engines: 2, modes: 2, objects: 3, repeats: 3, planned_agent_runs: 36 },
  summary: { planned_agent_runs: 36, completed_agent_runs: 0, failed_agent_runs: 0, blocked_agent_runs: 36 },
  agent_runs: agentRuns,
  reference_engine_runs: referenceRuns,
  reference_engine_summary: ref.counts,
};
fs.writeFileSync(path.join(root, "validation/experiment_manifest.json"), JSON.stringify(manifest, null, 2));

// Benchmark results: all 36 blocked; no fabricated token numbers.
const blockedRuns = agentRuns.map((r) => ({
  run_id: r.run_id,
  engine: r.engine,
  mode: r.mode,
  object: r.object,
  repeat: r.repeat,
  status: "BLOCKED",
  token_usage: {
    input_tokens: "UNAVAILABLE",
    output_tokens: "UNAVAILABLE",
    total_tokens: "UNAVAILABLE",
    cache_tokens: "UNAVAILABLE",
    tool_call_tokens: "UNAVAILABLE",
    source: "UNAVAILABLE",
  },
  timing_ms: r.timing,
  repair_rounds: null,
  geometry_check_result: null,
  export_success: null,
  blender_import_ok: null,
  threejs_parse_ok: null,
  final_model_quality: null,
  failure_reason: null,
  blocker_code: r.blocker_code,
}));

const groupKey = (engine, mode) => `${engine}:${mode}`;
const aggregateGroups = [];
for (const engine of engines) {
  for (const mode of ["A-Cold", "B-Skill"]) {
    aggregateGroups.push({
      engine, mode,
      planned_runs: 9,
      runs_with_token_usage: 0,
      input_mean: "UNAVAILABLE", input_median: "UNAVAILABLE", input_stdev: "UNAVAILABLE",
      output_mean: "UNAVAILABLE", output_median: "UNAVAILABLE", output_stdev: "UNAVAILABLE",
      total_mean: "UNAVAILABLE", total_median: "UNAVAILABLE", total_stdev: "UNAVAILABLE",
      token_savings_rate_vs_blender_pct: "UNAVAILABLE",
    });
  }
}

const benchmark = {
  task: "TASK-SCULTA-02",
  schema_version: "sculta02-benchmark-v1",
  generated_date: "2026-12-18",
  experiment_matrix: manifest.experiment_matrix,
  token_usage_available: false,
  token_usage_blocker: blockedReason,
  savings_formula: "(Blender_Python_total_tokens - Sculta_total_tokens) / Blender_Python_total_tokens * 100%",
  summary: {
    planned_runs: 36,
    completed_runs: 0,
    failed_runs: 0,
    blocked_runs: 36,
    runs_with_real_usage: 0,
    cold_start_summary: "UNAVAILABLE (0 completed runs)",
    skill_prepared_summary: "UNAVAILABLE (0 completed runs)",
    overall_savings_rate_pct: "UNAVAILABLE",
    cold_start_savings_rate_pct: "UNAVAILABLE",
    skill_prepared_savings_rate_pct: "UNAVAILABLE",
    mode_change_pct: "UNAVAILABLE",
  },
  runs: blockedRuns,
  aggregates: {
    by_engine_mode: aggregateGroups,
    by_engine_mode_object: [],
    note: "无真实 Agent Token usage，未计算任何均值/中位数/离散度/节省率；不得把引擎参考运行耗时替代 Token 数据。",
  },
  reference_engine_runs_not_benchmark: "evidence/raw/reference_engine_runs/reference_summary.json",
  real_token_attempts: [],
  notes: [
    "UNAVAILABLE 表示平台/环境未提供该字段；本文件不含任何估算或编造的 Token 数字。",
    "所有 36 条运行均保留为 BLOCKED，未删除失败样本（本轮未执行 Agent 运行）。",
    "引擎级参考模型在独立目录运行 3 次（18 次参考运行），仅证明几何/导出/下游可复现性，不计入 36 次 Agent 实验。",
  ],
};
fs.writeFileSync(path.join(root, "validation/benchmark_results.json"), JSON.stringify(benchmark, null, 2));

// Quality results from all six reference models.
const qualityModels = {};
for (const key of Object.keys(geo.models).sort()) {
  const m = geo.models[key];
  qualityModels[key] = {
    engine: m.engine,
    model: m.model,
    glb: m.glb,
    passed: m.passed,
    checks_passed: m.checks_passed,
    checks_total: m.checks_total,
    failed_checks: (m.checks || []).filter((c) => !c.pass).map((c) => c.name),
    object_count: m.object_count,
    objects: (m.objects || []).map((o) => ({
      name: o.name, vertices: o.vertices, faces: o.faces,
      size_mm: o.size_mm, center_mm: o.center_mm, volume_mm3: o.volume_mm3,
      boundary_edges_welded: o.boundary_edges_welded,
      non_manifold_edges_welded: o.non_manifold_edges_welded,
      degenerate_faces: o.degenerate_faces,
      connected_components: o.connected_components,
      self_intersections_nonadjacent: o.self_intersections_nonadjacent,
      watertight_manifold: o.watertight_manifold,
      materials: o.materials,
    })),
    probe_detail: m.probe?.detail ?? {},
    geometry_checks: m.checks ?? [],
  };
}

// Independent analytic volume for flange (continuous circles, 45-deg 1mm outer rim chamfer on both faces):
// V = pi*R^2*t - pi*r_bore^2*t - 6*pi*r_bolt^2*t - 2 * [2*pi*(R-1/3)*(1/2)]  (Pappus for 1x1 chamfer leg).
const R = 50, t = 12, rb = 15, rbolt = 5, leg = 1;
const chamferVolPerEdge = 2 * Math.PI * (R - leg / 3) * (0.5 * leg * leg);
const analyticFlange = Math.PI * (R * R - rb * rb - 6 * rbolt * rbolt) * t - 2 * chamferVolPerEdge;
const flangeSculta = qualityModels["sculta:flange"]?.objects?.[0]?.volume_mm3;
const flangeBlender = qualityModels["blender:flange"]?.objects?.[0]?.volume_mm3;
const quality = {
  task: "TASK-SCULTA-02",
  schema_version: "sculta02-quality-v1",
  generated_date: "2026-12-18",
  basis: "Engine-level reference models produced by frozen reference scripts (not Agent-run outputs; 36 Agent runs are BLOCKED).",
  reference_only: true,
  summary: {
    models_checked: Object.keys(qualityModels).length,
    models_passed: Object.values(qualityModels).filter((m) => m.passed).length,
    checks_passed: Object.values(qualityModels).reduce((a, m) => a + m.checks_passed, 0),
    checks_total: Object.values(qualityModels).reduce((a, m) => a + m.checks_total, 0),
    downstream_blender_passed: Object.values(downstream.blender_import.files).filter((x) => x.ok).length,
    downstream_threejs_parsed: Object.values(downstream.threejs_import.files).filter((x) => x.ok).length,
    webgl_render_tested: false,
  },
  tolerance_mm: { main_dimensions: 0.1, hole_positions: 0.1, angles_deg: 0.1 },
  flange_volume_reference: {
    formula: "V = pi*(R^2 - r_bore^2 - 6*r_bolt^2)*t - 2*[2*pi*(R - leg/3)*(0.5*leg^2)]",
    assumptions: "Continuous circles; outer top+bottom rim chamfer legs 1mm x 1mm; excludes polygonal chord error and fillet detail.",
    analytic_mm3: +analyticFlange.toFixed(3),
    sculta_measured_mm3: flangeSculta,
    blender_measured_mm3: flangeBlender,
    sculta_deviation_pct: flangeSculta ? +(((flangeSculta - analyticFlange) / analyticFlange) * 100).toFixed(4) : null,
    blender_deviation_pct: flangeBlender ? +(((flangeBlender - analyticFlange) / analyticFlange) * 100).toFixed(4) : null,
  },
  models: qualityModels,
  downstream_summary_file: "validation/downstream_summary.json",
  notes: [
    "所有数值来自真实 GLB 的 Blender 重导入与 bmesh 统计；不是理论估计。",
    "三维尺寸/位置在 Blender 中以米导入后换算为 mm 输出；three.js 解析结果在 validation/downstream_summary.json。",
    "three.js 仅完成 GLTFLoader.parse 与场景检查，未执行浏览器 WebGL 渲染。",
  ],
};
fs.writeFileSync(path.join(root, "validation/quality_results.json"), JSON.stringify(quality, null, 2));
console.log("BUILD_VALIDATION_DATA_DONE", { agent_runs: agentRuns.length, reference_runs: referenceRuns.length, quality_passed: quality.summary.models_passed });