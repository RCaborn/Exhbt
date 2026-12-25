import type { Stage } from "@/lib/graphs/stages";
import { amount, asBig, dealing, dot, handOf, type Dealt, type Hand } from "@/lib/graphs/luck";
import type { PlotData } from "@/lib/graphs/recipe";
import type { Depths } from "./depths";
import type { Checked } from "./draw";
import type { DealtWords } from "./luck-words";

/**
 * What the two buttons under a graph do (decision 0057). A page loads this file, and the sums of "Could it be luck?",
 * at the first press on one of them, so it is plain script and small: 6 KB zipped at most, held by a test.
 *
 * Nothing here moves until a person has pressed. Marks may come in; words and numbers change at once.
 */

/** A row of buttons, and what shuts the thing open under it. */
type Row = HTMLElement & { shut?: () => void };
const STILL = { preventScroll: true };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** An element with what it is given: its words, its class, and what a screen reader is told of it. */
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, has: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), has);
/** A button in the row's own quiet style. */
const button = (textContent: string, onclick: () => void) => make("button", { className: "graph-ask", type: "button", textContent, onclick });

/** A press on `b`, one of the two buttons. It rejects when the graph's rows can't be fetched, and the button then says so (GraphFeel.tsx). */
export async function press(b: HTMLElement, depths: Depths, { recipe, data }: Checked, rowsAt: () => Promise<PlotData>): Promise<void> {
  const row: Row = b.parentElement!, luck = b.dataset.ask === "luck", rows = luck && (data ?? (await rowsAt()));
  const name = (b.textContent = luck ? "Could it be luck?" : "How it was done");
  const open = b.ariaExpanded === "true";
  row.shut?.();
  if (open) return;
  style();
  const heard = new AbortController(), { signal } = heard, close = () => {
    row.shut!();
    b.focus(STILL);
  };
  const away = rows ? deal(b, name, close, depths.luck!, handOf(recipe.luck!, rows)!) : stages(row, name, close, depths.how!, signal);
  row.shut = () => {
    row.shut = undefined;
    heard.abort();
    away();
  };
  // Paper has the finished graph.
  addEventListener("beforeprint", row.shut, { signal });
  // Escape shuts it from anywhere in its graph, and from nowhere at all: Safari leaves the focus on nothing after a press.
  document.addEventListener("keydown", (e) => {
    const at = document.activeElement;
    if (e.key !== "Escape" || !(at === document.body || row.closest(".graph")!.contains(at))) return;
    e.stopPropagation();
    e.preventDefault();
    close();
  }, { capture: true, signal });
}

/* ---------------- How it was done ---------------- */

/**
 * The finished graph drawn again a stage at a time. A stage is one attribute on each of its drawings (draw/css.ts), put
 * back on whatever the script that answers a hand draws meanwhile, so the graph itself never changes size.
 */
function stages(row: HTMLElement, ariaLabel: string, close: () => void, all: readonly Stage[], signal: AbortSignal): () => void {
  const plot = row.closest(".graph")!.querySelector<HTMLElement>(".gx-plot[data-main]")!;
  let at = 0, timer = 0;
  const show = () => plot.querySelectorAll<SVGElement>("svg.gx").forEach((s) => (s.dataset.at = all[at]!.at));

  const bar = make("div", { className: "graph-bar", role: "group", ariaLabel }), says = make("p", { ariaLive: "polite" });
  const back = button("Back", () => step(-1)), next = button("Next", () => step(1)), shut = button("Close", close);
  bar.append(back, says, next, shut);

  /** `on` is whether it goes on by itself after this one. */
  const go = (to: number, on?: boolean) => {
    clearTimeout(timer);
    const last = to === all.length - 1;
    at = to;
    show();
    says.textContent = all[at]!.says;
    // There is no Next after the last and no Back before the first, and the focus never stays on a button that has gone.
    for (const [b, off, near] of [[next, last, shut], [back, !at, next]] as const) {
      if (off && document.activeElement === b) near.focus(STILL);
      b.style.visibility = off ? "hidden" : "";
    }
    // A slow reader's pace, 200 words a minute, and never under 1.6 seconds.
    if (on && !last) timer = window.setTimeout(() => go(at + 1, row.isConnected), Math.max(1600, says.textContent!.split(" ").length * 300));
  };
  const step = (by: number) => (all[at + by] ? go(at + by) : clearTimeout(timer));
  for (const n of ["pointerdown", "keydown"]) plot.addEventListener(n, () => clearTimeout(timer), { signal });

  row.dataset.open = plot.dataset.told = "how";
  row.append(bar);
  // The line comes once its place stands in the page, or a screen reader hears nothing.
  timer = window.setTimeout(() => go(0, !still()));
  next.focus(STILL);
  // The script that answers a hand draws again when the page changes size.
  const redrawn = new MutationObserver(show);
  redrawn.observe(plot, { childList: true, subtree: true });
  return () => {
    clearTimeout(timer);
    redrawn.disconnect();
    at = all.length - 1;
    show();
    bar.remove();
    delete row.dataset.open;
    delete plot.dataset.told;
  };
}

