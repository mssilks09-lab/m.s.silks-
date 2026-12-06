module.exports = {
  apps: [{
    name: 'ms-silks',
    script: 'server.js',
    instances: 1,            // one process: sarees.json is a single file
    max_memory_restart: '400M',
    env: { NODE_ENV: 'production', PORT: 3000 },
  }],
};
