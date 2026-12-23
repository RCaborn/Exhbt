set -euo pipefail
psql "$DB_URL" -Atc "select version()" | cut -c1-60 | sed 's/^/DB| /'
psql "$DB_URL" -Atc "select count(*) from information_schema.tables where table_schema='public'" | sed 's/^/DB| tables: /'
npx tsx --conditions=react-server --tsconfig tsconfig.json zz-db/smoke.mts
