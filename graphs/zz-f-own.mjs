import fs from 'fs'; const o=JSON.parse(fs.readFileSync('/home/user/Exhbt/.claude/worktrees/graphsix/e2e/fixtures/graphs/own.json','utf8'));
console.log(Array.isArray(o)?o.length:Object.keys(o));
for(const [k,v] of Object.entries(o)){const r=v.recipe||v;console.log(k,Object.keys(v).join(),r.form,r.title, 'rows' ,v.data?.rows??r.data?.in?.rows, (v.data??r.data?.in)?.cols?.map(c=>c.name+':'+c.type+(c.levels?'/'+c.levels.length:'')+(c.say?'s':'')+(c.at?'@':'')).join(' '),JSON.stringify(r.set??{}).slice(0,300))}
