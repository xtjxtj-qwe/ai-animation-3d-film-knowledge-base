#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-03 - shared strict version policy (JS).
// Pure functions only: no three, no filesystem, no network. Imported by both
// parse_threejs.mjs / validate_evidence.mjs (production) and the unit test.
//
// FIX-03-B: whole-input match is guaranteed explicitly. Even though JS '$'
// (without the m flag) does not match before a trailing newline, we do NOT
// rely on '$' semantics: every match must satisfy m[0] === value (the full
// input string), so any trailing/leading junk is rejected deterministically.
// Digits are ASCII-only [0-9], NOT '\d' with unicode assumptions.
//
// Rules mirror version_policy.py exactly:
//   - Base version MUST be an exact ASCII dotted triplet ([0-9].[0-9].[0-9]).
//   - Blender additionally allows ONE ASCII space + a release label
//     (e.g. "4.5.10 LTS"). Label starts with an ASCII letter and contains
//     only ASCII alphanumerics.
//   - Reject wrong triplet, extra numeric segment, glued label, any
//     trailing/leading whitespace (\n, \r\n, space, \t), Unicode digits,
//     empty/non-string.

export const REQUIRED_BLENDER = '4.5.10';
export const REQUIRED_THREE = '0.160.0';

// Unanchored bodies; full-input consumption is enforced by fullConsume().
// Kept the *_RE names for static check A22.
const STRICT_RE = /([0-9]+\.[0-9]+\.[0-9]+)/;
const BLENDER_RE = /([0-9]+\.[0-9]+\.[0-9]+)(?: [A-Za-z][A-Za-z0-9]*)?/;

// Require the regex match to span the ENTIRE input. This is the single source
// of truth for "whole string matched"; never rely on '^' / '$' alone.
function fullConsume(value, re) {
  const m = re.exec(value);
  return m && m.index === 0 && m[0] === value ? m : null;
}

// No trim(): leading/trailing whitespace is treated as illegal format.
export function normalizeVersion(value, allowReleaseLabel = false) {
  if (typeof value !== 'string' || value === '') return null;
  const re = allowReleaseLabel ? BLENDER_RE : STRICT_RE;
  const m = fullConsume(value, re);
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
