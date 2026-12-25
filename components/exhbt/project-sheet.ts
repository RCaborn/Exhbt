import { markOf } from "@/components/charts/themed/Mark";
import { shapeClip } from "@/components/charts/themed/shapes";
import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/*
 * A project's page and its paper in each new theme (decision 0047): the type, the ground under each part, the rules, the
 * skills, the flowchart, the notes and the frame round a graph. The page's markup is the one every look has
 * (components/portfolio/ProjectView.tsx); this is a stylesheet for it, sent with the page of a person who has a new theme
 * and with no other, so an earlier look neither changes nor loads more.
 *
 * Every colour, face, radius and size is a variable of the theme (themeStyle), so its paper and its firmer colours for a
 * reader who asks for more contrast reach all of this. `&` is the theme's own wrapper. The rules are outside every
 * cascade layer, so they win over the classes in the markup.
 */

const DISPLAY = "font-family:var(--font-display);font-stretch:var(--pf-display-stretch);color:var(--pf-heading)";
const HEADING = `font:var(--pf-title-weight) var(--pf-type-heading) var(--font-display);${DISPLAY};letter-spacing:-.015em`;
const RULE = "1px solid var(--pf-rule)";

/** `mark` is the finding's own shape, for the list of findings; `box` is the room it takes. */
const shared = (mark: string) => `
& .xp{font-size:1.0625rem;font-variant-numeric:lining-nums}
& .xp-title{font:var(--pf-title-weight) var(--pf-type-title) var(--font-display);${DISPLAY};letter-spacing:var(--pf-tracking);overflow-wrap:break-word;border-top:0;padding-top:0}
& .xp-context{font:400 var(--pf-type-lead) var(--pf-font-second);color:var(--pf-soft);text-wrap:pretty}
@container main (min-width:42rem){& .xp-title{font-size:var(--title-wide,3.375rem)}& .xp-context{font-size:1.25rem}}
& .xp-mark{padding:0;border-radius:0;background:none;color:var(--pf-ink);font-weight:600}
& .xp-name{font-weight:var(--pf-display-weight);${DISPLAY};text-transform:var(--pf-name-case);line-height:1.04}
& .xp-card{color:var(--pf-ink)}
& .xp-card .xp-muted{color:var(--pf-soft)}
& .xp-aside .xp-muted{font-size:.9375rem;line-height:1.42}
& .xp-aside dd{font-size:.9375rem;line-height:1.38}
& .xp-aside dt.xp-muted,& .st-label{font-size:.875rem}

& .xp-avatar{position:relative;width:fit-content;border-radius:50%;outline:0}
@container xp (min-width:48rem){& .xp-avatar{margin-inline:0}}
& .xp [data-avatar]{border:0;box-shadow:var(--pf-photo-ring);background:var(--pf-avatar);color:var(--pf-avatar-ink)}
& .xp [data-avatar=initials]{font-family:var(--font-display);font-weight:var(--pf-display-weight);font-stretch:var(--pf-display-stretch);letter-spacing:-.02em}
& .xp .xp-avatar [data-avatar=photo]{padding:4px}
& .xp [data-team]{border:0;border-top:${RULE};border-radius:0;padding:12px 0 0}
& .xp [data-team] [data-avatar]{box-shadow:0 0 0 1px var(--pf-rule)}

& :where(.xp,nav) :focus-visible{outline:2px solid var(--pf-focus);outline-offset:4px;box-shadow:none;border-radius:min(6px,var(--pf-radius-box))}
& .xp-card,& .xp-figure{border:0;box-shadow:var(--pf-tile-shadow)}
& .xp-tile-img{border-radius:var(--pf-radius-box)}
& .xp-pill{padding:5px 11px;border:0;box-shadow:inset 0 0 0 1px var(--pf-pill-edge);font-size:.9375rem;line-height:1.35}
& ul:has(>.xp-pill){gap:8px}
& .xp-tick{border-radius:min(50%,var(--pf-radius-box))}
& .xp-tick-open{border-radius:min(50%,var(--pf-radius-box))}
& .xp-outline-button{background:none;border:0;border-radius:var(--pf-radius-button);box-shadow:inset 0 0 0 1px var(--pf-rule);font-size:.9375rem}
& .xp-outline-button:hover{box-shadow:inset 0 0 0 2px var(--pf-ink)}
& .xp .xp-work-button{min-height:var(--pf-button-height);box-shadow:var(--pf-button-shadow);font-size:1rem}

& .xp-found-heading{padding-bottom:0;border:0;${HEADING}}
& .xp-label{${HEADING};font-size:1.25rem}
& .xp-finding{position:relative;padding-left:26px;font-size:1.0625rem;line-height:1.5}
& .xp-finding::before{content:"";position:absolute;left:0;top:calc(.875rem + .75em - 9px);width:18px;height:18px;background:var(--pf-finding-colour);clip-path:${mark}}
& [data-part=references] .xp-finding{padding-left:0}
& [data-part=references] .xp-finding::before{display:none}
& .xp-quote{border-color:var(--pf-accent)}
& blockquote.xp-quote{${DISPLAY};font-weight:var(--pf-title-weight)}
& .xp-next{border-top:${RULE}}
& .xp figcaption.xp-muted{font-family:var(--pf-font-second);font-size:.9375rem;line-height:1.4}

& .xp-flow-box,& .xp-flow-box[data-last]{position:relative;padding:0 0 2px 26px;background:none;border:0;border-radius:0;color:var(--pf-ink)}
& .xp-flow-box>span{font-size:1rem;font-weight:400;line-height:1.35}
& .xp-flow-box[data-last]>span:first-child{font-weight:var(--flow-last,600)}
& .xp-flow-box>.xp-flow-detail,& .xp-flow-box[data-last]>.xp-flow-detail{font-size:.9375rem;font-weight:400;color:var(--pf-soft)}
& .xp-flow>li{position:relative}
& .xp-flow-box::before{content:"";position:absolute;z-index:1;left:3px;top:6px;width:9px;height:9px;border-radius:min(50%,var(--pf-radius-box));background:var(--pf-tick)}
& .xp-flow>li:has(>.xp-flow-arrow)::after{content:"";position:absolute;left:7px;top:15px;bottom:-6px;border-left:1px solid var(--pf-rule);opacity:.55}
& .xp-flow-arrow svg{visibility:hidden}
${[
  ["36rem", ":not(:has(>li:nth-child(6)))"],
  ["42rem", ""],
]
  .map(([from, few]) => `@container (min-width:${from}){${acrossAt(few!)}}`)
  .join("\n")}

& .xp-result{display:grid;gap:10px;margin-top:26px}
& .xp-result-number{--n:min(var(--result,4rem),calc(100cqi/(var(--len)*.62)));font:var(--pf-display-weight) var(--n)/.95 var(--font-display);${DISPLAY};letter-spacing:-.03em;white-space:nowrap}
& .xp-result-says{max-width:34rem;font:400 1.125rem/1.42 var(--pf-font-body);color:var(--pf-ink);text-wrap:pretty}
& .xp-result-counts{font-weight:650;margin-bottom:.2em;text-wrap:balance}
@container main (min-width:42rem){& .xp-result{grid-template-columns:auto minmax(0,1fr);align-items:end;gap:28px;margin-top:34px}& .xp-result-number{--n:min(var(--result-wide,6rem),calc(60cqi/(var(--len)*.62)))}& .xp-result-says{padding-bottom:.35rem;font-size:1.25rem}}
@media screen{
@container xp (max-width:47.99rem){& .xp>.grid>aside{order:2}& .xp>.grid>aside+div{display:flex;flex-direction:column}& .xp>.grid>aside+div>:first-child:has(.xp-pill){order:2;margin-top:28px}& .xp>.grid>aside+div>.xp-title{margin-top:0}}
& [data-found]:has([data-part=graph]){grid-template-columns:minmax(0,1fr)}
@container main (min-width:42rem){& .xp-figure .tc-row{padding-block:11px}& .xp-figure .tc-title{font-size:1.5rem}& .xp-figure :is(.tc-label,.tc-val,.tc-change,.tc-keys){font-size:1.0625rem}& .xp-figure .tc-change{bottom:calc(11px + 1rem)}& .xp-figure .tc-field .tc-plot{height:22rem}}
}

& nav[aria-label="Other projects"]{margin-top:42px;gap:0 32px}
& nav[aria-label="Other projects"]>a{padding:18px 0 20px;border:0;border-top:var(--next-rule,1px) solid var(--pf-rule);border-radius:0;background:none}
& nav[aria-label="Other projects"]>a>span:first-child{font-size:.9375rem}
& nav[aria-label="Other projects"]>a>span:last-child{font:var(--pf-title-weight) var(--pf-type-next) var(--font-display);${DISPLAY};letter-spacing:-.02em;text-wrap:balance}
@media (hover:hover){& nav[aria-label="Other projects"]>a:hover>span:last-child{text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:5px}}
`;

