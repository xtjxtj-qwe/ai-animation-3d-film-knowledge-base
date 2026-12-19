// Stage35 unified presentation-layer validator.
// 1) Structural validation against stage35_visualization.schema.json (Draft 2020-12 subset, zero deps).
// 2) Cross-field rules: source hash, channel identity, time monotonicity, ledger closure, payload hash, truth drift.
// Usage: node validate_payload.mjs <payload.json>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SCHEMA_PATH = path.join(HERE, 'stage35_visualization.schema.json');
export const CHANNEL_IDENTITY_PATH = path.join(HERE, 'channel_identity.json');

export function canonicalStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalStringify(value[k])).join(',') + '}';
}
export const sha256Hex = (s) => crypto.createHash('sha256').update(s).digest('hex');
export function computePayloadHash(payload) {
  const clone = JSON.parse(JSON.stringify(payload));
  if (clone.provenance) delete clone.provenance.payload_hash;
  return sha256Hex(canonicalStringify(clone));
}

function typeOk(v, t) {
  if (t === 'null') return v === null;
  if (t === 'object') return v !== null && typeof v === 'object' && !Array.isArray(v);
  if (t === 'array') return Array.isArray(v);
  if (t === 'integer') return typeof v === 'number' && Number.isInteger(v);
  if (t === 'number') return typeof v === 'number' && Number.isFinite(v);
  if (t === 'string') return typeof v === 'string';
  if (t === 'boolean') return typeof v === 'boolean';
  return false;
}

export function validateAgainstSchema(value, schema, p = '$', errors = []) {
  if (!schema || typeof schema !== 'object') return errors;
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some(t => typeOk(value, t))) { errors.push(`${p}: expected type ${types.join('|')}`); return errors; }
  }
  if (Object.prototype.hasOwnProperty.call(schema, 'const') && value !== schema.const) errors.push(`${p}: expected const ${JSON.stringify(schema.const)}`);
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) errors.push(`${p}: value ${JSON.stringify(value)} not in enum`);
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${p}: string shorter than ${schema.minLength}`);
    if (schema.pattern && !(new RegExp(schema.pattern).test(value))) errors.push(`${p}: string does not match pattern ${schema.pattern}`);
  }
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${p}: ${value} < minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${p}: ${value} > maximum ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${p}: array length ${value.length} < minItems ${schema.minItems}`);
    if (schema.items) value.forEach((item, i) => validateAgainstSchema(item, schema.items, `${p}[${i}]`, errors));
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    if (Array.isArray(schema.required)) for (const k of schema.required) if (!Object.prototype.hasOwnProperty.call(value, k)) errors.push(`${p}: missing required field ${k}`);
    const props = schema.properties || {};
    if (schema.additionalProperties === false) {
      for (const k of Object.keys(value)) if (!Object.prototype.hasOwnProperty.call(props, k)) errors.push(`${p}: unexpected field ${k}`);
    }
    for (const [k, sub] of Object.entries(props)) if (Object.prototype.hasOwnProperty.call(value, k)) validateAgainstSchema(value[k], sub, `${p}.${k}`, errors);
  }
  return errors;
}

// A numeric leaf must be a real finite number: null is NOT a valid number.
export function finiteDeep(v) {
  if (v === null) return false;
  if (typeof v === 'number') return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(finiteDeep);
  if (typeof v === 'object') return Object.values(v).every(finiteDeep);
  return true;
}

function describeValue(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : String(v);
  if (typeof v === 'string') return `string(${JSON.stringify(v.length > 24 ? v.slice(0, 24) + '…' : v)})`;
  if (typeof v === 'object') return 'object';
  return typeof v;
}

// Only channels explicitly marked unavailable (layout=unavailable or truth=UNAVAILABLE) may carry null.
function isUnavailableChannel(ch) {
  return ch.layout === 'unavailable' || ch.truth === 'UNAVAILABLE';
}

// Numeric array channels (cell / node / face / profile_points): every element must be a finite number.
function validateNumericArray(ch, arr, idx, pass) {
  let nonNumeric = 0, nonFinite = 0;
  let firstNonNumeric = null, firstNonFinite = null;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (typeof v !== 'number') {
      nonNumeric++;
      if (firstNonNumeric === null) firstNonNumeric = { index: i, value: v };
    } else if (!Number.isFinite(v)) {
      nonFinite++;
      if (firstNonFinite === null) firstNonFinite = { index: i, value: v };
    }
  }
  pass(`channel_values_numeric:${ch.name}:${idx}`, nonNumeric === 0,
    `${nonNumeric} non-numeric/null element(s) in ${ch.layout} channel; first at index ${firstNonNumeric ? firstNonNumeric.index : -1} value=${firstNonNumeric ? describeValue(firstNonNumeric.value) : 'n/a'}`);
  pass(`channel_values_finite:${ch.name}:${idx}`, nonFinite === 0,
    `${nonFinite} non-finite element(s) in ${ch.layout} channel; first at index ${firstNonFinite ? firstNonFinite.index : -1} value=${firstNonFinite ? String(firstNonFinite.value) : 'n/a'}`);
}

