import { readLook, type Checked } from "@/components/graphs/draw";
import { fetchForm } from "@/lib/graphs/forms/one";
import { laidAgain } from "./tile-graph";
import type { GraphView } from "./tile-ctx";

/** `feel`, once the code that draws this graph's form is here. It rejects when that can't be fetched, and the tile stays a picture and a link. */
export async function ready(data: Checked): Promise<typeof feel> {
  await fetchForm(data.recipe.form);
  return feel;
}

/**
 * Reads a tile's graph under a hand (decision 0050). The drawing on the page is worked out once more, to know where each
 * mark stands and what it says, and nothing is drawn again but a ring and a readout, so nothing on the tile moves. A
 * finger can still drag the page up and down. Escape, or leaving, puts the readout away.
 */
export function feel(el: HTMLElement, data: Checked, views: readonly Pick<GraphView, "at" | "w" | "tall">[], first?: Event): () => void {
  const css = getComputedStyle(el);
  const look = readLook((n) => css.getPropertyValue(n));
  const laid = new Map<string, ReturnType<typeof laidAgain>>();
  const over = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  over.setAttribute("class", "gx-over");
  over.setAttribute("aria-hidden", "true");
  const tip = document.createElement("div");
  tip.className = "gx-tip";
  tip.setAttribute("aria-hidden", "true");
  const live = document.createElement("p");
  live.className = "gx-sr";
  live.setAttribute("aria-live", "polite");
  el.append(over, tip, live);

  let on = -1;
  let held = false;
  let step = -1;

  /** The drawing on show, what is in it, and how to get from its own pixels to the box's. */
  const now = () => {
    const shown = [...el.querySelectorAll<HTMLElement>(".hg-view")].find((v) => v.offsetWidth);
    const v = views.length === 1 ? views[0] : views.find((q) => q.at === shown?.dataset.at);
    const svg = shown?.querySelector("svg");
    const m = svg?.getScreenCTM();
    if (!v || !m) return null;
    let l = laid.get(v.at);
    if (!l) laid.set(v.at, (l = laidAgain(data, look, v)));
    const r = el.getBoundingClientRect();
    return { hits: l.hits, k: m.a, x: m.e - r.left - el.clientLeft, y: m.f - r.top - el.clientTop };
  };
  const hide = () => {
    on = -1;
    held = false;
    over.replaceChildren();
    tip.removeAttribute("data-on");
  };
  const show = (at: NonNullable<ReturnType<typeof now>>, i: number, finger: boolean) => {
    const { hits, k } = at;
    const x = at.x + hits.x[i]! * k;
    const y = at.y + hits.y[i]! * k;
    const { title, rows } = hits.read(i);
    on = i;
    const b = document.createElement("b");
    b.textContent = title;
    tip.replaceChildren(
      b,
      ...rows.map((q) => {
        const s = document.createElement("span");
        if (q.shade) {
          const dot = document.createElement("i");
          dot.className = `gx-s-${q.shade}`;
          s.append(dot);
        }
        s.append(q.text);
        return s;
      }),
    );
    const [w, h, W, H] = [tip.offsetWidth, tip.offsetHeight, el.clientWidth, el.clientHeight];
    // Beside the mark for a mouse. Above it for a finger, which would cover anything lower.
    const gap = finger ? 30 : 20;
    const right = x + gap + w <= W;
    // Where the line comes in from above, what stands over the graph's own top is cut off (story-css.ts).
    const high = el.closest(".st-land") ? -8 : -60;
    const side = !finger && (right || x - gap - w >= 0);
    const X = side ? (right ? x + gap : x - gap - w) : Math.max(0, Math.min(W - w, x - w / 2));
    const Y = side ? Math.max(0, Math.min(H - h, y - h / 2)) : y - gap - h > high ? y - gap - h : Math.max(0, Math.min(H - h, y + gap));
    tip.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`;
    tip.setAttribute("data-on", "");
    over.innerHTML = `<g class="gx-s-${hits.shade[i]}"><circle class="gx-ring-back" cx="${x}" cy="${y}" r="8.5"/><circle class="gx-ring" cx="${x}" cy="${y}" r="8.5"/><circle cx="${x}" cy="${y}" r="4" style="fill:var(--c)"/></g>`;
  };
  /** The nearest mark within a thumb's reach. A picked-out one wins a close call. */
  const near = (e: PointerEvent) => {
    const at = now();
    if (!at) return null;
    const r = el.getBoundingClientRect();
    const X = e.clientX - r.left - el.clientLeft - at.x;
    const Y = e.clientY - r.top - el.clientTop - at.y;
    let far = (at.hits.x.length < 40 ? 150 : 64) ** 2;
    let i = -1;
    at.hits.x.forEach((x, j) => {
      const d = (x * at.k - X) ** 2 + (at.hits.y[j]! * at.k - Y) ** 2 - (at.hits.shade[j] === "strong" ? 20 : 0);
      if (d < far) {
        far = d;
        i = j;
      }
    });
    return { at, i };
  };

  const point = (e: PointerEvent) => {
    const mouse = e.pointerType === "mouse";
    const hit = near(e);
    if (!hit) return;
    if (hit.i < 0 || (!mouse && e.type === "pointerdown" && held && hit.i === on)) return hide();
    if (hit.i !== on) show(hit.at, hit.i, !mouse);
    held = !mouse;
  };
  const move = (e: PointerEvent) => (e.pointerType === "mouse" || e.buttons ? point(e) : undefined);
  const leave = () => (held ? undefined : hide());
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") return hide();
    if (e.key === "Enter") return void el.closest("article")?.querySelector<HTMLAnchorElement>("a[href]")?.click();
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    const at = by === undefined && e.key !== "Home" && e.key !== "End" ? null : now();
    if (!at?.hits.steps.length) return;
    e.preventDefault();
    const last = at.hits.steps.length - 1;
    step = e.key === "Home" ? 0 : e.key === "End" ? last : step < 0 ? (by! > 0 ? 0 : last) : Math.max(0, Math.min(last, step + by!));
    const i = at.hits.steps[step]!;
    show(at, i, false);
    const { title, rows } = at.hits.read(i);
    live.textContent = [title, ...rows.map((q) => q.text)].join(", ");
  };
  const blur = () => {
    hide();
    step = -1;
  };

  const all: [string, (e: never) => void][] = [["pointerdown", point], ["pointermove", move], ["pointerleave", leave], ["keydown", key], ["blur", blur]];
  for (const [n, f] of all) el.addEventListener(n, f as EventListener);
  // A finger that lands elsewhere has finished with the graph.
  const away = (e: PointerEvent) => (el.contains(e.target as Node) ? undefined : hide());
  document.addEventListener("pointerdown", away);
  if (first instanceof KeyboardEvent) key(first);
  else if (first instanceof PointerEvent) point(first);
  return () => {
    for (const [n, f] of all) el.removeEventListener(n, f as EventListener);
    document.removeEventListener("pointerdown", away);
    over.remove();
    tip.remove();
    live.remove();
  };
}
