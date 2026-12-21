const keys = [
  'TEMP', 'TMP', 'TMPDIR',
  'npm_config_cache', 'npm_config_logs_dir', 'npm_config_logs_max',
  'npm_config_fund', 'npm_config_audit', 'npm_config_update_notifier',
  'NO_UPDATE_NOTIFIER', 'npm_config_prefer_offline',
  'XDG_CACHE_HOME', 'PIP_CACHE_DIR', 'PYTHONDONTWRITEBYTECODE'
];
const out = {};
for (const k of keys) out[k] = process.env[k] === undefined ? null : process.env[k];
console.log(JSON.stringify({kind: 'stub-print-env', pid: process.pid, cwd: process.cwd(), env: out}));