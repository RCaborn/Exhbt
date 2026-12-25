import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import { homePaper } from "./home-paper";

/*
 * How each new theme lays out a person's home page (ThemedHome.tsx, decision 0047), after the prototype Rory chose from.
 * It goes on the page as text beside the markup, the shared part and the page's own theme, so an earlier look loads none
 * of it. Colours, faces, sizes and shadows are the theme's variables (lib/theme-vars.ts); what is written here is where
 * things sit. The page is measured by its own width (`@container`), since it is also drawn small in the editor.
 */

/** Where a page has room for a laptop's arrangement, and the theme's `-wide` sizes start. */
export const WIDE = "860px";
const wide = (css: string) => `@container (min-width:${WIDE}){${css}}`;
const still = (css: string) => `@media (prefers-reduced-motion:no-preference){${css}}`;

/** Each size the page reads, by a short name that takes the wide value where there is room. */
const SIZES = { name: "type-name", intro: "type-intro", status: "type-status", title: "type-tile-title", word: "type-tile-word", text: "type-tile-text", foot: "type-foot", face: "photo-size", pad: "tile-pad", gap: "tile-gap" };
const sizes = (at: string) => Object.entries(SIZES).map(([k, v]) => `--${k}:var(--pf-${v}${at})`).join(";");
const STRETCH = "font-stretch:var(--pf-display-stretch)";
const RULE = "1px solid var(--pf-rule)";
const EDGE = "1px solid var(--pf-edge)";

/** The name's size: on one line where it fits at three quarters of its size or more, on more where it doesn't, and never as small as the words under it. Field's greeting takes it too, so it is never larger than the name. The sizes come from the letters' own widths (lib/name-widths.ts), so the browser is told not to round each letter to a whole pixel, as Chromium does on a screen with one pixel to a CSS pixel: a long name came out a tenth wider than its line. */
const NAME_SIZE =
  "display:block;text-rendering:geometricPrecision;--line:calc(var(--room)*var(--snug)/var(--one));font-size:max(1.375rem,min(1em,calc(var(--room)*var(--snug)/var(--two)),max(var(--line),min(1em,(.78em - var(--line))*999))))";

