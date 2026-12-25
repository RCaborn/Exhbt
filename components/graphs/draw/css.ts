import { THEME_VARS } from "@/lib/graphs/limits";

const v = (name: string) => {
  const t = THEME_VARS.find((q) => q.name === name);
  if (!t) throw new Error(name);
  return `var(${name}, ${t.fallback})`;
};

/**
 * Every colour, face, corner, line width and line end the graph has. All of them are the theme's
 * variables, so a look changes a graph by setting them and the drawing never knows.
 *
 * The readout and the handle are glass, by the site's one recipe (decision 0043): the same blur, -webkit- first or
 * the build drops the plain one, only where the browser has it, and solid for less transparency, more contrast and
 * forced colours. On paper they aren't there.
 *
 * In a reader's contrast theme a browser changes the letters of a page and leaves a drawing's own colours be, so the
 * theme's variables are set to the reader's there. Dark and light stay two shades of one colour, and the greys stay grey.
 *
 * Of the widths the server drew, the one nearest its box is shown, up to a quarter larger or a seventh smaller, so a
 * box up to 864 px wide has a gap of 24 px at its side at most. The sizes are for drawings of 340, 520 and 720 px. A
 * figure that `feel` will redraw (`live`) is shown at its own size until then: rows keep their height at any width, so
 * the page under them stays where it is.
 */
