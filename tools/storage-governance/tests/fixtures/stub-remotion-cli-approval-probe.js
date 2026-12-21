// Controlled stub for FIX-04 approval tests.
// It does NOT load Remotion, launch Chrome, download anything, or write caches.
// If FIX04_PROBE_MARKER is set, it writes a marker proving that the target child
// actually started. Negative approval tests require this marker to remain absent.
const fs = require('fs');
const argv = process.argv.slice(2);
const marker = process.env.FIX04_PROBE_MARKER || '';
let markerWritten = false;
if (marker) {
  fs.writeFileSync(marker, JSON.stringify({
    kind: 'stub-remotion-cli-approval-probe',
    pid: process.pid,
    argv,
    cwd: process.cwd(),
    written_at_utc: new Date().toISOString()
  }));
  markerWritten = true;
}
console.log(JSON.stringify({
  kind: 'stub-remotion-cli-approval-probe',
  argv,
  cwd: process.cwd(),
  marker_written: markerWritten
}));