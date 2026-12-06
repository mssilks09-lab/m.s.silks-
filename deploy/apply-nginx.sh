#!/usr/bin/env bash
# (Re)writes the nginx config from deploy/nginx/*. Safe to re-run; rolls back if nginx rejects it.
#   bash deploy/apply-nginx.sh [domain]
set -euo pipefail
APP=/var/www/ms-silks
DOMAIN="${1:-$(cat /etc/ms-silks-domain 2>/dev/null || ls /etc/letsencrypt/live 2>/dev/null | grep -v README | head -1 || true)}"
DOMAIN="${DOMAIN:-_}"
echo "$DOMAIN" > /etc/ms-silks-domain
SITE=/etc/nginx/sites-available/ms-silks
BAK=$(mktemp -d); cp -a "$SITE" "$BAK/site" 2>/dev/null || true

mkdir -p /etc/nginx/snippets /var/www/html /var/cache/nginx/ms
chown -R www-data:www-data /var/cache/nginx 2>/dev/null || true
install -m 644 "$APP/deploy/nginx/http-context.conf" /etc/nginx/conf.d/ms-silks.conf
install -m 644 "$APP/deploy/nginx/app.conf"          /etc/nginx/snippets/ms-silks-app.conf
install -m 644 "$APP/deploy/nginx/proxy.conf"        /etc/nginx/snippets/ms-silks-proxy.conf
install -m 644 "$APP/deploy/nginx/security.conf"     /etc/nginx/snippets/ms-silks-sec.conf

# Let nginx handle many simultaneous visitors
NG=/etc/nginx/nginx.conf
sed -i 's/worker_connections [0-9]*;/worker_connections 4096;/' $NG
# hide nginx version (only if the distro config doesn't already)
grep -Eq '^[[:space:]]*server_tokens' $NG || sed -i '0,/^http {/s//http {\n    server_tokens off;/' $NG
grep -q worker_rlimit_nofile $NG || sed -i '1i worker_rlimit_nofile 16384;' $NG

CERT=/etc/letsencrypt/live/$DOMAIN/fullchain.pem
if [ "$DOMAIN" != "_" ] && [ -f "$CERT" ]; then
cat > $SITE <<CONF
server {
    listen 80; listen [::]:80;
    server_name $DOMAIN www.$DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 301 https://\$host\$request_uri; }
}
server {
    listen 443 ssl; listen [::]:443 ssl;
    http2 on;
    server_name $DOMAIN www.$DOMAIN;
    ssl_certificate /etc/letsencrypt/live/$DOMAIN/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMAIN/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;
    include snippets/ms-silks-app.conf;
}
CONF
else
NAMES="$DOMAIN www.$DOMAIN"; LISTEN="listen 80; listen [::]:80;"
[ "$DOMAIN" = "_" ] && NAMES="_" && LISTEN="listen 80 default_server; listen [::]:80 default_server;"
cat > $SITE <<CONF
server {
    $LISTEN
    server_name $NAMES;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    include snippets/ms-silks-app.conf;
}
CONF
fi
ln -sf $SITE /etc/nginx/sites-enabled/ms-silks
rm -f /etc/nginx/sites-enabled/default

if nginx -t 2>/dev/null; then
  systemctl reload nginx && echo "nginx updated ($DOMAIN)"
else
  nginx -t || true
  [ -f "$BAK/site" ] && cp "$BAK/site" $SITE
  echo "nginx config rejected, previous config restored" >&2; exit 1
fi
