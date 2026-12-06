#!/usr/bin/env bash
# UPDATE after pushing new code to GitHub. On the server:  bash /var/www/ms-silks/deploy/update.sh
set -euo pipefail
cd /var/www/ms-silks
git pull --ff-only
npm ci --omit=dev
bash deploy/apply-nginx.sh
if pm2 jlist | grep -q '"exec_mode":"cluster_mode"'; then
  pm2 startOrReload ecosystem.config.js --update-env      # zero-downtime
else
  pm2 delete ms-silks >/dev/null 2>&1 || true             # one-time switch to cluster mode
  pm2 start ecosystem.config.js
fi
pm2 save >/dev/null
sleep 3
curl -fsS http://127.0.0.1:3000/health && echo " <- site is up"
pm2 status
