import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { runQc } from "../../artifacts/TC-001/src/validate_qc.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const require = createRequire(pathToFileURL(path.join(ROOT, "artifacts/TC-001/src/validate_qc.mjs")));
const sharp = require("sharp");

const cases = [];
const tempRoots = [];

function baseProfile() {
  return {
    schema: "qc-profile/v1",
    project_id: "TEST",
    title: "QC 边界测试夹具",
    resolution: { width: 64, height: 36 },
    fps: 24,
    frame_count: 6,
    shots: [{ id: "S01", from: 0, to: 2 }, { id: "S02", from: 3, to: 5 }],
    frame_directory: "artifacts/TEST/frames",
    frame_pattern: "^frame-(\\d{4})\\.png$",
    expected_files: { mode: "range", prefix: "frame-", from: 0, to: 5, extension: ".png" },
    tracked_subjects: [{ id: "ball", field: "ballY", shot: "S01", tracking: "fixture-metrics", max_delta: 2 }],
    intentional_black_ranges: [],
    deterministic_render_required: true,
    determinism_comparison: "decoded_pixels",
    black_frame_min_mean: 8,
    audio_sync_tolerance: 1,
    source_rules: {
      strip_comments: true,
      forbidden_patterns: ["Math\\.random\\s*\\("],
      linear_policy: { mode: "REVIEW_REQUIRES_JUSTIFICATION", pattern: "\\blinear\\b", justification_markers: ["LINEAR_OK:"] }
    },
    inputs: {
      metrics: "artifacts/TEST/metrics.json",
      qc_report: "artifacts/TEST/qc-report.md",
      source_file: "artifacts/TEST/source.js",
      spec_file: ["artifacts/TEST/source.js"],
      gray_frame: "artifacts/TEST/frames/frame-0002.png",
      luma_frame: "artifacts/TEST/frames/frame-0002.png",
      determinism_pair: ["artifacts/TEST/frames/frame-0000-a.png", "artifacts/TEST/frames/frame-0000-b.png"],
      audio_events: []
    },
    export_files: ["artifacts/TEST/export.mp4"],
    project_checks: []
  };
}

async function setup(mutate = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "qc-v12-"));
  tempRoots.push(root);
  const frames = path.join(root, "artifacts/TEST/frames");
  await fs.mkdir(path.join(root, "00_Overview/QC_PROFILES"), { recursive: true });
  await fs.mkdir(frames, { recursive: true });
  await fs.copyFile(path.join(ROOT, "00_Overview/QC_THRESHOLDS.json"), path.join(root, "00_Overview/QC_THRESHOLDS.json"));

  const gray = { width: 64, height: 36, channels: 3, background: { r: 128, g: 128, b: 128 } };
  for (let i = 0; i < 6; i++) {
    const isBlack = (mutate.blackFrames || []).includes(i);
    const spec = { create: isBlack ? { ...gray, background: { r: 1, g: 1, b: 1 } } : gray };
    await sharp(spec).png().toFile(path.join(frames, `frame-${String(i).padStart(4, "0")}.png`));
  }
  await fs.copyFile(path.join(frames, "frame-0000.png"), path.join(frames, "frame-0000-a.png"));
  await fs.copyFile(path.join(frames, "frame-0000.png"), path.join(frames, "frame-0000-b.png"));

  const profile = baseProfile();
  if (mutate.profile) mutate.profile(profile);
  await fs.writeFile(path.join(root, "00_Overview/QC_PROFILES/TEST.json"), JSON.stringify(profile, null, 2));

  const metrics = Array.from({ length: 6 }, (_, i) => ({
    frame: i, shot: i <= 2 ? "S01" : "S02", ballY: i <= 2 ? 1 + i * 0.1 : 0.2 + (i - 3) * 0.1, audio_lag_frames: 0
  }));
  if (mutate.metrics) mutate.metrics(metrics);
  const payload = mutate.payload ? mutate.payload({ consoleErrors: [], metrics }) : { consoleErrors: [], metrics };
  const text = mutate.rawMetricsText ? mutate.rawMetricsText(payload) : JSON.stringify(payload, null, 2);
  await fs.writeFile(path.join(root, "artifacts/TEST/metrics.json"), text);

  const source = mutate.source ?? "const FPS = 24;\nsetViewport({ width: 64, height: 36 });\nconst f = (n) => n * 2;\n";
  await fs.writeFile(path.join(root, "artifacts/TEST/source.js"), source);
  await fs.writeFile(path.join(root, "artifacts/TEST/qc-report.md"), "# QC\n无 P0/P1 问题\n");
  await fs.writeFile(path.join(root, "artifacts/TEST/export.mp4"), "fake-mp4-content");
  if (mutate.after) await mutate.after(root, frames, profile);
  return root;
}

