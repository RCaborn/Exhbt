import { extrasOf, along, lastWords, pileOf, RINGS, SLOWLY, STRIP, toss, TRIES, tryWords } from "@/lib/front/coins";
import { atRest, BOTH, BOX, countsOf, EACH, NEITHER, ONLY, planetRows, planetWords, say, SMALL, spotsOf, STEPS, stepWords, type Step } from "@/lib/front/planets";

/**
 * What answers a hand on Home's first screen (decision 0060): reading a dot, "How it was done" and "Could it be luck?". It is
 * a file of its own, with the 12,000 rows, and PlanetsHand.tsx asks for it at the first sign of a hand.
 *
 * At rest the dots on show are the server's own. A canvas stands over them only while they move, or while the graph is at a
 * step of the work, and it draws each dot at the same place and size, so the change between the two can't be seen. No word or
 * number moves: each is there or it isn't.
 */

type Rgb = readonly [number, number, number];
type Scene = { x: Float32Array; y: Float32Array; /** The colours of both, only and neither. */ tones: readonly Rgb[]; /** How large a dot of each is, in pixels from its middle. */ round: readonly number[] };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** How long a dot takes to its new place, how much later the noisiest star's set off, and how long a step then stays to be read. */
const MOVE = 1250, SHORT = 700, LATE = 260, HOLD = 1700;

