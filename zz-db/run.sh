# Page counts on a real database: the route itself, the rows it writes and the reads the board makes.
set -uo pipefail
psql "$DB_URL" -Atc "select version()" | cut -c1-60 | sed 's/^/DB| /'
npx playwright test -c zz-db/pw.config.ts 2>&1 | tee /tmp/zz.log | sed 's/^/| /'
code=${PIPESTATUS[0]}
grep -E '^ +[0-9]+ (passed|failed|skipped)|✓|✘' /tmp/zz.log | sed 's/^ */DB| /'
grep -oE 'SAY .*' /tmp/zz.log | sed 's/^SAY /DB| /'
exit "$code"
