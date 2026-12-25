import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import { DRESS, READ, ROW, SLIM, WALL } from "@/lib/tiles/fit";
import { EDGE, GAP, GUTTER } from "@/lib/tiles/room";

/*
 * How a wall of tiles is laid out and dressed (decision 0050), after the design Rory approved. It goes on the page as
 * text beside the markup: the shared part, and the page's own theme. Colours, faces and shadows are the theme's
 * variables. The sizes of a tile's words are numbers the server worked out (lib/tiles/fit.ts), times --u, the unit: one
 * pixel on a wall 1,120 wide or a phone's 350, and a little more or less on others. So nothing moves once the page is
 * drawn, and no size here depends on what a word turned out to need.
 *
 * The wall is the list itself. It is measured by `wall`, the box it stands in, so a page that lays its list out some
 * other way on a phone (../jobs/TiledJob.tsx) still has one.
 */

/** Where a wall has room for twelve columns, and where its graphs take their larger drawing. */
const WIDE = "@container wall (min-width:780px)";
const FACE = "font-stretch:var(--pf-display-stretch);color:var(--pf-heading)";
const u = (n: number | string) => `calc(${n}*var(--u))`;
/** The same on a whole pixel, where the pieces of one line have to meet: on a fraction, two of them can round apart. */
const whole = (sum: string) => `round(${sum},1px)`;
/** The two larger sizes. */
const BIG = ':is([data-z="3"],[data-z="4"])';

/** The themes whose name leaves the right of the page free on a laptop. The job stands there on a page for a job (../jobs/TiledJob.tsx). */
export const SIDE = ":is([data-theme=exhbt2],[data-theme=field],[data-theme=drawing],[data-theme=night2],[data-theme=ledger2])";

