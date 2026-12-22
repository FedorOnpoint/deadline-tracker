#!/bin/sh
set -eu
umask 077

exec 9>/run/lock/deadline-tracker-deploy.lock
flock -w 600 9
docker run --rm \
  -v /etc/letsencrypt:/etc/letsencrypt \
  -v /var/lib/letsencrypt:/var/lib/letsencrypt \
  -v /var/log/letsencrypt:/var/log/letsencrypt \
  -v /var/lib/deadline-tracker/acme:/var/www/acme \
  certbot/certbot:v5.12.1 renew --non-interactive --no-random-sleep-on-renew "$@"

cd /opt/deadline-tracker
export IMAGE_TAG
IMAGE_TAG=$(cat current-release)
compose() {
  docker compose --env-file /etc/deadline-tracker/app.env -f compose.production.yaml "$@"
}
compose exec -T frontend nginx -t
compose exec -T frontend nginx -s reload
