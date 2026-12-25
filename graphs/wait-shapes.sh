#!/bin/bash
# waits until the contract's shapes are committed and the seven folders stand
G=/tmp/claude-0/s/707838359436/scratchpad/night/graphs
for i in $(seq 1 340); do
  if git -C $G/engine5y log round8 --format=%s 2>/dev/null | grep -q '^The contract for round eight: shapes'; then
    n=$(ls -d $G/engine5z[a-g] 2>/dev/null | wc -l); [ "$n" = 7 ] && { echo "The shapes stand and the seven folders are made: $(date -u +%H:%M)"; exit 0; }
  fi
  sleep 20
done
echo "Not ready after two hours"; exit 1