function statuses(report, id) {
  return report.results.filter((r) => r.id === id).map((r) => r.status);
}
async function check(name, mutate, expectations, assertFn = null) {
  const root = await setup(mutate);
  const { report } = await runQc({ root, project: "TEST", noWrite: true });
  const expect = expectations.map(([id, status]) => `${id}=${status}`);
  const actual = expectations.map(([id]) => `${id}=${statuses(report, id).join("/") || "MISSING"}`);
  const extra = assertFn ? assertFn(report) : [];
  const pass = expectations.every(([id, status]) => statuses(report, id).includes(status)) && extra.length === 0;
  cases.push({
    name, expect, actual, pass,
    summary: report.summary,
    extra_assertions: extra.length ? extra : undefined,
    notes: report.results.filter((r) => ["REVIEW", "SKIPPED", "FAIL"].includes(r.status)).map((r) => ({ id: r.id, status: r.status, note: r.note, subject: r.subject, reason: r.reason }))
  });
}
function rawWith(metrics, needle, token) {
  const text = JSON.stringify({ consoleErrors: [], metrics }, null, 2);
  if (!text.includes(needle)) throw new Error(`fixture needle not found: ${needle}`);
  return text.replace(needle, token);
}
function trackingResults(report) { return report.results.filter((r) => r.id === "TH-021"); }

// 1. Empty frame directory must FAIL, not silently pass.
await check("QC 空帧目录必须失败", { after: async (_r, frames) => { for (const f of await fs.readdir(frames)) await fs.unlink(path.join(frames, f)); } },
  [["TH-019", "FAIL"], ["TH-020", "FAIL"]]);

// 2. Missing frame must FAIL (sequence + file count).
await check("QC 缺帧必须失败", { after: async (_r, frames) => { await fs.unlink(path.join(frames, "frame-0003.png")); } },
  [["TH-019", "FAIL"], ["QC-023", "FAIL"]]);

// 3. Extra in-range frame must FAIL file count.
await check("QC 文件数量与声明一致（多余文件失败）", { after: async (_r, frames) => { await fs.copyFile(path.join(frames, "frame-0001.png"), path.join(frames, "frame-0006.png")); } },
  [["QC-023", "FAIL"]]);

// 4. Black frame must FAIL.
await check("QC 非预期黑帧失败", { blackFrames: [2] }, [["TH-020", "FAIL"]]);

// 5. Intentional black range exemption.
await check("QC 有意黑场逐帧豁免", {
  blackFrames: [2],
  profile: (p) => { p.intentional_black_ranges = [{ frames: [2] }]; }
}, [["TH-020", "PASS"]]);

// 5b. Intentional black range per shot.
await check("QC 有意黑场逐镜头豁免", {
  blackFrames: [2],
  profile: (p) => { p.intentional_black_ranges = [{ shot: "S01", from: 2, to: 2 }]; }
}, [["TH-020", "PASS"]]);

// 6. Multi-subject / multi-shot tracking; one subject jumps.
await check("QC 多主体多镜头检测", {
  profile: (p) => { p.tracked_subjects = [
    { id: "ball", field: "ballY", shot: "S01", tracking: "fixture-metrics", max_delta: 2 },
    { id: "cube", field: "cubeY", shot: "S02", tracking: "fixture-metrics", max_delta: 0.2 }
  ]; },
  metrics: (m) => { m[3].cubeY = 10; m[4].cubeY = 0; }
}, [["TH-021", "FAIL"]]);

// 7. Shot boundary must not be treated as continuous motion.
await check("QC 镜头切换不作连续运动", {
  profile: (p) => { p.tracked_subjects = [{ id: "ball", field: "ballY", shot: "S01", tracking: "fixture-metrics", max_delta: 1 }]; },
  metrics: (m) => { m[3].ballY = 10; }
}, [["TH-021", "PASS"]]);

