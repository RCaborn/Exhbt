# The mark on a stored arrangement, and what a save leaves alone, on a real database. No page is opened and no site is built.
set -uo pipefail
psql "$DB_URL" -Atc "select version()" | cut -c1-60 | sed 's/^/DB| /'
npx playwright test -c zz-db/pw.config.ts 2>&1 | tee /tmp/zz.log | sed 's/^/| /'
code=${PIPESTATUS[0]}
grep -E '^ +[0-9]+ (passed|failed|skipped)|✓|✘' /tmp/zz.log | sed 's/^ */DB| /'
grep -oE 'SAY .*' /tmp/zz.log | sed 's/^SAY /DB| /'
exit "$code"
