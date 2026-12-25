# Builds the site as the live one is built, starts it with live's settings on the throwaway database, and walks it.
set -uo pipefail
R=$PWD; O=/tmp/zz; mkdir -p $O; date -u +"DB| %H:%M:%S begin"
node zz-db/patch.mjs || exit 1
( env -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_ANON_KEY -u SUPABASE_SERVICE_ROLE_KEY -u DB_URL EXHBT_PUBLIC=1 npx next build > $O/build.log 2>&1; echo $? > $O/build.code ) &
B=$!
npx playwright install --with-deps chromium > $O/pw.log 2>&1 || tail -20 $O/pw.log
wait $B; [ "$(cat $O/build.code)" = 0 ] || { tail -60 $O/build.log; echo "DB| the build failed"; exit 1; }
date -u +"DB| %H:%M:%S built"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=exhbt.co.uk -addext "subjectAltName=DNS:exhbt.co.uk,DNS:*.exhbt.co.uk" -keyout $O/key.pem -out $O/cert.pem 2>/dev/null
export ZZ=$O
cat > zz-db/server.sh <<'S'
# server.sh [EXHBT_START]: stops the one there and starts it, as live is set
[ -f $ZZ/pid ] && kill $(cat $ZZ/pid) 2>/dev/null; sleep 1
env EXHBT_START=on EXHBT_THEMES=on EXHBT_FOLDER=on EXHBT_STORY=on EXHBT_TILES=on EXHBT_HOME=on NODE_ENV=production EXHBT_PUBLIC=1 EXHBT_PHASE2=1 EXHBT_TOOL_HOST=1 EXHBT_PORTFOLIO=page NEXT_PUBLIC_SITE_URL=https://app.exhbt.co.uk \
  EMAIL_FROM="Exhbt <hello@exhbt.co.uk>" STRIPE_PRICE_PREMIUM=price_1UlT4uC2xhMb0SNGd8uxfIWe STRIPE_PRICE_MAX=price_1UlT5GC2xhMb0SNGf6BGmGSp \
  EXHBT_COOKIE_SECRET=throwaway-secret-for-this-run-only-0123456789 RESEND_API_KEY=re_stand_in ANTHROPIC_API_KEYS=stand-in-never-sent \
  NODE_OPTIONS="--import $PWD/zz-db/outside.mjs" node node_modules/next/dist/bin/next start -p 3000 >> $ZZ/server.log 2>&1 &
echo $! > $ZZ/pid
for i in $(seq 1 60); do curl -s -o /dev/null -H "Host: app.exhbt.co.uk" http://127.0.0.1:3000/login && exit 0; sleep 1; done; echo "DB| the server didn't start"; tail -20 $ZZ/server.log; exit 1
S
node zz-db/proxy.mjs > $O/proxy.log 2>&1 &
code=0
for w in ${WALKS:-$(cat zz-db/walks)}; do
  echo "DB| ======== $w"; timeout -k 10 ${WALK_SECONDS:-1500} node zz-db/$w.mjs || { echo "DB| $w ended with $?"; code=1; }
done
echo "==== server.log"; cat $O/server.log | cut -c1-1500
echo "==== proxy.log"; tail -20 $O/proxy.log
exit 0
