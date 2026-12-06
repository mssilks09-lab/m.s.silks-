module.exports = {
  apps: [{
    name: 'ms-silks',
    script: 'server.js',
    exec_mode: 'cluster',    // 2 processes share port 3000 (KVM 2 has 2 vCPU); SQLite WAL handles both
    instances: 2,
    max_memory_restart: '600M',
    kill_timeout: 5000,
    env: { NODE_ENV: 'production', PORT: 3000 },
  }],
};
