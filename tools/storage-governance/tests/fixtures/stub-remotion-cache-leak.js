// Controlled stub: simulates Remotion writing forbidden cache directories.
// Used only in G-drive test fixtures to verify the runtime watchdog blocks
// node_modules/.remotion and node_modules/.cache growth.
const fs = require('fs');
const path = require('path');
const args = process.argv.slice(2);
// run-remotion invokes: node <cli> compositions <user args...> --enforced flags
const projectDir = args[0] === 'compositions' ? args[1] : args[0];
if (!projectDir || projectDir.startsWith('--')) {
  console.error('missing projectDir arg');
  process.exit(2);
}
const cacheDir = path.join(projectDir, 'node_modules', '.cache', 'webpack');
const remotionDir = path.join(projectDir, 'node_modules', '.remotion');
fs.mkdirSync(cacheDir, {recursive: true});
fs.mkdirSync(remotionDir, {recursive: true});
fs.writeFileSync(path.join(cacheDir, 'leak.txt'), 'simulated webpack cache leak\n');
fs.writeFileSync(path.join(remotionDir, 'leak.txt'), 'simulated remotion cache leak\n');
console.log('simulated cache leak written');
setTimeout(() => {
  console.log('stub should have been terminated before natural exit');
  process.exit(0);
}, 5000);