#!/bin/bash
# each13.sh: what every builder's engine of round thirteen offers, the engine before, and the joined one, for the 60, the 35 and the 28
S=/tmp/claude-0/s/707838359436/scratchpad/night; C=$S/graphs/cover; T=/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx
cd $C/run; mkdir -p ../f13/each
one() { nice -n 5 $T ask8.mts ../../$1 $S/fresh8/samples,$C/samples,$S/kinds2/samples ../f13/each/out-$2 > ../f13/each/$2.txt 2> ../f13/each/$2.err; echo "$2 $(grep -c ' ms, about' ../f13/each/$2.txt) projects"; }
export -f one; export S C T
printf '%s\n' "${@:-engine8j joined}" | xargs -P 3 -I{} bash -c 'set -- {}; one $1 $2'
