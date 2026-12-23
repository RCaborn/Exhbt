import type { Clear } from "@/lib/start/dots";

/*
 * Where the words and pieces on the page behind the sheet are. Everything is measured by its place in the layout
 * (offsetTop and so on), so a line that is still sliding is measured where it will stop.
 */

export type Box = [x: number, y: number, w: number, h: number];

export const drawn = (e: Element | null): e is HTMLElement => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";

/** An element's box on the page (`.start-page`). */
export function boxOf(e: HTMLElement, page: HTMLElement): Box {
  let [x, y] = [0, 0];
  for (let n: HTMLElement | null = e; n && n !== page; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return [x, y, e.offsetWidth, e.offsetHeight];
}

/** A box for each line of words in an element. */
function linesOf(e: HTMLElement, page: HTMLElement): Box[] {
  const [x, y] = boxOf(e, page);
  const b = e.getBoundingClientRect();
  const words = document.createRange();
  words.selectNodeContents(e);
  const out: Box[] = [];
  for (const q of words.getClientRects()) {
    const l: Box = [x + q.left - b.left, y + q.top - b.top, q.width, q.height];
    const last = out.at(-1);
    if (last && Math.abs(last[1] - l[1]) < 4) last[2] = Math.max(last[0] + last[2], l[0] + l[2]) - last[0];
    else out.push(l);
  }
  return out;
}

export type Parts = {
  hero: HTMLElement | null;
  face: HTMLElement | null;
  name: HTMLElement | null;
  studies: HTMLElement | null;
  intro: HTMLElement | null;
  main: HTMLElement | null;
  prompt: HTMLElement | null;
  chip: HTMLElement | null;
};
/** The parts of the page, by what PortfolioHome and ./Page.tsx mark them with. */
export function partsOf(page: HTMLElement): Parts {
  const q = (s: string) => page.querySelector<HTMLElement>(s);
  return {
    hero: q("header"),
    face: q("header [data-avatar]"),
    name: q("header h1"),
    studies: q("header h1 + p"),
    intro: q(".start-intro"),
    main: q("[data-frame=main]"),
    prompt: q("[data-frame=main] > p > span"),
    chip: q(".start-address"),
  };
}

/** The ground the dots keep clear of (lib/start/dots.ts). `edge`: where the sheet begins on the page, for what runs on under it. */
export function groundOf(page: HTMLElement, p: Parts, edge: number): Clear[] {
  const out: Clear[] = [];
  const add = (boxes: Box[], hard: number, soft: number) => {
    for (const [x, y, w, h] of boxes) out.push([Math.round(x), Math.round(y), Math.round(w), Math.round(h), hard, soft]);
  };
  // A round thing keeps its own shape: the box is drawn in by its corner, and the ground reaches that much further.
  const round = (e: Element | null, r: number, hard = 6, soft = 22) => {
    if (!drawn(e)) return;
    const [x, y, w, h] = boxOf(e, page);
    const q = Math.min(r, h / 2, w / 2);
    add([[x + q, y + q, w - 2 * q, h - 2 * q]], q + hard, q + soft);
  };
  const words = (e: HTMLElement | null, hard = 9, soft = 36) => drawn(e) && add(linesOf(e, page), hard, soft);

  if (p.face) round(p.face, p.face.offsetWidth * 0.18, 7, 24);
  for (const e of [p.name, p.studies]) if (e?.matches("[data-waiting=name] h1, [data-waiting-studies] h1 + p")) round(e, 8);
    else words(e);
  round(page.querySelector(".start-tag"), 14);
  round(page.querySelector(".start-pale"), 6);
  round(page.querySelector("[data-tile]"), 6, 7, 24);
  for (const e of page.querySelectorAll<HTMLElement>(".start-intro [data-words]")) words(e);
  for (const e of page.querySelectorAll(".start-intro [data-round]")) round(e, 6);
  round(p.chip?.firstElementChild ?? null, 22, 7, 24);

  if (!p.main?.offsetWidth) return out;
  const [x, y, , h0] = boxOf(p.main, page);
  const piece = [...p.main.querySelectorAll<HTMLElement>("[data-piece]")].at(-1);
  if (!piece) {
    words(p.prompt, 7, 28);
    return out;
  }
  const h = Math.min(h0, edge - y);
  if (h > 0) {
    // What hangs, and the wire it hangs from.
    add([[x + 14, y + 14, piece.offsetWidth - 28, h - 28]], 17, 24);
    add([[x + piece.offsetWidth / 2 - 30, y - 16, 60, 14]], 4, 14);
  }
  return out;
}

const gauge = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
/**
 * How large the name can be set: as large as its place allows, in three lines at most. It breaks at spaces and hyphens,
 * and inside a word only when the word alone won't fit at the smallest size.
 */
export function fitName(name: string, width: number, wide: boolean, short: boolean): number {
  const base = !wide ? 30 : short ? 46 : 62;
  if (!gauge || !width) return base;
  const bits = name.split(/(?<=-)|\s+/).filter(Boolean);
  const fits = (px: number) => {
    gauge.font = `600 ${px}px "Bricolage Grotesque Variable", sans-serif`;
    const long = (t: string) => gauge.measureText(t).width - t.length * px * (wide ? 0.045 : 0.028);
    let [lines, x] = [1, 0];
    for (const t of bits) {
      const l = long(t);
      if (l > width) return false;
      const gap = x && !name.includes(`-${t}`) ? px * 0.22 : 0;
      if (x && x + gap + l > width) {
        lines++;
        x = l;
      } else x += gap + l;
    }
    return lines <= 3;
  };
  let px = base;
  while (px > (wide ? 34 : 21) && !fits(px)) px -= wide ? 2 : 1;
  return px;
}
