#!/bin/bash
# tc.sh: formats engine12 and checks both types
G=/tmp/claude-0/s/707838359436/scratchpad/night/graphs; bash $G/fmt/fmt.sh $G/engine12; cd /home/user/Exhbt/.claude/worktrees/rel-e
for c in engine12 engine12t; do nice -n 10 node_modules/.bin/tsc --noEmit -p $G/tsconfig.$c.json | cut -c1-260 | head -${1:-20}; echo "types $c done"; done
