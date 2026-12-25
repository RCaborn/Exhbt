#!/usr/bin/env bash
# Runs specs that open no page: no server, no queue, seconds instead of an hour's wait.
# Usage: bash pure.sh <worktree name> e2e/<file>.spec.ts[:line] ...
# A spec that uses `page` or `request` fails at once here (there's no server). Send it to the queue instead: s2/run.sh.
set -u
name="$1"; shift
W=/home/user/Exhbt/.claude/worktrees/$name
[ -d "$W" ] || { echo "no such worktree: $name"; exit 2; }
dir=/tmp/claude-0/s/707838359436/scratchpad/night/pure/f2; mkdir -p "$dir"
cat > "$dir/pure.config.ts" <<CFG
import base from "$W/playwright.config";
export default { ...base, testDir: "$W/e2e", outputDir: "$dir/results", webServer: undefined, workers: 1, retries: 0, reporter: "list", projects: (base.projects ?? []).filter((p) => p.name === "desktop") };
CFG
cd "$W" || exit 2
E2E_PORT=1 timeout 540 npx playwright test -c "$dir/pure.config.ts" "$@" 2>&1 | tee "$dir/last.log"
exit "${PIPESTATUS[0]}"
