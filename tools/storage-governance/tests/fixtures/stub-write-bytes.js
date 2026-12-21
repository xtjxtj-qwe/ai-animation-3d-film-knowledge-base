// Controlled small-write stub for budget/guard tests. Writes deterministic bytes
// to a G-drive fixture path and optionally stays alive.
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const bytes = Number(process.argv[3] || '1024');
const holdMs = Number(process.argv[4] || '0');
if (!target) { console.error('missing target'); process.exit(2); }
fs.mkdirSync(path.dirname(target), {recursive: true});
fs.writeFileSync(target, Buffer.alloc(bytes, 'z'));
console.log('wrote_bytes ' + target + ' ' + bytes);
if (holdMs > 0) {
  setTimeout(() => { console.log('write stub finishing'); process.exit(0); }, holdMs);
} else {
  process.exit(0);
}