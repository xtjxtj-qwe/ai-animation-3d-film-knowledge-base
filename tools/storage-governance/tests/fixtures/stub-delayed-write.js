// Independent delayed writer used by the harness (not a descendant of the guard)
// to test that unrelated processes writing generic files into a shared root are
// recorded as unattributed observations, not project violations.
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const delayMs = Number(process.argv[3] || '800');
const content = process.argv[4] || 'unrelated external process generic data\n';
if (!target) { console.error('missing target'); process.exit(2); }
setTimeout(() => {
  try {
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, content);
    console.log('delayed write ' + target);
  } catch (e) { console.error(String(e)); }
}, delayMs);
setTimeout(() => process.exit(0), delayMs + 900);