import {readFileSync,readdirSync,writeFileSync} from 'fs';import {extractGraphs} from './extract.mjs';import {getDocumentProxy,getResolvedPDFJS} from '/home/user/Exhbt/.claude/worktrees/words/node_modules/unpdf/dist/index.mjs'
const {OPS}=await getResolvedPDFJS();const out=[];
for(const f of readdirSync('tests/scan').sort()){const r=await extractGraphs(await getDocumentProxy(new Uint8Array(readFileSync('tests/scan/'+f))),OPS);const x={file:f,read:r.graphs.filter(g=>g.status==='read').length,notSure:r.graphs.filter(g=>g.status!=='read').length,pictures:r.pictures.length,wholePage:r.pictures.some(p=>p.wholePage),why:r.graphs.flatMap(g=>g.blockers)};out.push(x);console.log(JSON.stringify(x))}
writeFileSync('log/scan.json',JSON.stringify(out))
