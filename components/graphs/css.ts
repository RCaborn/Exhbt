import { READER_VARS } from "@/lib/graph-vars";
import { DEFAULT_THEME, graphVars } from "@/lib/portfolio-themes";
import { GRAPH_CSS } from "./draw/css";

const paper = graphVars(DEFAULT_THEME);
const onPaper = (["--g-ground", "--g-ink", "--g-muted", "--g-faint", "--g-grid"] as const).map((n) => `${n}:${paper[n]}!important`).join(";");

/**
 * The kit's stylesheet and what the page adds: the numbers button and its table, the small print each width needs, a
 * darker pair of shades on paper and for a reader who asks for more contrast, that reader's own colours in a contrast
 * theme, and on paper a white ground for a dark look and the small print run together. Beside "What I found" a graph would be drawn at a phone's size, so there it takes the
 * whole column, in every look. The title has the theme's own spacing, and a face with one weight is never thickened. The
 * drawings at the end of a story's line keep their own widths (LINE_SIZES in drawn.ts), because the line meets them at a
 * point worked out for that size.
 *
 * On a reader's page with a graph the browser doesn't hold what is in sight still when something above it grows. It took the
 * text after the graph for that, and sent what a press had just opened, with its button, off the top of the window. The rule
 * stands before the press, because Safari's engine chooses what to hold before it.
 * `.graph-asks` is the row of quiet buttons under a graph that has more to say (decision 0057). On a narrow graph it keeps
 * from the start the room that the bar of "How it was done" needs for two lines of words or three, so a press moves nothing
 * under it. All the bar needs stands here too, and a press that does nothing (Back at the first stage, Next at the last) looks it. The pile's rules come with its script (depths-press.ts), which has no
 * room for more: 6 KB zipped is its limit.
 */
