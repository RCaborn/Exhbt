import { readFileSync } from "node:fs";
const E = process.argv[2]!;
const { layout } = await import(`${E}/draw/index.ts`);
const { checked } = await import("/home/user/Exhbt/.claude/worktrees/graphsix/components/graphs/drawn.ts").catch(() => ({ checked: null }));
const k = JSON.parse(readFileSync("/home/user/Exhbt/.claude/worktrees/graphsix/e2e/fixtures/graphs/kept/12.json", "utf8"));
console.log(Object.keys(k), !!checked);
