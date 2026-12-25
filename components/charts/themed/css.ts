/*
 * How a new theme's graphs are laid out and dressed (ThemedChart.tsx, decision 0047). Every colour, face, line and size
 * is one of the theme's variables (lib/theme-vars.ts); `data-axis` says which of the eight ways the axes are drawn.
 * It goes on the page with the graph, so a page on an earlier look never loads it. Sizes are in rem where paper has to
 * shrink them with the rest of the page.
 */
import { ROOMS, type RoomId } from "./lay";

const px = (name: string) => `calc(var(${name})*1px)`;
const LINE = px("--pf-result-line-width");
const AXIS = "var(--pf-axis-colour)";
/** The graph's own ground behind letters, so a line never runs through a word. */
const HALO = "text-shadow:0 0 2px var(--pf-figure),0 0 2px var(--pf-figure),0 0 3px var(--pf-figure),0 0 4px var(--pf-figure)";
const NOTE = "font:var(--pf-note-font);letter-spacing:var(--pf-note-track);font-stretch:var(--pf-note-stretch)";
const DISPLAY = "font-family:var(--font-display);font-stretch:var(--pf-display-stretch)";
const at = (axis: string, rest = "") => `.tc[data-axis=${axis}] ${rest}`;

/** What the server worked out for each room (lay.ts), and when a graph is in it. On a project's own page a wide one is taller. */
const WHEN: Record<RoomId, readonly [within: string, graph: string]> = {
  s: ["@media screen{@container (max-width:27.99rem){", ".tc"],
  m: ["@media screen{@container (min-width:28rem) and (max-width:35.99rem){", ".tc"],
  l: ["@media screen{@container (min-width:36rem){", ".tc:not(.xp-figure .tc)"],
  t: ["@media screen{@container (min-width:36rem){", ".xp-figure .tc"],
  p: ["@media print{", ".tc"],
};
function inRoom({ id }: { id: RoomId }): string {
  const [within, g] = WHEN[id];
  const own = ["il", "ir", "fh", "mw"].map((v) => `--${v}:var(--${v}-${id})`).join(";");
  return `${within}${g} .tc-run{${own}}${g} .tc-num{--y:var(--y-${id})}${g} [data-off~=${id}]{display:none}${g} [data-low~=${id}]{margin-top:16px}${id === "p" ? "}" : "}}"}`;
}