/** The flowchart along a line, once each step has the room its words need. With no boxes round them that is sooner than in an earlier look (PAGE_ROW in MethodFlow.tsx). A column stays a column. */
function acrossAt(few: string): string {
  return across(`& .xp-flow[class*=flex-row]${few}`);
}
const across = (ol: string) =>
  `${ol}{flex-direction:row;align-items:stretch}${ol} .xp-flow-box{flex:1 1 0;padding:24px 4px 0 0}${ol} .xp-flow-box::before{left:0;top:3px}${ol}>li{flex:1 1 0;min-width:0;flex-direction:row;align-items:flex-start}${ol} .xp-flow-arrow{padding:0;width:12px}${ol}>li:has(>.xp-flow-arrow)::after{left:15px;right:2px;top:7px;bottom:auto;border-left:0;border-top:1px solid var(--pf-rule)}`;

/** A corner at each end of a box, in ink, as on a drawing cut from a larger sheet. */
const CORNERS = (() => {
  const line = "linear-gradient(var(--pf-ink),var(--pf-ink))";
  const at = ["0 0", "100% 0", "0 100%", "100% 100%"];
  return `background-image:${Array(8).fill(line).join(",")};background-position:${[...at, ...at].join(",")};background-size:${[...at.map(() => "12px 1px"), ...at.map(() => "1px 12px")].join(",")};background-repeat:no-repeat`;
})();

