# The same calls on both halves of lib/store.ts, compared.
set -uo pipefail
timeout -k 10 1200 npx tsx --conditions=react-server --tsconfig tsconfig.json zz-db/parity.mts; code=$?
echo "DB| ended with $code"
exit 0