export const SHARED_CSS = `
.nh{${sizes("")};--side:clamp(20px,4cqi,40px);--w:calc(min(1200px,100cqi) - 2*var(--side));font-variant-numeric:lining-nums}
${wide(`.nh{${sizes("-wide")}}`)}
.nh-w{width:100%;max-width:1200px;margin-inline:auto;padding-inline:var(--side)}
/* One ring, in the theme's colour and corner, in place of the site's. */:where(.nh) :focus-visible{outline:2px solid var(--pf-focus);outline-offset:4px;box-shadow:none;border-radius:min(6px,var(--pf-radius-box))}
.nh-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 14px;min-height:58px;padding-top:8px;font-size:15px;color:var(--pf-soft)}
.nh-top p{min-width:0;overflow-wrap:anywhere}.nh-top ul{display:flex;gap:16px;margin-left:auto}
.nh-top a{display:inline-flex;align-items:center;min-height:44px;text-decoration:underline;text-decoration-color:var(--pf-faint);text-decoration-thickness:1px;text-underline-offset:4px}.nh-top a:hover{color:var(--pf-ink)}
.nh-hero{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;align-items:center;justify-items:start;padding-block:12px 30px}
.nh-hero>*{grid-column:1/-1;min-width:0}
.nh-face{grid-column:1}
.nh-hero{--snug:.97}.nh-name{grid-column:2;width:100%;--room:calc(var(--w) - var(--face) - 24px);font:var(--pf-display-weight) var(--name) var(--font-display);${STRETCH};text-transform:var(--pf-name-case);color:var(--pf-heading)}
.nh-hi>span{${NAME_SIZE}}.nh-name>span{${NAME_SIZE};letter-spacing:var(--pf-tracking);overflow-wrap:anywhere;text-wrap:balance}
[data-script=other]>.nh-name>span{letter-spacing:0;line-height:1.2}[data-crowded]>.nh-name>span{line-height:1.2}
@container (max-width:859.9px){.nh .nh-hero[data-stack]>.nh-name{grid-area:2/1/3/-1;margin-top:14px;--room:var(--w)}}
.nh-bio{position:relative;max-width:31em;margin-top:16px;font:400 var(--intro) var(--pf-font-body);color:var(--pf-soft);text-wrap:pretty;overflow-wrap:break-word}
.nh-bio p{font:inherit}.nh-para+.nh-para{margin-top:.6em}.nh-bio .nh-line{text-wrap:wrap;font-weight:600;color:var(--pf-ink)}.nh-line+.nh-para{margin-top:.25em}
.nh-status{display:flex;flex-wrap:wrap;gap:4px 22px;margin-top:14px;font:400 var(--status) var(--pf-font-body);color:var(--pf-soft)}
.nh-status [data-study]{font-weight:600;color:var(--pf-ink)}
.nh-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:var(--pf-button-height);margin-top:20px;padding:0 24px;border-radius:var(--pf-radius-button);background:var(--pf-action);color:var(--pf-action-ink);box-shadow:var(--pf-button-shadow);font:600 16.5px/1 var(--pf-font-body);white-space:nowrap}
@media (hover:hover){.nh-btn:hover{background:var(--pf-action-hover)}}${still(`.nh-btn{transition:scale .3s cubic-bezier(.3,1.7,.5,1),background-color .2s}.nh-btn:active{scale:.965;transition-duration:.09s}`)}
${wide(`.nh-top{min-height:72px;padding-top:0}.nh-hero{padding-block:26px 52px;column-gap:28px}.nh-bio{margin-top:20px}.nh-status{margin-top:16px}.nh-btn{margin-top:26px}`)}

.nh-tiles{padding-block:0}.nh-tiles[data-next]{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap)}.nh-tiles[data-next]::before{content:""}.nh-rest>ul{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap)}.nh-both{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap)}
.nh-rest>ul>li{min-width:0}.nh-tile{--graph:var(--graph-p);position:relative;display:flex;flex-direction:column;min-width:0;height:100%;padding:var(--pad)}
.nh-words{min-width:0}.nh-title{font:var(--pf-title-weight) var(--title) var(--font-display);${STRETCH};letter-spacing:-.02em;color:var(--pf-heading);text-wrap:balance;overflow-wrap:break-word}
.nh-title>:is(a,span){display:block}.nh-title a::after{content:"";position:absolute;inset:0;z-index:1}.nh-title a:focus-visible{outline:0}.nh-title a:focus-visible::after{outline:2px solid var(--pf-focus);outline-offset:4px;border-radius:var(--corner,0)}
@media (hover:hover){.nh-tile:hover .nh-title a{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:5px}}
.nh-text{margin-top:5px;font:400 var(--text) var(--pf-font-body);color:var(--pf-soft);text-wrap:pretty}
.nh-text .nh-f{font:var(--pf-title-weight) 1.4em/1 var(--font-display);${STRETCH};letter-spacing:-.01em;color:var(--pf-heading)}
.nh-small{display:flex;align-items:flex-start;gap:6px;margin-top:9px;font-size:14px;line-height:1.35;color:var(--pf-soft)}.nh-small svg{flex:none;margin-top:1.5px}
.nh-n{color:var(--pf-heading);font-variant-numeric:lining-nums;white-space:nowrap}
.nh-fig{flex:1 1 auto;display:grid;align-content:center;min-width:0}.nh-fig img{display:block;max-width:100%;max-height:var(--graph);margin-inline:auto;border-radius:min(10px,var(--pf-radius-box))}
.nh-fig .tc-title{font:var(--pf-note-font);font-stretch:var(--pf-note-stretch);letter-spacing:var(--pf-note-track);text-transform:var(--pf-note-case);line-height:1.3;color:var(--pf-soft)}
.nh-steps{display:grid}.nh-steps li{position:relative;padding:0 0 13px 24px;font-size:16px;line-height:1.35;color:var(--pf-ink)}.nh-steps li::before{content:"";position:absolute;z-index:1;left:2px;top:6px;width:9px;height:9px;border-radius:min(50%,var(--pf-radius-box));background:var(--pf-tick)}.nh-steps li:not(:last-child)::after{content:"";position:absolute;left:6px;top:12px;bottom:-6px;border-left:${RULE};opacity:.5}.nh-steps li:last-child{padding-bottom:0;font-weight:600}
[data-words=above]>.nh-fig{order:3}[data-words=above]>.nh-n{order:2}[data-words=below]>.nh-words{order:2}[data-words=below]>.nh-fig{order:1}[data-words=below]>.nh-n{order:3}
[data-words=above]>.nh-fig{margin-top:14px}[data-words=below]:not([data-plain])>.nh-words{margin-top:12px}
${wide(`
.nh-rest>ul,.nh-both{grid-template-columns:repeat(12,minmax(0,1fr))}.nh-both{grid-template-rows:repeat(var(--rows),auto)}
.nh-tile{--graph:var(--graph-w)}
.nh-rest>ul>li{grid-column:var(--from,auto)/span var(--span,6)}
.nh-both>.nh-best{z-index:1;grid-area:1/var(--from)/2/span var(--span)}.nh-both>.nh-rest,.nh-both>.nh-rest>ul{display:grid;grid-area:1/1/-1/-1;grid-template:subgrid/subgrid}.nh-both>.nh-rest>ul>li{grid-row:var(--row)}
[data-words-wide=above]>.nh-fig{order:3}[data-words-wide=below]>.nh-fig{order:1;margin-top:0}[data-words-wide=below]>.nh-words{order:2}[data-words-wide=below]:not([data-plain])>.nh-words{margin-top:12px}
.nh-tile:is([data-words-wide=left],[data-words-wide=right]):not([data-plain]){display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:14px 34px;align-items:center;align-content:center}
.nh-tile:is([data-words-wide=left],[data-words-wide=right]):not([data-plain])>*{order:0;margin-top:0}
[data-words-wide=right]:not([data-plain])>.nh-fig{grid-area:1/1/3/2}[data-words-wide=right]:not([data-plain])>.nh-words{grid-area:1/2;align-self:end}[data-words-wide=right]:not([data-plain]):not([data-number])>.nh-words{grid-row:1/3;align-self:center}[data-words-wide=right]:not([data-plain])>.nh-n{grid-area:2/2;align-self:start;justify-self:start}
[data-words-wide=left]:not([data-plain])>.nh-fig{grid-column:2}[data-words-wide=left]:not([data-plain])>.nh-words{grid-area:1/1}`)}

.nh [data-section]:is([data-section=about],[data-section=experience],[data-section=quote],[data-section=contact],[data-empty]){max-width:1200px;padding:40px var(--side)}
.nh [data-section]:is([data-section=about],[data-section=experience],[data-section=contact]) h2{font:var(--pf-title-weight) var(--foot) var(--font-display);${STRETCH};letter-spacing:-.02em}
.nh [data-section=about]:has(>div>h2:only-child){grid-template-columns:minmax(0,1fr)}
.nh .nh-tiles+[data-section=about],.nh .nh-tiles+[data-section]{padding-top:64px}
.nh-end{padding-block:40px 48px}.nh-end p{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:14px;color:var(--pf-faint)}.nh-end span{display:inline-flex;align-items:center;gap:6px}
`;