const OWN: Record<NewThemeId, string> = {
  exhbt2: `
& .xp-card,& .xp-figure{background:var(--pf-card)}
& .xp-mark{background:linear-gradient(var(--pf-highlight),var(--pf-highlight)) 0 88%/100% .42em no-repeat}
& .xp-result-number>span{padding-inline:4px;margin-inline:-4px;background:linear-gradient(var(--pf-highlight),var(--pf-highlight)) 0 88%/100% .34em no-repeat}
`,
  // A printed page: centred over a rule, everything in one serif, its italic for the second voice.
  plate: `
& .xp{font-size:1.125rem}
& .xp-title{--title-wide:3.5rem;text-align:center}
& .xp-context{font-style:italic;text-align:center;max-width:none;padding:0 6% 26px;border-bottom:${RULE};text-wrap:balance}
@container main (min-width:42rem){& .xp-context{font-size:1.4375rem}}
& ul:has(>.xp-pill){justify-content:center}
& .xp-result{justify-items:center;text-align:center;grid-template-columns:minmax(0,1fr);gap:12px}
& .xp-result-number{color:var(--pf-accent)}
& .xp-result-says{padding:0;font-size:1.25rem;text-wrap:balance}
& .xp-pill{border-radius:0;font-size:1.0625rem}
& .xp-card{background:none;border-block:${RULE};border-radius:0;padding-inline:0}
& .xp-aside .xp-card{position:relative}
& .xp-aside .xp-card::before{content:"";position:absolute;inset:-5px 0 auto;border-top:2px solid var(--pf-rule)}
& .xp-card .xp-muted{font-style:italic;font-family:var(--pf-font-second);font-size:1.0625rem}
@container xp (min-width:48rem){& .xp-aside .xp-card{text-align:center}& .xp-avatar{margin-inline:auto}& .xp-aside dl{padding-inline:0}}
& .xp [data-avatar=initials]{font-style:italic}
& .xp-avatar{margin-block:5px}
& .xp-aside dt.xp-muted,& .st-label{font-style:italic;font-family:var(--pf-font-second);font-size:1rem}
& .xp-aside dd,& .xp-finding,& .xp-flow-box>span{font-size:1.0625rem}
& .xp-figure{padding:0;background:none;border-radius:0}
& figure.xp-figure img,& .xp-lead,& .xp-tile-img{border:${RULE};border-radius:0}
& .xp figcaption.xp-muted{font-style:italic}
& .xp-quote{border-left-width:1px;font-style:italic;font-family:var(--pf-font-second)}
& .xp-outline-button,& .xp .xp-work-button{font-size:1.0625rem}
`,
  field: `
& .xp{--flow-last:800}
& .xp-card,& .xp-figure{background:var(--pf-card)}
& .xp-mark{background:var(--pf-highlight);color:var(--pf-highlight-ink);border-radius:8px;padding:.04em .34em;font-weight:700}
& .xp-aside dd,& .xp-outline-button,& .xp-pill{font-weight:700}
& .xp-quote{border-left-width:4px}
& .xp-result-number{color:var(--pf-accent)}
`,
  // A sheet of drawings: corners in place of boxes, capitals for whatever labels, and a centre line through the picture.
  drawing: `
& .xp-card,& .xp-figure{background-color:var(--pf-card);${CORNERS}}
& .xp-card.px-5{background-color:transparent}
& .xp-name{letter-spacing:.012em}
& .xp-title,& .xp-found-heading,& .xp-label{letter-spacing:0}
& .xp-mark{border-bottom:1.5px solid var(--pf-accent)}
& .xp-avatar{margin:11px}
@container xp (min-width:48rem){& .xp-avatar{margin-inline:11px}}
& .xp-avatar::before,& .xp-avatar::after{content:"";position:absolute;inset:calc(50% - .5px) -11px auto;height:1px;background:linear-gradient(var(--pf-accent),var(--pf-accent)) 0 0/20px 1px no-repeat,linear-gradient(var(--pf-accent),var(--pf-accent)) 100% 0/20px 1px no-repeat}
& .xp-avatar::after{rotate:90deg}
& .xp-pill{background:none;box-shadow:inset 0 0 0 1px var(--pf-rule)}
& .xp-aside dt.xp-muted,& .st-label{font:var(--pf-note-font);font-size:.8125rem;font-stretch:var(--pf-note-stretch);letter-spacing:var(--pf-note-track);text-transform:uppercase}
& .xp-outline-button,& .xp .xp-work-button{font-family:var(--font-display);font-stretch:var(--pf-note-stretch);font-weight:640;letter-spacing:.04em;text-transform:uppercase;font-size:.9375rem}
& .xp-found-heading{padding-bottom:10px;border-bottom:${RULE}}
& .xp-quote{border-left-width:1.5px}
& .xp-result{--result:2.75rem;--result-wide:4.5rem}
& .xp-result-number{font:var(--pf-axis-font);font-size:var(--n);line-height:.95;letter-spacing:-.05em;color:var(--pf-accent)}
& .xp-result-number>span{display:inline-block;padding-bottom:16px;background:linear-gradient(currentColor,currentColor) 0 calc(100% - 4px)/100% 1px no-repeat,linear-gradient(currentColor,currentColor) 0 100%/1px 9px no-repeat,linear-gradient(currentColor,currentColor) 100% 100%/1px 9px no-repeat}
`,
  // An observatory's plate: no boxes on the page but the graph's own field, large serif, one light.
  night2: `
& .xp-title{--title-wide:4.5rem;line-height:.98}
& .xp-card{background:none;border-radius:0;padding-inline:0}
@container xp (min-width:48rem){& .xp-card{padding-inline:0}& .xp-aside dl{padding-inline:0}}
& .xp-name{font-size:2rem;line-height:1}
& .xp-mark{color:var(--pf-accent);font-weight:500}
& .xp-label{font-size:1.625rem}
& .xp-found-heading{font-size:2.125rem;line-height:1.05}
& .xp-quote{border-left-width:1px}
& blockquote.xp-quote{font-size:2.25rem;line-height:1.1}
& .xp-figure{border-radius:0}
& .xp-result{--result:5rem;--result-wide:8rem}
& .xp-result-number{color:var(--pf-accent);line-height:.85}
`,
  ledger2: `
&{border-top:0}
& .xp-title{border-top:${RULE};padding-top:18px}
& .xp-card{background:none;border-top:${RULE};border-radius:0;padding-inline:0}
@container xp (min-width:48rem){& .xp-aside dl{padding-inline:0}}
& .xp-aside dl{border-bottom:4px double var(--pf-rule)}
& .xp-mark{background:var(--pf-highlight);color:var(--pf-highlight-ink);padding:.04em .24em}
& .xp-figure{padding-inline:0;border-top:${RULE};background:none;border-radius:0}
& figure.xp-figure img{border-radius:0}
& .xp-found-heading{padding-bottom:10px;border-bottom:${RULE}}
& ul:has(>.xp-finding){border-bottom:4px double var(--pf-rule)}
& .xp-quote{border-left-width:1px}
& .xp-result{border-top:${RULE};padding-top:16px}
& .xp-result-number{justify-self:start;font-family:var(--pf-font-body)}
& .xp-result-number>span{display:inline-block;padding-bottom:8px;border-bottom:4px double var(--pf-rule)}
@container main (min-width:42rem){& .xp-result{grid-template-columns:minmax(0,1fr) auto;align-items:start}& .xp-result-number{order:2}}
`,
  // A page of squared notes: one ink box round a thing and what is said of it, figures in the hand's violet.
  logbook: `
& .xp-title{--title-wide:2.5rem;line-height:1.14}
& .xp-card,& .xp-figure{background:var(--pf-card);border:1px solid var(--pf-ink);border-radius:0}
& .xp-name{font-size:1.4375rem;letter-spacing:-.05em}
& :is(.xp-found-heading,.xp-label){letter-spacing:-.05em}
& .xp-found-heading{padding-bottom:10px;border-bottom:1px solid var(--pf-ink)}
& .xp-label{font-size:1.1875rem}
& .xp-mark{box-shadow:0 0 0 1.6px var(--pf-accent);padding:.02em .22em;margin-inline:.14em}
& .xp-pill{background:none;border-radius:2px;box-shadow:inset 0 0 0 1px var(--pf-edge)}
& .xp-aside dt.xp-muted,& .st-label{font-family:var(--font-display);font-size:.8125rem;letter-spacing:-.04em}
& :is(.xp-outline-button,.xp .xp-work-button){font-family:var(--font-display);font-size:.875rem;letter-spacing:-.04em}
& .xp-outline-button{box-shadow:inset 0 0 0 1px var(--pf-ink)}
& .xp-quote{border-left-width:1.6px}
& .xp-result{--result:2.5rem;--result-wide:3.75rem;align-items:center}
& .xp-result-number{letter-spacing:-.05em}
& .xp-result-number>span{display:inline-block;padding:12px 16px;border:1.6px solid var(--pf-accent);background:var(--pf-card)}
& .xp-result-says{padding:0}
`,
  // The wall is the colour. Words go straight on it; whatever is on show hangs in a white frame.
  gallery: `
& .xp-finding::before{background:var(--pf-tick)}
& .xp{--flow-last:700}
& .xp-title{--title-wide:4.25rem;line-height:.9;letter-spacing:-.02em}
& .xp-context{color:var(--pf-ink);font-weight:540}
& .xp-card{background:none;box-shadow:none;border-top:3px solid var(--pf-rule);border-radius:0;padding-inline:0}
@container xp (min-width:48rem){& .xp-aside dl{padding-inline:0}}
& .xp-name{font-size:2rem;line-height:.92;font-weight:var(--pf-display-weight)}
& .xp-aside dd,& .xp-outline-button{font-weight:640}
& .xp-aside,& .xp-fact,& .xp-finding{border-color:var(--pf-ink)}
& .xp-mark{background:var(--pf-highlight);color:var(--pf-highlight-ink);padding:.02em .24em;font-weight:700}
& .xp-found-heading{font-size:2.125rem;line-height:1;padding-bottom:12px;border-bottom:3px solid var(--pf-rule)}
& .xp-label{font-size:1.625rem;line-height:1}
& .xp-outline-button{box-shadow:inset 0 0 0 2px var(--pf-ink)}
& .xp-outline-button:hover{box-shadow:inset 0 0 0 3px var(--pf-ink)}
& .xp-quote{border-left-width:3px;border-color:var(--pf-ink)}
& blockquote.xp-quote{font-size:2.125rem;line-height:1}
& .xp-next{border-top-width:3px}
& .xp-result{--result:7.5rem;--result-wide:13rem;gap:16px}
& .xp-result-number{font-stretch:75%;line-height:.76;margin-left:-.03em}
& .xp-result-says{font-weight:540}
& .xp [data-team]{border-top-width:3px}
& nav[aria-label="Other projects"]{--next-rule:3px}
@container main (min-width:42rem){& .xp-figure{padding:24px}}
& .xp-tile-img{border:5px solid var(--pf-figure);box-shadow:var(--pf-tile-shadow)}
`,
};

