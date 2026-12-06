#!/usr/bin/env bash
# Backup database + photos:  bash /var/www/ms-silks/deploy/backup.sh   (keeps last 14)
set -euo pipefail
D=/root/backups/$(date +%F); rm -rf "$D"; mkdir -p "$D"
cd /var/www/ms-silks
# consistent copy of the live database
node -e "const{DatabaseSync}=require('node:sqlite');new DatabaseSync('/var/lib/ms-silks/ms-silks.db').exec(\"VACUUM INTO '$D/ms-silks.db'\")"
cp -r /var/lib/ms-silks/uploads "$D/uploads"
tar czf "$D.tar.gz" -C /root/backups "$(basename "$D")" && rm -rf "$D"
ls -1t /root/backups/*.tar.gz | tail -n +15 | xargs -r rm
echo "Backup saved: $D.tar.gz"
