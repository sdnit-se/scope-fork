#!/bin/sh
set -e

if [ "${DISABLE_DB_MIGRATIONS}" != "true" ] && [ "$(psql -tAc "SELECT EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'core')" ${PG_DATABASE_URL})" = "f" ]; then
    echo "Database appears to be empty, running migrations."
    yarn database:init:prod
fi

exec "$@"