/**
 * On paper: the same dress on one A4 page. Sizes are in rem, which the page's own print rules shrink, and the tightest
 * layouts (a gallery, a poster, a build) take a smaller title as they do in every look.
 */
const PAPER = `
@media print{
& .xp-title{font-size:2rem;line-height:1.05;padding-top:0;border-top:0}
& [data-format]:not([data-format=case-study]) .xp-title{font-size:1.65rem}
& .xp-context{font-size:1rem;line-height:1.45}
& [data-format]:not([data-format=case-study]) .xp-context{font-size:.9rem}
& .xp-name{font-size:1.35rem;line-height:1.05}
& .xp-aside :is(dd,.xp-muted,dt.xp-muted){font-size:.85rem;line-height:1.3}
& .xp-pill{padding:2px 7px;font-size:.8rem}
& ul:has(>.xp-pill){gap:4px}
& .xp-found-heading{font-size:1.25rem;padding-bottom:.35rem}
& .xp-label{font-size:1rem}
& .xp-finding{padding-left:18px;font-size:.9rem;line-height:1.35}
& .xp-finding::before{left:-3px;top:calc(.25rem + .675em - 9px)}
& blockquote.xp-quote{font-size:1.2rem;line-height:1.2}
& .xp-flow-box>span{font-size:.875rem;line-height:1.25}
& .xp-flow-box>.xp-flow-detail,& .xp-flow-box[data-last]>.xp-flow-detail{font-size:.8rem}
${across("& .xp-flow[class*=flex-row]")}
& .xp-flow[class*=flex-row] .xp-flow-box{padding:18px 8px 0 0}
& .xp-card{padding-block:.6rem}
& .xp-result{display:none}
& .xp-figure{padding:.75rem}
& .xp figcaption.xp-muted{font-size:.8rem}
}
`;

