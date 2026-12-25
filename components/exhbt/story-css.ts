/*
 * How a project's story is drawn (decision 0053): one line, from the first step to the graph's own marked line. It is a
 * stylesheet and no script, so it is all there as the page arrives. Every colour, face and corner is the look's
 * (story-look.ts, themeStyle), and the line is the graph's strong colour, so the two are one thing.
 *
 * Every step draws its own piece of the line, so steps can be moved, added and taken away. --x, --lw and --bead are
 * chosen so that every edge falls on a whole pixel: on a half, two pieces of one line can round apart.
 *
 * The last stretch belongs to the graph, because only the graph knows its height (components/graphs/meets.ts). It is
 * hung from the meeting point and drawn upwards, longer than any page, and .st-land cuts it off at its own top, where
 * the steps leave off. A browser that can't do that shows the line stopping at the finding, as it does with no graph.
 */

const DOTS = "radial-gradient(circle,var(--line) 2.1px,transparent 2.5px) 0 0/100% 10px no-repeat round";
const HEAD = "font-family:var(--font-display);font-weight:var(--pf-title-weight,var(--pf-display-weight,600));font-stretch:var(--pf-display-stretch,normal);color:var(--pf-heading,var(--color-ink))";
const TRACK = "var(--pf-tracking,-.035em)";

