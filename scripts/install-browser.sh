#!/bin/bash
# bash scripts/install-browser.sh chromium|webkit: the tests' browser and what it needs, on GitHub's machines.
# It takes under a minute. Now and then the download stalls for good: on 23 Dec 2026 one held a job until the job's time ran out,
# before a single test. So a try is stopped after three minutes and begun again, up to eight times. Each try keeps the packages
# the one before it fetched, so a slow mirror gets there as well: another job that day had 57 MB of 140 after two tries.
for try in 1 2 3 4 5 6 7 8; do
  timeout 180 npx playwright install --with-deps "$1" && exit 0
  echo "Try $try of 8 didn't finish."
  # The package manager it started may still hold its lock.
  sudo pkill -x apt-get || true
  sleep 5
  # Stopped while it unpacks, it refuses every later try until this has put it right: on 26 Dec 2026 a job failed all eight that way.
  sudo dpkg --configure -a || true
done
exit 1
