// Controlled stub used to verify that run-remotion.ps1 injects fixed flags.
// It does NOT load Remotion, launch Chrome, download anything, or write caches.
const argv = process.argv.slice(2);
console.log(JSON.stringify({
  kind: 'stub-remotion-cli',
  argv,
  cwd: process.cwd(),
  env: {
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
    npm_config_cache: process.env.npm_config_cache,
    npm_config_logs_dir: process.env.npm_config_logs_dir,
    XDG_CACHE_HOME: process.env.XDG_CACHE_HOME,
    NO_UPDATE_NOTIFIER: process.env.NO_UPDATE_NOTIFIER
  }
}));