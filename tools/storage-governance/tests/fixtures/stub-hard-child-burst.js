// Parent spawns a child that quickly writes a large burst file inside the fixture
// project and both stay alive; used to verify hard-limit termination kills the
// whole process tree and records descendant termination evidence.
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const pidFile = process.argv[3];
const bytes = Number(process.argv[4] || '150000');
if (!target || !pidFile) { console.error('missing target/pidFile'); process.exit(2); }
fs.mkdirSync(path.dirname(pidFile), {recursive: true});
const childCode = `
const fs = require('fs');
const path = require('path');
const target = ${JSON.stringify(target)};
setTimeout(() => {
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, Buffer.alloc(${bytes}, 'h'));
  console.log('hard_child_burst_written ' + ${bytes});
}, 150);
setInterval(() => {}, 1000);
`;
const child = spawn(process.execPath, ['-e', childCode], {stdio: 'inherit', windowsHide: true});
fs.writeFileSync(pidFile, String(child.pid));
console.log('hard_parent_spawned ' + child.pid);
setInterval(() => {}, 1000);