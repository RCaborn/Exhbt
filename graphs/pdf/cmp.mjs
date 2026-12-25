import {readFileSync} from 'fs';const r=JSON.parse(readFileSync('log/first-review.json'))
for(const k of process.argv.slice(2)){const a=JSON.parse(readFileSync(`log/wild-${k}-first.json`)),b=JSON.parse(readFileSync(`log/wild-${k}.json`));const id=q=>q.file+q.page+q.box.map(v=>Math.round(v/3)).join();const m=new Map(b.map((q,i)=>[id(q),[q,i]]));let ok=0;const lost={},still=[],news=[];const aid=new Set();
a.forEach((q,i)=>{if(q.status!=='read')return;aid.add(id(q));const w=r[k].wrong.includes(i),n=m.get(id(q));if(w){if(n?.[0].status==='read')still.push(i+'>'+n[1])}else if(n?.[0].status==='read')ok++;else{const t=n?n[0].blockers.join('|')||'conf':'gone';(lost[t]??=[]).push(i)}})
b.forEach((q,i)=>{if(q.status==='read'&&!aid.has(id(q)))news.push(i)})
console.log(k,'good kept',ok,'still read, was wrong:',still.join(' '),'\n new reads',news.join(),'\n good now lost',lost)}
