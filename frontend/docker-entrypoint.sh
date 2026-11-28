#!/bin/sh
# Fails fast on a missing API_BASE_URL instead of letting the app silently
# fall back to lib/config.ts's `http://127.0.0.1:8000/api/v1` default, which
# inside a container points at the container itself, not a real backend —
# every page would render its empty state and every login would fail.
set -e

if [ -z "$API_BASE_URL" ]; then
  echo "docker-entrypoint: API_BASE_URL is not set — this app has no data of its own and needs the Django API." >&2
  echo "docker-entrypoint: pass it at runtime, e.g. docker run -e API_BASE_URL=https://api.example.com/api/v1 ..." >&2
  exit 1
fi

exec "$@"
