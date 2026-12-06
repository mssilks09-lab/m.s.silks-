# Deploy MS Silks on Hostinger KVM 2 (Ubuntu)

## 1. One-time setup (about 3 minutes)
In Hostinger hPanel: VPS -> your KVM 2 -> choose **Ubuntu 24.04 (plain OS)**. Open the **Browser terminal** (or `ssh root@SERVER-IP`) and run:

    curl -fsSL https://raw.githubusercontent.com/mssilks09-lab/m.s.silks-/main/deploy/setup-vps.sh -o setup.sh
    bash setup.sh yourdomain.com "YourStrongAdminPassword"

No domain yet? Use `_` instead: `bash setup.sh _ "YourStrongAdminPassword"` and open `http://SERVER-IP`.

Domain: in Hostinger DNS add **A record** `@` and `www` -> SERVER-IP *before* running (so HTTPS can be issued).

## 2. Updating later
Push to GitHub, then on the server:

    bash /var/www/ms-silks/deploy/update.sh

## Good to know
- Admin panel: `/admin`. Password is in `/var/www/ms-silks/.env` (`ADMIN_PASSWORD`); change it, then `pm2 restart ms-silks --update-env`.
- Database (SQLite file `ms-silks.db`) + photos live in `/var/lib/ms-silks` (outside git), so updates never erase them.
- Admin has Products, Inventory (stock +/-, low-stock alerts, CSV export) and History tabs. Each saree gets an auto SKU (MSS0001...).
- Backup: `bash /var/www/ms-silks/deploy/backup.sh` (add to cron if you like).
- Logs: `pm2 logs ms-silks`. Status: `pm2 status`. Auto-restarts on crash and on reboot.
- Firewall allows only SSH + web (80/443).

## Security
- HTTPS only (HSTS), security headers + CSP, nginx rate limits, fail2ban (SSH + admin login), automatic security updates.
- App runs as limited user `mssilks` (not root) and listens on 127.0.0.1 only; firewall allows only SSH + web.
- Admin login token expires after 12 hours; uploads accept only real JPG/PNG/WEBP/GIF files.
- Check bans: `fail2ban-client status ms-silks-login`