/** On paper a shadow that draws an edge comes out broken, so what has one takes a real line; and Gallery's white highlight, on white, an underline. */
const edge = (parts: string, colour: string) => `@media print{& ${parts}{border:1px solid var(${colour});box-shadow:none}}`;
const PAPER_OWN: Partial<Record<NewThemeId, string>> = {
  exhbt2: edge(":is(.xp-card,.xp-figure)", "--pf-edge"),
  field: edge(":is(.xp-card,.xp-figure)", "--pf-edge"),
  plate: "@media print{& .xp-figure{padding:0}& .xp-context{padding-bottom:.6rem}}",
  gallery: `${edge(":is(.xp-figure,.xp-tile-img)", "--pf-ink")}@media print{& .xp-mark{padding:0;background:none;border-bottom:2px solid var(--pf-ink)}}`,
};

/** The stylesheet for one theme's project pages, or null for an earlier look. */
export function projectSheet(theme: PortfolioTheme): string | null {
  if (!theme.parts) return null;
  const m = markOf(theme, "finding");
  const mark = shapeClip(m.shape, m.size, 18);
  const id = theme.look as NewThemeId;
  return (shared(mark) + OWN[id] + PAPER + (PAPER_OWN[id] ?? "")).trim().replaceAll("&", `[data-look="${theme.look}"]`);
}