export const GRAPH_CSS = `
.gx-figure{position:relative;margin:0;color:${v("--g-ink")};font-family:${v("--g-font")}}
.gx-title{margin:0;font-family:${v("--g-font-figures")};font-weight:600;font-size:clamp(24px,4.6cqi,34px);line-height:1.08;letter-spacing:-.03em;text-wrap:balance}.gx-keep{white-space:nowrap}.gx-part-s{display:inline-block}
.gx-each{margin:8px 0 0;font-size:16px;line-height:1.38;color:${v("--g-muted")};text-wrap:pretty}
.gx-plot{position:relative;margin-top:20px;border-radius:${v("--g-radius")};outline-offset:6px;touch-action:pan-y;-webkit-tap-highlight-color:transparent}
.gx-plot:focus-visible{outline:2px solid ${v("--g-focus")}}
.gx-minis{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:30px}
.gx-minis[data-n="1"]{grid-template-columns:1fr}
.gx-mini h4{margin:0;font-size:17px;font-weight:600;line-height:1.25;letter-spacing:-.012em}
.gx-mini .gx-plot{margin-top:12px}
.gx-foot{margin-top:22px;padding-top:13px;border-top:1px solid ${v("--g-grid")};font-size:15px;line-height:1.42;color:${v("--g-muted")}}
.gx-foot b{font-weight:600;color:${v("--g-ink")}}
.gx-foot p{margin:0;text-wrap:pretty}.gx-foot p+p{margin-top:5px;font-size:14px}.gx-foot .gx-told:not(:has(span:not(:empty))){display:none}.gx-foot:not(:has([data-tested],p span:not(:empty))){padding-top:3px}
.gx-more{margin-top:4px;font-size:14px}.gx-more summary{display:inline-block;padding:7px 0;cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}.gx-more summary:focus-visible{outline:2px solid ${v("--g-focus")};outline-offset:3px}.gx-more ul{margin:2px 0 0;padding-left:18px}.gx-more li+li{margin-top:3px}
.gx-box{container-type:inline-size}
@container (min-width:560px){.gx-part{display:inline-block}}
@container (max-width:519px){.gx-minis{grid-template-columns:1fr;gap:26px}.gx-each,.gx-foot{font-size:15px}}
.gx-plot>[data-size]:not(:only-child){display:none}.gx-plot>[data-size=wide]:not(:only-child){display:block}
@container (max-width:624px){.gx-plot:has(>[data-size=mid])>[data-size=wide]{display:none}.gx-plot>[data-size=mid]:not(:only-child){display:block}}
@container (max-width:449px){.gx-plot>[data-size]:not(:only-child){display:none}.gx-plot>[data-size=phone]:not(:only-child){display:block}}
@container (max-width:519px){.gx-plot:not(:has(>[data-size=mid]))>[data-size]:not(:only-child){display:none}.gx-plot:not(:has(>[data-size=mid]))>[data-size=phone]:not(:only-child){display:block}}
.gx-figure:not([data-live]) .gx-plot>[data-size=phone]:not(:only-child)>.gx{width:min(100%,425px)}.gx-figure:not([data-live]) .gx-plot>[data-size=mid]:not(:only-child)>.gx{width:min(100%,624px)}.gx-figure:not([data-live]) .gx-plot>[data-size=wide]:not(:only-child)>.gx{width:min(100%,864px)}
@container (max-width:479px){[data-live] .gx-plot>[data-size]:not(:only-child){display:none}[data-live] .gx-plot>[data-size=phone]:not(:only-child){display:block}}
.gx{display:block;max-width:100%;height:auto;overflow:visible;font-family:${v("--g-font")};-webkit-user-select:none;user-select:none}
.gx-t{fill:${v("--g-ink")}}
.gx-b{font-weight:600}
.gx-f{font-family:${v("--g-font-figures")};font-weight:600;letter-spacing:-.025em}
.gx-mute{fill:${v("--g-muted")}}
.gx-halo{stroke:${v("--g-ground")};stroke-width:calc(${v("--g-halo")}*1.2);stroke-linejoin:round;paint-order:stroke}
.gx-soft,.gx-s-soft{--c:${v("--g-soft")}}.gx-strong,.gx-s-strong{--c:${v("--g-strong")}}.gx-quiet,.gx-s-quiet{--c:${v("--g-quiet")}}.gx-ink,.gx-s-ink{--c:${v("--g-ink")}}.gx-pale,.gx-s-pale{--c:color-mix(in oklab,${v("--g-quiet")} 66%,${v("--g-ground")})}
.gx-s-deep{--c:color-mix(in oklab,${v("--g-soft")} 82%,${v("--g-strong")})}
.gx-m{fill:none;stroke:var(--c);stroke-width:var(--w)}
.gx-dot{stroke-linecap:round}.gx-block{stroke-linecap:square;stroke-width:calc(var(--w)*.86)}
.gx-fill{fill:var(--c)}.gx-dash{fill:var(--c);stroke:var(--c);stroke-width:2.2px;stroke-linejoin:round}.gx-under{--c:${v("--g-ground")};stroke:var(--c)}
.gx-l{fill:none;stroke:${v("--g-ink")};stroke-width:${v("--g-hair")};stroke-linecap:${v("--g-cap")};stroke-linejoin:round}
.gx-grid{stroke:${v("--g-grid")}}
.gx-tick,.gx-axis{stroke:${v("--g-faint")}}
.gx-frame{stroke:${v("--g-frame")}}
.gx-hair{stroke:var(--c);stroke-linecap:butt}.gx-faded{opacity:.62}
.gx-guide{stroke-dasharray:${v("--g-guide-dash")};stroke-width:calc(${v("--g-hair")}*1.25)}
.gx-guide-back{stroke:${v("--g-ground")};stroke-width:calc(${v("--g-line")}*2.6)}
.gx-fine{stroke:var(--c);stroke-width:var(--w);stroke-linecap:butt}
.gx-dots{stroke-dasharray:1 4.5;stroke-linecap:round;stroke-width:${v("--g-line")}}
.gx-run{stroke:var(--c);stroke-width:calc(${v("--g-line")}*1.15)}
.gx-span{stroke-width:calc(${v("--g-line")}*2.4);stroke-linecap:butt}
.gx-level{stroke-width:calc(${v("--g-line")}*1.25)}
.gx-mean,.gx-mid{stroke-width:calc(${v("--g-line")}*1.2);stroke-linecap:butt}
.gx-whisk{stroke:var(--c);stroke-width:calc(${v("--g-hair")}*1.35);stroke-linecap:butt}
.gx-lead{stroke-width:${v("--g-hair")}}
.gx-gap{stroke-dasharray:3 4;stroke-width:calc(${v("--g-hair")}*1.2)}
.gx-arrow,.gx-range{stroke-width:${v("--g-line")}}.gx-range{stroke:color-mix(in oklab,var(--c) 80%,${v("--g-ink")})}
.gx-stem{fill:none;stroke:var(--c);stroke-width:var(--w);stroke-linecap:butt}
.gx-ring{fill:none;stroke:${v("--g-ink")};stroke-width:${v("--g-line")}}
.gx-ring-back{fill:none;stroke:${v("--g-ground")};stroke-width:calc(${v("--g-line")}*2.6)}
.gx-open{fill:${v("--g-ground")};stroke:${v("--g-faint")};stroke-width:${v("--g-line")}}
.gx-veil{fill:${v("--g-ground")};opacity:.66}
.gx-window{fill:none;stroke:${v("--g-ink")};stroke-width:${v("--g-line")};rx:min(7px,${v("--g-radius")});cursor:grab}
.gx-till-groups,.gx-till-finding{display:none}
.gx[data-at=marks] .gx-till-groups,.gx:is([data-at=marks],[data-at=groups],[data-at=guides]) .gx-till-finding{display:inline}
.gx[data-at=ground]>g:is([data-layer=marks],[data-layer=groups],[data-layer=guides],[data-layer=finding]),
.gx[data-at=marks]>g:is([data-layer=groups],[data-layer=guides],[data-layer=finding]),
.gx[data-at=groups]>g:is([data-layer=guides],[data-layer=finding]),.gx[data-at=guides]>g[data-layer=finding]{display:none}
.gx:not([data-at=finding]) :is(.gx-strong,.gx-s-strong){--c:${v("--g-soft")}}.gx:not([data-at=finding]) :is(.gx-ink,.gx-s-ink){--c:${v("--g-muted")}}.gx:not([data-at=finding])>[data-layer=marks]>.gx-fine.gx-s-ink{--c:${v("--g-quiet")}}
.gx:not([data-at=finding]) .gx-hush{font-weight:400}.gx:not([data-at=finding]) .gx-hush.gx-f{font:400 15px ${v("--g-font")};letter-spacing:0}.gx:not([data-at=finding]) .gx-hush.gx-heavy{font-weight:600}.gx:not([data-at=finding]) .gx-level-till{opacity:1!important}.gx:not([data-at=finding]) .gx-dim{fill:${v("--g-muted")}}
.gx-over{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.gx-tip{position:absolute;left:0;top:0;z-index:2;max-width:min(280px,92%);padding:10px 15px 11px;border-radius:${v("--g-radius")};background:${v("--g-ground")};box-shadow:0 0 0 1px ${v("--g-tip-edge")},${v("--g-tip-shadow")};pointer-events:none;font-size:15px;line-height:1.36;color:${v("--g-ink")};opacity:0;visibility:hidden}
.gx-tip[data-on]{opacity:1;visibility:visible}
.gx-tip b{display:block;font-family:${v("--g-font-figures")};font-weight:600;font-size:20px;line-height:1.16;letter-spacing:-.02em}
.gx-tip span{display:flex;align-items:center;gap:7px}.gx-tip i{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c)}
.gx-grip{background:${v("--g-ground")}}
@supports ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))){.gx-tip,.gx-grip{background:${v("--g-tip")};-webkit-backdrop-filter:blur(9px) saturate(1.7);backdrop-filter:blur(9px) saturate(1.7)}}
.gx-grip{position:absolute;display:flex;align-items:center;justify-content:center;gap:8px;width:58px;height:34px;margin:0;padding:0;border:0;border-radius:999px;color:${v("--g-ink")};box-shadow:0 0 0 1px ${v("--g-tip-edge")},${v("--g-tip-shadow")};cursor:grab;touch-action:none;transition:scale .3s cubic-bezier(.3,1.9,.5,1)}
.gx-grip::before{content:"";position:absolute;inset:-7px -12px}
.gx-grip svg{width:8px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.gx-drag .gx-grip{scale:.94;cursor:grabbing}.gx-drag{cursor:grabbing}
.gx-jumps{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.gx-jumps button{height:44px;padding:0 17px;border:0;border-radius:999px;background:none;color:${v("--g-ink")};font:500 15px/1 ${v("--g-font")};box-shadow:inset 0 0 0 1px ${v("--g-faint")};cursor:pointer}
.gx-jumps button:focus-visible{outline:2px solid ${v("--g-focus")};outline-offset:3px}
.gx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (prefers-reduced-transparency:reduce),(prefers-contrast:more),(forced-colors:active){.gx-tip,.gx-grip{background:${v("--g-ground")};-webkit-backdrop-filter:none;backdrop-filter:none}}
@media (forced-colors:active){.gx-tip,.gx-grip{border:1px solid}.gx-tip i{forced-color-adjust:none}
.gx-figure,.gx{--g-ground:Canvas!important;--g-ink:CanvasText!important;--g-muted:CanvasText!important;--g-faint:CanvasText!important;--g-frame:CanvasText!important;--g-focus:Highlight!important;--g-strong:color-mix(in oklab,Highlight 62%,CanvasText)!important;--g-soft:color-mix(in oklab,Highlight 80%,Canvas)!important;--g-quiet:color-mix(in oklab,CanvasText 46%,Canvas)!important;--g-grid:color-mix(in oklab,CanvasText 32%,Canvas)!important}}
@media (prefers-contrast:more) and (forced-colors:none){.gx-each,.gx-foot{color:${v("--g-ink")}}.gx-mute{fill:${v("--g-ink")}}.gx-grid{stroke:${v("--g-faint")}}.gx-tick,.gx-axis,.gx-frame{stroke:${v("--g-ink")}}.gx-open{stroke:${v("--g-ink")}}
.gx-soft,.gx-s-soft{--c:color-mix(in oklab,${v("--g-soft")} 78%,${v("--g-ink")})}.gx-strong,.gx-s-strong{--c:color-mix(in oklab,${v("--g-strong")} 70%,${v("--g-ink")})}.gx-quiet,.gx-s-quiet{--c:color-mix(in oklab,${v("--g-quiet")} 62%,${v("--g-ink")})}.gx-pale,.gx-s-pale{--c:color-mix(in oklab,${v("--g-quiet")} 92%,${v("--g-ink")})}}
@media (prefers-reduced-motion:reduce){.gx-grip{transition:none}}
@media print{.gx-more::details-content{content-visibility:visible;block-size:auto}.gx-tip,.gx-grip,.gx-jumps,.gx-over{display:none}}
`.trim();
