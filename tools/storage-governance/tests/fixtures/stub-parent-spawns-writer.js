// Parent spawns a child process that writes to a supplied path and stays alive.
// Used to test descendant-process external writes and process-tree termination.
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const target = process.argv[2];
const pidFile = process.argv[3];
if (!target || !pidFile) { console.error('missing target/pidFile'); process.exit(2); }
fs.mkdirSync(path.dirname(pidFile), {recursive: true});
const childCode = `
const fs = require('fs');
const path = require('path');
const target = ${JSON.stringify(target)};
setTimeout(() => {
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, 'child process external write\\n');
  console.log('child_process_wrote ' + target);
}, 350);
setInterval(() => {}, 1000);
`;
const child = spawn(process.execPath, ['-e', childCode], {stdio: 'inherit', windowsHide: true});
fs.writeFileSync(pidFile, String(child.pid));
console.log('parent_spawned_writer ' + child.pid);
setInterval(() => {}, 1000);