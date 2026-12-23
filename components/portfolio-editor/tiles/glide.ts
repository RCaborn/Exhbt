/*
 * Making room (decision 0050): when a wall is drawn again, each tile that changed place travels there from where it stood
 * on the screen, and one that changed shape opens out or closes to it. What it does: every place is read before the change
 * and after it, once, and only then does anything move, by transform, so no frame of it measures or lays out the page.
 * Under reduced motion nothing moves.
 */

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where a tile stands in the window, whatever movement it is still making. */
export function placeIn(li: HTMLElement): DOMRect {
  const base = li.offsetParent instanceof HTMLElement ? li.offsetParent : document.body;
  const b = base.getBoundingClientRect();
  return new DOMRect(b.left + base.clientLeft + li.offsetLeft, b.top + base.clientTop + li.offsetTop, li.offsetWidth, li.offsetHeight);
}

const MS = 260;
const EASE = "cubic-bezier(0.2, 0, 0, 1)";
type Move = { li: HTMLElement; from: DOMRect };
let waiting: Move[] = [];
let asked = false;
const running = new WeakMap<HTMLElement, Animation[]>();

const near = (r: DOMRect) => r.bottom > -200 && r.top < window.innerHeight + 200;

/**
 * A tile that has just been drawn again, and where it was. All of them are moved together, before the browser paints.
 * `changed` is one whose own place or size is new: when none is, the page moved for some other reason (words typed over
 * the wall), and the tiles go with it at once.
 */
export function glide(li: HTMLElement, from: DOMRect, changed: boolean): void {
  if (!waiting.length) queueMicrotask(go);
  asked ||= changed;
  waiting.push({ li, from });
}

function go(): void {
  const all = waiting;
  const wanted = asked;
  waiting = [];
  asked = false;
  if (!wanted || calm() || document.hidden) return;
  const to = all.map(({ li }) => (li.isConnected ? placeIn(li) : null));
  all.forEach(({ li, from }, i) => {
    const r = to[i];
    if (!r || !(near(r) || near(from)) || !r.width || !from.width) return;
    const dx = from.left - r.left;
    const dy = from.top - r.top;
    const wider = r.width - from.width;
    const taller = r.height - from.height;
    const reshaped = Math.abs(wider) > 2 || Math.abs(taller) > 2;
    if (!reshaped && Math.abs(dx) + Math.abs(dy) < 1) return;
    running.get(li)?.forEach((a) => a.cancel());
    const now: Animation[] = [li.animate([{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: "none" }], { duration: MS, easing: EASE })];
    const art = li.firstElementChild;
    if (reshaped && art instanceof HTMLElement) {
      const cut = (x: number, y: number) => `inset(-40px ${x > 0 ? x : -40}px ${y > 0 ? y : -40}px -40px)`;
      if (wider > 2 || taller > 2) now.push(art.animate([{ clipPath: cut(wider, taller) }, { clipPath: cut(0, 0) }], { duration: MS, easing: EASE }));
      // Its words are set for the new shape at once, so they come in as it opens. Its own ground stays.
      for (const part of art.children) now.push(part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS, easing: "ease-out" }));
    }
    running.set(li, now);
  });
}