/* ---------------- Could it be luck? ---------------- */

function deal(b: HTMLElement, ariaLabel: string, close: () => void, says: DealtWords, hand: Hand): () => void {
  const panel = make("section", { className: "graph-luck", ariaLabel }), box = make("div");
  panel.append(make("p", { textContent: says.ask }), box, make("b", { textContent: says.found }), button("Close", close));
  b.parentElement!.append(panel);
  b.ariaExpanded = "true";
  pile(box, says, hand);
  return () => {
    panel.remove();
    b.ariaExpanded = "false";
  };
}

/** The pile's height, the room over it for the name of the real one, under it for the scale's numbers, and at each side. */
const TALL = 150, OVER = 42, UNDER = 24, EDGE = 16;
const n1 = (v: number) => Math.round(v * 10) / 10;

/**
 * A thousand deals as a thousand dots along the measure's own scale, the ones as big as the real one dark, with a line at
 * the real one. Every pale dot is one path and every dark one another: a thousand elements would be slow on a phone. The
 * student's sheet draws it too (figures/graph/LuckPart.tsx), smaller, and after an edit with all of them `there` from the start.
 */
export function pile(box: HTMLElement, says: DealtWords, hand: Hand, tall = TALL, there = still()): void {
  style();
  let d!: Dealt;
  for (const q of dealing(hand)) d = q;
  const v = d.dealt.map((q) => q * says.times), real = d.real * says.times, order = v.map((_, i) => i).sort((p, q) => v[p]! - v[q]! || p - q);
  const least = v[order[0]!]!, most = v[order.at(-1)!]!, lo = Math.min(0, real, least), hi = Math.max(0, real, most), say = (q: number) => amount(q, says.dp, says.unit);
  const stage = make("div", {
    className: "graph-pile", tabIndex: 0, role: "group",
    ariaLabel: `${says.scale}. ${v.length.toLocaleString("en-GB")} deals, from ${say(least)} to ${say(most)}. The real one is ${says.real}. Arrow keys read them one by one.`,
  }), read = make("small", { ariaLive: "polite" }), sides = make("div", { className: "graph-sides" });
  read.textContent = `Each dot is one deal${d.as ? ", bold where it came out as big as the real one" : ""}. Press one to read it.`;
  says.sides?.forEach((textContent) => sides.append(make("span", { textContent })));
  box.append(stage, sides, make("small", { textContent: says.scale }), read);

  let wide = 0, shown = there ? v.length : 0, at = -1, x: number[], y: number[], r: number;
  /** The dots of the deals that are out, pale and dark. */
  const dots = () => {
    const two = ["", ""];
    for (let k = 0; k < shown; k++) two[+asBig(d, k)] += `M${n1(x[k]! - r)} ${n1(y[k]!)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
    return two.map((p, i) => `<path class="graph-${i ? "dark" : "pale"}" d="${p}"/>`).join("");
  };
  /** In the order they were dealt, a second and a half for all of them, and then it is still. */
  const pour = () => {
    const t0 = performance.now(), next = (t: number) => {
      shown = Math.min(1, (t - t0) / 1500) * v.length;
      stage.querySelector("g")!.innerHTML = dots();
      if (shown < v.length) requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  };
  const draw = () => {
    const w = stage.clientWidth;
    if (!w || w === wide) return;
    const X = (q: number) => n1(EDGE + ((q - lo) / (hi - lo || 1)) * (w - 2 * EDGE)), foot = OVER + tall, end = X(real) > w / 2;
    wide = w;
    [x, y, r] = laid(v.map(X), order, X(0), tall);
    y = y.map((q) => foot - q);
    const marks = ticks(lo, hi, w - 2 * EDGE), name = `x="${X(real) + (end ? -8 : 8)}" text-anchor="${end ? "end" : "start"}"`;
    stage.innerHTML = `<svg aria-hidden="true" width="${w}" height="${foot + UNDER}"><path class="graph-axis" d="M0 ${foot + 0.5}H${w}${marks.map(([q]) => `M${X(q)} ${foot}v5`).join("")}"/><g>${dots()}</g><path class="graph-real" d="M${X(real)} 2V${foot}"/><text class="graph-name" ${name} y="15"></text><text ${name} y="33">the real one</text>${marks
      .map(([q, t]) => `<text text-anchor="middle" x="${X(q)}" y="${foot + 20}">${t}</text>`)
      .join("")}<circle r="${r + 4}"/></svg>`;
    stage.querySelector("text")!.textContent = says.real;
    ring();
  };
  const ring = () => stage.querySelector("circle")!.setAttribute("transform", at < 0 ? "scale(0)" : `translate(${x[at]} ${y[at]})`);
  const pick = (k: number) => {
    at = k;
    ring();
    read.textContent = `Each dot is one deal. ${dot(k, v[k]!, says.dp, says.unit)}.`;
  };
  stage.onpointerdown = (e) => {
    const b = stage.getBoundingClientRect(), far = (k: number) => Math.hypot(x[k]! + b.x - e.clientX, y[k]! + b.y - e.clientY);
    pick(order.reduce((p, k) => (far(k) < far(p) ? k : p)));
  };
  stage.onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Home: -1e4, End: 1e4 }[e.key];
    if (!by) return;
    e.preventDefault();
    // The first arrow key reads the first of them.
    pick(order[Math.max(0, Math.min(v.length - 1, order.indexOf(at) + by))]!);
  };

  draw();
  new ResizeObserver(draw).observe(stage);
  // The pile waits to be looked at: the button can stand at the foot of the window.
  new IntersectionObserver((l) => void (!shown && l.at(-1)!.isIntersecting && pour()), { threshold: 0.4 }).observe(stage);
}

/**
 * Where each dot lies: over its own value, on top of the ones dealt before it. Where the values are few and far apart, as
 * the middles of whole numbers are, a value's dots lie several to a row, never as far out as halfway to the next value's.
 */
function laid(X: number[], order: number[], zero: number, tall: number): [x: number[], up: number[], r: number] {
  const gap = Math.min(2 * EDGE, ...order.map((k, i) => (i && X[k]! - X[order[i - 1]!]!) || 99));
  for (let d = 7; ; d -= 0.25) {
    const across = Math.max(1, Math.floor((gap - 3) / d)), had: Record<number, number> = {}, up: number[] = [];
    // One to a row: in columns a dot wide, counted from no difference at all.
    const x = X.map((q, i) => {
      const at = across > 1 ? q : zero + Math.round((q - zero) / d) * d, n = (had[at] = (had[at] ?? -1) + 1);
      up[i] = (Math.floor(n / across) + 0.5) * d;
      return at + ((n % across) - (across - 1) / 2) * d;
    }), high = Math.max(...up) / tall;
    if (high <= 1 || d < 1.5) return [x, up.map((q) => q / Math.max(1, high)), n1(d * 0.44)];
  }
}

/** The numbers along the foot, and how each is said: round ones, as many as stand clear of each other in `w` pixels. */
function ticks(lo: number, hi: number, w: number): [v: number, says: string][] {
  for (let p = Math.floor(Math.log10((hi - lo || 1) / 20)); ; p++)
    for (const m of [1, 2, 5]) {
      const by = m * 10 ** p, out: [number, string][] = [];
      for (let k = Math.ceil(lo / by - 1e-9); k * by <= hi + by * 1e-9; k++) out.push([k * by, amount(k * by, Math.max(0, -p))]);
      if ((by / (hi - lo || 1)) * w >= Math.max(...out.map(([, t]) => t.length)) * 7 + 22) return out;
    }
}

/* ---------------- how they look ---------------- */

const CSS = `.graph-asks[data-open=how]{position:sticky;bottom:0;background:var(--g-ground)}
.graph-asks[data-open=how]>button{display:none}
.graph-bar{display:flex;flex-wrap:wrap;column-gap:20px;width:100%}
.graph-bar p{flex:1 0 100%;order:-1;min-height:40px;margin:0;font:inherit}
[data-how=long] .graph-bar p{min-height:60px}
.graph-bar :last-child{margin-left:auto}
@container (min-width:620px){.graph-bar{flex-wrap:nowrap;align-items:center}.graph-asks .graph-bar p{flex:1;min-height:0}.graph-luck small~small{min-height:20px}}
@media (prefers-reduced-motion:no-preference){[data-told] [data-layer]:not([data-layer=ground],[data-layer=marks]) :is(use,path,circle,rect,line){animation:graph-in .5s}[data-told] [class*=gx-till]:not(text){transition:display .5s allow-discrete}}
@keyframes graph-in{from{opacity:0}}
.graph-luck{width:100%;max-width:640px;padding:8px 0 12px;font-size:15px;line-height:1.45;font-weight:400}
.graph-luck p{margin:0}.graph-luck b{display:block;margin:12px 0 4px;font-weight:600}
.graph-pile{margin-top:16px;touch-action:pan-y;cursor:pointer}
.graph-pile:focus-visible{outline:2px solid var(--g-focus);outline-offset:4px}
.graph-pile svg{display:block;overflow:visible;font:400 13px var(--g-font,inherit);fill:var(--g-muted)}
.graph-pile .graph-name{font-weight:600;font-size:15px;fill:var(--g-ink)}
.graph-axis{stroke:var(--g-faint)}.graph-real,.graph-pile circle{fill:none;stroke:var(--g-ink);stroke-width:2}
.graph-pale{fill:var(--g-soft)}.graph-dark{fill:var(--g-strong)}
.graph-sides{display:flex;justify-content:space-between;gap:24px;font-size:14px}.graph-sides span+span{text-align:right}
.graph-luck small{display:block;margin-top:4px;font-size:14px;line-height:20px;color:var(--g-muted)}.graph-luck small~small{min-height:60px;margin-top:8px;color:var(--g-ink)}
@media (forced-colors:active){.graph-pale{fill:none;stroke:CanvasText;stroke-width:.8}.graph-dark{fill:CanvasText}}`;
function style() {
  if (!document.getElementById("graph-depths")) document.head.append(make("style", { id: "graph-depths", textContent: CSS }));
}