export const STORY_CSS = `
.st{container:story/inline-size;min-width:0}
.st-in{--line:var(--st-line);--x:9px;--lw:6px;--gut:38px;--bead:18px;--row:44px;--turn:60px;--say:56px;--r:26px;--lh:1.5;--nx:24px;--py:16px;--at:.6875rem;--ring:20px;--f:clamp(1.4375rem,7.3cqi,1.6875rem);--mid:calc(10px + var(--f)*var(--dk)*.575);--corner:var(--pf-radius-button,999px);color:var(--pf-ink,var(--color-ink));font-size:1.0625rem;line-height:var(--lh);overflow-wrap:anywhere}
.st-name{margin-bottom:4px}
.st-steps{list-style:none;margin:0;padding:0}
.st-part,.st-turn{position:relative}
.st-part::before,.st-turn::before{content:"";position:absolute;left:calc(var(--x) - var(--lw)/2);top:0;bottom:-1px;width:var(--lw);background:var(--line)}
.st-steps>li:first-child>.st-part::before{top:calc(var(--row)/2)}
.st-s{position:relative;min-height:var(--row);padding:calc((var(--row) - 1.5em)/2) 0 calc((var(--row) - 1.5em)/2) var(--gut);font-weight:600;line-height:1.5}
.st-gap{word-spacing:.4em}
.st-x{display:inline-block;font-weight:400;color:var(--pf-soft,var(--color-graphite))}
.st-num{${HEAD};font-size:calc(1.28em*var(--dk));line-height:0;letter-spacing:-.02em;white-space:nowrap}
.st-bead{position:absolute;left:calc(var(--x) - var(--bead)/2);top:calc((var(--row) - var(--bead))/2);width:var(--bead);height:var(--bead);background:var(--line);border-radius:var(--corner)}
.st-part .st-d{padding:0 0 12px var(--gut)}
.st-mine{display:inline-block;padding:0 .55em;font-size:.8125rem;font-weight:600;line-height:1.5;border-radius:var(--corner);background:var(--xp-highlight,var(--st-pen));color:var(--xp-highlight-ink,inherit)}

/* The site's own sheet sets a size, a line and a colour on every paragraph. On a screen a story's are set by where they stand, as drawn. */
@media screen{:where(.st:not([data-story=tile]) :is(.st-s,.st-d>p,.st-t,.st-say,.st-body>p)){font-size:inherit;line-height:inherit;color:inherit}}

[data-story] summary{display:block;list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
[data-story] summary::-webkit-details-marker{display:none}
[data-story] summary:focus-visible{outline:0;box-shadow:none}
[data-story] summary:focus-visible .st-w{outline:2.5px solid var(--pf-focus,var(--pf-accent,var(--color-jade)));outline-offset:3px;border-radius:4px}
.st-w{display:inline-block;text-wrap:balance;min-width:0;max-width:100%;overflow-wrap:anywhere}
.st-d{color:var(--pf-soft,var(--color-graphite));text-wrap:pretty}.st-d>p+p{margin-top:6px}
/* The quiet words that are always there: under a turn, and under what was found. */
.st-say{color:var(--pf-soft,var(--color-graphite));text-wrap:pretty}
/* A graph's own words break where they do on any page: broken anywhere, a number at the end of its scale took two lines. */
.st-in figure{overflow-wrap:break-word}
.st-nb{white-space:nowrap}
@container story (max-width:10rem){.st-nb{white-space:normal}}
[data-story] .st-chev{display:inline-block;width:8px;height:8px;margin:0 4px 0 9px;vertical-align:.2em;border:solid var(--pf-faint,var(--color-slate));border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s}
[data-story] details[open]>summary .st-chev{transform:translateY(5px) rotate(225deg)}
.st-hl{color:inherit;background:linear-gradient(transparent 52%,var(--st-pen,transparent) 52% 90%,transparent 90%);padding:0 .07em;margin:0 -.07em;-webkit-box-decoration-break:clone;box-decoration-break:clone;text-decoration:underline max(1.5px,.09em) var(--st-under,transparent);text-underline-offset:.12em}

.st-turn{min-height:var(--turn)}
.st-turn::before{top:calc(var(--turn) - 1px)}
/* A turn is one moment of the work, so its words are a step's own size, level with the middle of the bend. */
.st-t{position:relative;padding:calc((var(--turn) - 1.5em)/2) 0 0 var(--say);font-weight:600;line-height:1.5}
.st-turn .st-say{padding:0 0 14px var(--say)}
/* Its box starts on a whole pixel, at the line's own edge, and the drawing half a line in. On a half the browser would round it, a step to one side. */
.st-bend{position:absolute;left:calc(var(--x) - var(--lw)/2);top:0;height:var(--turn);width:auto;padding-left:calc(var(--lw)/2);overflow:visible}
.st-bend path{fill:none;stroke:var(--line);stroke-width:var(--lw);vector-effect:non-scaling-stroke}

.st-land{position:relative;padding-left:var(--gut)}
.st-f{${HEAD};font-size:calc(var(--f)*var(--dk));line-height:1.15;letter-spacing:${TRACK};padding-top:10px;text-wrap:balance;margin:0}
.st-land[data-long]{--mid:calc(10px + .84375rem*var(--dk))}
.st-land[data-long] .st-f{font-size:calc(1.3125rem*var(--dk));line-height:1.28}
.st-land .st-say{padding-top:6px}
.st-fig{margin-top:16px}

.st-end{position:absolute;inset:0 auto 0 0;pointer-events:none}
.st-end>b{position:absolute}
.st-end>b:first-child{left:calc(var(--x) - var(--lw)/2);top:-1px;width:var(--lw);height:var(--mid);background:var(--line)}
.st-end>b:nth-child(2){--w:calc(var(--bead) + 6px);left:calc(var(--x) - var(--w)/2);top:calc(var(--mid) - var(--w)/2);width:var(--w);height:var(--w);background:var(--line);border-radius:var(--corner)}
.st-end>b:nth-child(3){left:calc(var(--x) - var(--lw)/2);top:calc(var(--mid) + 15px);bottom:0;width:var(--lw);background:${DOTS}}
.st-in:not([data-goes]) .st-end>b:nth-child(3){display:none}
.st-steps[data-stops]>li:last-child>:last-child::before{bottom:auto;height:calc(var(--row)/2)}
.st-steps[data-stops]>li:only-child>.st-part::before{display:none}

.st-come{position:absolute;z-index:-1;top:calc(var(--my)/var(--mh)*100%);bottom:0;left:calc(var(--x) - var(--gut) - var(--pad,0px));width:calc(var(--gut) + var(--pad,0px) - var(--x) + var(--mx)*min(1px,100%/var(--mw)));pointer-events:none}
.st-in .st-come{display:none}
.st-come>b{position:absolute;box-sizing:border-box}
@supports selector(:has(a)) and (overflow:clip){
.st-land:has(.st-come){overflow-y:clip}
.st-land:has(.st-come) .st-come{display:block}
.st-land:has(.st-come)>.st-end{display:none}
}
.st-come>b:first-child{left:calc(var(--lw)/-2);bottom:calc(100% - var(--lw)/2);width:var(--r);height:6000px;border:solid var(--line);border-width:0 0 var(--lw) var(--lw);border-bottom-left-radius:var(--r)}
.st-come>b:nth-child(2){left:calc(var(--r) - var(--lw)/2 - .5px);right:0;top:calc(var(--lw)/-2);height:var(--lw);background:var(--line);clip-path:polygon(0 0,26px calc(50% - 1.25px),100% calc(50% - 1.25px),100% calc(50% + 1.25px),26px calc(50% + 1.25px),0 100%)}
.st-come::after{content:"";position:absolute;right:-3.5px;top:-3.5px;width:7px;height:7px;border-radius:50%;background:var(--line)}
.st-come[data-through]>b:nth-child(2){clip-path:none}
.st-come[data-through=end]::after{right:calc(var(--bead)/-2);top:calc(var(--bead)/-2);width:var(--bead);height:var(--bead);border-radius:var(--corner)}
.st-come[data-through=people]::after{display:none}
.st-come>b:nth-child(3){left:calc(var(--lw)/-2);top:calc(var(--lw)/2 + 8px);bottom:calc(-1*var(--pad,0px));width:var(--lw);background:${DOTS}}
.st-in:not([data-goes]) .st-come>b:nth-child(3){display:none}

.graph[data-line] .gx-plot{isolation:isolate;margin-top:16px}
.graph[data-line] .gx-plot>div:first-child,.graph[data-line] .gx-plot>[data-size]{position:relative}
.graph[data-line] .gx-box:has(.gx-plot[data-main]){padding:var(--pad,0px);margin-top:calc(var(--pad,0px)*1.25);background:var(--st-plate,none);border-radius:var(--pf-radius-box,0px)}
.graph[data-line] .gx-plot[data-main] .gx-t:not(.gx-halo){stroke:var(--g-ground);stroke-width:5px;stroke-linejoin:round;paint-order:stroke}
.graph[data-line] .st-come[data-through=end]+svg .gx-axis{stroke:none}
.graph[data-line] .gx-plot[data-main]>[data-size]{display:none}
.graph[data-line] .gx-plot[data-main]>[data-size=small]{display:block}
@container (min-width:320px){.graph[data-line] .gx-plot[data-main]>[data-size=small]{display:none}.graph[data-line] .gx-plot[data-main]>[data-size=phone]{display:block}}
@container (min-width:480px){.graph[data-line] .gx-plot[data-main]>[data-size=phone]{display:none}.graph[data-line] .gx-plot[data-main]>[data-size=mid]{display:block}}
@container (min-width:640px){.graph[data-line] .gx-plot[data-main]>[data-size=mid]{display:none}.graph[data-line] .gx-plot[data-main]>[data-size=wide]{display:block}}
@container (min-width:296px){.graph[data-plate] .gx-plot[data-main]>[data-size=small]{display:none}.graph[data-plate] .gx-plot[data-main]>[data-size=phone]{display:block}}
@container (min-width:456px){.graph[data-plate] .gx-plot[data-main]>[data-size=phone]{display:none}.graph[data-plate] .gx-plot[data-main]>[data-size=mid]{display:block}}
@container (min-width:616px){.graph[data-plate] .gx-plot[data-main]>[data-size=mid]{display:none}.graph[data-plate] .gx-plot[data-main]>[data-size=wide]{display:block}}
/* The levels go on from where the line comes in, so they are its colour. */
.graph[data-line] .gx-level,.st .hg-fig .gx-level{--c:var(--g-strong)}
.graph[data-line] .gx-foot{margin-top:14px;padding-top:12px}
.graph[data-line] .gx-says{font-weight:600;margin:0}
.graph[data-line] .gx-more p{margin:0}
.graph[data-line] .gx-minis{margin-top:18px}

.st-also{position:relative}
.st-land:has(.st-come) .st-also::before{content:"";position:absolute;left:calc(var(--x) - var(--gut) - var(--lw)/2);top:0;bottom:0;width:var(--lw);background:${DOTS}}
.st-in:not([data-goes]) .st-also::before{display:none}
.st-also>summary{min-height:44px;padding:9px 0;margin-top:0}
.st-also .st-d{padding:0 0 12px;color:var(--pf-ink,var(--color-ink))}

/*
 * What follows the graph: a row for each part, its name and then its words, with a rule between two. The name is the page's
 * quiet label, as in the facts beside it. The dots run down past the rows to the ring, and the next step stands at it.
 */
.st-more{position:relative;padding:var(--py) 0 var(--py) var(--gut)}
.st-more+.st-more::after{content:"";position:absolute;left:var(--gut);right:0;top:0;border-top:1px var(--pf-rule-style,solid) var(--xp-rule,var(--color-line))}
.st-land+.st-more{padding-top:var(--nx)}
.st-more:not(:has(~.st-more)){padding-bottom:0}
.st-label{font-family:inherit;font-weight:400;font-size:.875rem;line-height:1.5;letter-spacing:normal;color:var(--pf-soft,var(--color-graphite));margin:0 0 4px;text-wrap:balance}
.st-body{min-width:0;text-wrap:pretty}
.st-body strong{font-weight:700}
.st-list{list-style:none;margin:0;padding:0}
.st-list>li+li{margin-top:.6em}
.st-more:has(~[data-part=next])::before,.st-more[data-part=next]>b{content:"";position:absolute;left:calc(var(--x) - var(--lw)/2);top:0;bottom:0;width:var(--lw);background:${DOTS}}
.st-more>i{position:absolute;left:calc(var(--x) - var(--ring)/2);top:calc(var(--py) + var(--at) - var(--ring)/2);width:var(--ring);height:var(--ring);border:calc(var(--lw)*.72) solid var(--line);border-radius:var(--corner)}
.st-more[data-part=next]>b{bottom:auto;height:calc(var(--py) + var(--at) - var(--ring)/2 - 4px)}
.st-land+.st-more>i{top:calc(var(--nx) + var(--at) - var(--ring)/2)}
.st-land+.st-more>b{height:calc(var(--nx) + var(--at) - var(--ring)/2 - 4px)!important}
.st-skills{list-style:none;margin:0;padding:0}
/* A skill of two words stays in one piece. */
.st-skills li{display:inline-block;margin-right:.3em}.st-skills li:not(:last-child)::after{content:","}

@media screen{@container story (min-width:560px){
.st:not([data-story=tile]) .st-in{--x:10.5px;--lw:7px;--gut:46px;--bead:21px;--row:48px;--say:60px;--lh:1.55;--nx:32px;--py:20px;--at:.875rem;--ring:23px;--f:2.1875rem;font-size:1.125rem}
.st:not([data-story=tile]) :is(.st-s,.st-t){font-size:1.1875rem}
.st-more{display:grid;grid-template-columns:9rem minmax(0,1fr);column-gap:1.25rem;align-items:baseline}
.st-more>.st-body{grid-column:2}
.st-label{margin:0}
.st:not([data-story=tile]) .st-f{line-height:1.09}
.st:not([data-story=tile]) .st-land[data-long]{--mid:calc(10px + 1rem*var(--dk))}
.st:not([data-story=tile]) .st-land[data-long] .st-f{font-size:calc(1.625rem*var(--dk));line-height:1.23}
}}

.st[data-story=tile] .st-in{--x:6.5px;--lw:3px;--gut:27px;--bead:13px;--row:34px;--r:16px;--turn:34px}
.st[data-story=tile] .st-s{font-weight:400}
.st[data-story=tile] .st-fall{display:none}
@container story (min-width:600px){
.st[data-story=tile] .st-in:has(.st-come){--gap:var(--st-gap,36px);display:grid;grid-template-columns:var(--st-words,minmax(0,23rem)) minmax(0,1fr);column-gap:var(--gap);align-items:stretch}
.st[data-story=tile] .st-in:has(.st-come) .st-words{display:flex;flex-direction:column}
.st[data-story=tile] .st-in:has(.st-come) .st-fall{display:block;flex:1;min-height:20px;margin:0 calc(var(--r) - var(--gap)/2) 0 calc(var(--x) - var(--lw)/2);border:solid var(--line);border-width:0 0 var(--lw) var(--lw);border-bottom-left-radius:var(--r)}
.st[data-story=tile] .st-in:has(.st-come) .st-land{padding-left:0;overflow:visible;align-self:end}
.st[data-story=tile] .st-in:has(.st-come) .st-come{left:calc(var(--gap)/-2);width:calc(var(--gap)/2 + var(--mx)*min(1px,100%/var(--mw)))}
.st[data-story=tile] .st-in:has(.st-come) .st-come>b:first-child{left:calc(var(--lw)/-2);top:calc(var(--lw)/-2);bottom:auto;height:calc(50% + var(--lw)/2 + .5px);border-width:var(--lw) 0 0 var(--lw);border-radius:var(--r) 0 0 0}
.st[data-story=tile] .st-in:has(.st-come) .st-come>b:nth-child(3){display:block;left:auto;right:calc(100% - var(--lw)/2);top:50%;bottom:0;width:calc(var(--r) + 1px);border:solid var(--line);border-width:0 var(--lw) var(--lw) 0;border-bottom-right-radius:var(--r);background:none}
}

@media (hover:hover){[data-story] summary:hover .st-w{text-decoration:underline;text-decoration-thickness:1.5px;text-decoration-color:var(--st-soft-line);text-underline-offset:5px}[data-story] summary:hover .st-chev{border-color:var(--pf-ink,var(--color-ink))}}
@supports (interpolate-size:allow-keywords){[data-story]{interpolate-size:allow-keywords}[data-story] details::details-content{height:0;overflow:clip;transition:height .24s cubic-bezier(.2,.7,.2,1),content-visibility .24s allow-discrete}[data-story] details[open]::details-content{height:auto}}
@media (prefers-reduced-motion:reduce){[data-story] *,[data-story] *::before,[data-story] *::after,[data-story] details::details-content{transition:none!important}}
@media (prefers-contrast:more){.st-in{--line:var(--st-line-more)}}
/* The line keeps its shape in the reader's own colours. Only what is drawn opts out: words inside anything that did would keep the look's ink, on black. */
@media (forced-colors:active){.st-in{--line:CanvasText}.st-in :is(.st-bead,.st-end,.st-end b,.st-come,.st-come b,.st-more>i,.st-more>b,.st-fall,.st-bend),.st-in :is(.st-part,.st-turn,.st-also,.st-more)::before{forced-color-adjust:none}.st-hl{background:Mark;color:MarkText}}

@media print{
[data-story] *,[data-story] *::before,[data-story] *::after,[data-story] details::details-content{transition:none!important}
[data-story] details::details-content{display:block;content-visibility:visible;height:auto!important;block-size:auto!important}
.st .st-in{--line:var(--st-line-paper);--x:6px;--lw:4px;--gut:34px;--bead:12px;--row:25px;--turn:36px;--say:42px;--r:20px;--lh:1.36;--nx:10px;--py:6px;--at:9px;--ring:12px;--f:21px;font-size:14px}
[data-story] .st-chev,.st .st-also>summary,.st .graph-see{display:none!important}
.st .st-steps{margin-top:0}
.st .st-in,.st .graph{--st-plate:none!important;--pad:0px!important}
.st .st-s{font-size:14.5px;padding:3px 0 2px var(--gut);line-height:20px}
.st .st-part details{display:flow-root;padding-left:var(--gut)}.st .st-part summary{float:left;padding-right:14px;margin-left:calc(-1*var(--gut))}.st .st-part .st-d{padding:3px 0 2px;overflow:hidden;min-width:13em;line-height:19px}.st .st-d>p+p{margin-top:0}
.st .st-t{font-size:14.5px;line-height:20px;padding-top:calc((var(--turn) - 20px)/2)}.st .st-say{line-height:19px}.st .st-turn .st-say{padding-bottom:5px}.st .st-land .st-say{padding-top:2px}
.st .st-f{font-size:calc(var(--f)*var(--dk));padding-top:5px;line-height:1.15}.st .st-land,.st .st-land[data-long]{--mid:calc(5px + var(--f)*var(--dk)*.575)}.st .st-land[data-long] .st-f{font-size:calc(17px*var(--dk));line-height:22px}.st .st-land[data-long]{--mid:calc(5px + 11px)}
.st .st-come>b:nth-child(3),.st .st-end>b:nth-child(3),.st .st-more>b,.st .st-more::before,.st .st-also::before{left:calc(var(--x) - 1.5px)!important;width:0!important;background:none!important;border-left:3px dotted var(--line)}
.st .st-come>b:nth-child(3){left:-1.5px!important}.st .st-also::before{left:calc(var(--x) - var(--gut) - 1.5px)!important}
.st .graph[data-line] .gx-plot{margin-top:9px}
.st .st-also .st-d{padding:4px 0 0}.st .graph[data-line] .gx-foot{display:none}.st .st-more{display:grid;grid-template-columns:150px minmax(0,1fr);column-gap:14px;align-items:baseline;break-inside:avoid}.st .st-label{margin:0;font-size:12px;line-height:16px}.st :is(.st-body,.st-body>p){font-size:13px;line-height:18px}.st .st-list>li+li{margin-top:1px}
/* A graph's last mark may stand a little past its own axis. */
.st .st-fig{padding-right:3px}
.st .graph[data-line] :is(.gx-foot,.gx-each,.gx-says,.gx-more){font-size:12px;line-height:16px;margin-top:2px;padding-top:0;border:0}
/* Five steps and all they can hold is the longest story there is. Its lines stand a little closer, and it is still one sheet. */
.st .st-in:has(.st-steps>li:nth-child(5)) .st-part .st-d{padding:2px 0 0;line-height:16px}.st .st-in:has(.st-steps>li:nth-child(5)){--py:2px;--nx:4px;--turn:32px;--row:23px;--f:18px}.st .st-in:has(.st-steps>li:nth-child(5)) .graph[data-line] .gx-plot{margin-top:4px}.st .st-in:has(.st-steps>li:nth-child(5)) .st-turn .st-say{padding-bottom:2px}.st .st-in:has(.st-steps>li:nth-child(5)) .st-s{padding-block:2px 1px;font-size:13.5px}
.st .graph[data-line] .gx-minis{margin-top:8px}
}
`.trim();

