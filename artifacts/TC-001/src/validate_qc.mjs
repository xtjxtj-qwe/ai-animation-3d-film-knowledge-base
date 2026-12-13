import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/**
 * Generic QC runner (V1.2).
 * General rules come from 00_Overview/QC_THRESHOLDS.json.
 * Project parameters and project-specific checks come from 00_Overview/QC_PROFILES/<project_id>.json.
 * Usage: node validate_qc.mjs --project TC-001 [--root <workspace>] [--report <path>] [--no-write]
 */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_ROOT = path.resolve(HERE, "../../..");

function parseArgs(argv) {
  const out = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--no-write") { out.noWrite = true; continue; }
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const val = argv[i + 1];
    if (val && !val.startsWith("--")) { out[key] = val; i++; }
  }
  return out;
}

export async function runQc(options = {}) {
  const root = options.root || DEFAULT_ROOT;
  const projectId = options.project || "TC-001";
  const thresholdsPath = options.thresholds || path.join(root, "00_Overview/QC_THRESHOLDS.json");
  const profilePath = options.profile || path.join(root, "00_Overview/QC_PROFILES", `${projectId}.json`);
  const reportPath = options.report || path.join(root, "artifacts", projectId, "qc-threshold-report.json");

  const cfg = JSON.parse(await fs.readFile(thresholdsPath, "utf8"));
  const profile = JSON.parse(await fs.readFile(profilePath, "utf8"));
  if (profile.project_id !== projectId) throw new Error(`profile.project_id=${profile.project_id} 与 --project=${projectId} 不一致`);
  for (const f of cfg.profile_required_fields || []) {
    if (profile[f] === undefined || profile[f] === null || (Array.isArray(profile[f]) && profile[f].length === 0 && f !== "tracked_subjects" && f !== "intentional_black_ranges")) {
      throw new Error(`Profile 缺少必填字段或为空: ${f}`);
    }
  }

  const resolveRel = (p) => path.join(root, String(p));
  const input = (key) => {
    const v = profile.inputs?.[key];
    if (v == null) return null;
    return Array.isArray(v) ? v.map(resolveRel) : resolveRel(v);
  };

  // metrics 必须真实读取成功；不得用空数组兜底，否则缺数据会误判 PASS（TH-001/TH-002）。
  let rawMetrics = null;
  let metricsError = null;
  try {
    const text = await fs.readFile(input("metrics"), "utf8");
    try {
      rawMetrics = JSON.parse(text);
    } catch (parseErr) {
      // 仅容错 JS 风格的 NaN/Infinity 字面量：转成字符串后由字段校验判为「无效数值」，不静默通过。
      const tolerant = text
        .replace(/(:\s*)-?Infinity\b/g, '$1"Infinity"')
        .replace(/(:\s*)NaN\b/g, '$1"NaN"');
      if (tolerant === text) throw parseErr;
      rawMetrics = JSON.parse(tolerant);
    }
    if (!rawMetrics || typeof rawMetrics !== "object" || Array.isArray(rawMetrics)) throw new Error("metrics 顶层必须是对象");
    if (!Array.isArray(rawMetrics.metrics)) throw new Error("metrics 字段不是数组");
  } catch (e) { metricsError = String(e.message || e); rawMetrics = null; }
  const metrics = rawMetrics?.metrics || [];
  const consoleErrorsState = (() => {
    if (metricsError) return { ok: false, reason: `metrics 不可读: ${metricsError}` };
    if (!Object.prototype.hasOwnProperty.call(rawMetrics, "consoleErrors")) return { ok: false, reason: "consoleErrors 字段缺失" };
    const errs = rawMetrics.consoleErrors;
    if (!Array.isArray(errs)) return { ok: false, reason: `consoleErrors 类型错误: ${typeof errs}` };
    return { ok: true, errs };
  })();
  const isFrameNumber = (v) => typeof v === "number" && Number.isInteger(v) && Number.isFinite(v);
  const declaredFrameRange = () => {
    const e = profile.expected_files;
    if (e && e.mode === "range" && Number.isFinite(e.from) && Number.isFinite(e.to)) return { from: e.from, to: e.to };
    const shots = profile.shots || [];
    if (shots.length) return { from: Math.min(...shots.map((s) => s.from)), to: Math.max(...shots.map((s) => s.to)) };
    return { from: 0, to: Math.max(0, Number(profile.frame_count) - 1) };
  };
  const framesOf = (shot, from = -Infinity, to = Infinity) =>
    metrics.filter((m) => (!shot || m.shot === shot) && m.frame >= from && m.frame <= to);
  const num = (v, digits = 4) => Number(Number(v).toFixed(digits));

  const results = [];
  function record(check, rawStatus, expected, actual, note = "", extra = {}) {
    const rule_class = check.rule_class || "HARD_CONSTRAINT";
    const status = rawStatus === "SKIP" ? "SKIPPED"
      : rawStatus === "FAIL" && rule_class !== "HARD_CONSTRAINT" ? "REVIEW"
        : rawStatus;
    results.push({
      id: check.id, name: check.name, source: check.source, severity: check.severity,
      rule_class, enforcement: check.enforcement || "BLOCK", status, raw_status: rawStatus,
      expected, actual, note, ...extra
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
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { s += pixel(img, x, y); n++; }
    return s / n;
  }
  function regionMax(img, r) {
    let mx = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) mx = Math.max(mx, pixel(img, x, y));
    return mx;
  }

  function expectedFileNames() {
    const e = profile.expected_files;
    if (Array.isArray(e)) return e.map(String);
    if (e?.mode === "range") {
      const out = [];
      for (let i = e.from; i <= e.to; i++) out.push(`${e.prefix}${String(i).padStart(4, "0")}${e.extension}`);
      return out;
    }
    if (Array.isArray(e?.files)) return e.files.map(String);
    return null;
  }
  async function frameNames() {
    try { return (await fs.readdir(resolveRel(profile.frame_directory))).filter((n) => new RegExp(profile.frame_pattern).test(n)).sort(); }
    catch { return null; }
  }
  function frameSetForIntentionalBlack() {
    const set = new Set();
    for (const r of profile.intentional_black_ranges || []) {
      const add = (f) => {
        const p = String(f).padStart(4, "0");
        set.add(p);
        set.add(`frame-${p}.png`);
        set.add(`frame-${p}`);
      };
      if (r.frame != null) add(r.frame);
      for (const f of r.frames || []) add(f);
      if (r.shot) {
        const s = (profile.shots || []).find((x) => x.id === r.shot);
        if (s) for (let f = Math.max(s.from, r.from ?? s.from); f <= Math.min(s.to, r.to ?? s.to); f++) {
          const p = String(f).padStart(4, "0");
          set.add(p); set.add(`frame-${p}.png`); set.add(`frame-${p}`);
        }
      }
    }
    return set;
  }

  // ---- General rules ----
  for (const check of cfg.checks || []) {
    const p = check.params || {};
    try {
      switch (check.kind) {
        case "frame_count_match": {
          if (metricsError) { record(check, "FAIL", profile.frame_count, "metrics 不可读", metricsError, { reason: "metrics_unreadable" }); break; }
          const range = declaredFrameRange();
          const frames = metrics.map((m) => m?.frame);
          const counts = new Map();
          for (const f of frames) if (isFrameNumber(f)) counts.set(f, (counts.get(f) || 0) + 1);
          const duplicates = [...counts.entries()].filter(([, n]) => n > 1).map(([f, n]) => `${f}x${n}`);
          const invalid = frames.filter((f) => !isFrameNumber(f));
          const outOfRange = frames.filter((f) => isFrameNumber(f) && (f < range.from || f > range.to));
          const seen = new Set(frames.filter(isFrameNumber));
          const missing = [];
          for (let f = range.from; f <= range.to; f++) if (!seen.has(f)) missing.push(f);
          const problems = [];
          if (invalid.length) problems.push(`非法帧号 ${invalid.length} 个`);
          if (duplicates.length) problems.push(`重复帧号 ${duplicates.slice(0, 5).join(",")}`);
          if (outOfRange.length) problems.push(`越界帧号 ${outOfRange.slice(0, 5).join(",")}`);
          if (missing.length) problems.push(`缺失帧号 ${missing.slice(0, 8).join(",")}（共 ${missing.length}）`);
          if (frames.length !== profile.frame_count) problems.push(`条目数 ${frames.length} ≠ 声明 ${profile.frame_count}`);
          const detail = { range, entries: frames.length, unique: seen.size, invalid: invalid.length,
            duplicates: duplicates.slice(0, 10), out_of_range: outOfRange.slice(0, 10), missing: missing.slice(0, 20) };
          record(check, problems.length === 0 ? "PASS" : "FAIL",
            `entries=${profile.frame_count}, frames=[${range.from},${range.to}] 连续唯一`,
            `entries=${frames.length}, unique=${seen.size}, invalid=${invalid.length}, dup=${duplicates.length}, out=${outOfRange.length}, missing=${missing.length}`,
            problems.join("；") || "帧号连续、唯一、落在声明范围内", { frame_integrity: detail });
          break;
        }
        case "console_errors_zero": {
          if (!consoleErrorsState.ok) { record(check, "FAIL", 0, "不可判定", consoleErrorsState.reason, { reason: "console_errors_unverifiable" }); break; }
          const errs = consoleErrorsState.errs;
          record(check, errs.length === 0 ? "PASS" : "FAIL", 0, errs.length,
            errs.length ? JSON.stringify(errs) : "metrics 读取成功且 consoleErrors 为空数组",
            { console_errors_readable: true });
          break;
        }
        case "frame_files_complete": {
          const expected = expectedFileNames();
          if (!expected) { record(check, "FAIL", "Profile.expected_files 可解析", "未配置", "配置错误"); break; }
          const names = await frameNames();
          if (!names) { record(check, "FAIL", `${expected.length} files`, "目录不存在或不可读", profile.frame_directory); break; }
          if (names.length === 0) { record(check, "FAIL", `${expected.length} files`, 0, "帧目录为空"); break; }
          const missing = expected.filter((n) => !names.includes(n));
          record(check, missing.length === 0 ? "PASS" : "FAIL", `${expected.length} files`, `present=${names.length} missing=${missing.length}`, missing.slice(0, 5).join(","));
          break;
        }
        case "file_count_match": {
          const expected = expectedFileNames();
          const names = await frameNames();
          if (!expected || !names) { record(check, "FAIL", "可解析的文件清单与目录", "不可解析", "配置或目录错误"); break; }
          record(check, names.length === expected.length ? "PASS" : "FAIL", expected.length, names.length, "多余或缺失文件均判失败");
          break;
        }
        case "resolution_fps_match": {
          const found = { width: [], height: [], fps: [] };
          if (metrics[0]) {
            for (const k of Object.keys(found)) if (metrics[0][k] != null) found[k].push(Number(metrics[0][k]));
          }
          const spec = input("spec_file");
          for (const f of spec ? (Array.isArray(spec) ? spec : [spec]) : []) {
            const text = await fs.readFile(f, "utf8");
            const fps = text.match(/(?:const\s+)?FPS\s*=\s*(\d+)/i);
            const vp = text.match(/setViewport\(\{[^}]*width:\s*(\d+),\s*height:\s*(\d+)/i);
            const win = text.match(/--window-size=(\d+),(\d+)/);
            if (fps) found.fps.push(Number(fps[1]));
            if (vp) { found.width.push(Number(vp[1])); found.height.push(Number(vp[2])); }
            if (win) { found.width.push(Number(win[1])); found.height.push(Number(win[2])); }
          }
          const absent = Object.keys(found).filter((k) => found[k].length === 0);
          if (absent.length) { record(check, "REVIEW", `${profile.resolution.width}x${profile.resolution.height} @ ${profile.fps}fps`, "缺少可核对证据", `字段缺失: ${absent.join(",")}`); break; }
          const bad = Object.keys(found).filter((k) => found[k].some((v) => v !== (k === "fps" ? profile.fps : profile.resolution[k])));
          record(check, bad.length === 0 ? "PASS" : "FAIL", `${profile.resolution.width}x${profile.resolution.height} @ ${profile.fps}fps`,
            `width=${found.width.join(",")} height=${found.height.join(",")} fps=${found.fps.join(",")}`, bad.length ? `不一致: ${bad.join(",")}` : "");
          break;
        }
        case "no_black_frames": {
          const names = await frameNames();
          if (!names) { record(check, "FAIL", "帧目录可读", "不可读", profile.frame_directory); break; }
          if (names.length === 0) { record(check, "FAIL", "至少一个可检查帧", 0, "帧目录为空，不能判为通过"); break; }
          const skip = frameSetForIntentionalBlack();
          const threshold = profile.black_frame_min_mean ?? p.min_mean ?? 8;
          let min = Infinity, at = "", checked = 0;
          for (const n of names) {
            const base = n.replace(/\.png$/i, "");
            if (skip.has(base)) continue;
            checked++;
            const img = await sharp(resolveRel(path.join(profile.frame_directory, n))).resize(64, 36).raw().toBuffer({ resolveWithObject: true });
            let s = 0;
            for (let i = 0; i < img.data.length; i += img.info.channels) s += 0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
            const mean = s / (img.data.length / img.info.channels);
            if (mean < min) { min = mean; at = n; }
          }
          if (checked === 0) { record(check, "SKIP", "至少一个非豁免帧", 0, "全部帧被有意黑场豁免"); break; }
          record(check, min >= threshold ? "PASS" : "FAIL", `mean >= ${threshold}`, num(min, 2), `min frame=${at} exempted=${skip.size}`);
          break;
        }
        case "pixel_identical": {
          if (profile.deterministic_render_required !== true) { record(check, "SKIP", "项目要求确定性渲染", false, "未要求，不作为阻断项"); break; }
          const pair = Array.isArray(profile.inputs?.determinism_pair) ? profile.inputs.determinism_pair.map(resolveRel) : [];
          if (pair.length !== 2) { record(check, "FAIL", "两张同帧图", pair.length, "determinism_pair 配置错误"); break; }
          const comparison = profile.determinism_comparison || "decoded_pixels";
          if (!["decoded_pixels", "file_bytes"].includes(comparison)) { record(check, "FAIL", "合法比较方式", comparison, "仅 decoded_pixels / file_bytes"); break; }
          let diff = 0, detail = "";
          if (comparison === "file_bytes") {
            const a = await fs.readFile(pair[0]), b = await fs.readFile(pair[1]);
            if (a.length !== b.length) diff = Math.abs(a.length - b.length);
            else for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
            detail = "比较对象=文件字节";
          } else {
            const a = await rawImage(pair[0]), b = await rawImage(pair[1]);
            if (a.data.length !== b.data.length) diff = Math.abs(a.data.length - b.data.length);
            else for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) diff++;
            detail = `比较对象=解码像素(${a.info.width}x${a.info.height}, ${a.info.channels}ch)`;
          }
          record(check, diff === 0 ? "PASS" : "FAIL", 0, diff, detail);
          break;
        }
        case "tracked_subject_continuity": {
          const subjects = profile.tracked_subjects || [];
          if (subjects.length === 0) { record(check, "SKIP", "至少一个 tracked_subject", 0, "未声明追踪主体"); break; }
          for (const s of subjects) {
            const extra = { subject: s.id ?? "UNKNOWN", shot: s.shot ?? null, tracking: s.tracking ?? null, field: s.field ?? null };
            const missingCfg = ["id", "field", "shot", "tracking"].filter((k) => !s[k]);
            if (missingCfg.length) { record(check, "FAIL", "id/field/shot/tracking 齐全", missingCfg.join(","), "主体配置不完整", extra); continue; }
            const shot = (profile.shots || []).find((x) => x.id === s.shot);
            if (!shot) { record(check, "FAIL", "shot 在 Profile.shots 中存在", s.shot, "镜头未声明", extra); continue; }
            const cuts = new Set(s.cut_frames || []);
            const rawSeq = framesOf(s.shot, shot.from, shot.to).sort((a, b) => a.frame - b.frame);
            if (rawSeq.length === 0) { record(check, "FAIL", "镜头内至少一个采样帧", 0, "镜头内无 metrics 采样", { ...extra, reason: "no_samples" }); continue; }

            // 1) 同一镜头内帧号连续且唯一；镜头切换不参与比较，cut_frames 才允许缺口。
            const continuity = [];
            const seenFrames = new Set();
            for (let i = 0; i < rawSeq.length; i++) {
              const f = rawSeq[i].frame;
              if (!isFrameNumber(f)) { continuity.push(`index${i}:非法帧号`); continue; }
              if (seenFrames.has(f)) continuity.push(`f${f}:重复帧`);
              seenFrames.add(f);
              if (i > 0) {
                const prev = rawSeq[i - 1].frame;
                if (isFrameNumber(prev) && f > prev + 1) {
                  const gap = [];
                  for (let x = prev + 1; x < f; x++) if (!cuts.has(x)) gap.push(x);
                  if (gap.length) continuity.push(`f${prev}→f${f} 缺 ${gap.slice(0, 5).join(",")}`);
                }
              }
            }
            if (continuity.length) {
              record(check, "FAIL", "同一镜头内帧号连续且唯一", continuity.slice(0, 5).join("; "),
                "帧号不连续（不是追踪字段缺失）", { ...extra, reason: "frame_sequence_gap", continuity });
              continue;
            }

            // 2) 每个采样点必须有追踪字段且为有限数值；缺字段、NaN/Infinity、采样不足各自单独 FAIL。
            const seq = rawSeq.filter((m) => !cuts.has(m.frame));
            const missingFields = [], invalidValues = [], valid = [];
            for (const m of seq) {
              const v = m[s.field];
              if (!Object.prototype.hasOwnProperty.call(m, s.field) || v === undefined) missingFields.push(m.frame);
              else if (typeof v !== "number" || !Number.isFinite(v)) invalidValues.push(`f${m.frame}:${String(v)}`);
              else valid.push({ frame: m.frame, value: v });
            }
            if (missingFields.length) {
              record(check, "FAIL", `全部采样点含 ${s.field}`, `缺失 ${missingFields.length} 帧`,
                `追踪字段缺失（非空间跳变）：frames=${missingFields.slice(0, 8).join(",")}`,
                { ...extra, reason: "tracking_field_missing", missing_frames: missingFields });
              continue;
            }
            if (invalidValues.length) {
              record(check, "FAIL", `${s.field} 为有限数值`, invalidValues.slice(0, 8).join("; "),
                "追踪字段无效数值（NaN/Infinity/非数字），不是空间跳变",
                { ...extra, reason: "tracking_value_invalid", invalid_values: invalidValues });
              continue;
            }
            if (valid.length < 2) {
              record(check, "FAIL", "至少两个有效连续采样点", valid.length,
                "采样不足：至少需要两个有效连续采样点，不能自动 PASS",
                { ...extra, reason: "insufficient_samples", valid_frames: valid.map((v) => v.frame) });
              continue;
            }

            // 3) 仅在有效样本间计算相邻差值；跨镜头不比较。
            let mx = 0, at = null, pair = null;
            for (let i = 1; i < valid.length; i++) {
              const d = Math.abs(valid[i].value - valid[i - 1].value);
              if (!Number.isFinite(d)) {
                record(check, "FAIL", "相邻差值为有限数值", `f${valid[i - 1].frame}→f${valid[i].frame}`,
                  "追踪字段差值非有限数值", { ...extra, reason: "invalid_delta" });
                mx = null; break;
              }
              if (d > mx) { mx = d; at = valid[i].frame; pair = [valid[i - 1].frame, valid[i].frame]; }
            }
            if (mx === null) continue;
            record(check, mx <= s.max_delta ? "PASS" : "FAIL", `<= ${s.max_delta} (shot ${s.shot}, tracking=${s.tracking})`, num(mx, 4),
              mx <= s.max_delta
                ? `有效采样=${valid.length}，max at frame ${at}, pair=${JSON.stringify(pair)}, cut_frames=${cuts.size}`
                : `空间跳变：max at frame ${at}, pair=${JSON.stringify(pair)}（差值 ${num(mx, 4)} > ${s.max_delta}）`,
              { ...extra, reason: mx <= s.max_delta ? null : "spatial_jump", valid_samples: valid.length, max_at: at, pair });
          }
          break;
        }
        case "report_no_blockers": {
          const f = input("qc_report");
          const text = await fs.readFile(f, "utf8");
          const required = new RegExp(p.required_pattern || "无 P0/P1 问题").test(text);
          const forbidden = new RegExp(p.forbidden_pattern || "(FAIL|P0[^\\n]*未关闭|P1[^\\n]*未关闭)").test(text);
          record(check, required && !forbidden ? "PASS" : "FAIL", "required=true, forbidden=false", `required=${required}, forbidden=${forbidden}`);
          break;
        }
        case "source_pattern_check": {
          const f = input("source_file");
          const rules = profile.source_rules || {};
          if (!rules.forbidden_patterns && !rules.linear_policy) { record(check, "FAIL", "Profile.source_rules 已配置", "未配置", "配置错误"); break; }
          const rawText = await fs.readFile(f, "utf8");
          let text = rawText;
          if (rules.strip_comments !== false) text = text.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
          const found = (rules.forbidden_patterns || []).filter((re) => new RegExp(re).test(text));
          const notes = [];
          if (found.length) notes.push(`风险模式=${found.join(" | ")}`);
          let linearFound = false, unjustified = 0;
          const policy = rules.linear_policy;
          if (policy?.pattern) {
            const re = new RegExp(policy.pattern, "g");
            const rawLines = rawText.split(/\r?\n/);
            const lines = rawLines.filter((line, idx) => {
              re.lastIndex = 0;
              if (!re.test(line)) return false;
              linearFound = true;
              const markers = policy.justification_markers || [];
              const context = `${rawLines[idx - 1] || ""}\n${line}`;
              return !markers.some((m) => context.includes(m));
            });
            unjustified = lines.length;
            if (unjustified) notes.push(`linear 出现 ${unjustified} 处且无标记理由（仅 REVIEW，不自动阻断）`);
          }
          const ok = found.length === 0 && unjustified === 0;
          record(check, ok ? "PASS" : "FAIL", "无未说明的风险模式", found.length || unjustified,
            notes.join("；") || "none", { linear_found: linearFound, comparison: "去注释后的源码文本" });
          break;
        }
        case "audio_sync": {
          const events = profile.inputs?.audio_events;
          if (!Array.isArray(events) || events.length === 0) { record(check, "SKIP", "至少一个音画事件", 0, "项目无音轨/未声明事件"); break; }
          const bad = [];
          for (const e of events) {
            const lag = e.observed_lag_frames ?? metrics.find((m) => m.frame === e.frame)?.audio_lag_frames;
            if (lag == null) { bad.push(`f${e.frame}:无观测值`); continue; }
            if (Math.abs(Number(lag)) > Number(profile.audio_sync_tolerance)) bad.push(`f${e.frame}:${lag}f`);
          }
          record(check, bad.length === 0 ? "PASS" : "FAIL", `±${profile.audio_sync_tolerance} 帧`, bad.length ? bad.join(" ") : "all within tolerance",
            "单位为帧；非硬性规则失败转 REVIEW");
          break;
        }
        case "export_files_complete": {
          const files = profile.export_files || [];
          if (files.length === 0) { record(check, "SKIP", "至少一个导出文件", 0, "未声明导出物"); break; }
          const missing = [];
          for (const f of files) {
            try { const st = await fs.stat(resolveRel(f)); if (!st.size) missing.push(`${f}(empty)`); }
            catch { missing.push(f); }
          }
          record(check, missing.length === 0 ? "PASS" : "FAIL", `${files.length} files`, `present=${files.length - missing.length}`, missing.join(","));
          break;
        }
        default:
          record(check, "FAIL", "known kind", check.kind, "通用规则 kind 未实现");
      }
    } catch (e) {
      record(check, "FAIL", "execution succeeds", String(e.message || e));
    }
  }

  // ---- Project-specific checks ----
  for (const check of profile.project_checks || []) {
    const p = check.params || {};
    try {
      switch (check.kind) {
        case "delta_monotonic_increasing": {
          const fs_ = framesOf(p.shot, p.from, p.to);
          const d = fs_.slice(1).map((m, i) => fs_[i][p.field] - m[p.field]);
          let ok = d.length > 1;
          for (let i = 1; i < d.length; i++) if (d[i] < d[i - 1] - p.epsilon) ok = false;
          record(check, ok ? "PASS" : "FAIL", "delta[i] >= delta[i-1]", `first=${num(d[0], 6)} last=${num(d[d.length - 1], 6)}`);
          break;
        }
        case "metric_extreme_range": {
          const vals = metrics.map((m) => Number(m[p.field])).filter(Number.isFinite);
          if (!vals.length) { record(check, "FAIL", `[${p.min}, ${p.max}]`, "无有效样本"); break; }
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
          record(check, vals.length > 0 && uniq.length === 1 && Math.abs(uniq[0] - p.expected) <= p.tolerance ? "PASS" : "FAIL", p.expected, uniq.join(","));
          break;
        }
        case "camera_dolly": {
          const vals = framesOf(p.shot).map((m) => m.camDist);
          const a = vals[0], b = vals[vals.length - 1];
          const ok = vals.length > 1 && Math.abs(a - p.start) <= p.tolerance && Math.abs(b - p.end) <= p.tolerance;
          record(check, ok ? "PASS" : "FAIL", `${p.start}→${p.end} ±${p.tolerance}`, `${num(a)}→${num(b)}`);
          break;
        }
        case "subject_ratio": {
          const ms = framesOf(p.shot);
          // position="all"：整镜逐帧包含判定。只抽 first/last 会漏掉机位移动的中间过程，
          // 更糟的是"抽哪一帧"可以事后挑——S08 拉镜的 tight 端 0.683 与 loose 端 0.609 差 0.07，
          // 单帧抽样等于可以选择让哪个数进报告。逐帧包含（min 与 max 都要在区间内）没有这个空间。
          const vals = ms.map((m) => m.subjectFrameRatio).filter((v) => v != null);
          const vmin = vals.length ? Math.min(...vals) : null;
          const vmax = vals.length ? Math.max(...vals) : null;
          let v, inRange, vText;
          if (p.position === "all") {
            inRange = vmin != null && vmin >= p.min && vmax <= p.max;
            vText = vmin == null ? "无样本" : `${num(vmin)}~${num(vmax)}`;
          } else {
            const pick = p.position === "first" ? ms[0] : ms[ms.length - 1];
            v = pick ? pick.subjectFrameRatio : undefined;
            inRange = v != null && v >= p.min && v <= p.max;
            vText = num(v);
          }
          // 只测占比会奖励「把脚切在画外」的取景：占比靠裁切也能达标。
          // 因此可选的 max_clipped 把「画外比例」纳入同一判据（GAP：ratio 无法区分有意裁切）。
          let clipOk = true, clipDetail = "";
          if (p.max_clipped != null) {
            const clipped = Math.max(...ms.map((m) => m.subjectClippedRatio ?? 0));
            clipOk = clipped <= p.max_clipped;
            clipDetail = ` clipped=${num(clipped, 3)}<=${p.max_clipped}`;
          }
          record(check, inRange && clipOk ? "PASS" : "FAIL",
            `[${p.min}, ${p.max}]${p.position === "all" ? "（逐帧）" : ""}${p.max_clipped != null ? ` 且 clipped<=${p.max_clipped}` : ""}`,
            `${vText}${clipDetail}`);
          break;
        }
        case "metric_min": {
          const vals = framesOf(p.shot).map((m) => m[p.field]);
          if (!vals.length) { record(check, "FAIL", `>= ${p.min}`, "无样本"); break; }
          const v = Math.min(...vals);
          record(check, v >= p.min ? "PASS" : "FAIL", `>= ${p.min}`, v);
          break;
        }
        case "image_contrast": {
          const img = await rawImage(input(p.image));
          const bg = regionMean(img, p.background_region);
          const title = regionMax(img, p.title_region);
          const delta = ((title - bg) / 255) * 100;
          record(check, delta >= p.min_delta_percent ? "PASS" : "FAIL", `>= ${p.min_delta_percent}%`, `${num(delta, 1)}%`, `titleMax=${num(title, 1)} bgMean=${num(bg, 1)}`);
          break;
        }
        case "luma_percentiles": {
          const img = await rawImage(input(p.image));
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
          if (!metrics.length) { record(check, "FAIL", `<= ${p.max_ratio}`, "无样本"); break; }
          const v = Math.max(...metrics.map((m) => Math.abs(m[p.field]))) / p.glyph_height_px;
          record(check, v <= p.max_ratio ? "PASS" : "FAIL", `<= ${p.max_ratio}`, num(v, 4));
          break;
        }
        default:
          record(check, "FAIL", "known kind", check.kind, "项目规则 kind 未实现");
      }
    } catch (e) {
      record(check, "FAIL", "execution succeeds", String(e.message || e));
    }
  }

  const hardFailed = results.filter((r) => r.status === "FAIL" && r.rule_class === "HARD_CONSTRAINT");
  const reviewItems = results.filter((r) => r.status === "REVIEW");
  const skipped = results.filter((r) => r.status === "SKIPPED");
  const passed = results.filter((r) => r.status === "PASS").length;
  const status = hardFailed.length ? "FAILED" : reviewItems.length ? "PASSED_WITH_REVIEW" : "PASSED";
  const report = {
    schema: "qc-threshold-report/v2",
    generated: new Date().toISOString(),
    project_id: projectId,
    profile: path.relative(root, profilePath).replace(/\\/g, "/"),
    thresholds: path.relative(root, thresholdsPath).replace(/\\/g, "/"),
    summary: { total: results.length, passed, review: reviewItems.length, skipped: skipped.length, hard_failed: hardFailed.length, status },
    results
  };
  if (!options.noWrite) {
    await fs.mkdir(path.dirname(reportPath), { recursive: true });
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  return { report, reportPath };
}

async function main() {
  const argv = parseArgs(process.argv);
  const { report, reportPath } = await runQc(argv);
  for (const r of report.results) console.log(`${r.status} ${r.id} [${r.rule_class}] ${r.name} expected=${JSON.stringify(r.expected)} actual=${JSON.stringify(r.actual)}${r.subject ? ` subject=${r.subject}` : ""}`);
  const s = report.summary;
  console.log(`\n${s.status}: passed=${s.passed} review=${s.review} skipped=${s.skipped} hard_failed=${s.hard_failed} total=${s.total} -> ${path.relative(process.cwd(), reportPath)}`);
  if (s.hard_failed) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
