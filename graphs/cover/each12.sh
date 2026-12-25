#!/bin/bash
# each12.sh: what every builder's engine of round twelve offers, and the joined one's, for the 60, the 35 and the 28
S=/tmp/claude-0/s/707838359436/scratchpad/night; C=$S/graphs/cover; T=/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx
cd $C/run; mkdir -p ../f12/each
one() { nice -n 5 $T ask8.mts ../../engine6$1 $S/fresh8/samples,$C/samples,$S/kinds2/samples ../f12/each/out-$2 > ../f12/each/$2.txt 2> ../f12/each/$2.err; echo "$2 $(grep -c ' ms, about' ../f12/each/$2.txt) projects"; }
export -f one; export S C T
printf '%s\n' "- joined" "a a" "b b" "c c" "d d" "e e" "p p" | xargs -P 3 -I{} bash -c 'set -- {}; x=$1; [ "$x" = "-" ] && x=""; one "$x" $2'
