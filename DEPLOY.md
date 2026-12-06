# Deploy MS Silks on Hostinger KVM 2 (Ubuntu)

## 1. One-time setup (about 3 minutes)
In Hostinger hPanel: VPS -> your KVM 2 -> choose **Ubuntu 24.04 (plain OS)**. Open the **Browser terminal** (or `ssh root@SERVER-IP`) and run:

    curl -fsSL https://raw.githubusercontent.com/mssilks09-lab/m.s.silks-/main/deploy/setup-vps.sh -o setup.sh
    bash setup.sh yourdomain.com "YourStrongAdminPassword"

No domain yet? Use `_` instead: `bash setup.sh _ "YourStrongAdminPassword"` and open `http://SERVER-IP`.

Domain: in Hostinger DNS add **A record** `@` and `www` -> SERVER-IP *before* running (so HTTPS can be issued).

## 2. Move your current Vercel products onto the server (once)
    cd /var/www/ms-silks
    BLOB_READ_WRITE_TOKEN=<token from Vercel > Storage > Blob> node scripts/migrate-from-blob.js
    pm2 restart ms-silks     # imports them into the database

## 3. Updating later
Push to GitHub, then on the server:

    bash /var/www/ms-silks/deploy/update.sh

## Good to know
- Admin panel: `/admin`. Password is in `/var/www/ms-silks/.env` (`ADMIN_PASSWORD`); change it, then `pm2 restart ms-silks --update-env`.
- Database (SQLite file `ms-silks.db`) + photos live in `/var/lib/ms-silks` (outside git), so updates never erase them.
- Admin has Products, Inventory (stock +/-, low-stock alerts, CSV export) and History tabs. Each saree gets an auto SKU (MSS0001...).
- Backup: `bash /var/www/ms-silks/deploy/backup.sh` (add to cron if you like).
- Logs: `pm2 logs ms-silks`. Status: `pm2 status`. Auto-restarts on crash and on reboot.
- Firewall allows only SSH + web (80/443).
