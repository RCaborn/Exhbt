cd /tmp/claude-0/s/707838359436/scratchpad/night/graphs/engine6s
one() { n=$(basename "$1" .mts); o=/tmp/claude-0/s/707838359436/scratchpad/night/graphs/outs-$n.txt; if timeout 280 /home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx "$1" > "$o" 2>&1; then echo "ok $n: $(tail -1 "$o" | cut -c1-120)"; else echo "FAIL $n: $(grep -aE 'FAIL|Error|not ok' "$o" | head -6 | cut -c1-300)"; fi; }
export -f one
grep -lE "recount|still-chance|cant\"|forms/names|editedAgain|columnName|namedFacts" test/*.mts | xargs -P 3 -I{} bash -c 'one {}' > ../s-some.txt; echo finished >> ../s-some.txt