export const WALL_CSS = `
@property --u{syntax:"<length>";inherits:true;initial-value:1px}
:is(.hg-on,.tj-work){container:wall/inline-size}
/* The top of the page over a wall: one button, and the words about them beside the name where the theme leaves that side free. */
.nh .nh-top .nh-btn{flex:none;min-height:44px;margin-top:0;padding-inline:17px;text-decoration:none;color:var(--pf-action-ink);font-size:15px}.nh .nh-top a.nh-btn:hover{color:var(--pf-action-ink)}
@container (min-width:860px){.nh .nh-hero[data-hung]{padding-block:12px 34px}${SIDE} .nh-hero[data-hung=beside]{--w:calc((min(1200px,100cqi) - 28px)*.66 - var(--side));grid-template-columns:auto minmax(0,1fr) minmax(0,calc((100% - 56px)*.35))}${SIDE} .nh-hero[data-hung=beside]>.nh-bio{grid-area:1/3/3/4;margin-top:0;align-self:center;font-size:19px;line-height:1.45}:is([data-theme=drawing],[data-theme=ledger2]) .nh-hero[data-hung=beside]{grid-template-columns:minmax(0,1fr) auto minmax(0,calc((100% - 56px)*.35))}}
.nh .hg-on+[data-section]{padding-top:64px}.nh .nh-hero[data-hung] .nh-line{text-wrap:balance}
.hg{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.hg,.tj-work{gap:max(1px,calc(var(--gs)*var(--u)));--u:clamp(.78px,calc(100cqi/${SLIM}),1.9px)}
.hg-slot{--u:clamp(.78px,calc(100cqi/${SLIM}),1.9px);position:relative;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);grid-column:span var(--sw)}
.hg-tile{--th:var(--hs);--pn:var(--ns);--pl:var(--ls);--pp:var(--ps);--pt:var(--ts);--pq:var(--qs);--pad:${whole("var(--pz)*var(--u)")};--thread:var(--g-strong);position:relative;min-width:0;display:flex;flex-direction:column;padding:var(--pad);font:400 16px/1.4 var(--pf-font-body);color:var(--pf-ink)}
.hg-tile *{text-rendering:geometricPrecision}.hg-tile :is(.hg-tx,.hg-l,.hg-t,.hg-line,.hg-by,blockquote,li,mark){min-width:0;overflow-wrap:anywhere}
${[1, 2, 3, 4].map((z) => `.hg-tile[data-z="${z}"]{--pz:var(--m${z})}`).join("")}
/* Under what is in a Large or Full tile, where a press leads: words, since the heading is the link and covers the tile. */
.hg-tile:has(>.hg-read){--under-room:max(44px,${u(READ)});padding-bottom:calc(var(--pad) + var(--under-room))}
.hg-read{position:absolute;left:var(--pad);bottom:var(--pad);margin:0;font:600 max(16px,${u(16.5)})/22px var(--pf-font-body);color:var(--read-ink,var(--pf-heading));text-decoration:underline;text-decoration-color:var(--pf-faint);text-decoration-thickness:1.5px;text-underline-offset:5px}
/* A pressed tile shrinks a little, which puts it under the next one's tall figure: in Gallery a press on these words was let go on that, and opened nothing. */
.hg-slot:active{z-index:1}
@media (hover:hover){.hg-tile:hover .hg-read{text-decoration-color:currentColor}}
.hg-tx{display:flex;flex-direction:column;min-width:0}.hg-h{min-width:0;letter-spacing:0}
/* The heading is the link, and it reaches over the whole tile. */
.hg-go{display:grid;grid-template-columns:var(--cols,minmax(0,1fr));align-items:end;gap:calc(var(--rg,10)*var(--u) + var(--un,0px)) ${u("var(--cg,14)")}}
.hg-tile${BIG}:has(.hg-n){--un:calc(var(--pn)*var(--ud,0)*var(--u))}.hg-tile[data-z="3"]:not([data-see=number]) .hg-go{padding-bottom:var(--un,0px)}.hg-tile[data-z="4"]{--rg:14}
a.hg-go::after{content:"";position:absolute;inset:0;z-index:1}a.hg-go:focus-visible{outline:0}.hg-tile:has(a.hg-go:focus-visible){outline:2.5px solid var(--pf-focus);outline-offset:3px}
.hg-n{display:block;font:var(--pf-display-weight) ${u("var(--pn)")}/var(--blh,.84) var(--font-display);${FACE};letter-spacing:var(--nt);color:var(--big-ink,var(--pf-heading));white-space:nowrap}.hg-n[data-word]{letter-spacing:var(--wt)}.hg-n i{display:inline-block;font-style:normal}.hg-n[data-word] i{padding-right:var(--wo,0)}.hg-n s{margin-right:.05em;text-decoration:none}.hg-n small{font:inherit;font-size:.42em;letter-spacing:-.02em;color:inherit}
.hg-l{display:block;min-width:0;font:var(--pf-title-weight) max(15px,${u("var(--pl)")})/var(--rlh,1.16) var(--font-display);${FACE};font-stretch:var(--rest-stretch,var(--pf-display-stretch));letter-spacing:var(--rtrack,-.015em);text-wrap:balance}
.hg-t{display:block;grid-column:1/-1;font:var(--pf-display-weight) max(15px,${u("var(--pt)")})/var(--th) var(--font-display);${FACE};letter-spacing:var(--tt);text-wrap:balance}.hg-tile:not([data-z="1"]) .hg-t{padding-bottom:.17em}
.hg-nb{white-space:nowrap}
.hg-line{margin-top:${u(9)};font-size:max(15.5px,${u("var(--pp)")});line-height:1.4;color:var(--pf-soft);text-wrap:pretty}
@supports (text-box:trim-both cap alphabetic){.hg-n,.hg-t,.hg-l{text-box:trim-both cap alphabetic}.hg-line{margin-top:${u(14)}}}
.hg-tile blockquote{font:var(--qstyle,normal) var(--pf-title-weight) max(17px,${u("var(--pq)")})/1.12 var(--font-display);${FACE};letter-spacing:-.018em;text-wrap:balance}.hg-tile cite{display:block;margin-top:${u(9)};font:400 max(15.5px,${u("var(--pp)")})/1.35 var(--pf-font-body);letter-spacing:0;color:var(--pf-soft)}
@media (hover:hover){.hg-tile:hover a :is(.hg-l,.hg-t){text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:.2em}}

/* A page for a job: the advert's phrase, then the step of the work that shows it. */
.hg-ask{font-size:max(15px,${u("var(--az,15.5)")});line-height:1.56;margin-bottom:${u("var(--am,15)")}}.hg-ask>span{color:var(--pf-soft)}.hg-pair{margin-bottom:${u(14)}}.hg-pair .hg-ask{margin-bottom:8px}
.hg-tile mark{padding:.06em .4em .08em;border-radius:var(--ask-r,6px);background:var(--ask-bg,var(--pf-highlight));color:var(--ask-ink,var(--pf-highlight-ink));font-weight:var(--ask-w,600);-webkit-box-decoration-break:clone;box-decoration-break:clone}.hg-ask mark{display:inline-block;max-width:100%;line-height:1.4}
.hg-by{--dot:10px;position:relative;padding-left:19px;font-size:max(15px,${u(15.5)});line-height:1.3;text-wrap:pretty}.hg-pair .hg-by{margin-left:9px}.hg-by::before{content:"";position:absolute;left:0;top:calc(.65em - var(--dot)/2);width:var(--dot);height:var(--dot);border-radius:50%;background:var(--thread)}.hg-pair .hg-by::after{content:"";position:absolute;left:calc((var(--dot) - 2.5px)/2);top:-8px;height:calc(.65em + 6px);width:2.5px;background:var(--thread)}
/* The steps where no graph follows them: along the foot on a laptop, down the side on a phone. */
.hg-steps{--thr:3.5px;--dot:13px;--sg:9;display:flex;flex-direction:column;gap:${u("var(--sg)")};margin-top:${u(22)}}
.hg-steps li{position:relative;padding-left:27px;font-size:max(16px,${u("var(--sz,16.5)")});line-height:1.3}
.hg-steps li::before{content:"";position:absolute;left:0;top:calc(.65em - var(--dot)/2);width:var(--dot);height:var(--dot);border-radius:50%;background:var(--thread)}.hg-steps li:not(:last-child)::after{content:"";position:absolute;left:calc((var(--dot) - var(--thr))/2);top:.65em;height:calc(100% + ${u("var(--sg)")} + 1px);width:var(--thr);background:var(--thread)}
.hg-steps [data-answers]{font-weight:600}

/* What a tile shows. A graph is drawn for four walls, and the page has the one that fits. */
.hg-fig{position:relative;min-width:0}
.hg-view{display:none;position:relative;isolation:isolate}.hg-view svg{display:block;width:100%;height:100%;max-width:none}
[data-at~=s]{display:block}
@container wall (min-width:520px){.hg-view[data-at~=s]:not([data-at~=m]){display:none}.hg-view[data-at~=m]{display:block}}
/* A height and no aspect-ratio: Safari works the ratio out from the width before the margins let the drawing out to the edges, a tenth too short. */
.hg-fig[data-bare]{overflow:hidden;height:calc(100cqi*162/${SLIM});margin:${u(16)} calc(var(--pad)*-1) calc(var(--pad)*-1);border-radius:0 0 var(--pf-radius) var(--pf-radius)}.hg-fig[data-bare] .hg-view{position:absolute;inset:0}
/* With its scales, a drawing's box is the drawing's own shape, because the line of the steps is placed on it. */
.hg-fig[data-scales]{margin-top:${u(18)}}.hg-fig[data-scales] .hg-view{aspect-ratio:var(--ar)}.hg-fig[data-waits]{aspect-ratio:1.1}

/* The line through a Full tile's steps and into its graph, and on a page for a job through the one step that answers the advert (components/exhbt/story-css.ts). Whether it goes round to the graph's side is the wall's to say, so the list is what it measures. */
.hg-slot .hg-tile .st{container:none;font-family:var(--pf-font-body)}
.hg-slot .hg-tile .st .st-in{--pad:0px;--gut:${whole(`${GUTTER}*var(--u)`)};--row:${whole("34*var(--u)")};font-size:16px}
.hg-slot .hg-tile .st .st-steps{margin-top:${u(18)}}
.hg-slot .hg-tile .st .st-s{padding-block:calc((var(--row) - 1.3em)/2);font-size:max(16px,${u(16.5)});line-height:1.3}
.hg-slot .hg-tile .st .st-hl{margin:0;text-decoration:none}.hg-slot .hg-tile .st .st-s[data-answers],.hg-slot .hg-tile[data-run] .st .st-s{font-weight:var(--by-w,600)}
.hg-slot .hg-tile .st .st-come>b:nth-child(2){clip-path:none}
.hg-slot .hg-tile .st .st-land{padding-top:${u(12)}}.hg-slot .hg-tile .st .st-land .hg-fig{margin-top:0}
/* A picture is shown whole, as on the project's own page: it can be a chart from their report. */
.hg-tile${BIG}{--pic:262}.hg-fig[data-pic]{height:${u("var(--pic,200)")};margin:${u(18)} calc(var(--pad)*-1) calc(var(--pad)*-1);overflow:hidden;border-radius:0 0 var(--pf-radius) var(--pf-radius)}.hg-fig img{display:block;width:100%;height:100%;object-fit:contain}
.hg-tile:has(>.hg-read)>.hg-fig[data-pic]{margin-bottom:0;border-radius:0}.hg-fig[data-simple]{margin-top:${u(18)}}.hg-fig .tc-title{font:var(--pf-note-font);font-stretch:var(--pf-note-stretch);letter-spacing:var(--pf-note-track);text-transform:var(--pf-note-case);line-height:1.3;color:var(--pf-soft)}.hg-fig .tc-draw{margin-top:10px}
/* Today's chart on a Medium tile is its shape and a few words, as tall as the tile leaves it. */
.hg-fig[data-small]{display:flex;margin-top:${u(14)};min-height:calc(100cqi*150/${SLIM})}
/* A graph that answers a hand lies over the link. A mouse still opens the project with a press (./feel.ts). */
.hg-fig[data-feels]{z-index:3;cursor:pointer;touch-action:pan-y;-webkit-tap-highlight-color:transparent;border-radius:var(--pf-radius-box)}.hg-fig[data-feels]:focus-visible{outline:2.5px solid var(--pf-focus);outline-offset:4px}
.hg-fig .gx-over{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}.hg-fig .gx-tip{z-index:5}

/* A phone's shapes: a whole row, half of one, or a Small tile with a row to itself. */
.hg-tile:is([data-z="2"],[data-z="3"]):not([data-see=number]){--cols:auto minmax(0,1fr)}
.hg-tile[data-slim=half]{min-height:${u(128)}}.hg-tile[data-slim=lone]{min-height:${u(128)};justify-content:center;--cols:auto minmax(0,1fr)}.hg-tile[data-slim=lone] .hg-go{align-items:center}
.hg-tile[data-slim=half] :is(.hg-tx,.hg-h){flex:1;display:flex;flex-direction:column}.hg-tile[data-slim=half] .hg-go{flex:1;align-content:space-between;align-items:start}.hg-tile[data-slim=half]:has(.hg-ask) .hg-go{align-content:end}
.hg-tile[data-see=number]:not([data-z="1"]) .hg-go{--rg:14}.hg-tile[data-see=quote] .hg-h{margin-top:${u(18)}}.hg-tile[data-see=quote] .hg-t{font-weight:var(--pf-title-weight);text-box:normal;line-height:1.16}

${WIDE}{
.hg,.tj-work .hg-slot,.hg-slot{--u:clamp(.66px,calc(100cqi/${WALL}),1.2px)}
.hg{grid-template-columns:repeat(12,minmax(0,1fr));column-gap:max(1px,${u("var(--gx)")});row-gap:max(1px,${u("var(--gy)")});grid-auto-rows:minmax(calc(${ROW}*var(--u) - max(1px,var(--gy)*var(--u))),auto)}
.hg-slot{grid-column:var(--c)/span var(--w);grid-row:var(--r)/span var(--h)}
.hg-tile{--th:var(--hw);--pn:var(--nw);--pl:var(--lw);--pp:var(--pw);--pt:var(--tw);--pq:var(--qw)}
${[1, 2, 3, 4].map((z) => `.hg-tile[data-z="${z}"]{--pz:var(--p${z})}`).join("")}
.hg-tile[data-slim][data-z] .hg-go{padding-bottom:0}.hg-tile[data-slim][data-z][data-lay=stack] .hg-go,.hg-tile[data-slim][data-z][data-see=number]:not([data-lay=poster]) .hg-go{padding-bottom:var(--un,0px)}
.hg-tile[data-slim][data-lay][data-z]{min-height:0;justify-content:flex-start;--cols:minmax(0,1fr)}.hg-tile[data-slim] :is(.hg-tx,.hg-h){flex:none;display:flex;flex-direction:column}.hg-tile[data-slim] .hg-go{flex:1;align-items:end;align-content:start}
.hg-tile[data-lay=block] :is(.hg-tx,.hg-h){flex:1}.hg-tile[data-slim][data-lay=block] .hg-go{align-content:space-between;align-items:start}.hg-tile[data-slim][data-lay=block]:has(.hg-ask) .hg-go{align-content:end}
.hg-tile[data-slim][data-lay=strip][data-z]{justify-content:center;--cols:auto minmax(0,1fr);--cg:18}.hg-tile[data-slim][data-lay=strip] .hg-go{align-items:center}.hg-tile[data-slim][data-lay=strip] .hg-tx:has(.hg-ask){flex-direction:row;align-items:center;gap:${u(18)}}.hg-tile[data-slim][data-lay=strip] .hg-h{flex:1}.hg-tile[data-slim][data-lay=strip] .hg-tx>:is(.hg-pair,.hg-ask){order:2;flex:0 0 ${u("var(--cw)")};margin:0}
.hg-tile[data-slim][data-z]:is([data-lay=poster],[data-lay=stack]):not([data-see=number]){--cols:auto minmax(0,1fr);--cg:16}.hg-tile[data-slim][data-lay=stack][data-z]{--cg:20}
.hg-tile>.hg-fig:is([data-bare],[data-scales],[data-pic]){flex:1 1 0;height:auto;aspect-ratio:auto;min-height:${u(90)}}.hg-tile[data-lay=side]:has(>.hg-read)>.hg-fig:is([data-scales],[data-simple]),.hg-tile[data-lay=wide]:has(>.hg-read)>.hg-fig:is([data-scales],[data-simple]){margin-bottom:calc(-1*var(--under-room))!important}.hg-tile>.hg-fig[data-scales]{margin-top:${u(GAP.stack)}}
.hg-fig[data-scales]{container-type:size;aspect-ratio:auto}.hg-fig[data-scales] .hg-view{--low:round(down,(100cqh - min(100cqw,100cqh*var(--ar))/var(--ar))/2,1px);position:absolute;left:0;bottom:var(--low);width:min(100%,calc(100cqh*var(--ar)))}
.hg-view[data-at~=m]{display:none}.hg-view[data-at~=l]{display:block}
.hg-tile[data-lay=side]:is([data-see=graph],[data-see=picture]){flex-direction:row}.hg-tile[data-lay=side]:is([data-see=graph],[data-see=picture]) :is(.hg-tx,.st:has(+.hg-fig)){flex:0 0 ${u("var(--cw)")}}
.hg-tile[data-lay=side]>.hg-fig:is([data-bare],[data-pic]){margin:calc(var(--pad)*-1) calc(var(--pad)*-1) calc(var(--pad)*-1 - var(--under-room,0px)) ${u(GAP.side2)};border-radius:0 var(--pf-radius) var(--pf-radius) 0}.hg-tile[data-lay=side]>.hg-fig[data-scales]{margin:0 0 0 ${u(GAP.side3)}}
.hg-tile>.hg-fig[data-small]{flex:1 0 auto;min-height:0;margin-top:${u(GAP.poster)}}.hg-tile[data-lay=side]>.hg-fig[data-small]{flex:1 1 0;margin:0 0 0 ${u(GAP.side3)}}
.hg-tile[data-lay=side]>.hg-fig[data-simple]{flex:1;align-self:flex-start;margin:0 0 0 ${u(34)}}.hg-tile[data-lay=side] .hg-go{--rg:14}
/* Full: the words and their steps down the left, what it shows beside them. */
.hg-tile[data-lay=wide]:is([data-see=graph],[data-see=picture]){flex-direction:row;gap:${u(GAP.wide)}}.hg-tile[data-lay=wide]:is([data-see=graph],[data-see=picture])>:is(.hg-tx,.st:has(+.hg-fig)){flex:0 0 ${u("var(--cw)")}}
.hg-tile[data-lay=wide]>.hg-fig:is([data-scales],[data-simple]){flex:1;margin:0}.hg-tile[data-lay=wide]>.hg-fig[data-pic]{margin:calc(var(--pad)*-1) calc(var(--pad)*-1) calc(var(--pad)*-1 - var(--under-room,0px)) 0;border-radius:0 var(--pf-radius) var(--pf-radius) 0}.hg-tile[data-lay=wide]>.hg-fig[data-simple]{align-self:flex-start}
/* It has the row to itself and is as tall as what is in it. A drawing takes the room it is given, so a tile with one says how much. */
.hg-tile[data-slim][data-z][data-lay=wide]{min-height:${u("(var(--fh,0) - var(--unread,0))")}}
/* A chart of a row or two stands beside the heading, and the steps run under them both. */
.hg-tile[data-slim][data-lay=wide][data-under]{display:grid;grid-template-columns:${u("var(--cw)")} minmax(0,1fr);gap:0 ${u(GAP.wide)};align-items:start}.hg-tile[data-lay=wide][data-under]>.hg-fig[data-simple]{grid-area:1/2;margin-bottom:0!important}.hg-tile[data-lay=wide][data-under]>.hg-steps{grid-area:2/1/3/-1;width:100%}
.hg-tile[data-lay=wide] .hg-go{--rg:20}
/* The line comes down beside the steps, across under the last one and up into the graph. Under its words, as on a phone, where the graph stands below them. */
.hg{container:story/inline-size}
.hg-slot .hg-tile>.st{flex:1;display:grid;min-height:0}.hg-slot .hg-tile>.st:has(+.hg-fig){flex-grow:0}
/* Over a chart or a picture the words are as tall as they are: told only not to grow, they had no height, and what follows them slid up under them. */
.hg-slot .hg-tile[data-lay=stack]>.st:has(+.hg-fig){flex:none}
.hg-slot .hg-tile .st .st-in{--st-words:${u("var(--cw)")};--st-gap:${u(GAP.side3)}}.hg-slot .hg-tile[data-lay=wide] .st .st-in{--st-gap:${u(GAP.wide)};--row:${whole("44*var(--u)")}}.hg-slot .hg-tile .st .st-in:has(.st-come) .st-fall{margin-right:calc(var(--r) - var(--gap)/2 - 1px)}
.hg-slot .hg-tile[data-lay=wide] .st .st-steps{margin-top:${u(20)}}.hg-slot .hg-tile[data-lay=wide] .st .st-s{font-size:max(16px,${u(18.5)})}.hg-slot .hg-tile[data-run] .st .st-s{font-size:max(16px,${u(17.5)})}
/* A Full tile's steps use the height there is, up to a step's own room each. */
.hg-slot .hg-tile[data-lay=wide] .st .st-in:not(:has(.st-come)){display:grid}.hg-slot .hg-tile[data-lay=wide] .st .st-words{display:flex;flex-direction:column}.hg-slot .hg-tile[data-lay=wide] .st .st-steps{flex:99 1 auto;display:flex;flex-direction:column;max-height:calc(var(--steps)*${whole("62*var(--u)")})}.hg-slot .hg-tile[data-lay=wide] .st .st-steps>li{flex:1;display:grid}
.hg-slot .hg-tile .st .st-in:has(.st-come) .st-land{align-self:stretch;display:grid;padding-top:0}
.hg-slot .hg-tile .st .st-in:has(.st-come) .st-come>b:nth-child(3){bottom:calc(-1*var(--low))}
.hg-slot .hg-tile:not([data-lay=stack]) .st .st-in:has(.st-come) .st-come>b:first-child{height:calc(50% + var(--lw)/2 + 2px)}
.hg-slot .hg-tile[data-lay=stack] .st{min-height:0}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come){display:flex;flex-direction:column}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come) .st-fall{display:none}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come) .st-land{flex:1;padding-left:var(--gut);padding-top:${u(12)};overflow-y:clip}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come) .st-come{left:calc(var(--x) - var(--gut) - var(--pad-x,0px));width:calc(var(--gut) + var(--pad-x,0px) - var(--x) + var(--mx)/var(--mw)*100%)}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come) .st-come>b:first-child{top:auto;bottom:calc(100% - var(--lw)/2);height:6000px;border-width:0 0 var(--lw) var(--lw);border-radius:0 0 0 var(--r)}
.hg-slot .hg-tile[data-lay=stack] .st .st-in:has(.st-come) .st-come>b:nth-child(3){display:none}
/* A number, a quote or words: set large, with the line at the foot, and the steps along the foot of the two largest. */
.hg-tile[data-slim]:is([data-see=number],[data-see=quote],[data-see=words]):not([data-z="1"]) .hg-tx{flex:1}.hg-tile[data-slim][data-z][data-see=number]:is([data-lay=side],[data-lay=stack],[data-lay=wide]){--cols:auto minmax(0,1fr);--cg:24}
.hg-tile[data-z="2"]:is([data-see=number],[data-see=words]) .hg-line{margin-top:auto}.hg-tile[data-see=quote] .hg-h{margin-top:auto}.hg-tile[data-see=quote]${BIG} .hg-h{margin-top:${u(20)}}
.hg-steps{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:${u(18)};margin-top:auto;padding-top:${u(16)}}.hg-steps li{padding:26px 0 0}.hg-steps li::before{top:0}.hg-steps li:not(:last-child)::after{left:var(--dot);top:calc((var(--dot) - var(--thr))/2);width:calc(100% + ${u(18)} - var(--dot) + 1px);height:var(--thr)}.hg-tile[data-z="4"] .hg-steps{--sz:19;margin-top:${u(30)}}
.hg-tile[data-z="3"]{--az:19}.hg-tile[data-z="4"]{--az:24;--am:20}
}
@container wall (min-width:1000px){.hg-tile[data-lay=wide]>.hg-fig[data-simple]{zoom:var(--full,1)}.hg-view[data-at~=l]:not([data-at~=xl]){display:none}.hg-view[data-at~=xl]{display:block}}
@media (prefers-reduced-motion:no-preference){.hg-slot:not(:has(.hg-fig[data-feels]:active)):active>.hg-tile{scale:.988}.hg-tile{transition:scale .18s}}

/* On paper: a laptop's wall on white, a little smaller, and no tile cut in two. What follows the wall stays close, so four projects, or a page for a job, are one sheet, and the links at the foot, which paper can't open, are left off. */
@media print{.nh:has(.hg-on){--side:0px}.nh:has(.hg-on) .nh-end{display:none}.nh:has(.hg-tile) [data-section] h2{font-size:20px}.nh .hg-on+[data-section]{padding-block:10px 0}.nh .nh-hero:is([data-hung],.tj *){padding-block:0 10px}.nh-hero[data-hung] .nh-bio :is(p,b,strong){font-size:15px;line-height:1.4}
[data-theme=plate] .nh .nh-hero:is([data-hung],.tj *){padding-top:12px}[data-theme=plate] .nh-hero:is([data-hung],.tj *) .nh-face{zoom:.62}[data-theme=gallery] .nh-hero:is([data-hung],.tj *){--size:min(66px,var(--cap-p),calc(var(--w)*.985/var(--long-p)))}[data-theme=gallery] .nh .nh-hero:is([data-hung],.tj *)>.nh-name{grid-area:1/1/2/-1;margin-top:0}[data-theme=gallery] .nh-hero:is([data-hung],.tj *)>.nh-face{grid-area:1/2;justify-self:end;zoom:.8}[data-theme=gallery] .nh .hg-on{margin-top:6px}
${SIDE} .nh-hero[data-hung=beside]{grid-template-columns:auto minmax(0,1fr) minmax(0,36%)}:is([data-theme=drawing],[data-theme=ledger2]) .nh-hero[data-hung=beside]{grid-template-columns:minmax(0,1fr) auto minmax(0,36%)}${SIDE} .nh-hero[data-hung=beside]>.nh-bio{grid-area:1/3/3/4;margin-top:0;align-self:center}
.hg-tile[data-lay=wide]>.hg-fig[data-simple]{zoom:calc(1 + (var(--full,1) - 1)*.7)}
:is(.hg-on,.tj-work){width:878px;max-width:none;margin-inline:0;padding-inline:0!important;zoom:.8}.hg-slot{break-inside:avoid}.hg-tile{scale:none!important;translate:none!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.hg-fig .gx-tip,.hg-fig .gx-over,.hg-read{display:none}.hg-tile:has(>.hg-read){--under-room:0px;--unread:${READ + 52}}
/* The project's page prints this piece of its line dotted (components/exhbt/story-css.ts). Here it is the corner the line turns up by. */
.hg-slot .hg-tile .st .st-in:has(.st-come) .st-come>b:nth-child(3){left:auto!important;width:calc(var(--r) + 1px)!important;border-left:0}}
`;

