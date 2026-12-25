import { flushSync } from "react-dom";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { atom, type Atom } from "@/components/exhbt-editor/atom";
import { ROW, SLIM, WALL } from "@/lib/tiles/fit";
import type { TileShows, TileSize } from "@/lib/tiles/hang";
import { corners, nearest, type Corners } from "@/lib/tiles/lay";
import { shownProjects } from "../home-props";
import { liveExhbts } from "../jobs/drafts";
import type { Runtime } from "../runtime";
import { hasOf, hungFirst, stepsOf } from "./first";
import { calm, placeIn } from "./glide";
import { H } from "./hand-words";
import { tryingOf, type WallPage } from "./trying";
import { capOf, draftWith, movedTo, nextView, pageWith, rehung, reshaped, resized, showsNow, sizeNow, sizesNow, sizing, viewing, wallOfDraft, type Known, type Shaped } from "./shape";

/*
 * The hand on a wall of tiles (decision 0050): choosing a tile, lifting and carrying it, pulling its corner, and every
 * button and key that does the same. One for an editor's visit, made with its runtime. It keeps three small values
 * outside React (the chosen tile, the one being carried, the order the wall is drawn in while it is), so a drag draws the
 * wall again only when a tile takes a new place, and between those what follows the pointer is moved by hand, straight on
 * the page.
 *
 * A drag is a try: nothing is saved and nothing joins Undo until the hand lets go. Then it is one change and one step.
 * A mouse drags a tile by any part of it. A finger drags the chosen tile by its handle and scrolls the page anywhere else.
 */

type Kind = "mouse" | "finger" | "keys";
type Carried = { page: WallPage; id: string; kind: Kind };
export type Note = { text: string; n: number; on: boolean };

/** What the wall tells the hand of each tile it draws. */
export type Told = { title: string; has: readonly TileShows[]; steps: number };

/** How far past the wall a tile can be carried before letting go puts it back, in pixels. */
const BEYOND = 60;
/** Under this the tools stand at the foot of the screen (decision 0050). */
export const AT_FOOT = "(max-width: 1179.98px)";
const atFoot = () => window.matchMedia(AT_FOOT).matches;
const esc = (s: string) => globalThis.CSS?.escape?.(s) ?? s;
export const tileEl = (id: string) => document.querySelector<HTMLElement>(`[data-wall-tile="${esc(id)}"]`);
/** A project as its tile draws it. */
const artOf = (li: HTMLElement) => li.firstElementChild as HTMLElement;
/** The box the tiles are laid out in. A job's page on a phone puts its words among them, so there the list has no box of its own. */
function wallEl(li: HTMLElement): HTMLElement {
  let el = li.parentElement as HTMLElement;
  while (el.parentElement && getComputedStyle(el).display === "contents") el = el.parentElement;
  return el;
}
const tilesOf = (li: HTMLElement) => [...li.parentElement!.querySelectorAll<HTMLElement>(":scope > [data-wall-tile]")];
const wideOf = (id: string) => {
  const li = tileEl(id);
  return li ? wallEl(li) : null;
};
/** Whether the wall stands in twelve columns, as it is drawn now. */
const isWide = (wall: HTMLElement | null) => !wall || getComputedStyle(wall).gridTemplateColumns.split(" ").length > 2;

/** The pointer is the list's until it lets go. */
function hold(li: HTMLElement, pointer: number): void {
  try {
    li.parentElement?.setPointerCapture(pointer);
  } catch {
    // It has let go already, or was made by code: the window hears it all the same.
  }
}

/** Something drawn in the wall for the length of a drag: an <li> read out by nobody, placed over the tiles. */
function overlay(list: HTMLElement, className: string): HTMLElement {
  const li = document.createElement("li");
  li.className = className;
  li.setAttribute("aria-hidden", "true");
  li.inert = true;
  Object.assign(li.style, { position: "absolute", left: "0", top: "0", margin: "0", padding: "0", gridArea: "auto", listStyle: "none" });
  list.appendChild(li);
  return li;
}

