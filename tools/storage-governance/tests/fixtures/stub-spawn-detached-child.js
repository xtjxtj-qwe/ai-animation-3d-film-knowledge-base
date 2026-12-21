// Parent spawns a detached long-lived grandchild, writes its PID to pidFile,
// then exits normally. Used to verify the guard detects and terminates
// lingering descendant processes after the target process exits.
const {spawn} = require('child_process');
const fs = require('fs');
const path = require('path');
const pidFile = process.argv[2];
if (!pidFile) { console.error('missing pidFile'); process.exit(2); }
fs.mkdirSync(path.dirname(pidFile), {recursive: true});
const child = spawn(process.execPath, ['-e', 'console.log("detached-child-started"); setInterval(()=>{},1000);'], {
  detached: true,
  stdio: 'ignore',
  windowsHide: true
});
child.unref();
fs.writeFileSync(pidFile, String(child.pid));
console.log('spawned_detached_child ' + child.pid);
setTimeout(() => { console.log('detached_parent_exiting'); process.exit(0); }, 900);