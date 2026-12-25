import { extrasOf, along, lastWords, pileOf, SLOWLY, STRIP, toss, TRIES, tryWords } from "@/lib/front/coins";
import { atRest, BOTH, BOX, countsOf, EACH, NEITHER, ONLY, planetRows, planetWords, SMALL, spotsOf, STEPS, stepWords, type Step } from "@/lib/front/planets";

/**
 * What answers a hand on Home's first screen (decision 0060): reading a dot, "How it was done" and "Could it be luck?". It is
 * a file of its own, with the 12,000 rows, and PlanetsHand.tsx asks for it at the first sign of a hand.
 *
 * At rest the dots on show are the server's own. A canvas stands over them only while they move, or while the graph is at a
 * step of the work, and it draws each dot at the same place and size, so the change between the two can't be seen. No word or
 * number moves: each is there or it isn't.
 */

type Rgb = readonly [number, number, number];
type Scene = { x: Float32Array; y: Float32Array; /** The colours of both, only and neither. */ tones: readonly Rgb[]; /** How large a dot is, next to its size at rest. */ size: number };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** How long a dot takes to its new place, how much later the noisiest star's set off, and how long a step then stays to be read. */
const MOVE = 1250, SHORT = 700, LATE = 260, HOLD = 1700;

export function live(card: HTMLElement, early: Event[]): () => void {
  const off = new AbortController(), { signal } = off;
  const find = <E extends Element = HTMLElement>(q: string) => card.querySelector<E>(q)!;
  const plot = find("[data-plot]"), dots = find<SVGElement>("[data-plot] > svg"), grip = find("[data-grip]"), ring = find("[data-ring]");
  const line = find("[data-line]"), status = find("[data-say]"), how = find("#front-how"), ask = find("#front-luck-ask"), panel = find("#front-luck");
  const less = matchMedia("(prefers-reduced-motion: reduce)");

  const rows = planetRows(), counts = countsOf(rows), many = counts.planets, told = stepWords(counts), rest = atRest(counts);
  const home = spotsOf(rows);

  /* ---- the words ---- */
  const show = (words: string | readonly [string, string]) => {
    if (typeof words === "string") return line.replaceChildren(words);
    const b = document.createElement("b");
    b.textContent = words[0];
    line.replaceChildren(b, ` ${words[1]}`);
  };
  /** Under the graph, and to a screen reader unless the slider says it already. */
  const tell = (words: string | readonly [string, string], aloud = false) => {
    show(words);
    if (aloud) status.textContent = typeof words === "string" ? words : words.join(" ");
  };

  /* ---- the canvas ---- */
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  canvas.hidden = true;
  dots.after(canvas);
  /** Room round the plot, so that a dot on its edge is whole. */
  const EDGE = 6;
  let wide = 0, tall = 0, fine = 1, colours: Record<"both" | "only" | "missed" | "star" | "wait" | "ground", Rgb>, dot = [0, 0, 0];

  /** The sizes and the colours are the stylesheet's, read as they are now: a contrast theme has its own. */
  function measure() {
    [wide, tall, fine] = [plot.clientWidth, plot.clientHeight, Math.min(3, devicePixelRatio || 1)];
    [canvas.width, canvas.height] = [(wide + 2 * EDGE) * fine, (tall + 2 * EDGE) * fine];
    const css = getComputedStyle(plot), one = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const colour = (name: string): Rgb => {
      one.fillStyle = css.getPropertyValue(name).trim();
      one.fillRect(0, 0, 1, 1);
      const [r, g, b] = one.getImageData(0, 0, 1, 1).data;
      return [r!, g!, b!];
    };
    colours = { both: colour("--sky-both"), only: colour("--sky-only"), missed: colour("--sky-missed"), star: colour("--sky-star"), wait: colour("--sky-wait"), ground: colour("--color-surface") };
    const size = (kind: string) => parseFloat(getComputedStyle(dots.querySelector(`[data-kind=${kind}]`)!).strokeWidth) / 2;
    dot = [size("both"), size("only"), size("neither")];
  }

  /** Where every dot stands at a step, what colour it is and how large. */
  function sceneAt(step: Step): Scene {
    const { both, only, missed, star, wait } = colours;
    const tones = { stars: [star, star, star], noise: [star, star, star], hid: [wait, wait, wait], usual: [both, missed, missed], found: [both, only, missed] }[step];
    if (step !== "stars" && step !== "noise") return { ...home, tones, size: 1 };
    const x = new Float32Array(many), y = new Float32Array(many), stars = counts.stars;
    // One dot for each star is its eight planets, still in one place.
    const cols = Math.ceil(Math.sqrt((stars * wide) / tall)), lines = Math.ceil(stars / cols);
    for (let i = 0; i < many; i++) {
      const s = (i / EACH) | 0;
      if (step === "noise") {
        // Two turns of the golden ratio, so that stars of one noise stand clear of each other and most are near the middle.
        const spread = ((s * 0.61803) % 1) + ((s * 0.75488) % 1) - 1;
        x[i] = home.x[s * EACH]!;
        y[i] = BOX[1] * (0.5 + spread * 0.2);
      } else {
        x[i] = ((s % cols) + 0.5) * (BOX[0] / cols);
        y[i] = (((s / cols) | 0) + 0.5) * (BOX[1] / lines);
      }
    }
    return { x, y, tones, size: step === "stars" ? 1.7 : 1.35 };
  }

  const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;
  const across = (x: number) => ((x / BOX[0]) * wide + EDGE) * fine, down = (y: number) => ((y / BOX[1]) * tall + EDGE) * fine;
  /** A dot drawn once and stamped twelve thousand times, which a phone can do sixty times a second. */
  function stamp(tone: Rgb, r: number): HTMLCanvasElement {
    const s = document.createElement("canvas"), c = s.getContext("2d")!;
    s.width = s.height = Math.ceil(r * 2) + 4;
    c.fillStyle = css(tone);
    c.beginPath();
    c.arc(s.width / 2, s.width / 2, r, 0, 7);
    c.fill();
    return s;
  }
  /** `still` draws each dot as a shape, as the server's are drawn. `sides` turns the planets of a star that went to the usual filter into rings. */
  function draw({ x, y, tones, size }: Scene, still: boolean, sides?: Int8Array) {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const kind of [NEITHER, BOTH, ONLY]) {
      const r = dot[kind]! * size * fine;
      if (still) {
        for (const lost of sides && kind === ONLY ? [false, true] : [false]) {
          pen.beginPath();
          for (let i = 0; i < many; i++) {
            if (rows.found[i] !== kind || lost !== (!!sides && kind === ONLY && rows.size[i]! < SMALL && sides[(i / EACH) | 0]! < 0)) continue;
            pen.moveTo(across(x[i]!) + r, down(y[i]!));
            pen.arc(across(x[i]!), down(y[i]!), r, 0, 7);
          }
          pen.fillStyle = css(lost ? colours.ground : tones[kind]!);
          pen.fill();
          if (!lost) continue;
          [pen.lineWidth, pen.strokeStyle] = [fine, css(tones[kind]!)];
          pen.stroke();
        }
        continue;
      }
      const s = stamp(tones[kind]!, r), half = s.width / 2;
      for (let i = 0; i < many; i++) if (rows.found[i] === kind) pen.drawImage(s, across(x[i]!) - half, down(y[i]!) - half);
    }
  }

  measure();
  let step: Step = "found", scene = sceneAt("found"), turn = 0;
  /** The server's own dots, or the canvas over them. */
  const canvasOn = (on: boolean) => {
    canvas.hidden = !on;
    card.toggleAttribute("data-drawn", on);
  };

  /** Takes the graph to a step. It answers false if something else was asked for on the way. */
  async function go(to: Step, ms: number): Promise<boolean> {
    const mine = ++turn, from = scene, end = sceneAt(to);
    read(-1);
    [step, card.dataset.at] = [to, to];
    const settle = () => {
      card.removeAttribute("data-moving");
      scene = end;
      if (to === "found") canvasOn(false);
      else {
        draw(end, true);
        canvasOn(true);
      }
    };
    if (less.matches || (to === "found" && from.x === home.x && from.tones[ONLY] === end.tones[ONLY])) return settle(), true;
    card.toggleAttribute("data-moving", true);
    const x = new Float32Array(many), y = new Float32Array(many);
    return new Promise((done) => {
      let t0 = 0;
      const frame = (now: number) => {
        if (mine !== turn) return done(false);
        const t = now - (t0 ||= now), k = ease(Math.min(1, t / ms));
        if (t >= ms + LATE) {
          settle();
          return done(true);
        }
        for (let s = 0; s < counts.stars; s++) {
          // The quiet stars' set off first.
          const far = ease(Math.max(0, Math.min(1, (t - (home.x[s * EACH]! / BOX[0]) * LATE) / ms)));
          for (let i = s * EACH; i < (s + 1) * EACH; i++) {
            x[i] = from.x[i]! + (end.x[i]! - from.x[i]!) * far;
            y[i] = from.y[i]! + (end.y[i]! - from.y[i]!) * far;
          }
        }
        // Where it has got to, so that a press on the way sets off from there.
        scene = { x, y, size: from.size + (end.size - from.size) * k, tones: end.tones.map((c, n) => c.map((v, j) => from.tones[n]![j]! + (v - from.tones[n]![j]!) * k) as unknown as Rgb) };
        draw(scene, false);
        canvasOn(true);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
  /** Brings what a press put on the page above the foot of the window, and above the button that floats there on a phone. */
  function bring(what: Element) {
    const over = what.getBoundingClientRect().bottom + 12 + (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0) - innerHeight;
    if (over > 0) scrollBy({ top: over, behavior: less.matches ? "auto" : "smooth" });
  }

  /* ---- reading a dot ---- */
  let on = -1;
  /** Which press the replay or the coins are answering, if they are, so that a later one ends it. */
  let playing = 0, tossing = 0, presses = 0;
  function read(i: number) {
    on = i;
    ring.hidden = i < 0;
    if (i < 0) return;
    ring.style.setProperty("--x", `${(home.x[i]! / BOX[0]) * 100}%`);
    ring.style.setProperty("--y", `${(home.y[i]! / BOX[1]) * 100}%`);
    ring.dataset.kind = ["both", "only", "neither"][rows.found[i]!];
    const words = planetWords(rows, i);
    // The slider says it to a screen reader itself.
    tell(words);
    [grip.ariaValueNow, grip.ariaValueText] = [String(i + 1), words.join(" ")];
  }
  const leave = () => {
    if (on < 0) return;
    read(-1);
    tell(rest);
  };
  /** The dot nearest a point of the window, if one is near enough. One that only the per-star filter found is easier to land on. */
  function nearest(e: { clientX: number; clientY: number }, reach: number): number {
    const box = plot.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
    let best = -1, least = reach * reach;
    for (let i = 0; i < many; i++) {
      const dx = (home.x[i]! / BOX[0]) * box.width - px, dy = (home.y[i]! / BOX[1]) * box.height - py, d = (dx * dx + dy * dy) * (rows.found[i] === ONLY ? 0.8 : 1);
      if (d < least) [least, best] = [d, i];
    }
    return best;
  }
  /** Whether the finished graph is on show and nothing is under way, so there is a dot to read. */
  const readable = () => step === "found" && !playing && !tossing;
  const KEYS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const way = KEYS[e.key];
    if (e.key === "Escape") leave();
    if (!way) return;
    e.preventDefault();
    if (!readable()) return;
    if (on < 0) return read(rows.found.indexOf(ONLY));
    let best = on, least = Infinity;
    for (let i = 0; i < many; i++) {
      const dx = ((home.x[i]! - home.x[on]!) / BOX[0]) * wide, dy = ((home.y[i]! - home.y[on]!) / BOX[1]) * tall;
      const ahead = dx * way[0] + dy * way[1], aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]), d = ahead + aside * 2.5;
      if (ahead > 3 && d < least) [least, best] = [d, i];
    }
    read(best);
  }

  /* ---- how it was done ---- */
  const label = (on: boolean) => {
    card.toggleAttribute("data-playing", on);
    how.setAttribute("aria-label", on ? "Stop" : "How it was done");
  };
  async function play() {
    const mine = (playing = ++presses);
    shut();
    label(true);
    for (const at of STEPS) {
      tell(told[at], true);
      if (!(await go(at, at === "usual" || at === "found" ? SHORT : MOVE)) || playing !== mine) return;
      if (at !== "found") await pause(less.matches ? HOLD + MOVE : HOLD);
      if (playing !== mine || signal.aborted) return;
    }
    playing = 0;
    label(false);
  }
  const halt = () => {
    if (!playing) return;
    playing = 0;
    label(false);
    tell(rest);
    go("found", SHORT);
  };

  /* ---- could it be luck ---- */
  const pile = find<SVGPathElement>("[data-pile]"), last = find("[data-last]"), best = find("[data-best]"), said = find("[data-tries]");
  let tries: ReturnType<typeof toss> | undefined;
  /** Puts the panel away, whatever it was in the middle of. */
  function shut() {
    if (panel.hidden) return;
    if (tossing) canvasOn(false);
    tossing = 0;
    panel.hidden = true;
    ask.setAttribute("aria-expanded", "false");
  }
  async function luck() {
    const mine = (tossing = ++presses), back = step !== "found" || card.hasAttribute("data-moving");
    halt();
    leave();
    tell(rest);
    panel.hidden = false;
    ask.setAttribute("aria-expanded", "true");
    said.textContent = status.textContent = "";
    last.hidden = best.hidden = true;
    pile.setAttribute("d", "");
    const { ahead, sides } = (tries ??= toss(extrasOf(rows)));
    const high = new Map<number, number>();
    let d = "";
    const lay = (k: number) => {
      const at = pileOf(ahead[k]!), n = (high.get(at) ?? 0) + 1;
      high.set(at, n);
      // A try is a brick a unit tall with a hair between it and the next. The tallest pile is 85.
      d += `M${at - STRIP.pile / 2 + 0.4} ${100 - n}h${STRIP.pile - 0.8}v0.8h${0.8 - STRIP.pile}z`;
      return [along(at), n] as const;
    };
    bring(panel);
    let k = 0;
    if (!less.matches) {
      if (back) await pause(SHORT + LATE + 50);
      for (; k < SLOWLY; k++) {
        if (tossing !== mine || signal.aborted) return;
        draw(sceneAt("found"), true, sides[k]);
        canvasOn(true);
        const [at, n] = lay(k);
        pile.setAttribute("d", d);
        last.hidden = false;
        [last.style.left, last.style.bottom] = [`${at}%`, `${n}%`];
        said.textContent = tryWords(k, ahead[k]!);
        await pause(k ? 1100 : 1600);
      }
      if (tossing !== mine || signal.aborted) return;
      canvasOn(false);
      last.hidden = true;
      said.textContent = `And ${TRIES - SLOWLY} more.`;
      await new Promise<void>((done) => {
        let t0 = 0;
        const frame = (now: number) => {
          if (tossing !== mine || signal.aborted) return done();
          for (const to = Math.min(TRIES, SLOWLY + Math.floor(((now - (t0 ||= now)) / 2400) ** 1.6 * TRIES)); k < to; k++) lay(k);
          pile.setAttribute("d", d);
          if (k < TRIES) requestAnimationFrame(frame);
          else done();
        };
        requestAnimationFrame(frame);
      });
      if (tossing !== mine || signal.aborted) return;
    }
    for (; k < TRIES; k++) lay(k);
    pile.setAttribute("d", d);
    const most = Math.max(...ahead);
    best.textContent = `${most}, luck’s best`;
    best.style.left = `${along(most)}%`;
    best.hidden = false;
    said.textContent = status.textContent = lastWords(most, counts.small.only);
    tossing = 0;
  }

  /* ---- what a hand does ---- */
  /** A press, and one kept from before this was here. */
  const press = (e: Event) => {
    const t = e.target as Element;
    if (how.contains(t)) return playing ? halt() : void play();
    if (ask.contains(t)) return panel.hidden ? void luck() : shut();
    if (e instanceof MouseEvent && t.closest(".front-sky") && readable()) {
      const i = nearest(e, 26);
      if (i < 0) return leave();
      read(i);
      bring(line);
    }
  };
  card.addEventListener("click", press, { signal });
  const point = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !readable()) return;
    const i = nearest(e, 14);
    if (i >= 0 && i !== on) read(i);
  };
  grip.addEventListener("pointermove", point, { signal });
  grip.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && readable() && leave(), { signal });
  grip.addEventListener("keydown", key, { signal });
  // Heard anywhere, so what a passing mouse shows can be put away without moving it (WCAG 1.4.13).
  document.addEventListener("keydown", (e) => e.key === "Escape" && leave(), { signal });

  const again = () => {
    measure();
    // A step's own place is worked out for the shape of the graph. On the way to one, the next frame has the new size.
    if (canvas.hidden || card.hasAttribute("data-moving") || tossing) return;
    scene = sceneAt(step);
    draw(scene, true);
  };
  const watch = new ResizeObserver(() => (plot.clientWidth !== wide || plot.clientHeight !== tall) && again());
  watch.observe(plot);
  matchMedia("(forced-colors: active)").addEventListener("change", again, { signal });

  for (const e of early) {
    if (e.type === "keydown") {
      if (e.target === grip) key(e as KeyboardEvent);
    } else if (e.type === "click") press(e);
  }
  // A mouse that came to rest on a dot while this was on its way.
  const over = early.findLast((e) => e.type === "pointermove");
  if (over && grip.matches(":hover")) point(over as PointerEvent);
  return () => {
    off.abort();
    watch.disconnect();
    turn++;
    playing = tossing = 0;
    canvas.remove();
    canvasOn(false);
    card.dataset.at = "found";
  };
}
