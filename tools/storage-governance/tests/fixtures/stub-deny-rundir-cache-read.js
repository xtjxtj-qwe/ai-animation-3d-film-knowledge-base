// FIX-05 controlled runtime-monitor failure stub: after a short delay, deny
// read access on a target directory (the run directory cache subdir) using
// icacls, then stay alive. The guard strict run-directory measurement must
// observe a read failure (MONITORING_ERROR fail-closed) and terminate the child.
// The test harness restores the ACL in a finally block.
const {spawnSync} = require('child_process');
const targetDir = process.argv[2];
const identity = process.argv[3];
const delayMs = Number(process.argv[4] || '500');
if (!targetDir || !identity) { console.error('missing targetDir/identity'); process.exit(2); }
setTimeout(() => {
  const denySpec = identity + ':(OI)(CI)(R)';
  const r = spawnSync('icacls.exe', [targetDir, '/deny', denySpec], {encoding: 'utf8', windowsHide: true});
  console.log(JSON.stringify({kind:'stub-deny-rundir-cache-read', targetDir, identity, denySpec, status: r.status, stdout: r.stdout, stderr: r.stderr}));
  if (r.status !== 0) { process.exit(3); }
}, delayMs);
setInterval(() => {}, 1000);