type Held = Carried & { pointer: number; before: Shaped; now: Shaped; li: HTMLElement; wall: HTMLElement; ghost: HTMLElement | null; /** Where the pointer is, and where on the tile it took hold. */ x: number; y: number; dx: number; dy: number; /** Where the ghost's own corner is when it hasn't been moved, from the wall's. */ ox: number; oy: number; /** Where and when it last changed place, and the tile it changed with. */ lx: number; ly: number; at: number; over: string | null };
type Pull = { page: WallPage; id: string; kind: Kind; pointer: number; li: HTMLElement; wall: HTMLElement; at: Corners; now: TileSize; z: TileSize | 0; x: number; y: number; dx: number; dy: number; left: number; top: number; end: number; box: HTMLElement; corner: HTMLElement | null };
type Press = Carried & { x: number; y: number; pointer: number; timer?: ReturnType<typeof setTimeout> };

export type Hand = ReturnType<typeof createHand>;

function createHand(rt: Runtime) {
  const chosen: Atom<{ page: WallPage; id: string } | null> = atom<{ page: WallPage; id: string } | null>(null);
  const carried: Atom<Carried | null> = atom<Carried | null>(null);
  /** The order a wall is drawn in while a tile is being tried in another place. */
  const trying = tryingOf(rt);
  const note: Atom<Note> = atom<Note>({ text: "", n: 0, on: false });
  const told = new Map<string, Told>();
  let data: PortfolioData | null = null;

  let press: Press | null = null;
  let held: Held | null = null;
  let pull: Pull | null = null;
  /** What last pressed a tile. */
  let pressedBy: Kind | null = null;
  /** When a drag last ended, until something is pressed again: the click that follows it, late in a browser that is busy, is not a press. */
  let ended = -1e9;
  const pressing = () => {
    ended = -1e9;
    window.removeEventListener("pointerdown", pressing, true);
    window.removeEventListener("keydown", pressing, true);
  };
  let quiet: ReturnType<typeof setTimeout> | undefined;

  /* ---------- the wall ---------- */

  const known = (page: WallPage): Known => ({ has: (id) => told.get(id)?.has ?? ["words"], steps: (id) => told.get(id)?.steps ?? 0, job: page !== null });
  const nameOf = (id: string) => told.get(id)?.title ?? "";
  const listed = () => data?.builder.projects ?? [];

  /** The wall as it is saved. */
  function read(page: WallPage): Shaped {
    if (page !== null) {
      const live = data ? liveExhbts(data) : new Map<string, unknown>();
      return wallOfDraft(rt.jobs.get()[page] ?? { picks: [], intro: "" }, (id) => live.has(id));
    }
    const a = rt.state.get().arrangement;
    return { order: shownProjects(a.order, a.hidden, listed()).map((p) => p.id), size: a.hang?.size ?? {}, shows: a.hang?.shows ?? {} };
  }
  /** Saves a wall as one change, with one Undo step named `did`. */
  function write(page: WallPage, w: Shaped, did: string): void {
    if (page === null) rt.api.change((s) => pageWith(s, listed().map((p) => p.id), w), did);
    else rt.api.changeJob(page, (d) => draftWith(d, w), did);
  }

  /**
   * Draws a change now, so what follows can measure it. A tile that changes places in the list takes its buttons with it,
   * and the one that was pressed keeps the focus.
   */
  function draw(fn: () => void): void {
    const had = document.activeElement;
    flushSync(fn);
    if (had instanceof HTMLElement && had !== document.body && had.isConnected && document.activeElement !== had) had.focus({ preventScroll: true });
  }

  /** Says it, and shows it in the tray for as long as it takes to read. */
  function say(text: string): void {
    rt.api.say(text);
    clearTimeout(quiet);
    note.set((s) => ({ text, n: s.n + 1, on: true }));
    quiet = setTimeout(() => note.set((s) => ({ ...s, on: false })), 3200);
  }

  /* ---------- what a button does ---------- */

  function choose(page: WallPage, id: string | null): void {
    const was = chosen.get();
    if (was?.id === id && was?.page === page) return;
    draw(() => chosen.set(id === null ? null : { page, id }));
    if (id === null) return;
    // Said the first time a tile is chosen, to a hand that can use it.
    if (!was) say((pressedBy ? pressedBy === "finger" : window.matchMedia("(pointer: coarse)").matches) ? H.howFinger : H.howMouse);
    reveal(id);
  }

  function resize(page: WallPage, id: string, z: number): void {
    const w = read(page);
    const k = known(page);
    switch (sizing(w, k, id, z)) {
      case "small":
        return say(H.smallest);
      case "large":
        return say(H.largest);
      case "words":
        return say(H.only);
      case "same":
        return;
    }
    const next = resized(w, k, id, z);
    const to = z as TileSize;
    const wide = isWide(wideOf(id));
    draw(() => write(page, next, H.didSize(nameOf(id), to)));
    // A Small tile has no room for a picture. It says that what it showed is still there.
    const back = to === 1 ? showsNow(next, k, id, 2) : null;
    say(H.resized(to, showsNow(next, k, id), reshaped(w, next, k, wide, id), back === "graph" || back === "picture" || back === "quote" ? back : null));
    reveal(id);
  }

  function shift(page: WallPage, id: string, by: -1 | 1): void {
    const w = read(page);
    const to = w.order.indexOf(id) + by;
    if (to < 0) return say(H.first);
    if (to >= w.order.length) return say(H.last);
    draw(() => write(page, movedTo(w, id, to), `moved ${nameOf(id)}`));
    say(H.at(nameOf(id), to + 1, w.order.length));
    reveal(id);
  }

  function see(page: WallPage, id: string): void {
    const w = read(page);
    const k = known(page);
    const next = nextView(w, k, id);
    if (!next) return say(H.oneThing(sizeNow(w, k, id)));
    draw(() => write(page, viewing(w, id, next), H.didShow(nameOf(id))));
    say(H.shows(next));
  }

  function rehang(page: WallPage): void {
    const w = read(page);
    const k = known(page);
    const next = rehung(w, k);
    if (next === w) return say(H.oneWay);
    draw(() => write(page, next, H.didRehang));
    say(H.dealt(sizesNow(next, k)));
    const c = chosen.get();
    if (c) reveal(c.id);
  }

  /** Hangs a page that has no wall yet, and chooses `id` on it when one is given. */
  function start(now: PortfolioData, id?: string): void {
    data = now;
    draw(() => {
      rt.api.change((s) => hungFirst(s, now), H.didRehang);
      if (id) chosen.set({ page: null, id });
    });
    const w = read(null);
    say(H.dealt(sizesNow(w, { has: (q) => hasOf(now, q), steps: (q) => stepsOf(now, q), job: false })));
    if (!id) return;
    tileEl(id)?.querySelector<HTMLElement>("[data-wall-cover]")?.focus({ preventScroll: true });
    reveal(id);
  }

  /** Scrolls a tile that was just chosen, moved or sized to where it can be seen: under the bar, and above the tray. */
  function reveal(id: string): void {
    const li = tileEl(id);
    if (!li || held) return;
    const box = placeIn(li);
    const foot = document.querySelector<HTMLElement>("[data-wall-bench]")?.getBoundingClientRect().top ?? window.innerHeight;
    const low = Math.min(foot, window.innerHeight) - 14;
    // On a laptop the tools stand on the tile's top edge, so that has to be on the screen too.
    const high = (document.querySelector<HTMLElement>(".pe-bar")?.getBoundingClientRect().bottom ?? 0) + (atFoot() ? 14 : 62);
    const by = box.top < high ? box.top - high : box.bottom > low ? Math.min(box.bottom - low, box.top - high) : 0;
    if (Math.abs(by) > 2) window.scrollBy({ top: by, behavior: calm() ? "auto" : "smooth" });
  }

  /* ---------- lift, carry, drop ---------- */

  /** Tries a tile at a place: the wall is drawn so, and nothing is saved. */
  function tryAt(h: Held, w: Shaped): void {
    if (w === h.now) return;
    h.now = w;
    h.at = performance.now();
    draw(() => trying.set({ page: h.page, order: w.order }));
  }

  function lift(p: Press): void {
    press = null;
    const li = tileEl(p.id);
    if (!li) return stop();
    const wall = wallEl(li);
    const art = artOf(li);
    const r = art.getBoundingClientRect();
    const before = read(p.page);
    const ghost = overlay(li.parentElement!, "pe-ghost");
    const copy = art.cloneNode(true) as HTMLElement;
    // A copy of a canvas is blank until it is drawn on.
    const drawn = art.querySelectorAll("canvas");
    copy.querySelectorAll("canvas").forEach((c, i) => c.getContext("2d")?.drawImage(drawn[i]!, 0, 0));
    // Its graph is drawn for four widths of wall and shows one: the other three would only slow the copy down.
    const views = art.querySelectorAll<HTMLElement>(".hg-view");
    copy.querySelectorAll(".hg-view").forEach((v, i) => views[i]!.offsetWidth || v.remove());
    for (const e of [copy, ...copy.querySelectorAll("[id]")]) e.removeAttribute("id");
    ghost.appendChild(copy);
    Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, transformOrigin: `${p.x - r.left}px ${p.y - r.top}px` });
    // A finger covers what it carries, and a tall tile hides the wall, so there it is carried small.
    const scale = p.kind === "finger" ? Math.min(1.02, Math.max(0.5, 250 / r.height)) : 1.02;
    const W = wall.getBoundingClientRect();
    const g = ghost.getBoundingClientRect();
    ghost.dataset.scale = String(scale);
    held = { ...p, before, now: before, li, wall, ghost, dx: p.x - r.left, dy: p.y - r.top, ox: g.left - W.left, oy: g.top - W.top, lx: p.x, ly: p.y + window.scrollY, at: 0, over: null };
    // Its own buttons may be put back in the page as the order changes, which would drop the finger: the list never is.
    hold(li, p.pointer);
    document.documentElement.dataset.peHand = "moving";
    carry(p.x, p.y);
    draw(() => {
      carried.set({ page: p.page, id: p.id, kind: p.kind });
      chosen.set({ page: p.page, id: p.id });
    });
    if (p.kind === "finger") navigator.vibrate?.(8);
    say(H.moving(nameOf(p.id)));
    requestAnimationFrame(tick);
  }

  /** Puts the tile under the hand, at once. */
  function carry(x: number, y: number): void {
    const h = held;
    if (!h) return;
    h.x = x;
    h.y = y;
    if (!h.ghost) return;
    const W = h.wall.getBoundingClientRect();
    h.ghost.style.transform = `translate3d(${x - h.dx - W.left - h.ox}px, ${y - h.dy - W.top - h.oy}px, 0) scale(${h.ghost.dataset.scale})`;
  }

  const beyond = (h: Held) => {
    const W = h.wall.getBoundingClientRect();
    return h.x < W.left - BEYOND || h.x > W.right + BEYOND || h.y < W.top - BEYOND || h.y > W.bottom + BEYOND;
  };

  /**
   * The tile takes the place of the one under the hand, and that one isn't asked again until the hand has left it, so two
   * tiles of different sizes can't trade back and forth under a hand that is still. Off the wall, its place is the one it
   * came from. `now` is a hand that is letting go: it doesn't wait its turn.
   */
  function settle(now = false): void {
    const h = held;
    if (!h || h.kind === "keys") return;
    const y = h.y + window.scrollY;
    if (beyond(h)) {
      h.over = null;
      if (h.now.order.join() !== h.before.order.join()) tryAt(h, h.before);
      return;
    }
    const over = tilesOf(h.li).find((li) => {
      if (li === h.li) return false;
      const r = placeIn(li);
      return h.x > r.left && h.x < r.right && h.y > r.top && h.y < r.bottom;
    })?.dataset.wallTile;
    if (over !== h.over) h.over = null;
    if (!over || h.over) return;
    if (!now && performance.now() - h.at < 240) return;
    if (Math.hypot(h.x - h.lx, y - h.ly) < 18) return;
    h.over = over;
    h.lx = h.x;
    h.ly = y;
    tryAt(h, movedTo(h.now, h.id, h.now.order.indexOf(over)));
  }

  function drop(keep: boolean): void {
    const h = held;
    if (!h) return;
    held = null;
    if (h.kind !== "keys" && beyond(h)) keep = false;
    const moved = keep && h.now.order.join() !== h.before.order.join();
    const w = keep ? h.now : h.before;
    delete document.documentElement.dataset.peHand;
    const { ghost, li } = h;
    const was = ghost?.getBoundingClientRect();
    draw(() => {
      if (moved) write(h.page, w, `moved ${nameOf(h.id)}`);
      trying.set(null);
      // The place stays marked until what was carried has landed in it.
      if (!ghost) carried.set(null);
    });
    const at = w.order.indexOf(h.id) + 1;
    say(!keep ? H.putBack : h.kind === "keys" ? H.dropped(nameOf(h.id), at, w.order.length) : H.at(nameOf(h.id), at, w.order.length));
    if (!ghost || !was) return;
    const land = () => {
      ghost.remove();
      if (held) return;
      draw(() => carried.set(null));
      reveal(h.id);
    };
    if (calm() || !li.isConnected) return land();
    const to = placeIn(li);
    const W = h.wall.getBoundingClientRect();
    // It grows or shrinks to the shape its new place gave it, and the tile itself is under it by the time it goes.
    const same = Math.abs(to.width - ghost.offsetWidth) < 2 && Math.abs(to.height - ghost.offsetHeight) < 2;
    if (!same) delete li.dataset.away;
    ghost
      .animate([{}, { transform: `translate3d(${to.left - W.left - h.ox}px, ${to.top - W.top - h.oy}px, 0) scale(1)`, opacity: same ? 1 : 0 }], { duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)", fill: "forwards" })
      .finished.then(land, land);
  }

  /* ---------- pull the corner ---------- */

  function grab(page: WallPage, id: string, e: PointerEvent): void {
    const li = tileEl(id);
    if (!li) return;
    const wall = wallEl(li);
    const w = read(page);
    const k = known(page);
    const now = sizeNow(w, k, id);
    const r = artOf(li).getBoundingClientRect();
    const W = wall.getBoundingClientRect();
    const css = getComputedStyle(wall);
    const wide = isWide(wall);
    const gapX = parseFloat(css.columnGap) || 0;
    const gapY = parseFloat(css.rowGap) || 0;
    const u = W.width / (wide ? WALL : SLIM);
    const at = corners(sizesNow(w, k), w.order.indexOf(id), {
      wide,
      col: (W.width + gapX) / (wide ? 12 : 2),
      row: ROW * u,
      gapX,
      gapY,
      room: W.right - r.left,
      tall: [128, 158, 272, 452, 640].map((v) => v * u),
      mine: { x: r.width, y: r.height },
    });
    const box = overlay(li.parentElement!, "pe-outline");
    box.append(document.createElement("b"), document.createElement("span"));
    const o = box.getBoundingClientRect();
    pull = { page, id, kind: e.pointerType === "mouse" ? "mouse" : "finger", pointer: e.pointerId, li, wall, at, now, z: 0, x: e.clientX, y: e.clientY, dx: e.clientX - r.right, dy: e.clientY - r.bottom, left: r.left - o.left, top: r.top - o.top, end: W.right - o.left, box, corner: li.querySelector<HTMLElement>("[data-wall-corner]") };
    hold(li, e.pointerId);
    document.documentElement.dataset.peHand = "pulling";
    stretch(e.clientX, e.clientY);
    requestAnimationFrame(tick);
  }

  /** The corner goes with the hand, and an outline shows the size it has come to. The tile takes it when the hand lets go. */
  function stretch(x: number, y: number): void {
    const p = pull;
    if (!p) return;
    p.x = x;
    p.y = y;
    const r = placeIn(p.li);
    const px = x - p.dx - r.left;
    const py = y - p.dy - r.top;
    if (p.corner) p.corner.style.transform = `translate3d(${Math.max(40, px) - r.width}px, ${Math.max(40, py) - r.height}px, 0)`;
    const z = Math.min(capOf(known(p.page), p.id), nearest(p.at, p.now, px, py)) as TileSize;
    if (z === p.z) return;
    p.z = z;
    const q = p.at[z];
    Object.assign(p.box.style, { left: `${Math.min(p.left, p.end - q.w)}px`, top: `${p.top}px`, width: `${q.w}px`, height: `${q.h}px` });
    const [name, tells] = p.box.children;
    const w = read(p.page);
    name!.textContent = H.sizeTip(z, true);
    tells!.textContent = H.tells(z, showsNow(w, known(p.page), p.id, z));
  }

  function release(keep: boolean): void {
    const p = pull;
    if (!p) return;
    pull = null;
    p.box.remove();
    if (p.corner) p.corner.style.transform = "";
    delete document.documentElement.dataset.peHand;
    if (keep && p.z && p.z !== p.now) resize(p.page, p.id, p.z);
    else if (!keep) say(H.still(p.now));
  }

  /* ---------- the pointer ---------- */

  /** Once a frame while something is held: a hand that has stopped is still followed, and near the top or the foot of the screen the page scrolls for as long as there is more wall to bring under it. */
  function tick(): void {
    const h = held && held.kind !== "keys" ? held : null;
    const on = h ?? pull;
    if (!on) return;
    requestAnimationFrame(tick);
    if (h) settle();
    const bar = (document.querySelector<HTMLElement>(".pe-bar")?.getBoundingClientRect().bottom ?? 0) + 40;
    const tray = document.querySelector<HTMLElement>("[data-wall-bench]")?.getBoundingClientRect().top;
    const top = Math.min(bar, window.innerHeight * 0.24);
    const foot = Math.min(window.innerHeight - 72, tray ? tray - 20 : Infinity);
    const W = on.wall.getBoundingClientRect();
    const by = on.y < top ? Math.max((on.y - top) * 0.16, Math.min(0, W.top - on.y - 24)) : on.y > foot ? Math.min((on.y - foot) * 0.16, Math.max(0, W.bottom - on.y + 24)) : 0;
    if (Math.abs(by) < 0.5) return;
    window.scrollBy({ top: by, behavior: "instant" });
    if (held) carry(on.x, on.y);
    else stretch(on.x, on.y);
  }

  const inHand = () => press ?? pull ?? (held && held.kind !== "keys" ? held : null);

  /** A press on part of a tile. `part` is what was pressed: a mouse lifts by any part, a finger by the handle or the grip. */
  function down(page: WallPage, id: string, part: "cover" | "grip" | "corner", e: PointerEvent): void {
    if (e.button !== 0) return;
    if (held?.kind === "keys") drop(true);
    if (inHand()) {
      // A second finger is ignored. A first finger again means the last one left without a word.
      if (!e.isPrimary) return;
      letGo(false);
    }
    const kind: Kind = e.pointerType === "mouse" ? "mouse" : "finger";
    pressedBy = kind;
    if (part === "cover" && kind === "finger") return;
    // Not the start of choosing words.
    if (part !== "cover") e.preventDefault();
    if (part === "corner") grab(page, id, e);
    else {
      press = { page, id, kind, x: e.clientX, y: e.clientY, pointer: e.pointerId };
      if (kind === "finger") press.timer = setTimeout(() => press && lift(press), 160);
    }
    listen();
  }

  const mine = (e: PointerEvent) => inHand()?.pointer === e.pointerId;
  function move(e: PointerEvent): void {
    if (!mine(e)) return;
    // A mouse with no button down let go where nobody could hear it.
    if (e.pointerType === "mouse" && !e.buttons) return letGo(false);
    if (pull) return stretch(e.clientX, e.clientY);
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 4) {
      clearTimeout(press.timer);
      lift(press);
    }
    if (held) carry(e.clientX, e.clientY);
  }
  const up = (e: PointerEvent) => void (mine(e) && letGo(true));
  const cancel = (e: PointerEvent) => void (mine(e) && letGo(false));
  const away = () => letGo(false);
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !inHand()) return;
    e.preventDefault();
    e.stopPropagation();
    letGo(false);
  };
  function letGo(keep: boolean): void {
    clearTimeout(press?.timer);
    const was = Boolean(pull ?? held);
    press = null;
    if (pull) release(keep);
    else if (held && held.kind !== "keys") {
      if (keep) settle(true);
      drop(keep);
    }
    if (was) {
      ended = performance.now();
      window.addEventListener("pointerdown", pressing, true);
      window.addEventListener("keydown", pressing, true);
    }
    stop();
  }
  const listen = () => {
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", away);
    window.addEventListener("keydown", key, true);
  };
  const stop = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("blur", away);
    window.removeEventListener("keydown", key, true);
  };

  /* ---------- keys ---------- */

  const STEP: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  /** A key pressed in a tile. True when it meant something here. */
  function onKey(page: WallPage, id: string, e: { key: string; target: EventTarget; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
    if (inHand() || e.ctrlKey || e.metaKey || e.altKey) return false;
    const target = e.target as HTMLElement;
    const by = STEP[e.key];
    if (target.closest('[data-act="grip"]') && (e.key === " " || e.key === "Enter")) {
      if (held) drop(true);
      else {
        const li = tileEl(id);
        if (!li) return false;
        const before = read(page);
        held = { page, id, kind: "keys", pointer: -1, before, now: before, li, wall: wallEl(li), ghost: null, x: 0, y: 0, dx: 0, dy: 0, ox: 0, oy: 0, lx: 0, ly: 0, at: 0, over: null };
        draw(() => carried.set({ page, id, kind: "keys" }));
        say(H.lifted);
      }
      return true;
    }
    if (held) {
      if (by) {
        const to = held.now.order.indexOf(id) + by;
        if (to < 0) say(H.first);
        else if (to >= held.now.order.length) say(H.last);
        else {
          tryAt(held, movedTo(held.now, id, to));
          say(H.at(nameOf(id), to + 1, held.now.order.length));
          showWhileHeld(id);
        }
        return true;
      }
      if (e.key === "Escape") drop(false);
      else if (e.key === "Tab") {
        drop(true);
        return false;
      } else return false;
      return true;
    }
    if (e.key === "+" || e.key === "=" || e.key === "-") {
      const now = sizeNow(read(page), known(page), id);
      resize(page, id, now + (e.key === "-" ? -1 : 1));
      return true;
    }
    if (e.key === "Escape" && chosen.get()?.id === id) {
      choose(page, null);
      tileEl(id)?.querySelector<HTMLElement>("[data-wall-cover]")?.focus({ preventScroll: true });
      return true;
    }
    return false;
  }
  const showWhileHeld = (id: string) => tileEl(id)?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });

  return {
    chosen,
    carried,
    trying,
    note,
    /** The newest data of the visit, and what each tile on the wall has. */
    know: (d: PortfolioData) => void (data = d),
    tell: (id: string, t: Told) => void told.set(id, t),
    known,
    say,
    /** Draws a change of somebody else's as the hand draws its own. */
    still: draw,
    choose,
    resize,
    shift,
    see,
    rehang,
    start,
    down,
    onKey,
    /** A press on a tile's cover: the click that ends a drag is not one. */
    pressed: () => performance.now() - ended > 500,
    undo(): void {
      if (!rt.undo.get().label) return say(H.noUndo);
      draw(() => rt.undoLast());
      const c = chosen.get();
      if (c) reveal(c.id);
    },
    /** A tile has gone from the page (hidden, another page, a visitor's view, a look with no wall): it is neither held nor chosen. */
    gone(page: WallPage, id: string): void {
      const mine = (v: { page: WallPage; id: string } | null) => v?.page === page && v.id === id;
      if (held && mine(held)) held = null;
      if (pull && mine(pull)) pull = null;
      if (press && mine(press)) press = null;
      if (!inHand()) {
        delete document.documentElement.dataset.peHand;
        stop();
      }
      if (trying.get()?.page === page && mine(carried.get())) trying.set(null);
      if (mine(carried.get())) carried.set(null);
      if (mine(chosen.get())) chosen.set(null);
    },
  };
}

const hands = new WeakMap<Runtime, Hand>();
/** The visit's one hand. */
export function handOf(rt: Runtime): Hand {
  const h = hands.get(rt) ?? createHand(rt);
  hands.set(rt, h);
  return h;
}
