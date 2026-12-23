# Does the password given at sign-up still log in once the address is confirmed by the link we send?
set -uo pipefail
curl -s "$NEXT_PUBLIC_SUPABASE_URL/auth/v1/health" -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" | sed 's/^/DB| service: /'; echo
node zz-db/pw.mjs
