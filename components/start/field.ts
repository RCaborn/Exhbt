import { CELL, clears, DOT_INKS, fieldTotal, makeDots, placeInFrame, type Clear, type Dot, type Frame, type Share } from "@/lib/start/dots";

/*
 * Draws the dots (lib/start/dots.ts) on two canvases: one under the page's words and pieces, for the dots at rest, and
 * one above them, for the ones in flight. Nothing here draws the whole field again for one answer: new dots are drawn
 * where they land, and a dot taken back is wiped from its place and its neighbours drawn again.
 */

/** The most dots that fly in a burst, and in a move of the whole field. */
const BURST = 300;
const FLOCK = 1200;

type At = [x: number, y: number];
/** Where one dot goes in the build: its place, colour and size there. */
export type Landing = [x: number, y: number, ink: string, r: number];
type Trip = { from: At; to: At; ink: string; r: number; inkWas: string; rWas: number };
type Burst = { all: Dot[]; fly: Dot[]; rings: [at: number, dots: Dot[]][]; from: At; t0: number };
/** What the dots are doing: at rest all over the page, waiting in an empty frame, or gone because the page is finished. */
export type FieldShape = "page" | "frame" | "off";

export type Field = ReturnType<typeof createField>;

/** `still`: whether less motion is asked for. `pace`: how many times slower the flights play, for whoever is checking them. */
export function createField(rest: HTMLCanvasElement, air: HTMLCanvasElement, still: () => boolean, pace = 1) {
  const g = rest.getContext("2d")!;
  const fg = air.getContext("2d")!;
  const shares = new Map<string, { seed: number; dots: Dot[] }>();
  let W = 0;
  let H = 0;
  let total = 0;
  let keep: Clear[] = [];
  let frame: Frame | null = null;
  let kind: FieldShape = "page";
  let bursts: Burst[] = [];
  let raf = 0;
  /** The patch of the upper canvas that has something on it. */
  let dirty: [number, number, number, number] | null = null;
  let run = 0;
  let arrived: (() => void) | null = null;
  let version = 0;
  let flock: { version: number; dots: Dot[]; seen: number } | null = null;
  let fade: Animation | null = null;

  const each = (f: (d: Dot) => void) => {
    for (const s of shares.values()) for (const d of s.dots) f(d);
  };
  function place(d: Dot): boolean {
    if (kind === "off") return (d.on = false);
    if (kind === "frame") return (d.on = placeInFrame(d, frame!));
    d.x = d.px;
    d.y = d.py;
    return (d.on = !d.sparse && clears(d, keep));
  }
  // One path for each colour: setting a colour for every dot costs more than the dots do.
  function paint(c: CanvasRenderingContext2D, dots: Dot[]) {
    for (let k = 0; k < DOT_INKS.length; k++) {
      c.beginPath();
      for (const d of dots) {
        if (d.c !== k) continue;
        c.moveTo(d.x + d.r, d.y);
        c.arc(d.x, d.y, d.r, 0, 6.3);
      }
      c.fillStyle = DOT_INKS[k]!;
      c.fill();
    }
  }
  const resting = (dots: Dot[]) => dots.filter((d) => d.on && !d.air);
  const all = () => {
    const out: Dot[] = [];
    each((d) => out.push(d));
    return out;
  };
  function render() {
    version++;
    g.clearRect(0, 0, W, H);
    each(place);
    paint(g, resting(all()));
  }

  // ---- flying ----

  function wipe() {
    if (dirty) fg.clearRect(dirty[0] - 3, dirty[1] - 3, dirty[2] - dirty[0] + 6, dirty[3] - dirty[1] + 6);
    dirty = null;
  }
  function land(dots: Dot[]) {
    for (const d of dots) d.air = false;
    if (kind === "page") paint(g, dots.filter((d) => !d.dead && d.on));
  }
  /** Every flight ends where it is and its dots are drawn at rest. Whoever was waiting for one is told, always. */
  function stop() {
    run++;
    cancelAnimationFrame(raf);
    raf = 0;
    const left = bursts;
    bursts = [];
    for (const b of left) land(b.all.filter((d) => d.air));
    dirty = null;
    fg.clearRect(0, 0, W, H);
    const then = arrived;
    arrived = null;
    then?.();
  }
  /**
   * A burst leaves the thing that was pressed. At most BURST dots fly; the rest of the share arrives under them as they
   * pass, in three rings, nearest first. All at rest within 570ms.
   */
  function launch(dots: Dot[], from: At) {
    const every = Math.ceil(dots.length / BURST);
    const fly: Dot[] = [];
    const rest: Dot[] = [];
    dots.forEach((d, i) => {
      d.air = true;
      (i % every ? rest : fly).push(d);
    });
    const far = (d: Dot) => (d.x - from[0]) ** 2 + (d.y - from[1]) ** 2;
    rest.sort((a, b) => far(a) - far(b));
    fly.sort((a, b) => a.c - b.c);
    const cut = [0, 0.3, 0.64, 1].map((v) => Math.round(v * rest.length));
    const rings = rest.length ? [130, 240, 360].map((at, i): [number, Dot[]] => [at * pace, rest.slice(cut[i], cut[i + 1])]) : [];
    bursts.push({ all: dots, fly, rings, from, t0: performance.now() });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    raf = 0;
    wipe();
    let [a, b, c, e] = [1e9, 1e9, -1e9, -1e9];
    let ink = -1;
    const left: Burst[] = [];
    for (const f of bursts) {
      let going = false;
      while (f.rings.length && now - f.t0 >= f.rings[0]![0]) land(f.rings.shift()![1]);
      for (const d of f.fly) {
        if (d.dead) continue;
        const k = Math.max(0, Math.min(1, (now - f.t0 - d.a * 170 * pace) / (400 * pace)));
        if (k < 1) going = true;
        if (k <= 0) continue;
        const q = 1 - (1 - k) ** 3;
        const x = f.from[0] + (d.x - f.from[0]) * q;
        const y = f.from[1] + (d.y - f.from[1]) * q;
        if (d.c !== ink) fg.fillStyle = DOT_INKS[(ink = d.c)]!;
        fg.fillRect(x - d.r, y - d.r, 2 * d.r, 2 * d.r);
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        e = Math.max(e, y);
      }
      if (going) left.push(f);
      else {
        for (const r of f.rings) land(r[1]);
        land(f.fly);
      }
    }
    bursts = left;
    if (c >= a) dirty = [a, b, c, e];
    if (left.length) raf = requestAnimationFrame(tick);
    else wipe();
  }
  /** Every dot of a list moves at once, from where it rests to where it is sent, `sweep` ms between the first and the last. */
  function travel(trips: Trip[], ms: number, sweep: number, done: () => void) {
    const me = ++run;
    const n = trips.length;
    const bins = new Map<string, number[]>();
    for (const t of trips) for (const ink of [t.ink, t.inkWas]) if (!bins.has(ink)) bins.set(ink, []);
    let t0 = 0;
    arrived = done;
    const step = (now: number) => {
      if (me !== run) return;
      t0 ||= now;
      wipe();
      let going = false;
      let [a, b, c, e] = [1e9, 1e9, -1e9, -1e9];
      for (const l of bins.values()) l.length = 0;
      trips.forEach((t, i) => {
        const k = Math.max(0, Math.min(1, (now - t0 - sweep * pace * (i / n)) / (ms * pace)));
        if (k < 1) going = true;
        const q = 1 - (1 - k) ** 3;
        const x = t.from[0] + (t.to[0] - t.from[0]) * q;
        const y = t.from[1] + (t.to[1] - t.from[1]) * q;
        bins.get(q < 0.55 ? t.inkWas : t.ink)!.push(x, y, t.rWas + (t.r - t.rWas) * q);
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        e = Math.max(e, y);
      });
      for (const [ink, l] of bins) {
        fg.fillStyle = ink;
        for (let i = 0; i < l.length; i += 3) fg.fillRect(l[i]! - l[i + 2]!, l[i + 1]! - l[i + 2]!, 2 * l[i + 2]!, 2 * l[i + 2]!);
      }
      if (n) dirty = [a, b, c, e];
      if (going) return void requestAnimationFrame(step);
      const then = arrived;
      arrived = null;
      then?.();
    };
    requestAnimationFrame(step);
  }

  // ---- what is on the page ----

  function size(w: number, h: number): void {
    if (w === W && h === H) return;
    stop();
    version++;
    W = w;
    H = h;
    const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (w * h)));
    // Dots in flight are drawn at half the sharpness: nobody sees it in a move that short, and a frame costs a quarter as much.
    for (const [cv, c, k] of [[rest, g, sharp], [air, fg, Math.max(1, sharp / 2)]] as const) {
      cv.width = Math.round(w * k);
      cv.height = Math.round(h * k);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      c.setTransform(k, 0, 0, k, 0, 0);
    }
    total = fieldTotal({ w, h });
    shares.clear();
  }
  /** The shares there should be. Those that have gone are wiped, new ones are drawn, the rest are left alone. `from`: new ones fly from there. */
  function set(list: readonly Share[], from: At | null = null): void {
    const want = new Map(list.map(([key, seed, part]) => [key, { seed, n: Math.max(1, Math.round(part * total)) }]));
    const gone: Dot[] = [];
    const born: Dot[] = [];
    for (const [key, s] of shares) {
      const w = want.get(key);
      if (w && w.seed === s.seed && w.n === s.dots.length) continue;
      gone.push(...s.dots);
      shares.delete(key);
    }
    for (const [key, { seed, n }] of want) {
      if (shares.has(key)) continue;
      const dots = makeDots(seed, n, { w: W, h: H });
      shares.set(key, { seed, dots });
      born.push(...dots);
    }
    if (!gone.length && !born.length) return;
    version++;
    for (const d of gone) d.dead = true;
    if (gone.length && kind === "frame") return render();
    if (gone.length && kind === "page") {
      const hit = new Set<number>();
      for (const d of gone) {
        if (!d.on || d.air) continue;
        g.clearRect(d.x - 2.5, d.y - 2.5, 5, 5);
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) hit.add((Math.floor(d.y / CELL) + j) * 9999 + Math.floor(d.x / CELL) + i);
      }
      const again: Dot[] = [];
      if (hit.size) each((d) => d.on && !d.air && hit.has(Math.floor(d.y / CELL) * 9999 + Math.floor(d.x / CELL)) && again.push(d));
      paint(g, again);
    }
    const show = born.filter(place);
    if (!show.length) return;
    if (from && kind === "page" && !still()) launch(show, from);
    else paint(g, show);
  }
  /** The ground that stays clear: the words on the page and the pieces that hang on it. Only what changed is drawn again. */
  function keepout(next: Clear[]): void {
    const has = (l: Clear[], r: Clear) => l.some((q) => q.join() === r.join());
    const changed = [...keep.filter((r) => !has(next, r)), ...next.filter((r) => !has(keep, r))];
    keep = next;
    if (kind !== "page" || !changed.length) return;
    version++;
    for (const [x, y, w, h, , soft] of changed) {
      const x0 = Math.floor((x - soft) / CELL) * CELL;
      const y0 = Math.floor((y - soft) / CELL) * CELL;
      const x1 = Math.ceil((x + w + soft) / CELL) * CELL;
      const y1 = Math.ceil((y + h + soft) / CELL) * CELL;
      const again: Dot[] = [];
      g.clearRect(x0, y0, x1 - x0, y1 - y0);
      each((d) => {
        if (d.px < x0 - 3 || d.px > x1 + 3 || d.py < y0 - 3 || d.py > y1 + 3) return;
        if (place(d) && !d.air) again.push(d);
      });
      paint(g, again);
    }
  }
  /** Moves the whole field to another shape. With `move`, some of the dots travel into the frame and the rest fade in there. */
  function shape(k: FieldShape, box: Frame | null = null, move = false): void {
    if (k === kind && (k !== "frame" || (frame && box!.every((v, i) => v === frame![i])))) return;
    const was = kind;
    stop();
    if (k === "frame" && was === "page" && move && !still()) {
      const before = all().map((d): [Dot, At] => [d, [d.px, d.py]]);
      kind = k;
      frame = box;
      const on = before.filter(([d]) => place(d));
      const every = Math.max(1, Math.ceil(on.length / FLOCK));
      version++;
      g.clearRect(0, 0, W, H);
      paint(g, on.filter((_, i) => i % every).map(([d]) => d));
      rest.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520 * pace, easing: "ease-in" });
      const trips = on.filter((_, i) => i % every === 0).map(([d, from]): Trip => ({ from, to: [d.x, d.y], ink: DOT_INKS[d.c]!, r: d.r, inkWas: DOT_INKS[d.c]!, rWas: d.r }));
      return travel(trips, 520, 60, () => {
        wipe();
        render();
      });
    }
    kind = k;
    frame = k === "frame" ? box : null;
    render();
  }

  // ---- the build ----

  /** Chooses the dots that will fly in `gather`, left to right, out of those in view. Called ahead, the flight has nothing to do but fly. */
  function ready(): { dots: Dot[]; seen: number } {
    if (flock?.version === version) return flock;
    let on: Dot[] = kind === "page" ? resting(all()) : [];
    const top = -air.getBoundingClientRect().top;
    const near = on.filter((d) => d.y > top && d.y < top + innerHeight);
    if (near.length >= 400) on = near;
    on.sort((a, b) => a.x - b.x);
    const m = Math.min(FLOCK, on.length);
    flock = { version, dots: Array.from({ length: m }, (_, i) => on[Math.floor((i * on.length) / m)]!), seen: on.length };
    return flock;
  }
  /**
   * The dots become the graph: up to FLOCK of them fly to `to(i, n)`, the i-th from the left of n, and the rest fade
   * behind them. When `done` is called there are none left, so the graph has to be there. `done` is told how many
   * were on the page, and is called even when the flight is cut short.
   */
  function gather(to: (i: number, n: number) => Landing, done: (seen: number) => void): void {
    stop();
    const { dots, seen } = ready();
    flock = null;
    version++;
    kind = "off";
    frame = null;
    const end = () => {
      wipe();
      fade?.cancel();
      fade = null;
      g.clearRect(0, 0, W, H);
      done(seen);
    };
    if (!dots.length || still()) return end();
    fade = rest.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * pace, easing: "ease-out", fill: "forwards" });
    travel(
      dots.map((d, i): Trip => {
        const [x, y, ink, r] = to(i, dots.length);
        return { from: [d.x, d.y], to: [x, y], ink, r, inkWas: DOT_INKS[d.c]!, rWas: d.r };
      }),
      700,
      240,
      end,
    );
  }

  return {
    size, set, keepout, shape, ready, gather, stop,
    get shapeNow() {
      return kind;
    },
    /** Every dot at rest or on its way, for the tests: where it lies on the page. */
    peek: (): At[] => (kind === "off" ? [] : all().filter((d) => d.on).map((d) => [d.x, d.y])),
  };
}