// Categories / structured non-numeric channels: arrays or plain objects whose leaves are finite numbers, strings or booleans.
function validateCategoriesValue(ch, val, idx, pass) {
  const isStruct = val !== null && (Array.isArray(val) || typeof val === 'object');
  pass(`channel_categories_structure:${ch.name}:${idx}`, isStruct, `categories channel must be an array/object (or null only when unavailable); got ${describeValue(val)}`);
  if (!isStruct) return;
  const bad = [];
  const walk = (v, p) => {
    if (v === null) bad.push(`${p}:null`);
    else if (typeof v === 'number') { if (!Number.isFinite(v)) bad.push(`${p}:non-finite`); }
    else if (typeof v === 'string' || typeof v === 'boolean') { /* allowed label/value */ }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`));
    else if (typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, `${p}.${k}`));
    else bad.push(`${p}:${typeof v}`);
  };
  walk(val, '$');
  pass(`channel_categories_values:${ch.name}:${idx}`, bad.length === 0, `${bad.length} invalid leaf value(s) in categories channel; first=${bad.slice(0, 3).join(', ')}`);
}

export function validatePayload(payload, opts = {}) {
  const schema = opts.schema || JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf8'));
  const identity = opts.identity || JSON.parse(fs.readFileSync(CHANNEL_IDENTITY_PATH, 'utf8'));
  const errors = [];
  const checks = [];
  const pass = (name, cond, msg) => { if (!cond) errors.push(`${name}: ${msg}`); else checks.push(name); };

  // 1. structural schema
  const schemaErrors = validateAgainstSchema(payload, schema);
  if (schemaErrors.length) errors.push(...schemaErrors.map(e => `schema ${e}`));
  else checks.push('schema_structure');
  if (errors.length) return { status: 'FAIL', errors, checks, payload_hash: null };

  // 2. source / truth
  const src = payload.source;
  pass('source_hash_format', /^[0-9a-f]{64}$/.test(src.source_data_hash), 'source_data_hash must be sha256 hex');
  pass('source_commit_format', /^[0-9a-f]{7,40}$/.test(src.commit_sha), 'commit_sha format');
  pass('truth_matches_source', payload.authenticity.truth_label === src.truth_label, `authenticity ${payload.authenticity.truth_label} != source ${src.truth_label}`);
  pass('truth_no_forbidden_validation_label', !/PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(payload.authenticity.truth_label), 'must not claim physics/engineering validated');
  pass('calibration_status_present', typeof payload.authenticity.calibration_status === 'string' && payload.authenticity.calibration_status.length > 0, 'calibration_status empty');
  pass('limitations_nonempty', payload.authenticity.limitations.length > 0 && payload.authenticity.limitations.every(s => s.trim().length > 0), 'limitations empty');

  // 3. geometry / layout
  const g = payload.geometry;
  if (payload.status === 'research_only') {
    pass('research_no_frames', payload.frames.length === 0, 'research_only payload must not contain frames');
    pass('research_no_channels', payload.channels.length === 0, 'research_only payload must not contain numeric channels');
    pass('research_layout_none', g.grid_layout === 'none', 'research_only grid_layout must be none');
  } else {
    pass('available_geometry_nonzero', g.width > 0 && g.height > 0, 'available payload needs positive width/height');
    pass('vertical_exaggeration_positive', g.vertical_exaggeration > 0, 'vertical_exaggeration must be > 0');
    pass('vertical_extent_order', g.vertical_extent_m.max >= g.vertical_extent_m.min, 'vertical_extent max < min');
    if (g.grid_layout === 'cell_centered' || g.grid_layout === 'grid_nodes') {
      pass('2d_dx_dy_positive', g.dx_m > 0 && g.dy_m > 0, '2D grid needs positive dx_m/dy_m');
      if (g.x_coordinates_m) pass('x_coords_length', g.x_coordinates_m.length === g.width && g.x_coordinates_m.every((v, i, a) => i === 0 || v > a[i - 1]), 'x_coordinates_m length/order');
      if (g.y_coordinates_m) pass('y_coords_length', g.y_coordinates_m.length === g.height && g.y_coordinates_m.every((v, i, a) => i === 0 || v > a[i - 1]), 'y_coordinates_m length/order');
      if (g.grid_layout === 'grid_nodes') pass('node_grid_coords_present', Array.isArray(g.x_coordinates_m) && Array.isArray(g.y_coordinates_m), 'grid_nodes should record x/y coordinates');
    } else if (g.grid_layout === '1d_profile' || g.grid_layout === '1d_shoreline') {
      pass('1d_height_one', g.height === 1 && g.dy_m === 0, '1D layout requires height=1 and dy_m=0');
      pass('1d_dx_positive', g.dx_m > 0, '1D layout requires dx_m > 0');
    }
  }

  // 4. time
  const pt = payload.physical_time, at = payload.animation_time;
  pass('physical_frame_count_matches', pt.frame_count === payload.frames.length, `physical_time.frame_count ${pt.frame_count} != frames ${payload.frames.length}`);
  pass('physical_time_order', pt.end_s >= pt.start_s, 'physical end < start');
  if (payload.frames.length > 1) {
    pass('physical_time_strictly_increasing', payload.frames.every((f, i, a) => i === 0 || f.physical_time_s > a[i - 1].physical_time_s), 'physical_time_s must be strictly increasing');
  }
  if (at.fps > 0) pass('animation_duration_consistent', Math.abs(at.duration_s - at.frame_count / at.fps) <= 1e-6 * Math.max(1, at.duration_s), `animation duration ${at.duration_s} != frame_count/fps`);
  if (payload.status === 'available') pass('animation_frame_count_positive', at.frame_count > 0, 'animation_time.frame_count must be > 0');
  else pass('research_animation_empty', at.frame_count === 0 && at.duration_s === 0, 'research_only animation_time must be empty (frame_count=0, duration_s=0)');

  // 5. channels identity + frames
  const declared = new Map(payload.channels.map(c => [c.name, c]));
  pass('channel_names_unique', declared.size === payload.channels.length, 'duplicate channel names');
  const reg = identity.channels[payload.process_id] || null;
  if (payload.status === 'available') {
    pass('process_channel_registry_present', !!reg, `no channel identity registry for ${payload.process_id}`);
    for (const ch of payload.channels) {
      pass(`channel_source_field:${ch.name}`, typeof ch.source_field === 'string' && ch.source_field.length > 0, 'source_field missing');
      pass(`channel_display_transform:${ch.name}`, typeof ch.display_transform === 'string' && ch.display_transform.length > 0, 'display_transform missing');
      if (reg) {
        const exp = reg[ch.name];
        pass(`channel_registered:${ch.name}`, !!exp, `unregistered channel ${ch.name}`);
        if (exp) {
          pass(`channel_units:${ch.name}`, ch.units === exp.units, `units ${ch.units} != registry ${exp.units}`);
          pass(`channel_layout:${ch.name}`, ch.layout === exp.layout, `layout ${ch.layout} != registry ${exp.layout}`);
          pass(`channel_truth:${ch.name}`, ch.truth === exp.truth, `truth ${ch.truth} != registry ${exp.truth}`);
          pass(`channel_source_field_identity:${ch.name}`, ch.source_field === exp.source_field, `source_field ${ch.source_field} != registry ${exp.source_field}`);
        }
      }
    }
  }

  payload.frames.forEach((f, idx) => {
    pass(`frame_index:${idx}`, f.frame_index === idx, `frame_index ${f.frame_index} != ${idx}`);
    if (at.fps > 0) pass(`frame_animation_time:${idx}`, Math.abs(f.animation_time_s - idx / at.fps) <= 1e-6 * Math.max(1, idx / at.fps), `animation_time_s ${f.animation_time_s} != ${idx}/${at.fps}`);
    if (f.interpolated) {
      pass(`interpolated_no_ledger:${idx}`, f.ledger_snapshot === null, 'interpolated frame must not carry ledger_snapshot');
    }
    if (payload.status === 'available') {
      const keys = Object.keys(f.channels || {});
      pass(`frame_channel_keys:${idx}`, keys.length === declared.size && keys.every(k => declared.has(k)), 'frame channel keys do not match declaration');
      // Per-channel value validation. A global null ban is intentionally NOT used: only channels
      // explicitly marked unavailable (layout=unavailable or truth=UNAVAILABLE) may carry null.
      for (const ch of payload.channels) {
        if (!Object.prototype.hasOwnProperty.call(f.channels, ch.name)) continue;
        const val = f.channels[ch.name];
        const unavailable = isUnavailableChannel(ch);
        if (unavailable) {
          pass(`channel_unavailable_null:${ch.name}:${idx}`, val === null, `unavailable channel must be null; got ${describeValue(val)}`);
          continue;
        }
        if (ch.layout === 'scalar') {
          pass(`channel_scalar_numeric:${ch.name}:${idx}`, typeof val === 'number', `scalar channel must be a finite number (null only for unavailable channels); got ${describeValue(val)}`);
          if (typeof val === 'number') pass(`channel_scalar_finite:${ch.name}:${idx}`, Number.isFinite(val), `scalar channel non-finite value ${String(val)}`);
          continue;
        }
        if (ch.layout === 'categories') {
          validateCategoriesValue(ch, val, idx, pass);
          continue;
        }
        if (ch.layout === 'cell' || ch.layout === 'node' || ch.layout === 'face' || ch.layout === 'profile_points') {
          const arr = val;
          pass(`array_channel:${ch.name}:${idx}`, Array.isArray(arr), `array channel expected; got ${describeValue(arr)}`);
          if (!Array.isArray(arr)) continue;
          let expLen = ch.expected_length;
          if (expLen === undefined) {
            if (ch.layout === 'cell' && g.grid_layout !== '1d_profile' && g.grid_layout !== '1d_shoreline') expLen = g.width * g.height;
            else if (ch.layout === 'node') expLen = g.width * g.height;
            else if (ch.layout === 'cell' && (g.grid_layout === '1d_profile' || g.grid_layout === '1d_shoreline')) expLen = g.width;
          }
          if (expLen !== undefined) pass(`channel_length:${ch.name}:${idx}`, arr.length === expLen, `length ${arr.length} != expected ${expLen}`);
          validateNumericArray(ch, arr, idx, pass);
          continue;
        }
        // layout=unavailable is handled by the unavailable branch above; unknown layouts are rejected by the schema.
      }
    }
  });

  // 6. ledger
  const L = payload.ledger;
  if (L.status === 'available') {
    for (const k of ['initial', 'input', 'output', 'erosion', 'deposition', 'final', 'residual']) {
      pass(`ledger_finite:${k}`, typeof L[k] === 'number' && Number.isFinite(L[k]), `${k} must be finite for available ledger`);
    }
    pass('ledger_unit', typeof L.unit === 'string' && L.unit.length > 0, 'available ledger needs unit');
    pass('ledger_closure_equation', typeof L.closure_equation === 'string' && L.closure_equation.includes('='), 'closure_equation missing');
    const ledgerFrames = payload.frames.filter(f => !f.interpolated && f.ledger_snapshot);
    pass('ledger_frames_available', ledgerFrames.length > 0, 'no non-interpolated ledger_snapshot frames');
    if (ledgerFrames.length) {
      const last = ledgerFrames[ledgerFrames.length - 1].ledger_snapshot;
      if (last && typeof last === 'object') {
        if (typeof last.final === 'number') pass('ledger_final_matches_snapshot', Math.abs(last.final - L.final) <= 1e-6 * Math.max(1, Math.abs(L.final)), `ledger.final ${L.final} != last snapshot ${last.final}`);
        if (typeof last.residual === 'number') pass('ledger_residual_matches_snapshot', Math.abs(last.residual - L.residual) <= 1e-6 * Math.max(1, Math.abs(L.residual)), `ledger.residual ${L.residual} != last snapshot ${last.residual}`);
      }
    }
  } else {
    pass('ledger_unavailable_allows_nulls', L.status === 'unavailable' || L.status === 'conceptual', 'invalid ledger status');
  }

  // 7. provenance
  const computed = computePayloadHash(payload);
  pass('payload_hash_matches', payload.provenance.payload_hash === computed, `payload_hash ${payload.provenance.payload_hash} != computed ${computed}`);
  pass('parent_hash_matches_source', payload.provenance.parent_hash === src.source_data_hash, 'parent_hash must equal source_data_hash');

  return { status: errors.length ? 'FAIL' : 'PASS', errors, checks, payload_hash: computed, frames: payload.frames.length, ledger_validation_frames: payload.frames.filter(f => !f.interpolated && f.ledger_snapshot).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { console.error('usage: node validate_payload.mjs <payload.json>'); process.exit(2); }
  const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
  const result = validatePayload(payload);
  console.log(JSON.stringify(result, null, 2));
  if (result.status !== 'PASS') process.exitCode = 1;
}
