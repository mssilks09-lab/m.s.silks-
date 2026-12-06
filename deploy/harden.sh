#!/usr/bin/env bash
# Server hardening. Safe to re-run:  bash /var/www/ms-silks/deploy/harden.sh   (as root)
#  - fail2ban: bans IPs that brute-force SSH or the admin login
#  - automatic security updates
#  - SSH: fewer password tries
#  - app runs as a limited user (not root), only listens on 127.0.0.1
set -euo pipefail
APP=/var/www/ms-silks; DATA=/var/lib/ms-silks; U=mssilks
export DEBIAN_FRONTEND=noninteractive
apt-get install -y fail2ban nftables unattended-upgrades sudo >/dev/null

# --- fail2ban ---
install -m 644 "$APP/deploy/fail2ban/ms-silks-login.conf" /etc/fail2ban/filter.d/ms-silks-login.conf
cat > /etc/fail2ban/jail.d/ms-silks.local <<'J'
[DEFAULT]
bantime  = 1h
findtime = 10m
maxretry = 5
backend  = auto
banaction = nftables
banaction_allports = nftables

[sshd]
enabled = true

[ms-silks-login]
enabled  = true
port     = http,https
filter   = ms-silks-login
logpath  = /var/log/nginx/access.log
maxretry = 6
bantime  = 1h
J
systemctl enable --now fail2ban >/dev/null 2>&1
systemctl restart fail2ban || echo "fail2ban did not start (check: journalctl -u fail2ban)" >&2

# --- automatic security updates ---
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'A'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
A

# --- SSH: keep password login (so you can't lock yourself out) but limit guessing ---
mkdir -p /etc/ssh/sshd_config.d
cat > /etc/ssh/sshd_config.d/99-ms-silks.conf <<'S'
MaxAuthTries 4
LoginGraceTime 30
X11Forwarding no
S
(sshd -t && (systemctl reload ssh 2>/dev/null || systemctl reload sshd 2>/dev/null)) || rm -f /etc/ssh/sshd_config.d/99-ms-silks.conf

# --- run the app as a limited user instead of root ---
id $U >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/$U --shell /usr/sbin/nologin $U
mkdir -p "$DATA/uploads" "$DATA/trash"
chown -R $U:$U "$DATA"
chown $U:$U "$APP/.env"; chmod 600 "$APP/.env"
chmod -R go-w "$APP" || true

as_app() { sudo -u $U -H bash -c "cd $APP && $*"; }
if ! as_app "pm2 jlist" 2>/dev/null | grep -q '"name":"ms-silks"'; then
  pm2 delete ms-silks >/dev/null 2>&1 || true
  pm2 save --force >/dev/null 2>&1 || true
  pm2 unstartup systemd >/dev/null 2>&1 || true
  as_app "pm2 start ecosystem.config.js"
  as_app "pm2 save" >/dev/null
  pm2 startup systemd -u $U --hp /home/$U >/dev/null 2>&1 || true
  sleep 4
  if ! curl -fsS http://127.0.0.1:3000/health >/dev/null; then
    echo "Limited user failed, switching back to root so the site stays up" >&2
    as_app "pm2 delete ms-silks" >/dev/null 2>&1 || true
    (cd $APP && pm2 start ecosystem.config.js && pm2 save && pm2 startup systemd -u root --hp /root >/dev/null 2>&1) || true
    exit 1
  fi
fi

ufw status | grep -q "Status: active" || { ufw allow OpenSSH; ufw allow 'Nginx Full'; ufw --force enable; }
echo "Hardening done."
fail2ban-client status | tail -2
