#!/usr/bin/env bash
# Backup sarees + photos:  bash /var/www/ms-silks/deploy/backup.sh   (keeps last 7)
set -euo pipefail
mkdir -p /root/backups
tar czf "/root/backups/ms-silks-$(date +%F).tar.gz" -C /var/lib ms-silks
ls -1t /root/backups/ms-silks-*.tar.gz | tail -n +8 | xargs -r rm
echo "Backup saved in /root/backups"