export const THEMED_CSS = `
.tc{container-type:inline-size;margin:0;color:var(--pf-ink);--foot:30px;--room:0px}
.tc i{font-style:normal}
.tc>.sr-only{top:0}
.tc figcaption{display:grid;gap:8px}
.tc-title{${DISPLAY};font-weight:var(--pf-title-weight);font-size:1.25rem;line-height:1.16;letter-spacing:-.015em;color:var(--pf-heading);text-align:left;text-wrap:balance;overflow-wrap:anywhere}
.tc-keys{display:flex;flex-wrap:wrap;gap:5px 18px;margin:0;font-size:.9375rem;line-height:1.35;color:var(--pf-ink)}
.tc-keys>span{display:inline-flex;align-items:center;gap:6px}
.tc-keys .tc-mark{flex:none;width:18px;height:18px}
.tc-keyline{position:relative;display:inline-flex;align-items:center;justify-content:center;width:34px;height:18px}
.tc-keyline .tc-mark{position:relative}
.tc-parts{margin:0 0 12px}
.tc-parts i{flex:none;width:11px;height:11px;border-radius:min(3px,var(--pf-radius-box))}
.tc-each{margin:2px 0 0;font-size:.8125rem;gap:2px 12px}.tc-each i{width:9px;height:9px}
.tc-draw{margin-top:16px}
.tc-note{margin:10px 0 0;font-size:.875rem;line-height:1.4;color:var(--pf-soft)}
.tc-what{margin:0 0 8px;${NOTE};font-size:.875rem;text-transform:var(--pf-note-case);color:var(--pf-soft)}
.tc-under-axis{margin:4px 0 0;text-align:center}
.tc-mark{display:block;overflow:visible}
.tc-under{fill:var(--pf-figure);stroke:var(--pf-figure);stroke-linejoin:round}
.tc-ring{fill:var(--pf-figure);stroke:var(--pf-ink);stroke-width:1.5}
.tc-core{fill:var(--pf-finding-core-colour)}
.tc :is([data-role=finding],[data-role=third]){--c:var(--pf-finding-colour)}.tc [data-role=many]{--c:var(--pf-many-colour)}.tc [data-role=missed]{--c:var(--pf-missed-colour)}
.tc[data-quiet] [data-role=third]{--c:var(--pf-missed-colour)}
.tc-parts i,.tc-stack i{background:var(--c)}.tc-parts i[data-role=third],.tc-stack i[data-role=third]{background:repeating-linear-gradient(115deg,var(--c) 0 1.5px,transparent 1.5px 4px);box-shadow:inset 0 0 0 1px var(--c)}

.tc-lanes[data-room]{--room:4.25rem}.tc-lanes[data-below]{--before:4.25rem}
.tc-rows{position:relative;padding-bottom:var(--foot)}
.tc-behind{position:absolute;inset:0 0 var(--foot);display:grid}
.tc-plot{position:relative;min-width:0}
:is(.tc-behind .tc-plot,.tc-lane-box){margin-right:var(--room);margin-left:var(--before,0px)}
.tc-row{position:relative;display:grid;padding-block:5px}
.tc-label{min-width:0;font-size:.9375rem;line-height:1.3;color:var(--pf-soft);overflow-wrap:anywhere;text-wrap:balance}
.tc-label{padding-left:9px}[data-parted] .tc-label{padding-left:0}.tc-label>span{background:var(--pf-figure);padding-right:6px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.tc-lane-box{position:relative;min-width:0}
.tc-lane{position:relative;height:1.375rem}.tc-lane+.tc-lane{margin-top:-2px}.tc-tall{height:2rem}
.tc-stem{position:absolute;top:50%;height:${LINE};min-width:1px;translate:0 -50%;background:var(--c)}
.tc-at{position:absolute;top:50%;width:0;height:0}.tc-at>.tc-mark{position:absolute;left:-10px;top:-10px}
.tc-stack{position:absolute;left:0;top:50%;translate:0 -50%;display:flex;gap:2px;height:11px;border-radius:0 min(4px,var(--pf-radius-box)) min(4px,var(--pf-radius-box)) 0;overflow:hidden}.tc-stack i{min-width:2px;flex:1 1 0}
:is(.tc-val,.tc-num,.tc-name){position:absolute;white-space:nowrap;font-size:.875rem;line-height:1.2;font-variant-numeric:tabular-nums lining-nums;color:var(--pf-ink);${HALO}}
.tc [data-strong]{font-weight:700}
.tc-val{top:50%;translate:0 -50%}@container (max-width:27.99rem){.tc-val:is([data-over=phone],[data-over=all]){right:calc(100% - var(--zero) + 9px)!important}}@container (min-width:28rem){.tc-val:is([data-over=wide],[data-over=all]){right:calc(100% - var(--zero) + 9px)!important}}
.tc-change{position:absolute;right:0;bottom:calc(5px + 1rem);translate:0 50%;font-size:.9375rem;font-weight:600;font-variant-numeric:tabular-nums lining-nums}
.tc-lanes:has(.tc-change){--room:3.5rem}
@container (min-width:28rem){.tc-row,.tc-behind{grid-template-columns:8.5rem minmax(0,1fr);column-gap:14px}.tc-row{align-items:center}.tc-behind .tc-plot{grid-column:2}.tc-label{line-height:1.25;padding-left:0}.tc-label>span{background:none;padding:0}}

.tc-zero{position:absolute;inset-block:0;width:1px;background:${AXIS}}.tc-part.tc-part{display:none;top:4px;left:var(--zero)}
@container (max-width:27.99rem){[data-parted] .tc-behind .tc-zero{display:none}[data-parted] .tc-part.tc-part{display:block}[data-parted] .tc-row:last-child .tc-part.tc-part{bottom:-5px}}
.tc-axis{position:absolute}.tc-foot{left:0;right:0;top:100%}.tc-side{right:100%;top:0;bottom:0}
.tc-axis i{position:absolute;background:${AXIS}}
.tc-foot i{top:0;width:1px;height:5px}.tc-side i{right:0;height:1px;width:5px}
.tc-foot .tc-minor{height:3px}.tc-side .tc-minor{width:3px}
.tc-axis b{position:absolute;font:var(--pf-axis-font);font-size:.8125rem;letter-spacing:var(--pf-axis-track);font-stretch:var(--pf-axis-stretch);font-variant-numeric:tabular-nums lining-nums;white-space:nowrap;color:var(--pf-soft)}
.tc-foot b{top:9px;left:0;translate:-50% 0}.tc-foot b[data-end]{translate:-100% 0}
.tc-side b{right:10px;top:0;translate:0 -50%}
.tc-field{padding:14px 14px 34px 46px}@container (max-width:27.99rem){.tc-field{padding-bottom:48px}}
.tc-field .tc-plot{height:13rem}
${ROOMS.map(inRoom).join("\n")}
.tc-field.tc-run{padding:24px 8px calc(var(--fh)*1px) var(--side)}
.tc-data{position:absolute;inset-block:0;left:calc(var(--il)*1px);right:calc(var(--ir)*1px)}
@media screen{@container (max-width:27.99rem){.tc-run .tc-foot b{font-size:.75rem}}}
.tc-run .tc-foot b{white-space:normal;width:max-content;max-width:calc(var(--mw,999)*1px);text-align:center;line-height:1.2}
.tc-line{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.tc-line polyline{fill:none;stroke:var(--c);stroke-width:${LINE};stroke-linejoin:round;stroke-linecap:var(--pf-result-line-cap)}
.tc-line:not([data-role=finding]) polyline{stroke-width:max(1.8px,${px("--pf-other-line-width")})}
.tc-line .tc-gap.tc-gap{stroke:var(--pf-figure);stroke-width:${px("--pf-result-line-gap")}}
.tc-num{translate:-50% calc(-50% + var(--y)*1px)}.tc-num[data-side=before]{translate:calc(-100% - 12px) calc(-50% + var(--y)*1px)}.tc-num[data-side=after]{translate:12px calc(-50% + var(--y)*1px)}
.tc-num:not([data-strong]),.tc-who{color:var(--pf-soft)}.tc [data-strong] .tc-who{color:inherit}
.tc-who{display:none}@media screen{@container (min-width:36rem){.tc-who{display:inline}.tc[data-direct] .tc-keys{display:none}}}
.tc-name{left:12px;top:0;translate:0 -50%}.tc-name[data-side^=left]{left:auto;right:12px}.tc-name[data-side$=below]{translate:0 3px}.tc-name[data-side$=above]{translate:0 calc(-100% - 3px)}
@container (max-width:27.99rem){.tc-name{white-space:normal;width:max-content;max-width:6.5rem}.tc-name[data-side^=left]{text-align:right}}

.tc-grid{position:absolute;inset:0;pointer-events:none}.tc-grid i{position:absolute;background:var(--pf-line)}.tc-gx{inset-block:0;width:1px}.tc-gy{inset-inline:0;height:1px}
.tc:is([data-axis=ticks],[data-axis=frame],[data-axis=ruler],[data-axis=wall]) .tc-grid{display:none}
${at("ticks", ".tc-side i")}{background:none}
${at("frame", ".tc-plot::after")}{content:"";position:absolute;inset:0;border:1px solid ${AXIS};pointer-events:none}
${at("frame", ".tc-lanes:has(.tc-tall) .tc-plot::after")}{border-width:0 0 1px}${at("frame", ".tc-foot i")}{top:auto;bottom:0}${at("frame", ".tc-foot b")}{top:calc(100% + 6px)}${at("frame", ".tc-side i")}{right:auto;left:100%}${at("frame", ".tc-side b")}{right:calc(100% + 7px)}
${at("frame", ".tc-zero")}{display:none}
${at("ell", ".tc-grid i")}{background:none}${at("ell", ".tc-gy")}{border-top:1.5px dotted var(--pf-edge)}${at("ell", ".tc-gx")}{border-left:1.5px dotted var(--pf-edge)}
${at("ell", ".tc-foot")}{border-top:1.5px solid ${AXIS}}${at("ell", ".tc-side")}{border-right:1.5px solid ${AXIS}}
${at("ruler", ".tc-foot")}{border-top:1px solid ${AXIS}}${at("ruler", ".tc-side")}{border-right:1px solid ${AXIS}}${at("ruler", ".tc-foot .tc-tick")}{height:8px}${at("ruler", ".tc-foot b")}{top:12px}
${at("scalebar", ".tc-grid i")}{opacity:.7}${at("scalebar", ".tc-tick")}{background:none}
${at("scalebar", ".tc-seg")}{background:none;box-shadow:inset 0 0 0 1px ${AXIS}}${at("scalebar", ".tc-seg:nth-child(odd)")}{background:${AXIS}}${at("scalebar", ".tc-foot .tc-seg")}{top:2px;height:4px}${at("scalebar", ".tc-side .tc-seg")}{right:2px;width:4px}
${at("rows", ".tc-foot")}{height:4px;border-block:1px solid ${AXIS}}${at("rows", ".tc-foot i")}{top:4px}${at("rows", ".tc-foot b")}{top:7px}${at("rows", ".tc-gx")}{display:none}${at("rows", ".tc-side")}{border-right:1px solid ${AXIS}}
${at("rows", ".tc-row+.tc-row")}{border-top:1px solid var(--pf-line)}
${at("paper", ".tc-grid")}{background:linear-gradient(90deg,var(--pf-line) 1px,transparent 1px) var(--sq-left,0) 0/var(--sq,calc(100%/var(--nx)/4)) 100%,linear-gradient(0deg,var(--pf-line) 1px,transparent 1px) 0 100%/100% calc(100%/var(--ny)/4);opacity:.62}${at("paper", ".tc-grid i")}{background:var(--pf-edge)}
${at("paper", ".tc-foot::before")}{content:"";position:absolute;left:0;right:-10px;top:0;height:1px;background:${AXIS}}${at("paper", ".tc-foot::after")}{content:"";position:absolute;right:-11px;top:-3px;width:6px;height:6px;border:solid ${AXIS};border-width:1px 1px 0 0;rotate:45deg}
${at("paper", ".tc-side::before")}{content:"";position:absolute;top:-10px;bottom:0;right:0;width:1px;background:${AXIS}}${at("paper", ".tc-side::after")}{content:"";position:absolute;right:-3px;top:-10px;width:6px;height:6px;border:solid ${AXIS};border-width:1px 0 0 1px;rotate:45deg}
${at("wall", ".tc-axis i")}{background:none}${at("wall", ".tc-axis b")}{color:var(--pf-ink)}${at("wall", ".tc-zero")}{width:2.5px}

/* On a Medium tile (SmallChart.tsx): no scale and no title, its rows sharing the height there is. A line keeps to a height, or a tall tile would make a small fall look steep. */
.tc.tc-small{flex:1;min-width:0;display:flex;flex-direction:column}
.tc-small .tc-keys{gap:3px 14px;margin-bottom:8px;font-size:.875rem;line-height:1.3}
.tc.tc-small .tc-draw{flex:1 0 auto;position:relative;display:flex;flex-direction:column;justify-content:space-evenly;margin-top:0}
.tc-small .tc-zero{left:calc(var(--l) + (100% - var(--l) - var(--r))*var(--at))}
.tc-thin{position:relative;flex:1 0 13px;max-height:36px;display:flex;flex-direction:column;justify-content:center}.tc-thin[data-told]{flex:none;max-height:none}
.tc-thin .tc-label{padding-left:0;font-size:.875rem;line-height:1.2}.tc-zero~.tc-thin .tc-label{padding-left:8px}.tc-thin .tc-lane{flex:1;height:auto;margin:0 var(--r) 0 var(--l)}.tc-thin[data-told] .tc-lane{flex:none;height:1.375rem}
.tc-small .tc-draw:has(>.tc-shape){justify-content:flex-start}.tc-shape{position:relative;flex:1 0 96px;max-height:190px;margin:9px var(--r) 9px var(--l)}
.tc-ends{display:flex;justify-content:space-between;margin:0 calc(var(--r) - 6px) 0 calc(var(--l) - 6px);font:var(--pf-axis-font);font-size:.8125rem;letter-spacing:var(--pf-axis-track);font-stretch:var(--pf-axis-stretch);line-height:1.2;color:var(--pf-soft)}

.tc-numbers{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 20px;margin-top:4px}
.tc-numbers>div{container-type:inline-size;min-width:0}
.tc-number{margin:0;${DISPLAY};font-weight:var(--pf-display-weight);font-size:min(3rem,calc(100cqi/(var(--len)*.62)));line-height:1;letter-spacing:-.03em;white-space:nowrap;font-variant-numeric:lining-nums;color:var(--pf-heading)}
.tc-number span{display:inline-block}
.tc-says{margin:9px 0 0;font-family:var(--pf-font-second);font-size:.9375rem;line-height:1.32;text-wrap:balance}
.tc-from{margin:3px 0 0;font-size:.875rem;color:var(--pf-soft)}
.tc-numbers [data-main] .tc-number{color:var(--pf-accent)}
.tc-numbers:is([data-dress=stroke],[data-dress=dimension],[data-dress=double],[data-dress=box],[data-dress=huge]) [data-main] .tc-number{color:var(--pf-heading)}
[data-dress=stroke] [data-main] .tc-number span{padding-inline:3px;margin-inline:-3px;background:linear-gradient(var(--pf-action),var(--pf-action)) 0 92%/100% .36em no-repeat}
[data-dress=dimension] .tc-number span{padding-bottom:12px;background:linear-gradient(currentColor,currentColor) 0 calc(100% - 4px)/100% 1px no-repeat,linear-gradient(currentColor,currentColor) 0 100%/1px 9px no-repeat,linear-gradient(currentColor,currentColor) 100% 100%/1px 9px no-repeat}
.tc-numbers[data-dress=dimension] [data-main] .tc-number{color:var(--pf-accent)}
[data-dress=double] .tc-number span{padding-bottom:6px;border-bottom:4px double var(--pf-rule)}
[data-dress=box] .tc-number{font-size:min(2.125rem,calc((100cqi - 28px)/(var(--len)*.6)))}[data-dress=box] .tc-number span{padding:9px 12px;border:1.6px solid var(--pf-edge)}[data-dress=box] [data-main] .tc-number span{border-color:var(--pf-accent)}
[data-dress=huge] .tc-number{font-size:min(6.5rem,calc(100cqi/(var(--len)*.46)));line-height:.8}
@container (min-width:34rem){.tc-numbers[data-n="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}.tc-numbers[data-n="4"]{grid-template-columns:repeat(4,minmax(0,1fr))}}

.tc-table{width:100%;border-collapse:collapse;font-size:.9375rem;line-height:1.35;overflow-wrap:break-word}
.tc-wide:focus-visible{outline:2px solid var(--pf-focus);outline-offset:3px}@media screen{.tc-wide{overflow-x:auto}}@media print{.tc-table{overflow-wrap:anywhere}}
.tc-table caption{margin-bottom:12px}
.tc-table :is(th,td){padding:8px 12px 8px 0;border-bottom:1px solid var(--pf-line);text-align:left;vertical-align:baseline;font-weight:400}.tc-table :is(th,td):not(:first-child){text-align:right}.tc-table :is(th,td):last-child{padding-right:0}
.tc-table thead th{border-color:var(--pf-rule);${NOTE};font-size:.8125rem;text-transform:var(--pf-note-case);color:var(--pf-soft)}
@container (max-width:27.99rem){.tc-table[data-tight]{font-size:.8125rem}.tc-table[data-tight] thead th{font-size:.75rem;letter-spacing:0}.tc-table[data-tight] :is(th,td){padding-right:8px}.tc-table[data-tight] :is(th,td):last-child{padding-right:0}}
.tc-table [data-figure]{font-variant-numeric:tabular-nums lining-nums}
.tc-table [data-main] :is(th,td){font-weight:700;color:var(--pf-heading)}.tc-table .tc-mark{display:inline-block;vertical-align:-5px;margin:0 6px 0 -3px}
.tc[data-axis=frame] .tc-table{border-block:1px solid var(--pf-rule)}.tc[data-axis=frame] tbody tr:last-child>*,.tc[data-axis=wall] tbody tr:last-child>*{border-bottom:0}
.tc[data-axis=rows] tbody tr:last-child>*{border-bottom:4px double var(--pf-rule)}
.tc[data-axis=wall] thead th{border-bottom:3px solid var(--pf-rule)}
.tc[data-axis=paper] .tc-table :is(th,td){padding-inline:10px;border:1px solid var(--pf-edge)}

/* A reader's own contrast theme: the marks and the axes in its colours. The words go into them by themselves. */
@media (forced-colors:active){.tc{--pf-ink:CanvasText;--pf-heading:CanvasText;--pf-figure:Canvas;--pf-finding-colour:CanvasText;--pf-finding-core-colour:Canvas;--pf-finding-edge-colour:CanvasText;--pf-many-colour:GrayText;--pf-missed-colour:GrayText;--pf-axis-colour:color-mix(in srgb,CanvasText 60%,Canvas);--pf-edge:color-mix(in srgb,CanvasText 60%,Canvas);--pf-line:color-mix(in srgb,CanvasText 35%,Canvas)}.tc-stem,.tc-stack i,.tc-parts i,.tc-axis i,.tc-zero,.tc-grid i{forced-color-adjust:none}.tc-axis b{forced-color-adjust:auto}}
@media print{.tc{--foot:20px}.tc>.sr-only{font-size:1px;line-height:1px}.tc-glow{display:none}.tc-draw{margin-top:8px}.tc figcaption{gap:3px}.tc-title{font-size:1.1rem}.tc-row{padding-block:1px}.tc-tall{height:1.7rem}.tc-change{bottom:calc(1px + .85rem)}.tc-axis b{font-size:.75rem}.tc-foot b{top:6px}.tc-field .tc-plot{height:30mm}${at("frame", ".tc-field .tc-plot")}{height:36mm}${at("frame", ".tc-run .tc-plot::after")}{border-width:0 0 1px 1px}.tc-note{margin-top:4px;font-size:.75rem;line-height:1.3}.tc-field{padding:16px 12px 24px 40px}.tc-field.tc-run{padding-top:16px}.tc-numbers{gap:10px 14px}.tc-number,[data-dress=huge] .tc-number{font-size:min(2.6rem,calc(100cqi/(var(--len)*.62)))}.tc-table :is(th,td){padding-block:3px}:is(.tc-val,.tc-num,.tc-name){text-shadow:none}}
@media print{${at("paper", ".tc-foot::before")}{right:0}${at("paper", ".tc-foot::after")}{right:-1px}}
@media print{@container (max-width:27.99rem){.tc-behind+.tc-row{padding-top:6px}}}
`.trim();