/** The page round it: the person, the story, then the facts. On a laptop the person and the facts stand in a column beside it. */
export const STORY_PAGE_CSS = `
.st-page{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
.st-page .xp-title.xp-title{margin-top:0;font-size:calc(clamp(1.625rem,7.6cqi,2.25rem)*var(--dk))}
@container main (min-width:42rem){.st-page .xp-title.xp-title{font-size:calc(var(--title-wide,3.375rem)*.8333)}}
.st-page .xp-context{margin-top:10px}
@container main (min-width:42rem){.st-page .xp-context{margin-top:16px}}
.st-page .st-facts{margin-top:20px}
.st-page .xp-section:has(>.st){margin-top:14px}
@media screen{
@container xp (max-width:47.99rem){
.st-page .st-who .xp-card{padding:0;gap:12px;background:none;border:0;box-shadow:none}
.st-page .st-who .xp-avatar{margin:0;zoom:.6875}
.st-page .st-who .xp-avatar::before,.st-page .st-who .xp-avatar::after{display:none}
.st-page .st-who .xp-name{font-size:1.0625rem;line-height:1.3}
.st-page .st-who .xp-name+p{margin-top:0}
}
@container xp (min-width:48rem){
.st-page{grid-template:"who main" auto "facts main" 1fr/13.5rem minmax(0,1fr);gap:0 2.25rem}
.st-page .st-who{grid-area:who}.st-page>.\\@container\\/main{grid-area:main}.st-page .st-facts{grid-area:facts;margin-top:0}
}
}
@media print{
main:has(.st-page),main:has(.st-page)+div{padding-bottom:0}
.st-page{grid-template:"who facts" auto "main main" auto/52mm minmax(0,1fr);gap:0 6mm}
.st-page .st-who{grid-area:who}.st-page .st-facts{grid-area:facts;margin:0;--pf-button-height:34px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-flow:dense;grid-auto-rows:min-content;align-content:start;gap:0 5mm}.st-page .st-facts>dl{display:contents}.st-page .st-facts>dl>:last-child{grid-column:3;grid-row:span 2}.st-page .st-facts>dl+div{grid-column:1/span 2;margin-top:8px}.st-page>.\\@container\\/main{grid-area:main;border-top:1px solid var(--xp-rule);padding-top:7px;margin-top:7px}
.st-page .st-who .xp-card{padding:6px 0 0 6px;background:none;border:0}
.st-page .xp-title.xp-title{font-size:calc(1.75rem*var(--dk))}
.st-page .xp-context{margin-top:4px}
.st-page .xp-section:has(>.st){margin-top:6px}
}
`.trim();
