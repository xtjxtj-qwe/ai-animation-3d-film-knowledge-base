// FIX-05 controlled runtime-limit stub: parent spawns a child process that
// writes chunks into the active run directory until over the signed limit.
// Both parent and child stay alive; pidFile records the child PID for post-run
// verification that the guard terminated the whole process tree.
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const runDir = process.argv[2];
const limit = Number(process.argv[3] || '0');
const pidFile = process.argv[4];
if (!runDir || !(limit > 0) || !pidFile) { console.error('missing runDir/limit/pidFile'); process.exit(2); }
const childCode = `
const fs = require('fs');
const path = require('path');
const runDir = ${JSON.stringify(runDir)};
const limit = ${JSON.stringify(limit)};
const target = path.join(runDir, 'payload-descendant-writer.bin');
const chunk = Buffer.alloc(1024 * 1024, 0x63);
function sumTree(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    try { if (e.isDirectory()) total += sumTree(p); else total += fs.statSync(p).size; } catch (_) {}
  }
  return total;
}
let written = 0;
const t = setInterval(() => {
  try {
    fs.appendFileSync(target, chunk);
    written += chunk.length;
    const cur = sumTree(runDir);
    console.log('descendant_writer ' + written + ' run_dir=' + cur + ' limit=' + limit);
    if (cur >= limit + 6 * 1024 * 1024) clearInterval(t);
  } catch (e) { console.error(String(e)); }
}, 60);
setInterval(() => {}, 1000);
`;
const child = spawn(process.execPath, ['-e', childCode], {stdio: 'inherit', windowsHide: true});
fs.writeFileSync(pidFile, String(child.pid));
console.log('parent_spawned_runwriter ' + child.pid);
setInterval(() => {}, 1000);