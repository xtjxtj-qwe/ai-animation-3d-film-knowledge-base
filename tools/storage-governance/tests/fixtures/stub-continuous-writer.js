// FIX-05 controlled runtime-limit stub: rapidly appends chunks inside the active
// run directory until the signed limit is exceeded, keeps writing briefly, then
// stays alive until the guard terminates the process.
const fs = require('fs');
const path = require('path');
const runDir = process.argv[2];
const limit = Number(process.argv[3] || '0');
const holdMs = Number(process.argv[4] || '60000');
if (!runDir || !(limit > 0)) { console.error('missing runDir/limit'); process.exit(2); }
const target = path.join(runDir, 'payload-continuous-writer.bin');
const chunk = Buffer.alloc(1024 * 1024, 0x62);
let written = 0;
function sumTree(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    try { if (e.isDirectory()) total += sumTree(p); else total += fs.statSync(p).size; } catch (_) {}
  }
  return total;
}
let iterations = 0;
const timer = setInterval(() => {
  try {
    iterations++;
    fs.appendFileSync(target, chunk);
    written += chunk.length;
    const current = sumTree(runDir);
    console.log(JSON.stringify({kind:'stub-continuous-writer', iteration: iterations, appended_bytes: written, run_dir_bytes: current, approved_limit: limit}));
    if (current >= limit + 8 * 1024 * 1024 || iterations >= 120) {
      clearInterval(timer);
      console.log('continuous writer reached surplus and is holding alive');
    }
  } catch (e) {
    console.error(String(e));
  }
}, 60);
setTimeout(() => { clearInterval(timer); console.log('continuous writer hold expired'); process.exit(0); }, holdMs);