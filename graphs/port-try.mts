import { readFileSync } from "node:fs";
import { choose, readAll, settle } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs"; import { recheck } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/graphs/recheck"; import { dirs, filesOf } from "/home/user/Exhbt/.claude/worktrees/graphs/e2e/graphs";
const A = JSON.parse(readFileSync("/tmp/claude-0/s/707838359436/scratchpad/night/graphs/haiku/answers/try-1.json","utf8"));
const H = await import("/tmp/claude-0/s/707838359436/scratchpad/night/graphs/show/make/inputs.ts");
const show=(d:string,g:any)=>{const o=recheck(g.recipe,g.data); console.log(d, g.recipe.form, o.ok ? `ok, unread ${o.unread.map(i=>{const f=g.recipe.facts.find((q:any)=>q.id===i)!;return `${i} ${f.kind} [${f.cols}] ${f.where} = ${f.text}`}).join("; ")||"none"}` : "REFUSED "+o.why, JSON.stringify(g.recipe.facts.find((f:any)=>!o.ok&&o.why.startsWith(f.id+" "))??""));};
for (const d of dirs()) { const g = choose(settle(await readAll(filesOf(d))), A[d.slice(0,2)]).graph; if(!g){console.log(d,"none");continue;} show(d,g); }
for (const [id,g] of Object.entries(H.graphs)) show("hand "+id, g);