// 8. Non-hard audio sync failure -> REVIEW, not silent PASS.
await check("QC 非硬性音画规则失败产生 REVIEW", {
  profile: (p) => { p.inputs.audio_events = [{ frame: 1, observed_lag_frames: 3 }]; }
}, [["QC-024", "REVIEW"]]);

// 9. Unjustified linear -> REVIEW (source rule is not a blanket ban).
await check("QC linear 无理由仅 REVIEW", { source: "const FPS = 24;\nsetViewport({ width: 64, height: 36 });\nconst x = linear;\n" },
  [["TH-018", "REVIEW"]]);

// 10. Justified linear -> PASS.
await check("QC linear 有标记理由通过", { source: "const FPS = 24;\nsetViewport({ width: 64, height: 36 });\n// LINEAR_OK: UI 位移\nconst x = linear;\n" },
  [["TH-018", "PASS"]]);

// 11. Determinism not required -> SKIPPED (not a blocker).
await check("QC 未要求确定性时跳过", { profile: (p) => { p.deterministic_render_required = false; } }, [["TH-013", "SKIPPED"]]);

// 12. decoded_pixels vs file_bytes distinction.
await check("QC 解码像素一致时通过", {
  after: async (_r, frames) => {
    const buf = await sharp(path.join(frames, "frame-0000.png")).raw().toBuffer();
    await sharp(buf, { raw: { width: 64, height: 36, channels: 3 } }).png({ compressionLevel: 0 }).toFile(path.join(frames, "frame-0000-a.png"));
    await sharp(buf, { raw: { width: 64, height: 36, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(frames, "frame-0000-b.png"));
  }
}, [["TH-013", "PASS"]]);
await check("QC 文件字节比较可检出编码差异", {
  profile: (p) => { p.determinism_comparison = "file_bytes"; },
  after: async (_r, frames) => {
    const buf = await sharp(path.join(frames, "frame-0000.png")).raw().toBuffer();
    await sharp(buf, { raw: { width: 64, height: 36, channels: 3 } }).png({ compressionLevel: 0 }).toFile(path.join(frames, "frame-0000-a.png"));
    await sharp(buf, { raw: { width: 64, height: 36, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(frames, "frame-0000-b.png"));
  }
}, [["TH-013", "FAIL"]]);

// 13. Missing export file.
await check("QC 导出文件缺失失败", { after: async (root) => { await fs.unlink(path.join(root, "artifacts/TEST/export.mp4")); } }, [["QC-025", "FAIL"]]);

// 14. Resolution / fps mismatch.
await check("QC 分辨率帧率不符失败", { source: "const FPS = 30;\nsetViewport({ width: 64, height: 36 });\n" }, [["QC-022", "FAIL"]]);

// 15. Baseline fixture: no hard failures.
await check("QC 基线夹具无硬失败", {}, [["TH-001", "PASS"], ["TH-019", "PASS"], ["TH-020", "PASS"], ["TH-021", "PASS"], ["QC-024", "SKIPPED"]]);

// ---- V1.3 防假通过：追踪数据完整性（TH-021）----
await check("追踪数据完整时 PASS", {}, [["TH-021", "PASS"]], (report) => {
  const rs = trackingResults(report);
  return rs.length === 1 && rs[0].status === "PASS" && rs[0].valid_samples === 3 ? [] : [`完整追踪未正确 PASS: ${JSON.stringify(rs)}`];
});
await check("追踪字段完全不存在不能 PASS", { metrics: (m) => { for (const x of m) if (x.shot === "S01") delete x.ballY; } },
  [["TH-021", "FAIL"]], (report) => {
    const r = trackingResults(report)[0];
    return r?.reason === "tracking_field_missing" ? [] : [`缺字段未判缺失: ${JSON.stringify(r)}`];
  });
await check("追踪字段部分帧缺失不能 PASS", { metrics: (m) => { delete m[1].ballY; } },
  [["TH-021", "FAIL"]], (report) => {
    const r = trackingResults(report)[0];
    return r?.reason === "tracking_field_missing" && r.missing_frames.includes(1) ? [] : [`部分缺失未检出: ${JSON.stringify(r)}`];
  });
await check("追踪字段包含 NaN 不能 PASS", { rawMetricsText: (p) => rawWith(p.metrics, '"ballY": 1,', '"ballY": NaN,') },
  [["TH-021", "FAIL"]], (report) => {
    const r = trackingResults(report)[0];
    return r?.reason === "tracking_value_invalid" && String(r.invalid_values).includes("NaN") ? [] : [`NaN 未判无效: ${JSON.stringify(r)}`];
  });
await check("追踪字段包含 Infinity 不能 PASS", { rawMetricsText: (p) => rawWith(p.metrics, '"ballY": 1,', '"ballY": Infinity,') },
  [["TH-021", "FAIL"]], (report) => {
    const r = trackingResults(report)[0];
    return r?.reason === "tracking_value_invalid" && String(r.invalid_values).includes("Infinity") ? [] : [`Infinity 未判无效: ${JSON.stringify(r)}`];
  });
await check("只有一个有效采样点不能 PASS", {
  profile: (p) => { p.shots = [{ id: "S01", from: 0, to: 0 }, { id: "S02", from: 1, to: 5 }]; }
}, [["TH-021", "FAIL"]], (report) => {
  const r = trackingResults(report)[0];
  return r?.reason === "insufficient_samples" && r.valid_frames?.length === 1 ? [] : [`单点采样未判不足: ${JSON.stringify(r)}`];
});
await check("两个主体一正常一缺数据必须单独报告", {
  profile: (p) => { p.tracked_subjects = [
    { id: "ball", field: "ballY", shot: "S01", tracking: "fixture-metrics", max_delta: 2 },
    { id: "cube", field: "cubeY", shot: "S02", tracking: "fixture-metrics", max_delta: 0.2 }
  ]; },
  metrics: (m) => { for (const x of m) if (x.shot === "S02") x.cubeY = 0.1 + (x.frame - 3) * 0.01; delete m[4].cubeY; }
}, [["TH-021", "PASS"], ["TH-021", "FAIL"]], (report) => {
  const rs = trackingResults(report);
  const ball = rs.find((r) => r.subject === "ball"), cube = rs.find((r) => r.subject === "cube");
  return rs.length === 2 && ball?.status === "PASS" && cube?.status === "FAIL" && cube.reason === "tracking_field_missing"
    ? [] : [`主体未分别判定: ${JSON.stringify(rs)}`];
});
await check("两个主体一正常一空间跳变必须单独报告", {
  profile: (p) => { p.tracked_subjects = [
    { id: "ball", field: "ballY", shot: "S01", tracking: "fixture-metrics", max_delta: 2 },
    { id: "cube", field: "cubeY", shot: "S02", tracking: "fixture-metrics", max_delta: 0.2 }
  ]; },
  metrics: (m) => { m[3].cubeY = 0.1; m[4].cubeY = 10; m[5].cubeY = 0.2; }
}, [["TH-021", "PASS"], ["TH-021", "FAIL"]], (report) => {
  const rs = trackingResults(report);
  const ball = rs.find((r) => r.subject === "ball"), cube = rs.find((r) => r.subject === "cube");
  return rs.length === 2 && ball?.status === "PASS" && cube?.status === "FAIL" && cube.reason === "spatial_jump"
    ? [] : [`跳变主体未单独报告: ${JSON.stringify(rs)}`];
});

// ---- V1.3 防假通过：metrics 帧号完整性（TH-001）----
await check("metrics 正常连续帧 PASS", {}, [["TH-001", "PASS"]], (report) => {
  const d = report.results.find((r) => r.id === "TH-001")?.frame_integrity;
  return d && d.entries === 6 && d.unique === 6 && d.duplicates.length === 0 && d.missing.length === 0 && d.out_of_range.length === 0
    ? [] : [`正常帧号未 PASS: ${JSON.stringify(d)}`];
});
await check("metrics 重复帧号 FAIL", { metrics: (m) => { m[1].frame = 0; } }, [["TH-001", "FAIL"]], (report) => {
  const d = report.results.find((r) => r.id === "TH-001")?.frame_integrity;
  return d?.duplicates.includes("0x2") ? [] : [`重复帧号未检出: ${JSON.stringify(d)}`];
});
await check("metrics 缺失帧号 FAIL", { metrics: (m) => { m[3].frame = 4; m[4].frame = 5; m[5].frame = 6; } }, [["TH-001", "FAIL"]], (report) => {
  const d = report.results.find((r) => r.id === "TH-001")?.frame_integrity;
  return d?.missing.includes(3) ? [] : [`缺失帧号未检出: ${JSON.stringify(d)}`];
});
await check("metrics 越界帧号 FAIL", { metrics: (m) => { m[5].frame = 99; } }, [["TH-001", "FAIL"]], (report) => {
  const d = report.results.find((r) => r.id === "TH-001")?.frame_integrity;
  return d?.out_of_range.includes(99) ? [] : [`越界帧号未检出: ${JSON.stringify(d)}`];
});
await check("metrics 文件不存在 FAIL", { after: async (root) => { await fs.unlink(path.join(root, "artifacts/TEST/metrics.json")); } },
  [["TH-001", "FAIL"], ["TH-002", "FAIL"]], (report) => {
    const a = report.results.find((r) => r.id === "TH-001")?.reason, b = report.results.find((r) => r.id === "TH-002")?.reason;
    return a === "metrics_unreadable" && b === "console_errors_unverifiable" ? [] : [`不可读未正确失败: ${a}/${b}`];
  });

// ---- V1.3 防假通过：控制台错误（TH-002）----
await check("consoleErrors 空数组 PASS", {}, [["TH-002", "PASS"]], (report) => {
  const r = report.results.find((x) => x.id === "TH-002");
  return r?.console_errors_readable === true ? [] : [`空数组未判 PASS: ${JSON.stringify(r)}`];
});
await check("consoleErrors 存在错误 FAIL", { payload: (p) => ({ ...p, consoleErrors: ["TypeError: render failed"] }) },
  [["TH-002", "FAIL"]], (report) => {
    const r = report.results.find((x) => x.id === "TH-002");
    return r?.actual === 1 && r.note.includes("TypeError") ? [] : [`控制台错误未检出: ${JSON.stringify(r)}`];
  });
await check("consoleErrors 缺失 FAIL", { payload: (p) => ({ metrics: p.metrics }) }, [["TH-002", "FAIL"]], (report) => {
  const r = report.results.find((x) => x.id === "TH-002");
  return r?.reason === "console_errors_unverifiable" && r.note.includes("字段缺失") ? [] : [`缺失字段未判失败: ${JSON.stringify(r)}`];
});
await check("consoleErrors 类型错误 FAIL", { payload: (p) => ({ ...p, consoleErrors: "none" }) }, [["TH-002", "FAIL"]], (report) => {
  const r = report.results.find((x) => x.id === "TH-002");
  return r?.reason === "console_errors_unverifiable" && r.note.includes("类型错误") ? [] : [`类型错误未判失败: ${JSON.stringify(r)}`];
});
await check("metrics 损坏不得把空数组当零错误", { rawMetricsText: () => "{ this is not json" },
  [["TH-001", "FAIL"], ["TH-002", "FAIL"]], (report) => {
    const a = report.results.find((r) => r.id === "TH-001")?.reason, b = report.results.find((r) => r.id === "TH-002")?.reason;
    return a === "metrics_unreadable" && b === "console_errors_unverifiable" ? [] : [`损坏文件未判失败: ${a}/${b}`];
  });

const passed = cases.filter((c) => c.pass).length;
const report = {
  schema: "qc-boundary-tests/v1.3",
  generated: new Date().toISOString(),
  runner: "artifacts/TC-001/src/validate_qc.mjs",
  summary: { total: cases.length, passed, failed: cases.length - passed },
  cases
};
const out = path.join(ROOT, "artifacts/V1.1/qc-boundary-tests.json");
await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(out, JSON.stringify(report, null, 2) + "\n");
for (const c of cases) console.log(`${c.pass ? "PASS" : "FAIL"} ${c.name} expect=${JSON.stringify(c.expect)} actual=${JSON.stringify(c.actual)}`);
console.log(`\nQC boundary tests: ${passed}/${cases.length} -> ${path.relative(ROOT, out)}`);
for (const root of tempRoots) await fs.rm(root, { recursive: true, force: true });
if (passed !== cases.length) process.exit(1);
