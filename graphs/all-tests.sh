#!/bin/bash
# all-tests.sh <engine folder>: every engine test, three at a time; prints one line for each.
cd "$1" || exit 1
T=/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx
one() { local n; n=$(basename "$1" .mts); if timeout ${LIMIT:-280} "$T" "$1" > "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/out$TAG-$n.txt" 2>&1; then echo "ok   $n: $(tail -1 "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/out$TAG-$n.txt" | cut -c1-120)"; else echo "FAIL $n: $(grep -aE 'FAIL|MISS|Error|not ok' "/tmp/claude-0/s/707838359436/scratchpad/night/graphs/out$TAG-$n.txt" | head -6 | cut -c1-300)"; fi; }
export -f one; export T; export TAG=${PWD##*/engine5}
ls test/*.mts | xargs -P ${PAR:-3} -I{} bash -c 'one {}'