export function live(card: HTMLElement, early: Event[]): () => void {
  const off = new AbortController(), { signal } = off;
  const find = <E extends Element = HTMLElement>(q: string) => card.querySelector<E>(q)!;
  const plot = find("[data-plot]"), dots = find<SVGElement>("[data-plot] > svg"), grip = find("[data-grip]"), ring = find("[data-ring]");
  const line = find("[data-line]"), status = find("[data-say]"), how = find("#front-how"), ask = find("#front-luck-ask"), panel = find("#front-luck");
  const less = matchMedia("(prefers-reduced-motion: reduce)");

  const rows = planetRows(), counts = countsOf(rows), many = counts.planets, told = stepWords(counts), rest = atRest(counts).join(" ");
  const home = spotsOf(rows);

  /* ---- the words ---- */
  const resting = [...line.childNodes];
  const show = (words: string | readonly [string, string]) => {
    // The server's own, with the part that is left out on paper.
    if (words === rest) return line.replaceChildren(...resting);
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
  let pixels: ImageData | undefined;
  let wide = 0, tall = 0, fine = 1, colours: Record<"both" | "only" | "missed" | "star" | "wait" | "ground", Rgb>, dot = [0, 0, 0];

  /** The sizes and the colours are the stylesheet's, read as they are now: a contrast theme has its own. */
  function measure() {
    [wide, tall, fine] = [plot.clientWidth, plot.clientHeight, Math.min(3, devicePixelRatio || 1)];
    [canvas.width, canvas.height] = [(wide + 2 * EDGE) * fine, (tall + 2 * EDGE) * fine];
    pixels = undefined;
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
    // Until the per-star filter has found something, nothing on the graph may set its planets apart.
    const alike = (k: number) => [k, k, k].map((v) => v * dot[BOTH]!);
    if (step !== "stars" && step !== "noise") return { ...home, tones, round: step === "found" ? dot : alike(1) };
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
    return { x, y, tones, round: alike(step === "stars" ? 1.7 : 1.35) };
  }

  const css = (c: Rgb) => `rgb(${c.map(Math.round).join(" ")})`;
  const across = (x: number) => ((x / BOX[0]) * wide + EDGE) * fine, down = (y: number) => ((y / BOX[1]) * tall + EDGE) * fine;
  /**
   * A frame on the way: twelve thousand dots written straight into the picture's own points, which costs a slow phone about a
   * seventh of what stamping them one by one did. A dot's edge is worked out for each quarter of a point it can stand at.
   */
  function dash({ x, y, tones, round }: Scene) {
    const to = (pixels ??= pen.createImageData(canvas.width, canvas.height)), all = new Uint32Array(to.data.buffer), row = canvas.width;
    all.fill(0);
    for (const kind of [NEITHER, BOTH, ONLY]) {
      const r = round[kind]! * fine, half = Math.ceil(r) + 1, side = 2 * half + 1, [red, green, blue] = tones[kind]!.map(Math.round) as unknown as Rgb;
      const edge = Array.from({ length: 16 }, (_, q) => Uint8Array.from({ length: side * side }, (_, i) => 255 * Math.max(0, Math.min(1, r + 0.5 - Math.hypot((i % side) + 0.5 - half - (q & 3) / 4, ((i / side) | 0) + 0.5 - half - (q >> 2) / 4)))));
      const ink = (blue << 16) | (green << 8) | red;
      for (let i = 0; i < many; i++) {
        if (rows.found[i] !== kind) continue;
        const a = across(x[i]!), b = down(y[i]!), left = a | 0, top = b | 0, one = edge[(((b - top) * 4) << 2) | ((a - left) * 4)]!;
        for (let v = 0, n = 0; v < side; v++) {
          let at = (top - half + v) * row + left - half;
          for (let u = 0; u < side; u++, n++, at++) {
            const k = one[n]!;
            if (!k) continue;
            const was = all[at]!, had = was >>> 24;
            if (k === 255 || !had) all[at] = (k << 24) | ink;
            else {
              const mix = (shift: number) => (((was >>> shift) & 255) + ((((ink >>> shift) & 255) - ((was >>> shift) & 255)) * k) / 255) << shift;
              all[at] = ((had + ((255 - had) * k) / 255) << 24) | mix(16) | mix(8) | mix(0);
            }
          }
        }
      }
    }
    pen.putImageData(to, 0, 0);
  }
  /** At a step: each dot a shape, as the server's are drawn. `sides` turns the planets of a star that went to the usual filter into rings. */
  function draw({ x, y, tones, round }: Scene, sides?: Int8Array) {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const kind of [NEITHER, BOTH, ONLY]) {
      const r = round[kind]! * fine;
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
    }
  }

  measure();
  let step: Step = "found", scene = sceneAt("found"), turn = 0;
  /** The last journey asked for, over or not. */
  let going: Promise<boolean> | undefined;
  /** The server's own dots, or the canvas over them. */
  const canvasOn = (on: boolean) => {
    canvas.hidden = !on;
    card.toggleAttribute("data-drawn", on);
  };

  /** Takes the graph to a step. It answers false if something else was asked for on the way. */
  const go = (to: Step, ms: number) => (going = travel(to, ms));
  async function travel(to: Step, ms: number): Promise<boolean> {
    const mine = ++turn, from = scene, end = sceneAt(to);
    read(-1);
    [step, card.dataset.at] = [to, to];
    const settle = () => {
      card.removeAttribute("data-moving");
      scene = end;
      if (to === "found") canvasOn(false);
      else {
        draw(end);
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
        scene = { x, y, round: end.round.map((v, n) => from.round[n]! + (v - from.round[n]!) * k), tones: end.tones.map((c, n) => c.map((v, j) => from.tones[n]![j]! + (v - from.tones[n]![j]!) * k) as unknown as Rgb) };
        dash(scene);
        canvasOn(true);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const styled = (el: Element, name: "top" | "scrollPaddingBottom") => parseFloat(getComputedStyle(el)[name]) || 0;
  /** What of the window is clear: under the header, with the name of the graph's scale, and above the button that floats at the foot on a phone. */
  function clear(): readonly [top: number, foot: number] {
    const bar = document.querySelector<HTMLElement>(".front-bar");
    return [(bar ? styled(bar, "top") + bar.offsetHeight : 0) + 28, innerHeight - 12 - styled(document.documentElement, "scrollPaddingBottom")];
  }
  /** Brings the foot of something on the card into the clear part of the window. With `graph`, all of the graph stays there or comes back to it, whatever else has no room. */
  function bring(what: Element, graph = false) {
    const [top, foot] = clear(), over = Math.max(0, what.getBoundingClientRect().bottom - foot), by = graph ? Math.min(over, plot.getBoundingClientRect().top - top) : over;
    if (by) scrollBy({ top: by, behavior: less.matches ? "auto" : "smooth" });
  }

  /* ---- reading a dot ---- */
  let on = -1;
  /** Which press the replay or the coins are answering, if they are, so that a later one ends it. */
  let playing = 0, tossing = 0, presses = 0;
  /** The sides on the graph while the first tries are, so that a turned phone can have them again. */
  let out: Int8Array | undefined;
  const notes = [...plot.querySelectorAll<HTMLElement>(".front-sky-note")], none = grip.ariaValueText;
  function read(i: number) {
    on = i;
    ring.hidden = i < 0;
    // A name the ring or its two lines would run through gives way while they are there.
    const box = plot.getBoundingClientRect(), px = box.left + ((home.x[i] ?? 0) / BOX[0]) * box.width, py = box.top + ((home.y[i] ?? 0) / BOX[1]) * box.height;
    for (const n of notes) {
      const b = n.getBoundingClientRect();
      n.toggleAttribute("data-under", i >= 0 && ((py > b.top - 10 && py < b.bottom + 10 && b.left < px + 10) || (px > b.left - 10 && px < b.right + 10 && b.bottom > py - 10)));
    }
    if (i < 0) {
      [grip.ariaValueNow, grip.ariaValueText] = ["1", none];
      return;
    }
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
  /** Which way a key goes, and how far off the next planet is at the least. */
  const KEYS: Record<string, readonly [number, number, number]> = { ArrowLeft: [-1, 0, 3], ArrowRight: [1, 0, 3], ArrowUp: [0, -1, 3], ArrowDown: [0, 1, 3], PageUp: [0, -1, 40], PageDown: [0, 1, 40], Home: [-1, 0, 0], End: [1, 0, 0] };
  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const way = KEYS[e.key];
    if (e.key === "Escape") leave();
    if (!way) return;
    e.preventDefault();
    if (!readable()) return;
    // The planet of the quietest star, or of the noisiest.
    if (!way[2]) return read(home.x.reduce((a, x, i) => (x * way[0] > home.x[a]! * way[0] ? i : a), 0));
    if (on < 0) return read(rows.found.indexOf(ONLY));
    let best = on, least = Infinity;
    for (let i = 0; i < many; i++) {
      const dx = ((home.x[i]! - home.x[on]!) / BOX[0]) * wide, dy = ((home.y[i]! - home.y[on]!) / BOX[1]) * tall;
      const ahead = dx * way[0] + dy * way[1], aside = Math.abs(dx * way[1]) + Math.abs(dy * way[0]), d = ahead + aside * 2.5;
      if (ahead > way[2] && d < least) [least, best] = [d, i];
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
    bring(how, true);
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
    if (out) canvasOn(false);
    if (tossing) tell(rest);
    [tossing, out] = [0, undefined];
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
    let k = 0;
    if (!less.matches) {
      // The first tries are shown on the graph, so the graph and what is said of them have to be in the window together. Where there is no room for both, it goes straight to the pile.
      const [top, foot] = clear(), both = said.getBoundingClientRect().bottom - plot.getBoundingClientRect().top <= foot - top;
      bring(panel, both);
      // Its own last act is to put the canvas away.
      if (back) await going;
      for (; both && k < SLOWLY; k++) {
        if (tossing !== mine || signal.aborted) return;
        draw(sceneAt("found"), (out = sides[k]));
        canvasOn(true);
        show(RINGS);
        const [at, n] = lay(k);
        pile.setAttribute("d", d);
        last.hidden = false;
        [last.style.left, last.style.bottom] = [`${at}%`, `${n}%`];
        said.textContent = tryWords(k, ahead[k]!);
        await pause(k ? 1100 : 1600);
      }
      if (tossing !== mine || signal.aborted) return;
      canvasOn(false);
      out = undefined;
      show(rest);
      last.hidden = true;
      said.textContent = both ? `And ${TRIES - SLOWLY} more.` : `${say(TRIES)} tries.`;
      bring(panel);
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
    else bring(panel);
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
    // The second half of a double-click is the same press, and would undo the first.
    if (e instanceof MouseEvent && e.detail > 1 && !t.closest(".front-sky")) return;
    if (how.contains(t)) return playing ? halt() : void play();
    if (ask.contains(t)) {
      if (panel.hidden) return void luck();
      shut();
      return bring(how, true);
    }
    if (e instanceof MouseEvent && t.closest(".front-sky") && readable()) {
      const i = nearest(e, 26);
      if (i < 0) return leave();
      read(i);
      bring(line);
    }
  };
  card.addEventListener("click", press, { signal });
  /** Where a finger came down on the graph, and whether it is being drawn across it. One that goes up or down scrolls the page. */
  let finger: { x: number; y: number; along: boolean } | undefined;
  const point = (e: PointerEvent) => {
    const mouse = e.pointerType === "mouse";
    if (!readable() || !(mouse || finger)) return;
    if (finger) finger.along ||= Math.abs(e.clientX - finger.x) > Math.max(8, Math.abs(e.clientY - finger.y));
    if (!mouse && !finger!.along) return;
    const i = nearest(e, mouse ? 14 : 40);
    if (i >= 0 && i !== on) read(i);
  };
  grip.addEventListener("pointerdown", (e) => (finger = e.pointerType === "mouse" ? undefined : { x: e.clientX, y: e.clientY, along: false }), { signal });
  for (const end of ["pointerup", "pointercancel"]) grip.addEventListener(end, () => (finger = undefined), { signal });
  grip.addEventListener("pointermove", point, { signal });
  grip.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && readable() && leave(), { signal });
  grip.addEventListener("keydown", key, { signal });
  // Heard anywhere, so what a passing mouse shows can be put away without moving it (WCAG 1.4.13).
  document.addEventListener("keydown", (e) => e.key === "Escape" && leave(), { signal });

  const again = () => {
    measure();
    // A step's own place is worked out for the shape of the graph. On the way to one, the next frame has the new size.
    if (canvas.hidden || card.hasAttribute("data-moving")) return;
    draw((scene = sceneAt(step)), out);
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
