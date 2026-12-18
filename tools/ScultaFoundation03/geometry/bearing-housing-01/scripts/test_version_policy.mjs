#!/usr/bin/env node
// TASK-SCULTA-03-GEOMETRY-02-FIX-03 - JavaScript version-policy unit tests.
// Directly imports the PRODUCTION module version_policy.mjs (no copied logic).
// Pure unit test: no three, no GLB, no parse, no model tokens.
// Each case prints test ID / raw input / expected / actual / PASS|FAIL. Exit
// non-zero if any FAIL.
//
// FIX-03-C: original 16 cases retained; 14 new strict-boundary cases added,
// mirroring scripts/test_version_policy.py one-for-one (same semantics).

import { blenderVersionMatches, threeVersionMatches } from './version_policy.mjs';

const CASES = [
  // [id, tool, rawInput, expected] - FIX-02 original 16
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
  // FIX-03-C new boundary cases
  ['J17', 'blender', '4.5.10\n', false],
  ['J18', 'blender', '4.5.10\r\n', false],
  ['J19', 'blender', '4.5.10 LTS\n', false],
  ['J20', 'blender', '4.5.10 ', false],
  ['J21', 'blender', ' 4.5.10', false],
  ['J22', 'blender', '4.5.10\tLTS', false],
  ['J23', 'three', '0.160.0\n', false],
  ['J24', 'three', '0.160.0\r\n', false],
  ['J25', 'three', '0.160.0 ', false],
  ['J26', 'three', ' 0.160.0', false],
  ['J27', 'blender', '４.５.１０', false],   // fullwidth 4.5.10
  ['J28', 'blender', '٤.٥.١٠', false],     // Arabic-Indic 4.5.10
  ['J29', 'three', '０.１６０.０', false],   // fullwidth 0.160.0
  ['J30', 'three', '٠.١٦٠.٠', false],     // Arabic-Indic 0.160.0
];

const FUNCS = { blender: blenderVersionMatches, three: threeVersionMatches };
let failed = 0;
for (const [id, tool, input, expected] of CASES) {
  const actual = FUNCS[tool](input);
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${id} | ${tool.padEnd(7)} | input=${JSON.stringify(input).padEnd(26)} | expected=${String(expected).padEnd(5)} actual=${String(actual).padEnd(5)} | ${ok ? 'PASS' : 'FAIL'}`);
}
console.log(`SUMMARY total=${CASES.length} pass=${CASES.length - failed} fail=${failed}`);
process.exit(failed === 0 ? 0 : 1);
