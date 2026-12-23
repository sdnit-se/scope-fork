#!/bin/sh
# Twenty 2.51's upgrade step deletes the app connections of a database older than 2.51.
set -eu

if [ "$(psql "$PG_DATABASE_URL" -XtAq -v ON_ERROR_STOP=1 -c "SELECT to_regclass('core.\"upgradeMigration\"') IS NULL")" = t ]; then
  echo 'Empty database: the server bootstraps it'
  exit 0
fi

state=$(psql "$PG_DATABASE_URL" -XtAq -v ON_ERROR_STOP=1 -f /app/upgrade-state.sql)
if [ "$state" = unsupported ]; then
  echo 'Unsupported upgrade starting state; stopping. Investigate before any migration.'
  exit 1
fi
echo "upgrade-state.sql says $state; the server runs any upgrade itself"
