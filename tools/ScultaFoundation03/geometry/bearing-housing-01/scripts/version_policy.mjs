#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-02 - shared strict version policy (JS).
// Pure functions only: no three, no filesystem, no network. Imported by both
// parse_threejs.mjs / validate_evidence.mjs (production) and the unit test.
//
// Rules mirror version_policy.py exactly:
//   - Base version MUST be an exact dotted triplet (d.d.d).
//   - Blender additionally allows ONE space + a release label (e.g. "4.5.10 LTS").
//     The label must start with a letter and contain only alphanumerics.
//   - Reject wrong triplet, extra numeric segment, glued label, empty/non-string.

export const REQUIRED_BLENDER = '4.5.10';
export const REQUIRED_THREE = '0.160.0';

const STRICT_RE = /^(\d+\.\d+\.\d+)$/;
const BLENDER_RE = /^(\d+\.\d+\.\d+)(?: [A-Za-z][A-Za-z0-9]*)?$/;

// No trim(): leading/trailing whitespace is treated as illegal format.
export function normalizeVersion(value, allowReleaseLabel = false) {
  if (typeof value !== 'string' || value === '') return null;
  const re = allowReleaseLabel ? BLENDER_RE : STRICT_RE;
  const m = value.match(re);
  return m ? m[1] : null;
}

export function versionMatches(actual, required, allowReleaseLabel = false) {
  return normalizeVersion(actual, allowReleaseLabel) === required;
}

export function blenderVersionMatches(actual) {
  return versionMatches(actual, REQUIRED_BLENDER, true);
}

export function threeVersionMatches(actual) {
  return versionMatches(actual, REQUIRED_THREE, false);
}
