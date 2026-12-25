#!/usr/bin/env bash
set -euo pipefail

# Usage: ./init-letsencrypt.sh yourdomain.com admin@yourdomain.com
DOMAIN="${1:-}"
EMAIL="${2:-}"

if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Usage: $0 <domain> <email>"
  exit 1
fi

echo "Starting nginx for ACME challenge..."
docker compose up -d nginx

echo "Requesting Let's Encrypt certificate for $DOMAIN..."
docker compose run --rm --entrypoint "\
  certbot certonly --webroot -w /var/www/certbot \
  --email $EMAIL \
  -d $DOMAIN \
  --rsa-key-size 4096 \
  --agree-tos \
  --no-eff-email \
  --force-renewal" certbot

echo "Generating HTTPS nginx config for $DOMAIN..."
sed "s/YOUR_DOMAIN/$DOMAIN/g" nginx/ssl.conf.example > nginx/conf.d/default.conf

echo "Reloading nginx..."
docker compose exec nginx nginx -s reload
echo "SSL setup complete for https://$DOMAIN"
