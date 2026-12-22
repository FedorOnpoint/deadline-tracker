#!/bin/sh
set -eu
umask 077

if [ "$#" -ne 1 ] || ! printf '%s\n' "$1" | grep -Eq '^[0-9a-f]{40}$'; then
  echo 'Expected a full commit SHA' >&2
  exit 2
fi

exec 9>/run/lock/deadline-tracker-deploy.lock
flock -w 600 9
cd /opt/deadline-tracker
export IMAGE_TAG="$1"
export DOCKER_CONFIG
DOCKER_CONFIG=$(mktemp -d /run/deadline-registry.XXXXXX)
trap 'rm -rf "$DOCKER_CONFIG"' EXIT HUP INT TERM
docker login ghcr.io --username fedoronpoint --password-stdin

compose() {
  docker compose --env-file /etc/deadline-tracker/app.env -f compose.production.yaml "$@"
}

previous=''
if [ -f current-release ]; then
  previous=$(cat current-release)
  if ! printf '%s\n' "$previous" | grep -Eq '^[0-9a-f]{40}$'; then
    echo 'Invalid saved release' >&2
    exit 1
  fi
fi

compose pull postgres backend frontend
if compose up -d --wait --wait-timeout 180 &&
  curl --fail --silent --show-error --resolve 2.27.194.211:443:127.0.0.1 https://2.27.194.211/health &&
  curl --fail --silent --show-error --resolve 2.27.194.211:443:127.0.0.1 https://2.27.194.211/api/health; then
  if [ -n "$previous" ]; then
    printf '%s\n' "$previous" > previous-release
  fi
  printf '%s\n' "$IMAGE_TAG" > current-release.tmp
  mv current-release.tmp current-release
  echo "Deployed $IMAGE_TAG"
else
  compose ps
  if [ -n "$previous" ]; then
    export IMAGE_TAG="$previous"
    compose up -d --no-build --pull never --wait --wait-timeout 180
    echo "Restored $previous" >&2
  fi
  exit 1
fi
