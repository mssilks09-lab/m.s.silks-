#!/usr/bin/env bash
# UPDATE after pushing new code to GitHub. On the server:  bash /var/www/ms-silks/deploy/update.sh
set -euo pipefail
cd /var/www/ms-silks
git pull --ff-only
npm ci --omit=dev
bash deploy/apply-nginx.sh
# the app runs as the limited user 'mssilks' once harden.sh has been run
if id mssilks >/dev/null 2>&1 && sudo -u mssilks -H pm2 jlist 2>/dev/null | grep -q '"name":"ms-silks"'; then
  PM2="sudo -u mssilks -H pm2"
else
  PM2="pm2"
fi
if $PM2 jlist | grep -q '"exec_mode":"cluster_mode"'; then
  $PM2 startOrReload ecosystem.config.js --update-env      # zero-downtime
else
  $PM2 delete ms-silks >/dev/null 2>&1 || true             # one-time switch to cluster mode
  $PM2 start ecosystem.config.js
fi
$PM2 save >/dev/null
# daily backup at 3am (database + photos), keeps 14 days
echo '0 3 * * * root bash /var/www/ms-silks/deploy/backup.sh >> /var/log/ms-silks-backup.log 2>&1' > /etc/cron.d/ms-silks-backup
sleep 3
curl -fsS http://127.0.0.1:3000/health && echo " <- site is up"
$PM2 status
bash deploy/harden.sh   # idempotent: fail2ban, auto-updates, limited user
