import {readFileSync} from 'fs';import {getDocumentProxy,getResolvedPDFJS} from '/home/user/Exhbt/.claude/worktrees/words/node_modules/unpdf/dist/index.mjs'
import {shapesOf} from './extract.mjs'
const {OPS}=await getResolvedPDFJS();const N=Object.fromEntries(Object.entries(OPS).map(([k,v])=>[v,k]));
const d=await getDocumentProxy(new Uint8Array(readFileSync(process.argv[2])));const p=await d.getPage(+process.argv[3]);const o=await p.getOperatorList(), t=await p.getTextContent({disableCombineTextItems:true});
const c={};for(let i=0;i<o.fnArray.length;i++)c[N[o.fnArray[i]]]=(c[N[o.fnArray[i]]]??0)+1;console.log(c);
const items=t.items.filter(x=>/●|l/.test(x.str)&&x.str.trim().length<=1);console.log(items.length,items.slice(0,3).map(x=>x.transform),items.slice(-3).map(x=>x.transform));
let i0=o.fnArray.indexOf(OPS.showText), seen=0;let tm,ctm=[];
let k=0;for(let i=0;i<o.fnArray.length;i++){const n=N[o.fnArray[i]];if(n==='beginText'||n==='endText'||/^set(Font|Text|Char|Word|H|Lead)/.test(n)||n==='transform'||n==='save'||n==='restore'||n==='nextLine'){if(k++<30)console.log(i,n,JSON.stringify(o.argsArray[i])?.slice(0,100))}}
