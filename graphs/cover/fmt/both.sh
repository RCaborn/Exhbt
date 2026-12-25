# both.sh <label>: what is offered from the PDFs and the Word files, against the typed reports
cd /tmp/claude-0/s/707838359436/scratchpad/night/graphs/cover/fmt; T=/home/user/Exhbt/.claude/worktrees/rel-e/node_modules/.bin/tsx
nice -n 6 $T ../run/ask8.mts ../../engine6p $PWD/pdfs $PWD/out-p-$1 > p-$1.txt 2>p-$1.err & nice -n 6 $T ../run/ask8.mts ../../engine6p $PWD/word $PWD/out-w-$1 > w-$1.txt 2>w-$1.err & wait
python3 -I cmp.py md p-$1 w-$1; cat p-$1.err w-$1.err | head
