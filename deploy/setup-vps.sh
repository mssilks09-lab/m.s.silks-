#!/usr/bin/env bash
# FIRST-TIME setup on a fresh Hostinger KVM 2 (Ubuntu 22.04/24.04), run as root.
#   bash setup-vps.sh yourdomain.com  "YourAdminPassword"
# Without a domain: bash setup-vps.sh _ "YourAdminPassword"   (site opens on http://SERVER-IP)
set -euo pipefail
DOMAIN="${1:-_}"; PASS="${2:?Give the admin password as 2nd argument}"
APP=/var/www/ms-silks; DATA=/var/lib/ms-silks
REPO=https://github.com/mssilks09-lab/m.s.silks-.git

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y curl git nginx ufw ca-certificates xz-utils
# Node 22 straight from nodejs.org (works on any Ubuntu version, including brand-new ones)
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  ARCH=$(uname -m | sed 's/x86_64/x64/; s/aarch64/arm64/')
  VER=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | grep -o "node-v22[0-9.]*-linux-$ARCH.tar.xz" | head -1)
  curl -fsSL "https://nodejs.org/dist/latest-v22.x/$VER" -o /tmp/node.tar.xz
  tar -xJf /tmp/node.tar.xz -C /usr/local --strip-components=1
  rm /tmp/node.tar.xz
fi
node -v
command -v pm2 >/dev/null || npm install -g pm2

# 1GB swap so npm/node never run out of memory
if ! swapon --show | grep -q .; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

[ -d "$APP/.git" ] || git clone "$REPO" "$APP"
mkdir -p "$DATA/uploads"
cd "$APP"
cat > .env <<ENV
NODE_ENV=production
PORT=3000
ADMIN_PASSWORD=$PASS
DATA_DIR=$DATA
ENV
chmod 600 .env
npm ci --omit=dev
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null

sed "s/DOMAIN/${DOMAIN}/g" deploy/nginx.conf > /etc/nginx/sites-available/ms-silks
[ "$DOMAIN" = "_" ] && sed -i 's/server_name _ www._;/server_name _;/; s/listen 80;/listen 80 default_server;/' /etc/nginx/sites-available/ms-silks
ln -sf /etc/nginx/sites-available/ms-silks /etc/nginx/sites-enabled/ms-silks
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

ufw allow OpenSSH; ufw allow 'Nginx Full'; ufw --force enable

if [ "$DOMAIN" != "_" ]; then
  apt-get install -y certbot python3-certbot-nginx
  certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect \
    || echo "HTTPS failed: check the domain's A record points to this server, then run: certbot --nginx -d $DOMAIN -d www.$DOMAIN"
fi
echo "DONE. Check: curl http://127.0.0.1:3000/health"
