import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const THRESHOLDS = path.join(ROOT, "00_Overview/QC_THRESHOLDS.json");
const REPORT = path.join(ROOT, "artifacts/TC-001/qc-threshold-report.json");

const cfg = JSON.parse(await fs.readFile(THRESHOLDS, "utf8"));
const inp = cfg.inputs;
const resolved = (key) => {
  const v = inp[key];
  return Array.isArray(v) ? v.map((p) => path.join(ROOT, p)) : path.join(ROOT, v);
};

const rawMetrics = JSON.parse(await fs.readFile(resolved("metrics"), "utf8"));
const metrics = rawMetrics.metrics;
const framesOf = (shot, from = -Infinity, to = Infinity) =>
  metrics.filter((m) => (!shot || m.shot === shot) && m.frame >= from && m.frame <= to);
const num = (v, digits = 4) => Number(Number(v).toFixed(digits));
const results = [];

function record(check, rawStatus, expected, actual, note = "") {
  const rule_class = check.rule_class || "HARD_CONSTRAINT";
  const status = rawStatus === "FAIL" && rule_class !== "HARD_CONSTRAINT" ? "REVIEW" : rawStatus;
  results.push({
    id: check.id, name: check.name, source: check.source, severity: check.severity,
    rule_class, enforcement: check.enforcement || "BLOCK", status, raw_status: rawStatus,
    expected, actual, note
  });
}

async function rawImage(p) {
  return sharp(p).raw().toBuffer({ resolveWithObject: true });
}
function pixel(img, x, y) {
  const { data, info } = img;
  const c = info.channels;
  if (c === 1) return data[y * info.width + x];
  const i = (y * info.width + x) * c;
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
}
function regionMean(img, r) {
  let s = 0, n = 0;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) { s += pixel(img, x, y); n++; }
  }
  return s / n;
}
function regionMax(img, r) {
  let mx = 0;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) mx = Math.max(mx, pixel(img, x, y));
  }
  return mx;
}

