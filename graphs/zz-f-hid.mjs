import fs from 'fs'; const L=fs.readFileSync('/tmp/claude-0/s/707838359436/scratchpad/night/graphs/zz-f-all.jsonl','utf8').trim().split('\n').flatMap(l=>{try{return [JSON.parse(l)]}catch{return []}});
const S={};for(const g of L){const n=g.recipe.names;const hid=g.data.cols.filter(c=>!n[c.name]?.trim()).map(c=>c.name).join();(S[g.recipe.form]??={}); S[g.recipe.form][hid]=(S[g.recipe.form][hid]??0)+1}console.log(S);
const p=L.find(g=>g.recipe.form==='places'&&g.data.cols.some(c=>c.name==='short'));if(p)console.log(p.data.cols.find(c=>c.name==='short').levels.slice(0,40).join('|'))
