#!/bin/sh
set -eu

case "${SSH_ORIGINAL_COMMAND:-}" in
  'deploy '*) release=${SSH_ORIGINAL_COMMAND#deploy } ;;
  *) echo 'Only deployment is permitted' >&2; exit 2 ;;
esac
if ! printf '%s\n' "$release" | grep -Eq '^[0-9a-f]{40}$'; then
  echo 'Invalid release' >&2
  exit 2
fi
exec sudo -n /usr/local/sbin/deadline-tracker-deploy "$release"