for (const check of cfg.checks) {
  const p = check.params;
  try {
    switch (check.kind) {
      case "frame_count": {
        const actual = metrics.length;
        record(check, actual === p.expected ? "PASS" : "FAIL", p.expected, actual);
        break;
      }
      case "console_errors_zero": {
        const actual = (rawMetrics.consoleErrors || []).length;
        record(check, actual === 0 ? "PASS" : "FAIL", 0, actual, JSON.stringify(rawMetrics.consoleErrors || []));
        break;
      }
      case "delta_monotonic_increasing": {
        const fs_ = framesOf(p.shot, p.from, p.to);
        const d = fs_.slice(1).map((m, i) => fs_[i][p.field] - m[p.field]); // down: y decreases
        let ok = true;
        for (let i = 1; i < d.length; i++) if (d[i] < d[i - 1] - p.epsilon) ok = false;
        record(check, ok ? "PASS" : "FAIL", "delta[i] >= delta[i-1]", `first=${num(d[0], 6)} last=${num(d[d.length - 1], 6)}`);
        break;
      }
      case "metric_extreme_range": {
        const vals = metrics.map((m) => m[p.field]);
        const actual = p.mode === "max" ? Math.max(...vals) : Math.min(...vals);
        record(check, actual >= p.min && actual <= p.max ? "PASS" : "FAIL", `[${p.min}, ${p.max}]`, num(actual, 6));
        break;
      }
      case "event_lag": {
        const hit = (rule) => metrics.find((m) => rule.op === "lt" ? m[rule.field] < rule.value : m[rule.field] > rule.value)?.frame;
        const t = hit(p.trigger), r = hit(p.response);
        const lag = t == null || r == null ? null : r - t;
        const ok = lag != null && Math.abs(lag - p.expected) <= p.tolerance;
        record(check, ok ? "PASS" : "FAIL", `${p.expected} ±${p.tolerance}`, lag, `trigger=${t} response=${r}`);
        break;
      }
      case "focal_constant": {
        const vals = framesOf(p.shot).map((m) => m.focal);
        const uniq = [...new Set(vals)];
        record(check, uniq.length === 1 && Math.abs(uniq[0] - p.expected) <= p.tolerance ? "PASS" : "FAIL", p.expected, uniq.join(","));
        break;
      }
      case "camera_dolly": {
        const vals = framesOf(p.shot).map((m) => m.camDist);
        const a = vals[0], b = vals[vals.length - 1];
        const ok = Math.abs(a - p.start) <= p.tolerance && Math.abs(b - p.end) <= p.tolerance;
        record(check, ok ? "PASS" : "FAIL", `${p.start}→${p.end} ±${p.tolerance}`, `${num(a)}→${num(b)}`);
        break;
      }
      case "subject_ratio": {
        const vals = framesOf(p.shot).map((m) => m.subjectFrameRatio);
        const v = p.position === "first" ? vals[0] : vals[vals.length - 1];
        record(check, v >= p.min && v <= p.max ? "PASS" : "FAIL", `[${p.min}, ${p.max}]`, num(v));
        break;
      }
      case "metric_min": {
        const v = Math.min(...framesOf(p.shot).map((m) => m[p.field]));
        record(check, v >= p.min ? "PASS" : "FAIL", `>= ${p.min}`, v);
        break;
      }
      case "image_contrast": {
        const img = await rawImage(resolved(p.image));
        const bg = regionMean(img, p.background_region);
        const title = regionMax(img, p.title_region);
        const delta = ((title - bg) / 255) * 100;
        record(check, delta >= p.min_delta_percent ? "PASS" : "FAIL", `>= ${p.min_delta_percent}%`, `${num(delta, 1)}%`, `titleMax=${num(title, 1)} bgMean=${num(bg, 1)}`);
        break;
      }
      case "luma_percentiles": {
        const img = await rawImage(resolved(p.image));
        const vals = [];
        for (let i = 0; i < img.data.length; i += img.info.channels) {
          if (img.info.channels === 1) vals.push(img.data[i]);
          else vals.push(0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]);
        }
        vals.sort((a, b) => a - b);
        const q = (f) => vals[Math.floor(f * (vals.length - 1))];
        const p5 = q(0.05), p95 = q(0.95);
        record(check, p5 >= p.p5_min && p95 <= p.p95_max ? "PASS" : "FAIL", `p5>=${p.p5_min}, p95<=${p.p95_max}`, `p5=${num(p5, 1)}, p95=${num(p95, 1)}`);
        break;
      }
      case "pixel_identical": {
        const [a, b] = resolved(p.pair);
        const ba = await fs.readFile(a), bb = await fs.readFile(b);
        let diff = ba.length === bb.length ? 0 : Math.abs(ba.length - bb.length);
        if (ba.length === bb.length) for (let i = 0; i < ba.length; i++) if (ba[i] !== bb[i]) diff++;
        record(check, diff === 0 ? "PASS" : "FAIL", 0, diff);
        break;
      }
      case "opacity_plateau": {
        const n = framesOf(p.shot).filter((m) => m.titleOpacity >= p.threshold).length;
        record(check, n >= p.min_frames ? "PASS" : "FAIL", `>= ${p.min_frames}`, n);
        break;
      }
      case "frame_values": {
        const bad = [];
        for (const a of p.assertions) {
          const m = metrics.find((x) => x.frame === a.frame);
          const v = m?.[p.field];
          if (v == null || (a.min != null && v < a.min) || (a.max != null && v > a.max)) bad.push(`f${a.frame}=${v}`);
        }
        record(check, bad.length === 0 ? "PASS" : "FAIL", JSON.stringify(p.assertions), bad.length ? bad.join(" ") : "all assertions met");
        break;
      }
      case "metric_max_ratio": {
        const v = Math.max(...metrics.map((m) => Math.abs(m[p.field]))) / p.glyph_height_px;
        record(check, v <= p.max_ratio ? "PASS" : "FAIL", `<= ${p.max_ratio}`, num(v, 4));
        break;
      }
      case "report_no_blockers": {
        const text = await fs.readFile(resolved(p.file), "utf8");
        const required = new RegExp(p.required_pattern).test(text);
        const forbidden = new RegExp(p.forbidden_pattern).test(text);
        record(check, required && !forbidden ? "PASS" : "FAIL", "required=true, forbidden=false", `required=${required}, forbidden=${forbidden}`);
        break;
      }
      case "source_no_forbidden_code": {
        let text = await fs.readFile(resolved(p.file), "utf8");
        if (p.strip_comments) {
          text = text.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
        }
        const found = p.patterns.filter((re) => new RegExp(re).test(text));
        record(check, found.length === 0 ? "PASS" : "FAIL", "no forbidden patterns in executable code", found.join(" | ") || "none");
        break;
      }
      case "frame_files_complete": {
        const dir = path.join(ROOT, p.dir);
        const missing = [];
        for (let i = p.from; i <= p.to; i++) {
          const name = `${p.prefix}${String(i).padStart(4, "0")}${p.extension}`;
          try { await fs.access(path.join(dir, name)); } catch { missing.push(name); }
        }
        record(check, missing.length === 0 ? "PASS" : "FAIL", `${p.to - p.from + 1} files`, `missing=${missing.length}`, missing.slice(0, 5).join(","));
        break;
      }
      case "no_black_frames": {
        const dir = path.join(ROOT, p.dir);
        const names = (await fs.readdir(dir)).filter((n) => new RegExp(p.pattern).test(n)).sort();
        let min = Infinity, at = "";
        for (const n of names) {
          const img = await sharp(path.join(dir, n)).resize(64, 36).raw().toBuffer({ resolveWithObject: true });
          let s = 0;
          for (let i = 0; i < img.data.length; i += img.info.channels) s += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
          const mean = s / (img.data.length / img.info.channels);
          if (mean < min) { min = mean; at = n; }
        }
        record(check, min >= p.min_mean ? "PASS" : "FAIL", `mean >= ${p.min_mean}`, num(min, 2), `min frame=${at}`);
        break;
      }
      case "max_frame_delta": {
        let mx = 0, at = null;
        for (let i = 1; i < metrics.length; i++) {
          const d = Math.abs(metrics[i][p.field] - metrics[i - 1][p.field]);
          if (d > mx) { mx = d; at = metrics[i].frame; }
        }
        record(check, mx <= p.max_delta ? "PASS" : "FAIL", `<= ${p.max_delta}`, num(mx, 4), `max at frame ${at}`);
        break;
      }
      default:
        record(check, "FAIL", "known kind", check.kind);
    }
  } catch (e) {
    record(check, "FAIL", "execution succeeds", String(e.message || e));
  }
}

const hardFailed = results.filter((r) => r.status === "FAIL" && r.rule_class === "HARD_CONSTRAINT");
const reviewItems = results.filter((r) => r.status === "REVIEW");
const passed = results.filter((r) => r.status === "PASS").length;
const status = hardFailed.length ? "FAILED" : reviewItems.length ? "PASSED_WITH_REVIEW" : "PASSED";
const report = {
  schema: "qc-threshold-report/v1.1",
  generated: new Date().toISOString(),
  thresholds: "00_Overview/QC_THRESHOLDS.json",
  summary: { total: results.length, passed, review: reviewItems.length, hard_failed: hardFailed.length, status },
  results
};
await fs.writeFile(REPORT, JSON.stringify(report, null, 2) + "\n", "utf8");
for (const r of results) console.log(`${r.status} ${r.id} [${r.rule_class}] ${r.name} expected=${JSON.stringify(r.expected)} actual=${JSON.stringify(r.actual)}`);
console.log(`\n${status}: passed=${passed} review=${reviewItems.length} hard_failed=${hardFailed.length} total=${results.length} -> ${path.relative(ROOT, REPORT)}`);
if (hardFailed.length) process.exit(1);
