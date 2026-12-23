/*
 * The one motion of the themes' lab page, as docs/design/new-themes has it: every place and colour is measured, the
 * theme or the page changes under them, and everything travels from where it was to where it now is. Web Animations,
 * all of one length, so the parts can't drift apart. A second press carries on from wherever the first had got to.
 */

const MS = 680;
const MOVE = { duration: MS, easing: "cubic-bezier(.65,0,.35,1)", fill: "backwards" } as const;
/** Parts that move as a box. */
const TILES = "[data-card],.nh-best";
const BOXES = `[data-avatar],${TILES},figure,.xp-card,[data-numbers]`;
/** Parts that move and come up again in the new letters. */
const WORDS = "h1,h2,h3,p,dt,dd,li:not(:has(p)),a[href]:not(:has(*))";
/** What is painted inside a box: a tile, and the sheet its graph is on. They travel with their box and only change colour. */
const PAINTED = ".nh-tile,.nh-fig";
const NONE = "rgba(0, 0, 0, 0)";

type Part = { el: HTMLElement; key: string; box: boolean };

/** Every part to follow, each under a name that is the same in every theme: what it says, and its turn among the same. */
function partsOf(root: HTMLElement): Part[] {
  const turns = new Map<string, number>();
  return [...root.querySelectorAll<HTMLElement>(`${BOXES},${WORDS}`)].flatMap((el) => {
    if (el.closest("[data-theme-dock],.sr-only,svg")) return [];
    const box = el.matches(BOXES);
    const said = el.hasAttribute("data-avatar") ? "face" : el.matches(".nh-best") ? "best" : (el.dataset.card ?? (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 48));
    const base = `${box ? "box" : "words"}:${said}`;
    const turn = turns.get(base) ?? 0;
    turns.set(base, turn + 1);
    return [{ el, box, key: `${base}:${turn}` }];
  });
}
const painted = (root: HTMLElement) => [root, ...root.querySelectorAll<HTMLElement>("[data-look]")];
const near = (r: DOMRect, pad: number) => r.width > 0 && r.bottom > -pad && r.top < innerHeight + pad;
const groundOf = (el: Element) => getComputedStyle(el).backgroundColor;

/** Each painted part inside a box, named by its box and its turn there. */
const paintIn = (p: Part) => (p.el.matches(TILES) ? [...p.el.querySelectorAll(PAINTED)].map((el, i) => ({ el, key: `${p.key}/${i}` })) : []);

const running = new WeakMap<HTMLElement, Animation[]>();

/**
 * Makes `change` (which must have drawn the page by the time it returns: `flushSync`) and moves from the old page to
 * the new one. `still`: at once, for a reader who asks for less motion. `keepPlace`: what is being read stays where it
 * is on the screen while the page round it changes length.
 */
