# Builds the site before this branch and after it, and compares the raw pages of job links that aren't counted.
set -uo pipefail
unset NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY DB_URL
export EXHBT_PHASE2=1 EXHBT_TEST_BUILD=1 NEXT_TELEMETRY_DISABLED=1
R=$PWD; BASE=a47c9670
git fetch -q --depth 1 origin "$(cat zz-db/base)" || { echo "DB| no base commit"; exit 1; }
git worktree add -q /tmp/base FETCH_HEAD || exit 1
cp -r node_modules /tmp/base/node_modules
npx tsx zz-db/fixtures.ts || exit 1
for side in base here; do
  [ $side = base ] && cd /tmp/base || cd "$R"
  NEXT_DIST_DIR=.next-e2e npx next build --no-mangling > /tmp/$side.build 2>&1 || { tail -30 /tmp/$side.build; echo "DB| $side: no build"; exit 1; }
  NEXT_DIST_DIR=.next-e2e EXHBT_PV_PER_MINUTE=100000 npx next start -p 3100 > /tmp/$side.log 2>&1 &
  pid=$!
  for i in $(seq 1 60); do curl -s -o /dev/null http://localhost:3100/login && break; sleep 1; done
  node "$R/zz-db/fetch.mjs" $side || echo "DB| $side: the pages could not be read"
  kill $pid; pkill -f "next-server" ; sleep 2
done
node "$R/zz-db/compare.mjs"
