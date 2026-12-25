import { ALL_THEMES, contrastRatio as cr } from "/home/user/Exhbt/.claude/worktrees/graphs/lib/portfolio-themes";
const lin=(v:number)=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4, gam=(v:number)=>v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;
const rgb=(h:string)=>[1,3,5].map(i=>lin(parseInt(h.slice(i,i+2),16)/255));
function lch(h:string){const [r,g,b]=rgb(h);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);const L=.2104542553*l+.793617785*m-.0040720468*s,a=1.9779984951*l-2.428592205*m+.4505937099*s,B=.0259040371*l+.7827717662*m-.808675766*s;return [L,Math.hypot(a,B),Math.atan2(B,a)];}
function un(L:number,C:number,h:number){const a=C*Math.cos(h),b=C*Math.sin(h),l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];}
const ok=(c:number[])=>c.every(v=>v>=-1e-4&&v<=1.0001),hex=(c:number[])=>"#"+c.map(v=>Math.round(255*gam(Math.min(1,Math.max(0,v)))).toString(16).padStart(2,"0")).join("");
function at(h0:string,test:(h:string)=>boolean,from:number,to:number){const [,C,h]=lch(h0);for(let k=0;k<=400;k++){const L=from+(to-from)*k/400;let c=Math.max(C,.02);if(C<.02)c=C;else c=Math.min(.19,C*1.05);while(c>0&&!ok(un(L,c,h)))c-=.002;const x=hex(un(L,Math.max(0,c),h));if(test(x))return x;}return "?";}
for(const t of ALL_THEMES){const p=t.palette,g=p.figure,dark=t.look==="night";
 const s0=p.chartStrong; let strong,soft;
 if(dark){strong=s0;soft=at(s0,x=>cr(x,strong!)>=3.05,.8,.2);}else{soft=at(s0,x=>cr(x,g)>=3.05,.95,.1);strong=cr(s0,g)>=cr(soft,g)*3.02?s0:at(s0,x=>cr(x,soft!)>=3.05,.7,.05);}
 console.log(t.id.padEnd(16),"was",s0,p.chartSoft,"->",strong,soft,"strong/ground",cr(strong,g).toFixed(2),"soft/ground",cr(soft,g).toFixed(2),"apart",cr(strong,soft).toFixed(2),"ink",cr(p.ink,g).toFixed(1),"muted",cr(p.soft,g).toFixed(1),"faint",cr(p.faint,g).toFixed(1),"edge",p.edge);}