export const CSS = `${GRAPH_CSS}
.graph{position:relative;min-width:0;font-synthesis-weight:none}
.graph .gx-title{letter-spacing:var(--pf-tracking,-.03em)}
@media screen{[data-found]:has(.graph){grid-template-columns:minmax(0,1fr)}}
:is(.graph-see,.graph-ask){display:block;min-height:44px;margin:6px 0 -8px;padding:0;border:0;background:none;color:var(--g-muted);font:500 14px/1.4 var(--pf-font-body,Inter,system-ui,sans-serif);text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer;visibility:hidden}
.graph [data-ready] :is(.graph-see,.graph-ask){visibility:visible}
:is(.graph-see,.graph-ask):focus-visible{outline:2px solid var(--g-focus);outline-offset:3px}
@media screen{:is(.graph-see[aria-expanded=true],.graph-asks:has(>.graph-see[aria-expanded=true]))+.gx-sr{position:static;width:auto;height:auto;margin-top:14px;overflow-x:auto;clip-path:none;white-space:normal}}
.graph .gx-sr{overflow-wrap:break-word}
.graph .gx-sr table{border-collapse:collapse;min-width:100%;font-size:14px;line-height:1.4;font-variant-numeric:tabular-nums}
.graph .gx-sr caption{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.graph .gx-sr th[scope=row]{min-width:9em}
.graph .gx-sr :is(th,td){padding:8px 16px 8px 0;border-bottom:1px solid var(--g-grid);text-align:left;vertical-align:top;font-weight:400}
.graph .gx-sr :is(thead,[data-head]) th{color:var(--g-muted)}
.graph .gx-sr [data-head] th{padding-top:24px}
.graph-asks{display:flex;flex-wrap:wrap;align-content:flex-start;column-gap:20px;margin:6px 0 -8px;color:var(--g-ink);font:500 14px/20px var(--pf-font-body,Inter,system-ui,sans-serif)}.graph-asks :is(.graph-see,.graph-ask){min-width:44px;margin:0;text-align:left}
@container (max-width:619px){.graph-asks[data-how]{min-height:88px}.graph-asks[data-how=long]{min-height:108px}.graph-asks[data-how]>.graph-see,.graph[data-line] .graph-asks>.graph-ask{flex-basis:100%}}
.graph-ask[aria-disabled=true]{opacity:.5;text-decoration:none;cursor:default}
:is(html,body):has(.graph-see):not(:has([data-editor])){overflow-anchor:none}
.graph-asks[data-open=how]{position:sticky;bottom:0;background:var(--g-ground)}
.graph-asks[data-open=how]>button{display:none}
.graph-bar{display:flex;flex-wrap:wrap;column-gap:20px;width:100%}
.graph-bar p{flex:1 0 100%;order:-1;min-height:40px;margin:0;font:inherit}
[data-how=long] .graph-bar p{min-height:60px}
.graph-bar :last-child{margin-left:auto}
@container (min-width:620px){.graph-bar{flex-wrap:nowrap;align-items:center}.graph-asks .graph-bar p{flex:1;min-height:0}}
@media (prefers-reduced-motion:no-preference){[data-told] [data-layer]:not([data-layer=ground],[data-layer=marks]) :is(use,path,circle,rect,line){animation:graph-in .5s}[data-told] [class*=gx-till]:not(text){transition:display .5s allow-discrete}}
@keyframes graph-in{from{opacity:0}}
.graph .gx-plot[data-as-sent]{transform-origin:0 0}
.graph .gx-more summary{min-height:44px;align-content:center}
.graph .gx-sr :focus-visible{outline:2px solid var(--g-focus)}
.gx-jumps[data-held]{visibility:hidden}
.gx-foot [data-size=phone],.gx-foot [data-size=mid]{display:none}
@container (max-width:624px){.gx-foot [data-size=wide]{display:none}.gx-foot [data-size=mid]{display:inline}}
@container (max-width:479px){.gx-foot [data-size=mid]{display:none}.gx-foot [data-size=phone]{display:inline}}
.graph[data-line] .gx-plot[data-main]>[data-size=phone]:not(:only-child)>.gx{width:320px}.graph[data-line] .gx-plot[data-main]>[data-size=mid]:not(:only-child)>.gx{width:480px}.graph[data-line] .gx-plot[data-main]>[data-size=wide]:not(:only-child)>.gx{width:640px}
.graph[data-plate] .gx-plot[data-main]>[data-size=phone]:not(:only-child)>.gx{width:296px}.graph[data-plate] .gx-plot[data-main]>[data-size=mid]:not(:only-child)>.gx{width:456px}.graph[data-plate] .gx-plot[data-main]>[data-size=wide]:not(:only-child)>.gx{width:616px}
@media screen{.graph .gx-plot>[data-size]>.gx{height:var(--h,auto)}}
@media (scripting:none){.graph .gx-plot>[data-size]>.gx{height:auto}.graph-see,.graph-asks,.gx-jumps[data-held]{display:none}.graph .gx-plot>[data-size]:not(:only-child)>.gx{width:min(100%,var(--w-size))}.graph [data-size=phone]{--w-size:425px}.graph [data-size=mid]{--w-size:624px}.graph [data-size=wide]{--w-size:864px}}
@media (prefers-contrast:more){.graph{--g-strong:var(--g-strong-more)!important;--g-soft:var(--g-soft-more)!important}}
@media (forced-colors:active){.graph{${READER_VARS}}.graph .gx-tip i{forced-color-adjust:none}}
@media print{.graph{${onPaper};--g-strong:var(--g-strong-paper)!important;--g-soft:var(--g-soft-paper)!important;break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}.graph .gx-plot[data-as-sent]{width:auto!important;transform:none!important}.graph-see,.graph-asks,.gx-jumps,.graph .gx-more summary{display:none}.graph .gx-foot,.graph .gx-foot p,.graph .gx-more{font-size:11px}.graph .gx-foot{margin-top:10px;padding-top:7px}.graph .gx-more ul{padding:0;list-style:none}.graph .gx-more li{display:inline}.graph .gx-more li::after{content:" "}.graph[data-line] :is(.gx-says,.gx-each){display:inline}.graph[data-line] .gx-says::after{content:". "}}`;
