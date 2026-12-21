// Controlled stub: writes one file to a path and waits so the guard can
// observe and terminate the process. Used only with G-drive simulated roots.
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const waitMs = Number(process.argv[3] || '4000');
if (!target) {
  console.error('missing target arg');
  process.exit(2);
}
fs.mkdirSync(path.dirname(target), {recursive: true});
fs.writeFileSync(target, 'simulated external write\n');
console.log('wrote ' + target);
setTimeout(() => {
  console.log('stub finished naturally');
  process.exit(0);
}, waitMs);