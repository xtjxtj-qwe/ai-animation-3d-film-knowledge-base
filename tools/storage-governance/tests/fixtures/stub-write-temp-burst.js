// Controlled stub for runtime warning/peak monitoring tests.
// Writes a temporary burst file inside the fixture project, waits, deletes it.
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const waitMs = Number(process.argv[3] || '4000');
const deleteAtMs = Number(process.argv[4] || '3000');
const burstBytes = Number(process.argv[5] || '5000');
if (!target) {
  console.error('missing target arg');
  process.exit(2);
}
fs.mkdirSync(path.dirname(target), {recursive: true});
fs.writeFileSync(target, Buffer.alloc(burstBytes, 'x'));
console.log('burst written ' + target);
setTimeout(() => {
  try { fs.unlinkSync(target); console.log('burst deleted'); } catch (e) { console.error(String(e)); }
}, deleteAtMs);
setTimeout(() => {
  console.log('burst stub finished');
  process.exit(0);
}, waitMs);