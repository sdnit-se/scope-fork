#!/bin/sh
export PG_DATABASE_URL=postgres://postgres:postgres@$PG_DATABASE_HOST:$PG_DATABASE_PORT/default
node dist/database/scripts/setup-db.js && node dist/command/command run-instance-commands --include-slow
node dist/main
