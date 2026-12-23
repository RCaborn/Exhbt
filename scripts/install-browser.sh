#!/bin/bash
# bash scripts/install-browser.sh chromium|webkit: the tests' browser and what it needs, on GitHub's machines.
# It takes under a minute. Now and then the download stalls for good: on 23 Dec 2026 one held a job until the job's time ran out,
# before a single test. So a try is stopped after three minutes and begun again.
for try in 1 2 3; do
  timeout 180 npx playwright install --with-deps "$1" && exit 0
  echo "Try $try of 3 didn't finish."
  # The package manager it started may still hold its lock.
  sudo pkill -x apt-get || true
  sleep 5
done
exit 1
