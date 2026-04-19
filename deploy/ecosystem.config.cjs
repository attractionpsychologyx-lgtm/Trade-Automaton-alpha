// PM2 process file for ALPHARAPID API server.
// Start with: pm2 start deploy/ecosystem.config.cjs
// Reload    : pm2 reload alpharapid-api --update-env
// Logs      : pm2 logs alpharapid-api

const path = require("path");

module.exports = {
  apps: [
    {
      name: "alpharapid-api",
      cwd: path.resolve(__dirname, "../artifacts/api-server"),
      script: "./dist/index.mjs",
      node_args: "--enable-source-maps",
      instances: 1,                  // bump to "max" once you move to a multi-core plan
      exec_mode: "fork",             // change to "cluster" if instances > 1
      autorestart: true,
      watch: false,
      max_memory_restart: "600M",
      kill_timeout: 5000,
      listen_timeout: 8000,
      env: {
        NODE_ENV: "production",
        PORT: "8080",
      },
      // Load the project root .env automatically
      env_file: path.resolve(__dirname, "../.env"),
      out_file: "/var/log/alpharapid/api.out.log",
      error_file: "/var/log/alpharapid/api.err.log",
      merge_logs: true,
      time: true,
    },
  ],
};