const RULED = (rim: string) => `@media print{T .hg-tile{box-shadow:1px 0 ${rim},-1px 0 ${rim},1px 1px ${rim},-1px 1px ${rim}}T .hg{box-shadow:0 -1px ${rim}}}`;
const LIFTS = "@media (hover:hover) and (prefers-reduced-motion:no-preference){T .hg-tile{transition:translate .4s cubic-bezier(.3,1.4,.5,1),scale .18s}T .hg-tile:hover{translate:0 -4px}}";
const CARD = "T .hg-tile{border-radius:var(--pf-radius);background:var(--pf-card);box-shadow:var(--pf-tile-shadow)}";
const BAND = "T .hg-tile[data-z=\"1\"]{background:var(--band-bg);box-shadow:none;--ask-bg:var(--pf-card)}@media print{T .hg-tile[data-z=\"1\"]{box-shadow:var(--pf-tile-shadow)}}";
/** On paper a card stands 3px down, so its edge isn't left at the foot of the sheet before. */
const DOWN = "@media print{T .hg-tile{top:3px}}";
const NUMBER = `T .hg-tile${BIG} .hg-n i`;
/**
 * Mona Sans set narrow, until its file arrives. The stand-in Next makes for it is as wide as Mona is at its usual width, so
 * a narrow name or title was a third too long and took another line, and the tile moved when the letters came. This is the
 * same stand-in's narrow cut, which a browser picks by the width asked for. `k` is how wide our narrow letters are beside
 * Arial's bold, measured over nine names and titles. The rest is Mona's own height above and below the line, divided by it.
 * Figures and the space are left to Inter, the next in the list. Its capitals stand as tall as Mona's, and a large number is
 * trimmed to the capitals of the face that has the space.
 */