/** A face at the right of the name, on a phone and on a laptop: Drawing and Ledger. */
const FACE_RIGHT = (T: string) => `${T} .nh-hero{grid-template-columns:minmax(0,1fr) auto}${T} .nh-face{grid-area:1/2}${T} .nh-name{grid-area:1/1}`;

/** The `-wide` title size is the opening tile's in these two; the rest take Exhbt's. */
const REST = (T: string) => `${T} .nh-tile:not([data-lead])>.nh-words>.nh-title{font-size:27px;line-height:1.14}`;

/** A long title beside the opening picture comes down to suit its narrow column. */
const FIT = (T: string) => `${T} [data-lead]>.nh-words>.nh-title>:is(a,span){font-size:calc(1em*var(--fit))}`;

const THEME: Record<NewThemeId, (T: string) => string> = {
  // Bricolage Grotesque runs up to a tenth wider when it is small than at the 100px its letters were measured at.
  exhbt2: (T) => `
${T} .nh-hero{--snug:.885}${wide(`${T} .nh-hero{--snug:.93}`)}
${T} .nh-f{background:linear-gradient(var(--pf-highlight),var(--pf-highlight)) 0 88%/100% .42em no-repeat;color:var(--pf-ink)}
${T} .nh-tile{--corner:var(--pf-radius);border-radius:var(--corner);background:var(--pf-card);box-shadow:var(--pf-tile-shadow)}
@media (hover:hover){${T} .nh-tile:hover{translate:0 -4px}}${still(`${T} .nh-tile{transition:translate .4s cubic-bezier(.3,1.4,.5,1)}`)}`,

  plate: (T) => `
${T} .nh-top{justify-content:center;font:italic 400 17px/1.3 var(--pf-font-second)}${T} .nh-top ul{margin-left:0}
${T} .nh-hero{grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center;padding-block:30px 28px}${T} .nh-hero>*{grid-column:1;grid-row:auto}
${T} .nh-hero::before{content:"";position:absolute;inset:0 var(--side) auto;height:4px;border:solid var(--pf-rule);border-width:2px 0 1px}
${T} .nh-face{margin-bottom:26px}${T} .nh-name{--room:var(--w)}
${T} .nh-bio{max-width:25em;font-family:var(--pf-font-second);font-style:italic;text-wrap:balance}${T} .nh-bio .nh-line{font-family:var(--pf-font-body);font-style:normal;font-weight:500}
${T} .nh-status{justify-content:center;gap:4px 0}${T} .nh-status span+span::before{content:"";display:inline-block;width:4px;height:4px;margin:0 18px 4px;border-radius:50%;background:var(--pf-accent)}
@container (max-width:859.9px){${T} .nh-status:has(span:nth-child(3)){flex-direction:column;align-items:center}${T} .nh-status:has(span:nth-child(3))>span::before{display:none!important}}
${T} .nh-btn{font-size:18px}
${T} .nh-tile{border-top:${RULE}}${T} .nh-text{font-family:var(--pf-font-second);font-style:italic}${T} .nh-f{color:var(--pf-accent)}${T} :is(.nh-title,.nh-text) .nh-f{color:var(--pf-accent)}${T} .nh-text .nh-f{font-style:normal}${T} .nh-bio .nh-f{color:inherit}${T} .nh-small{font-size:16px}
${wide(`${T} .nh-hero{padding-block:44px}${T} [data-words-wide=left]:not([data-plain]){grid-template-columns:230px minmax(0,1fr);align-items:start}${T} [data-lead] .nh-text{margin-top:12px}${REST(T)}${FIT(T)}`)}`,

  field: (T) => `
${T} .nh-hero{align-items:center;padding-block:18px 28px;column-gap:20px}${T} .nh-face{grid-area:1/1;padding-left:5px}${T} .nh-hi{grid-area:1/2;font:var(--pf-display-weight) 30px/1.1 var(--font-display);--room:var(--w);letter-spacing:-.02em;color:var(--pf-heading)}
${T} .nh-name{grid-column:1/-1;--room:var(--w);margin-top:14px}${T} .nh-btn{font-weight:800;font-size:17px}${T} :is(.nh-title,.nh-text) .nh-f{color:var(--pf-accent)}
${T} .nh-tile{background:radial-gradient(circle,var(--pf-faint) 1px,transparent 1.4px) 0 0/8px 4px repeat-x}
${wide(`${T} .nh-hero{padding-block:26px 52px;column-gap:32px}${T} .nh-face{grid-row:1/3}${T} .nh-hi{align-self:end;font:var(--pf-display-weight) var(--name) var(--font-display);--room:calc(var(--w) - var(--face) - 38px);letter-spacing:var(--pf-tracking)}${T} .nh-name{grid-area:2/2;margin-top:0;align-self:start;--room:calc(var(--w) - var(--face) - 38px)}
${T} .nh-tile{--corner:var(--pf-radius);border-radius:var(--corner);background:var(--pf-card);box-shadow:var(--pf-tile-shadow)}${T} [data-words-wide=right]:not([data-plain]){grid-template-columns:minmax(0,1fr) 270px}${T} [data-lead] .nh-text{margin-top:10px}${REST(T)}${FIT(T)}
@media (hover:hover){${T} .nh-tile:hover{translate:0 -4px}}${still(`${T} .nh-tile{transition:translate .4s cubic-bezier(.3,1.4,.5,1)}`)}`)}`,

  drawing: (T) => {
    const line = (at: string, size: string) => `linear-gradient(var(--pf-ink),var(--pf-ink)) ${at}/${size} no-repeat`;
    const corners = ["0 0", "100% 0", "0 100%", "100% 100%"].flatMap((at) => [line(at, "12px 1px"), line(at, "1px 12px")]).join(",");
    const mono = (weight: number, size: string) => `font:${weight} ${size} var(--axis-face)`;
    return `${FACE_RIGHT(T)}
${T} .nh-top{${mono(400, "14.5px/1.3")}}${T} .nh-hero{padding-top:18px;column-gap:18px}${T} .nh-face{padding:10px 11px 10px 0}
${T} .nh-name{--room:calc(var(--w) - var(--face) - 32px)}${T} .nh-name>span{width:fit-content;padding-bottom:14px;background:${line("0 calc(100% - 4px)", "100% 1px")},${line("0 100%", "1px 9px")},${line("100% 100%", "1px 9px")}}
${T} .nh-status{${mono(400, "var(--status)")}}
${T} .nh-btn{gap:14px;font:640 16px/1 var(--font-display);${STRETCH};letter-spacing:.07em;text-transform:uppercase}${T} .nh-btn::after{content:"";width:24px;height:10px;background:currentColor;clip-path:polygon(0 44%,62% 44%,62% 10%,100% 50%,62% 90%,62% 56%,0 56%)}
${T} .nh-tile{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:1fr auto;column-gap:18px;background:${corners},var(--pf-card)}${T} .nh-tile>.nh-fig{grid-area:1/1/2/3}${T} .nh-tile>.nh-words{grid-area:2/1;padding-top:11px}${T} .nh-tile:not([data-number])>.nh-words{grid-column:1/3}
${T} .nh-tile:not([data-plain])::before{content:"";grid-area:2/1/3/3;align-self:start;height:1px;margin-top:12px;background:var(--pf-ink)}${T} .nh-title{letter-spacing:-.005em}
${T} .nh-n{grid-area:2/2;${mono(500, "20px/1.3")};letter-spacing:-.03em;color:var(--pf-accent);margin-top:22px}
${wide(`${T} .nh-hero{padding-top:34px}${T} .nh-face{padding:16px 16px 16px 0}${T} .nh-name>span{padding-bottom:18px}${T} .nh-n{font-size:24px}
${T} [data-words-wide=right]:not([data-plain]){grid-template-columns:minmax(0,7fr) minmax(0,5fr);grid-template-rows:auto auto}${T} [data-words-wide=right]:not([data-plain])::before{display:none}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-fig{grid-area:1/1/3/2}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-words{grid-area:1/2;padding:0}${T} [data-words-wide=right].nh-tile:not([data-plain]):not([data-number])>.nh-words{grid-row:1/3}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-n{grid-area:2/2;margin:0}`)}`;
  },

  night2: (T) => `
${T} .nh-hero{column-gap:20px;padding-block:20px 34px}${T} .nh-name{--room:calc(var(--w) - var(--face) - 34px)}
${T} .nh-tiles{max-width:none;padding-inline:0}${T} .nh-tile{--in:var(--side);background:var(--pf-figure);box-shadow:var(--pf-tile-shadow);padding-inline:var(--in)}
${T} .nh-title{letter-spacing:-.01em}${T} :is(.nh-title,.nh-text) .nh-f{color:var(--pf-accent)}
${wide(`${T} .nh-hero{column-gap:34px;padding-block:44px 62px}${T} .nh-tile{--in:max(calc((100cqi - 1120px)/2),40px)}${T} .nh-tile:not([data-ends]){padding-right:34px}${T} .nh-tile:not([data-starts]){padding-left:34px;border-left:1px solid var(--pf-line)}
${T} [data-starts][data-ends]:not([data-plain])>.nh-words{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:4px 40px;align-items:baseline}${T} [data-starts][data-ends]:not([data-plain]) :is(.nh-text,.nh-small){grid-column:2;margin:0}${T} [data-starts][data-ends]:not([data-plain]) .nh-title{grid-row:1/4}`)}`,

  ledger2: (T) => `${FACE_RIGHT(T)}
${T}{border-top:0}${T} .nh-top::after{content:"";flex-basis:100%;height:1px;background:var(--pf-rule)}${T} .nh-hero{padding-block:20px 24px}
${T} .nh-rest>ul,${T} .nh-both{row-gap:0}${T} .nh-tile{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:18px;align-items:start;border-top:${RULE}}${T} .nh-rest>ul>li:last-child .nh-tile,${T} .nh-tiles:not(.nh-both) .nh-best .nh-tile{border-bottom:${RULE}}
${T} .nh-tile>.nh-words{grid-area:1/1}${T} .nh-tile>.nh-n{grid-area:1/2;font:600 34px/1 var(--pf-font-body);letter-spacing:-.03em;padding-bottom:5px;border-bottom:4px double var(--pf-rule)}${T} .nh-tile>.nh-fig{grid-area:2/1/3/3}
${wide(`${T} .nh-hero{padding-block:26px 52px}${T} .nh-tile.nh-tile:not([data-plain]){grid-template-columns:250px minmax(0,1fr) 170px;gap:0 34px;align-items:start}${T} .nh-tile.nh-tile>.nh-fig{grid-area:1/2;margin:0;align-self:center}${T} .nh-tile.nh-tile>.nh-n{grid-area:1/3;justify-self:end;font-size:58px}${T} .nh-tile:not([data-number])>.nh-fig{grid-column:2/4!important}`)}`,

  logbook: (T) => `
${T} .nh-top{min-height:52px;font:500 13.5px/1.3 var(--axis-face);letter-spacing:-.04em}
${T} .nh-hero{column-gap:0;padding-block:0 24px}${T} .nh-hero::before{content:"";grid-area:1/1/4/3;align-self:stretch;justify-self:stretch;border:1px solid var(--pf-ink)}
${T} .nh-face{grid-area:1/1;margin:16px 0 16px 16px}${T} .nh-name{grid-area:1/2;padding:14px;--room:calc(var(--w) - var(--face) - 46px)}
${T} .nh-bio{grid-row:2;width:100%;max-width:none;margin:0;padding:14px 16px;border-top:${EDGE}}
${T} .nh-status{grid-row:3;width:100%;margin:0;gap:0;font:500 var(--status) var(--axis-face);letter-spacing:-.045em;overflow:hidden;padding-top:1px}${T} .nh-status>span{flex:0 1 auto;margin:-1px 0 0 -1px;padding:12px 16px;border:${EDGE};border-width:1px 0 0 1px}${T} .nh-status>span:last-child{flex-grow:1}
@container (max-width:859.9px){${T} .nh .nh-hero[data-stack]>.nh-name{margin:-6px 0 0;padding:0 16px 14px;--room:calc(var(--w) - 34px)}${T} .nh-hero[data-stack]::before{grid-row-end:5}${T} [data-stack]>.nh-bio{grid-row:3}${T} [data-stack]>.nh-status{grid-row:4}}
${T} .nh-btn{font:600 15px/1 var(--axis-face);letter-spacing:-.045em}
${T} .nh-tile{border:1px solid var(--pf-ink);display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;align-items:center}
${T} .nh-tile>.nh-words{grid-area:1/1;padding:14px 16px 13px}${T} .nh-tile:not([data-number])>.nh-words{grid-column:1/3}${T} .nh-title{letter-spacing:-.05em}
${T} .nh-tile>.nh-n{grid-area:1/2;margin-right:16px;padding:8px 10px;border:1.6px solid var(--pf-accent);background:var(--pf-card);font:700 23px/1 var(--axis-face);letter-spacing:-.05em}
${T} .nh-tile>.nh-fig{grid-area:2/1/3/3;align-self:stretch;margin:0;padding:12px 12px 12px 14px;border-top:${EDGE}}
${wide(`${T} .nh-hero{grid-template-columns:auto minmax(0,1fr) auto;padding-block:0 26px}${T} .nh-hero::before{grid-area:1/1/4/4}${T} .nh-face{margin:22px 0 22px 26px}${T} .nh-name{padding:0 24px;--room:calc(var(--w) - var(--face) - 254px)}${T} .nh-btn{grid-area:1/3;margin:0 26px 0 0}
${T} .nh-bio{padding:20px 26px}${T} .nh-status>span{padding:14px 26px}
${T} .nh-tile>.nh-words{padding:18px 22px 16px}${T} .nh-tile>.nh-n{margin-right:22px;font-size:27px}${T} .nh-tile>.nh-fig{padding:18px 20px 16px}
${T} [data-words-wide=right].nh-tile:not([data-plain]){gap:0;grid-template-rows:auto auto;grid-template-columns:minmax(0,7fr) minmax(0,5fr)}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-fig{grid-area:1/1/3/2;border-top:0;border-right:${EDGE}}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-words{grid-area:1/2}${T} [data-words-wide=right].nh-tile:not([data-plain]):not([data-number])>.nh-words{grid-row:1/3}${T} [data-words-wide=right].nh-tile:not([data-plain])>.nh-n{grid-area:2/2;margin:0 0 22px 22px}`)}`,

  gallery: (T) => {
    const size = (k: "p" | "w") => `min(var(--cap-${k}),calc(var(--w)*.985/var(--long-${k})))`;
    // The picture sits in the space the shortest line leaves, no taller than that line.
    const beside = (k: "p" | "w", gap: number, share: number, most: number) =>
      `--face:min(calc(var(--w) - var(--short-${k})*var(--size) - ${gap}px),calc(var(--size)*var(--lead-${k})*${share}),${most}px);--ln:calc(var(--size)*var(--lead-${k}))`;
    const spot = (k: "p" | "w") => `grid-area:1/1;align-self:start;margin:calc(var(--row-${k})*var(--ln) + (var(--ln) - var(--face))/2 + var(--hat-${k})*var(--size)) 0 0`;
    return `
${T} .nh{font-weight:480}
${T} .nh-hero{grid-template-columns:minmax(0,1fr);padding-top:6px;--size:${size("p")};--lead:var(--lead-p);--tail:var(--tail-p);--hat:var(--hat-p)}${T} .nh-hero>*{grid-column:1}
${T} .nh-name{width:auto;line-height:1;font-variant-numeric:normal}${T} .nh-name>span{font-size:var(--size);letter-spacing:-.03em;line-height:var(--lead);padding-top:calc((var(--hat) + .02)*1em);margin-left:-.035em;text-wrap:nowrap}${T} .nh-name:has(.xe-field)>span{text-wrap:wrap}
${T} [data-script=other]>.nh-name>span{letter-spacing:0;line-height:var(--lead)}
${T} .nh-br-w{display:none}
${T} [data-fit-phone=beside]>.nh-face{${beside("p", 14, 0.98, 132)};${spot("p")};justify-self:end;margin-right:2px}${T} [data-fit-phone=beside]>.nh-name{grid-row:1}
${T} [data-fit-phone=above]>.nh-face{--face:92px;margin:4px 0 18px 2px}
${T} .nh-bio{font-weight:560;letter-spacing:-.01em;margin-top:calc(22px + var(--tail)*var(--size));color:var(--pf-ink)}${T} .nh-bio :is(.nh-f,.nh-line){font-weight:760}${T} .nh-status{font-weight:560}
${T} .nh-btn{padding:0 26px;font:800 19px/1 var(--font-display);font-stretch:78%}
${T} .nh-title,${T} .nh-n{font-variant-numeric:normal;font-stretch:80%;letter-spacing:-.012em;text-decoration:none}${T} .nh-tile:hover .nh-title a{text-decoration-thickness:2.5px}
${T} .nh-title .nh-f,${T} .nh-n{display:block;text-rendering:geometricPrecision;font:850 var(--word) var(--font-display);font-stretch:75%;letter-spacing:-.03em;margin:.06em 0 .09em -.03em}${T} .nh{--huge:112px}${T} .nh-tile{--col:var(--w)}${T} :is(.nh-title .nh-f,.nh-n){font-size:min(var(--huge),calc(var(--col)/var(--n,1)))}
${T} .nh-text{font-weight:520;color:var(--pf-ink)}${T} .nh-small{color:var(--pf-ink)}
${T} .nh-tile>.nh-fig{background:var(--pf-figure);border:solid var(--pf-figure);border-width:14px 14px 10px;box-shadow:var(--pf-tile-shadow);margin-top:18px}${T} .nh-tile>[data-key-figure=flow]{flex:0 0 auto}${T} .nh-fig img{border-radius:0}
${wide(`${T} .nh{--huge:128px}${T} .nh-hero{padding-bottom:64px;--size:${size("w")};--lead:var(--lead-w);--tail:var(--tail-w);--hat:var(--hat-w)}${T} .nh-br-p{display:none}${T} .nh-br-w{display:inline}
${T} [data-fit-wide=beside]>.nh-face{${beside("w", 34, 0.94, 250)};${spot("w")};justify-self:start;margin-left:calc(var(--short-w)*var(--size) + 48px)}${T} [data-fit-wide=beside]>.nh-name{grid-row:1}
${T} [data-fit-wide=above]>.nh-face{--face:132px;grid-row:auto;justify-self:start;margin:4px 0 22px 2px}${T} [data-fit-wide=above]>.nh-name{grid-row:auto}
${T} .nh-bio{max-width:25em;margin-top:calc(30px + var(--tail)*var(--size))}
${FIT(T)}${T} .nh-tile{--col:calc(var(--w)*var(--span)/12 - 32px)}${T} [data-lead]{--huge:236px}${T} [data-words-wide=left].nh-tile:not([data-plain]){--col:330px}${T} [data-words-wide=left]:not([data-plain]){grid-template-columns:330px minmax(0,1fr);gap:48px;align-items:end}${T} .nh-tile:not([data-lead])>.nh-words>.nh-title{font-size:29px;line-height:1.02}${T} .nh-tile:not([data-words-wide=left])>.nh-words{min-height:215px;display:flex;flex-direction:column;justify-content:flex-end}${T} [data-lead] .nh-text{margin-top:14px}`)}`;
  },
};

export const homeCss = (id: NewThemeId): string => THEME[id](`[data-theme=${id}]`) + homePaper(id, `[data-theme=${id}]`);
