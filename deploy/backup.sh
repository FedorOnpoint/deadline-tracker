#!/bin/sh
set -eu
umask 077

cd /opt/deadline-tracker
export IMAGE_TAG
IMAGE_TAG=$(cat current-release)
mkdir -p /var/backups/deadline-tracker
backup="/var/backups/deadline-tracker/$(date -u +%Y%m%dT%H%M%SZ).dump"
trap 'rm -f "$backup.tmp"' EXIT HUP INT TERM
docker compose --env-file /etc/deadline-tracker/app.env -f compose.production.yaml \
  exec -T postgres pg_dump -U deadlines -d deadlines -Fc > "$backup.tmp"
mv "$backup.tmp" "$backup"
find /var/backups/deadline-tracker -name '*.dump' -type f -mtime +14 -delete
