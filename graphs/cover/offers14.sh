#!/bin/bash
# offers14.sh <engine folder> <out file>: what every known project is offered (never fresh7, unseen or kinds3)
N=/tmp/claude-0/s/707838359436/scratchpad/night; T=/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx
cd $N/graphs/cover/run; : > "$2"
for f in $N/fresh/samples $N/fresh2/samples $N/fresh3/samples $N/fresh4/samples $N/fresh5/samples $N/fresh6/samples $N/fresh8/samples $N/kinds2/samples ../../cover/samples ../../samples; do
  [ -d "$f" ] || { echo "no $f"; continue; }
  echo "#### $f" >> "$2"; nice -n 8 $T seeoffers.mts ../../$1 "$f" >> "$2" 2>> "$2.err"
done
echo "done $1 $(wc -l < "$2")"
