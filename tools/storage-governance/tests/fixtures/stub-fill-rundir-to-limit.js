// FIX-05 controlled runtime-limit stub: writes a payload file inside the active
// run directory so total measured run-directory bytes reach the signed limit
// exactly at write completion, then stays alive so the guard must terminate it.
const fs = require('fs');
const path = require('path');
const runDir = process.argv[2];
const limit = Number(process.argv[3] || '0');
const holdMs = Number(process.argv[4] || '60000');
if (!runDir || !(limit > 0)) { console.error('missing runDir/limit'); process.exit(2); }
function sumTree(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    try {
      if (e.isDirectory()) total += sumTree(p);
      else total += fs.statSync(p).size;
    } catch (_) {}
  }
  return total;
}
const current = sumTree(runDir);
const remaining = Math.max(0, limit - current);
const target = path.join(runDir, 'payload-fill-to-limit.bin');
if (remaining > 0) fs.writeFileSync(target, Buffer.alloc(remaining, 0x61));
console.log(JSON.stringify({kind:'stub-fill-rundir-to-limit', runDir, current_bytes_before: current, remaining_written: remaining, limit_target: limit, written_at_utc: new Date().toISOString()}));
setTimeout(() => { console.log('fill stub hold expired'); process.exit(0); }, holdMs);