#!/usr/bin/env bash
# Essaie la migration et les droits d'accès sur un Postgres temporaire.
# Avec DATABASE_URL, utilise ce serveur-là (base vide exigée) ; sinon en démarre un dans un dossier jetable.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
if [ -z "${DATABASE_URL:-}" ]; then
  bin="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"; tmp="$(mktemp -d)"; as=()
  if [ "$(id -u)" = 0 ]; then chown postgres "$tmp"; as=(runuser -u postgres --); fi
  trap '"${as[@]}" "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null; rm -rf "$tmp"' EXIT
  (cd "$tmp" && "${as[@]}" "$bin/initdb" -D "$tmp/d" -U postgres -A trust >/dev/null && "${as[@]}" "$bin/pg_ctl" -D "$tmp/d" -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" -w start >/dev/null)
  DATABASE_URL="postgresql://postgres@/postgres?host=$tmp"
fi
run() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -qtA "$@"; }
run -f "$here/stubs.sql"
for m in "$here"/../migrations/*.sql; do run -f "$m"; done
run -f "$here/rights.sql" | grep -E '^(✓|✗)' || true
test "$(run -c 'select bool_and(ok) and count(*) = 30 from public.t_result')" = t && echo 'Droits : tout est correct.'
