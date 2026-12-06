#!/usr/bin/env bash
# UPDATE after pushing new code to GitHub. On the server:  bash /var/www/ms-silks/deploy/update.sh
set -euo pipefail
cd /var/www/ms-silks
git pull --ff-only
npm ci --omit=dev
pm2 reload ms-silks --update-env
sleep 2
curl -fsS http://127.0.0.1:3000/health && echo " <- site is up"
