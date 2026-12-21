// Simulates a monitoring error on a strict watched root: after baseline, deletes
// the directory (mode=delete) or replaces it with a regular file (mode=replacefile)
// causing root-unavailable or scan/permission error during runtime monitoring.
const fs = require('fs');
const target = process.argv[2];
const mode = process.argv[3] || 'delete';
if (!target) { console.error('missing target'); process.exit(2); }
setTimeout(() => {
  try {
    fs.rmSync(target, {recursive: true, force: true});
    if (mode === 'replacefile') {
      fs.writeFileSync(target, 'watch root replaced by file');
    }
    console.log('watch_root_broken ' + mode + ' ' + target);
  } catch (e) {
    console.error(String(e));
    process.exit(2);
  }
}, 300);
setInterval(() => {}, 1000);