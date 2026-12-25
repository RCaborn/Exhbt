const {chromium}=require('/home/user/Exhbt/.claude/worktrees/graphs/node_modules/playwright'),fs=require('fs');const D=__dirname+'/port-pics/fonts/';
(async()=>{const b=await chromium.launch({executablePath:'/opt/pw-browsers/chromium'});const p=await b.newPage();
const faces={inter:['inter-latin-400-normal','400'],interB:['inter-latin-600-normal','600'],tight:['inter-tight','100 900'],mono:['jetbrains-mono','100 800'],plex:['plex-sans','100 700'],nunito:['nunito','200 1000'],bricolage:['bricolage-opsz','200 800'],newsreader:['newsreader','200 800']};
await p.setContent('<style>'+Object.entries(faces).map(([n,[f,w]])=>`@font-face{font-family:${n};font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(D+f+'.woff2').toString('base64')})}`).join('')+'</style>');
console.log(await p.evaluate(async()=>{const T=['48.6 ms','1,207 ms','45.2 N/mm²','74.2%','£583','5 of 6','14 ms','−0.46 points','2.25','58.9%','3.2 kg'];
const c=document.createElement('canvas').getContext('2d');const w=(f,wt,t)=>{c.font=`${wt} 100px ${f}`;return c.measureText(t).width};
for(const f of ['inter','interB','tight','mono','plex','nunito','bricolage','newsreader'])for(const q of [400,600])await document.fonts.load(`${q} 100px ${f}`);
const out={};for(const f of ['mono','plex','nunito'])for(const wt of [400,600]){const r=T.map(t=>w(f,wt,t)/w(wt===400?'inter':'interB',wt,t)).sort((a,b)=>a-b);out[f+wt]=[r[0],r[5],r[10]].map(x=>x.toFixed(3)).join(' ');}
for(const f of ['newsreader','mono','tight','plex','nunito','interB']){const r=T.map(t=>w(f,600,t)/w('bricolage',600,t)).sort((a,b)=>a-b);out['fig '+f]=[r[0],r[5],r[10]].map(x=>x.toFixed(3)).join(' ');}return out;}));await b.close();})();
