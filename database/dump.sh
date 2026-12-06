#!/usr/bin/env bash
# Regenerates schema.sql, seed.sql and medicare_dump.sql from the running medicare-db container.
set -euo pipefail
cd "$(dirname "$0")"

CONTAINER=${CONTAINER:-medicare-db}
PGDUMP="docker exec $CONTAINER pg_dump -U postgres -d medicare --no-owner --no-privileges"

# newer pg_dump adds \restrict lines with a random key; older psql clients reject them
strip_restrict() { grep -v -E '^\\(un)?restrict '; }

$PGDUMP --schema-only -T _prisma_migrations | strip_restrict | sed -e '/^--/d' -e '/^SET /d' -e '/^SELECT pg_catalog/d' | cat -s > schema.sql
$PGDUMP --data-only --inserts -T _prisma_migrations | strip_restrict | sed -e '/^--/d' -e '/^SET /d' | cat -s > seed.sql
$PGDUMP | strip_restrict > medicare_dump.sql

echo "written: schema.sql seed.sql medicare_dump.sql"
