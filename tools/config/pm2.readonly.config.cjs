// PM2: the read-only Workbench (workbench.readonly.json: the site preset, port 3092, only the
// projects inside its accessRoot), kept running and restarted on failure.
//
//   pm2 start config/pm2.readonly.config.cjs      (from tools/)
//   pm2 logs mde-workbench-readonly
//   pm2 stop mde-workbench-readonly
//   pm2 save && pm2 startup                        (to start it again after a reboot)
//
// It runs the built Workbench (bin/mde.mjs -> dist/): run `npm run build` first, and
// `pm2 restart mde-workbench-readonly` after each build. On the Ubuntu server,
// scripts/server-update.sh does both from cron whenever origin/main has new commits.
//
// MDE_READONLY_PROJECT: the folder it opens on (default: the workspace that holds mde/, the same as
// the config's accessRoot); readers switch projects with the picker.
const path = require("node:path");

const tools = path.resolve(__dirname, "..");
const project = process.env.MDE_READONLY_PROJECT || path.resolve(tools, "..", "..");

module.exports = {
  apps: [
    {
      name: "mde-workbench-readonly",
      script: path.join(tools, "bin", "mde.mjs"),
      args: ["workbench", project, "--config", path.join(__dirname, "workbench.ubuntu.json")],
      cwd: tools,
      interpreter: "node",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 3000,
      watch: false,
      time: true,
      env: { NODE_ENV: "production" },
    },
  ],
};
