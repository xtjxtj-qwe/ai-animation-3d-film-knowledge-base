#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-02 - JavaScript version-policy unit tests.
// Directly imports the PRODUCTION module version_policy.mjs (no copied logic).
// Pure unit test: no three, no GLB, no parse, no model tokens.
// Each case prints expected / actual / PASS|FAIL. Exit non-zero if any FAIL.

import { blenderVersionMatches, threeVersionMatches } from './version_policy.mjs';

const CASES = [
  // [id, tool, rawInput, expected]
  ['J1', 'blender', '4.5.10', true],
  ['J2', 'blender', '4.5.10 LTS', true],
  ['J3', 'blender', '4.5.11', false],
  ['J4', 'blender', '4.6.0', false],
  ['J5', 'blender', '4.5.10.1', false],
  ['J6', 'blender', '4.5.10unexpected', false],
  ['J7', 'blender', '', false],
  ['J8', 'blender', null, false],
  ['J9', 'blender', 4510, false],
  ['J10', 'three', '0.160.0', true],
  ['J11', 'three', '0.161.0', false],
  ['J12', 'three', '0.160.0.1', false],
  ['J13', 'three', '0.160.0unexpected', false],
  ['J14', 'three', '', false],
  ['J15', 'three', null, false],
  ['J16', 'three', 1600, false],
];

const FUNCS = { blender: blenderVersionMatches, three: threeVersionMatches };
let failed = 0;
for (const [id, tool, input, expected] of CASES) {
  const actual = FUNCS[tool](input);
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${id} | ${tool.padEnd(7)} | input=${JSON.stringify(input).padEnd(20)} | expected=${String(expected).padEnd(5)} actual=${String(actual).padEnd(5)} | ${ok ? 'PASS' : 'FAIL'}`);
}
console.log(`SUMMARY total=${CASES.length} pass=${CASES.length - failed} fail=${failed}`);
process.exit(failed === 0 ? 0 : 1);