const NARROW = (stretch: number, k: number) =>
  `@font-face{font-family:"Mona Sans Fallback";font-stretch:${stretch}%;font-weight:200 900;src:local("Arial Bold"),local("Arial-BoldMT"),local("Arimo Bold"),local("Liberation Sans Bold"),local("Arial");size-adjust:${k}%;ascent-override:${(10900 / k).toFixed(1)}%;descent-override:${(3200 / k).toFixed(1)}%;line-gap-override:0%;unicode-range:U+21-24,U+26-2F,U+3A-FF,U+2013-2026}`;

/** What each theme changes, after its own numbers from lib/tiles/fit.ts. `T` is the theme. */
const OWN: Record<NewThemeId, string> = {
  exhbt2: `${CARD}${BAND}${NUMBER}{background:linear-gradient(var(--pf-action),var(--pf-action)) 0 88%/100% .17em no-repeat;padding-right:.028em}${LIFTS}${DOWN}`,
  plate: `T .hg-on,T .tj-work{--big-ink:var(--pf-accent);--qstyle:italic;--ask-bg:none;--ask-ink:var(--pf-accent);--ask-r:0;--ask-w:500}T .hg-tile{background:var(--pf-ground);box-shadow:0 0 0 1px var(--pf-rule);font-size:17px}T .hg::before{content:"";position:absolute;inset:-6px;border:1px solid var(--pf-rule);pointer-events:none}T .hg-tile :is(.hg-line,cite){font-family:var(--pf-font-second);font-style:italic;font-size:max(17px,calc(var(--pp)*var(--u)*1.08))}T .hg-tile mark{padding-inline:0;font-style:italic;background:linear-gradient(var(--pf-accent),var(--pf-accent)) 0 96%/100% 1.5px no-repeat}T .hg-by{font-size:max(17px,calc(16.7*var(--u)))}${RULED("var(--pf-rule)")}@media print{T .hg::before{display:none}}`,
  field: `T .hg-on,T .tj-work{--big-ink:var(--pf-accent);--ask-r:999px;--ask-w:800}${CARD}${BAND}T .hg-tile mark{padding-inline:.55em}T .hg-steps [data-answers]{font-weight:800}T .hg-slot .hg-tile .st{--by-w:800}${LIFTS}${DOWN}`,
  drawing: `${NARROW(84, 81)}T .hg-on,T .tj-work{--big-ink:var(--pf-accent);--ask-r:0}T .hg-tile{--k:linear-gradient(var(--pf-ink),var(--pf-ink));background:var(--k) 0 0/12px 1px,var(--k) 0 0/1px 12px,var(--k) 100% 0/12px 1px,var(--k) 100% 0/1px 12px,var(--k) 0 100%/12px 1px,var(--k) 0 100%/1px 12px,var(--k) 100% 100%/12px 1px,var(--k) 100% 100%/1px 12px,var(--pf-card);background-repeat:no-repeat}${NUMBER}{padding-bottom:.13em;background:linear-gradient(currentColor,currentColor) 0 calc(100% - 4px)/100% 1px no-repeat,linear-gradient(currentColor,currentColor) 0 100%/1px 9px no-repeat,linear-gradient(currentColor,currentColor) 100% 100%/1px 9px no-repeat}${DOWN}`,
  night2: `T .hg-on,T .tj-work{--big-ink:var(--pf-accent);--ask-r:4px}T .hg-tile{background:var(--pf-figure);box-shadow:0 0 0 1px #2c3654}T .hg-tile :is(.hg-n,.hg-l,.hg-t,blockquote,mark){font-variant-numeric:proportional-nums}${RULED("var(--pf-edge)")}`,
  ledger2: `T .hg-on,T .tj-work{--ask-r:2px}T .hg-tile{background:var(--pf-ground);box-shadow:0 0 0 1px var(--pf-edge);border-top:1.5px solid var(--pf-rule)}T .hg{border-bottom:4px double var(--pf-rule)}${NUMBER}{padding-bottom:.09em;border-bottom:4px double var(--pf-rule)}${RULED("var(--pf-edge)")}`,
  logbook: `T .hg-on,T .tj-work{--ask-r:0}T .hg-tile{--blh:1;box-shadow:0 0 0 1px var(--pf-ink);background:var(--pf-card)}T .hg-n{text-box:normal}T .hg-n i{padding:.08em .16em .1em .1em;border:1.6px solid var(--pf-accent);background:var(--pf-card)}T .hg-tile blockquote{line-height:1.24;letter-spacing:-.05em}${RULED("var(--pf-ink)")}`,
  gallery: `${NARROW(75, 75.5)}T .hg-on,T .tj-work{--rest-stretch:80%;--ask-bg:var(--pf-ink);--ask-ink:#fff;--ask-r:0;--ask-w:700}T .hg-tile{--thread:var(--pf-ink)}T .hg-on{margin-top:34px}T .hg-slot .hg-tile .st .st-land{padding-bottom:40px;margin-bottom:-40px}T .hg-slot .hg-tile .st .st-in{--pad:${EDGE.side}px;--pad-x:${EDGE.side}px;--by-w:780}T .hg-fig:is([data-bare],[data-scales],[data-pic]){box-sizing:border-box;background:#fff;box-shadow:var(--pf-tile-shadow);border:${EDGE.bare}px solid #fff;border-radius:0}T .hg-fig[data-scales]{box-sizing:content-box;border-width:${EDGE.side}px ${EDGE.side}px ${EDGE.foot}px}T .hg-fig:is([data-simple],[data-small]){box-sizing:border-box;padding:${EDGE.side}px;background:#fff;box-shadow:var(--pf-tile-shadow)}${WIDE}{T .hg-slot .hg-tile:not([data-lay=stack]) .st .st-land{padding-bottom:0;margin-bottom:0}T .hg-slot .hg-tile .st .st-land .hg-fig[data-scales]{box-sizing:border-box}T .hg-tile>.hg-fig[data-scales]{box-sizing:border-box}T .hg-slot .hg-tile:not([data-lay=stack]) .st .st-in:has(.st-come) .st-come{left:calc(var(--gap)/-2 - ${EDGE.side}px);width:calc(var(--gap)/2 + ${EDGE.side}px + var(--mx)/var(--mw)*100%)}T .hg-slot .hg-tile:not([data-lay=stack]) .st .st-in:has(.st-come) .st-come>b:nth-child(3){bottom:calc(-1*var(--low) - ${EDGE.foot}px)}}T .hg-tile :is(.hg-line,cite){font-weight:520;color:var(--pf-ink)}T .hg-steps li{font-weight:560}T .hg-steps [data-answers]{font-weight:780}T .hg-tile[data-z="1"] .hg-go{align-content:start;gap:10px}${DOWN}`,
};

/** The theme's part. Its gaps, its rooms and how tight its letters sit are the numbers its sizes were worked out with. */
export function wallCss(id: NewThemeId): string {
  const d = DRESS[id];
  const nums = {
    gx: d.gx, gy: d.gy, gs: d.gs, blh: d.nh, rlh: d.rh, ud: d.under, nt: `${d.nt}em`, wt: `${d.wt}em`, wo: `${d.wo ?? 0}em`, rtrack: `${d.rt}em`, tt: `${d.tt}em`,
    ...Object.fromEntries([1, 2, 3, 4].flatMap((z) => [[`p${z}`, d.pad[z]!], [`m${z}`, d.slim[z]!]])),
  };
  return `T .hg-on,T .tj-work{${Object.entries(nums).map(([k, v]) => `--${k}:${v}`).join(";")}}\n${OWN[id]}`.replaceAll("T .", `[data-theme=${id}] .`);
}
