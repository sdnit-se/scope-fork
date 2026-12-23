#!/bin/sh
set -e

if [ "${DISABLE_DB_MIGRATIONS}" != "true" ]; then
    if [ "$(psql -tAc "SELECT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'core')" "$PG_DATABASE_URL")" = "f" ]; then
        echo "Database appears to be empty, running migrations."
        node dist/database/scripts/setup-db.js
        node dist/command/command run-instance-commands --include-slow
    else
        /app/upgrade-gate.sh
    fi
fi

exec "$@"