export function moveTo(root: HTMLElement, change: () => void, { still, keepPlace }: { still: boolean; keepPlace: boolean }): void {
  const quiet = still || document.hidden;
  const was = new Map<string, { r: DOMRect; ground: string }>();
  const paint = new Map<string, string>();
  const page = document.documentElement;
  const old = partsOf(root);
  const oldGround = groundOf(root);
  if (!quiet) {
    for (const p of old) {
      const r = p.el.getBoundingClientRect();
      if (!near(r, 200)) continue;
      was.set(p.key, { r, ground: p.box ? groundOf(p.el) : NONE });
      for (const { el, key } of paintIn(p)) paint.set(key, groundOf(el));
    }
  }
  const foot = scrollY > 80 && scrollY + innerHeight >= page.scrollHeight - 3;
  const held = old.map((p) => ({ key: p.key, box: p.box, heading: /^H[1-3]$/.test(p.el.tagName), r: p.el.getBoundingClientRect() }));
  for (const a of running.get(root) ?? []) a.cancel();
  const moving: Animation[] = [];
  running.set(root, moving);

  change();

  const parts = partsOf(root);
  if (keepPlace && foot) scrollTo({ top: page.scrollHeight, behavior: "instant" });
  else if (keepPlace && scrollY > 80) {
    const now = new Map(parts.map((p) => [p.key, p.el]));
    // Words, not boxes, since a theme moves the words in a box; a heading that is on the screen before the rest.
    const from = (h: (typeof held)[number]) => Math.abs((h.r.top + h.r.bottom) / 2 - innerHeight * 0.42) + (h.heading && h.r.top > 0 && h.r.bottom < innerHeight ? 0 : innerHeight);
    const pin = held.filter((h) => !h.box && h.r.width > 0 && now.has(h.key)).sort((a, b) => from(a) - from(b))[0];
    const hold = () => scrollBy({ top: Math.round(now.get(pin!.key)!.getBoundingClientRect().top - pin!.r.top), behavior: "instant" });
    if (pin) {
      hold();
      // Once more when it has all stopped, for letters that came late, unless the page was scrolled or changed again.
      const at = scrollY;
      setTimeout(() => scrollY === at && running.get(root) === moving && hold(), MS + 60);
    }
  }
  if (quiet) return;

  // Every new place and colour is read before anything starts to move.
  const next = parts.map((p) => ({ ...p, r: p.el.getBoundingClientRect(), ground: p.box ? groundOf(p.el) : NONE }));
  const grounds = painted(root).map((el) => ({ el, ground: groundOf(el) }));
  const inside = parts.flatMap(paintIn).map((p) => ({ ...p, ground: groundOf(p.el) }));
  const go = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions = MOVE) => void moving.push(el.animate(frames, options));
  const fade = (el: Element, frames: Keyframe[]) => go(el, frames, { duration: MS, fill: "backwards" });

  for (const { el, ground } of grounds) if (ground !== NONE && ground !== oldGround) go(el, [{ backgroundColor: oldGround }, { backgroundColor: ground }]);
  for (const { el, key, ground } of inside) {
    const from = paint.get(key);
    if (from === undefined) continue;
    const start = from === NONE ? oldGround : from;
    if (ground !== NONE && ground !== start) go(el, [{ backgroundColor: start }, { backgroundColor: ground }]);
  }

  // How far each part starts from its place. A part inside another only travels the difference.
  const off = new Map<Element, [number, number]>();
  const come: Element[] = [];
  for (const { el, key, box, r, ground } of next) {
    let up = el.parentElement;
    while (up && up !== root && !off.has(up)) up = up.parentElement;
    const [ux, uy] = (up && off.get(up)) || [0, 0];
    // Off the screen where it ends, and where its box carries it from.
    if (!near(r, 200) && !near(new DOMRect(r.x + ux, r.y + uy, r.width, r.height), 200)) continue;
    const from = was.get(key);
    if (!from) {
      // New here: it comes up once, with the first part round it that is new too.
      if (!come.some((c) => c.contains(el))) {
        come.push(el);
        fade(el, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }]);
      }
      continue;
    }
    const x = from.r.left - r.left;
    const y = from.r.top - r.top;
    off.set(el, [x, y]);
    const size = el.hasAttribute("data-avatar") ? from.r.width / r.width : 1;
    if (Math.abs(x - ux) + Math.abs(y - uy) > 0.5 || size !== 1) go(el, [{ transform: `translate(${x - ux}px,${y - uy}px) scale(${size})`, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }]);
    if (box && ground !== from.ground && ground !== NONE) go(el, [{ backgroundColor: from.ground === NONE ? oldGround : from.ground }, { backgroundColor: ground }]);
    const words = box ? el.querySelectorAll(":scope > svg, :scope > div > svg, .nh-fig > *") : [el];
    for (const w of words) fade(w, [{ opacity: 0 }, { opacity: 0, offset: 0.12 }, { opacity: 1, offset: 0.75 }, { opacity: 1 }]);
  }
}
