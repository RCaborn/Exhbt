import { layout, miniOf, readLook, type Checked, type Laid } from "./core";
import { fewer, fill, guess, typeset, type Measure } from "./text";

/**
 * What makes a graph answer a hand. It redraws the graph at the page's exact width, then:
 * the nearest mark to a pointer or a finger is ringed at once and named on glass; a press holds
 * it until the next press or Esc; arrow keys walk the picked-out marks; a graph with a window can
 * be dragged. Nothing here moves by itself, and a jump doesn't glide for readers who ask for less
 * motion. A drag up or down a phone scrolls the page as usual.
 *
 * A plot with `data-as-sent="320"` is in a reader's view already, so it is drawn just as the server
 * drew it, 320 wide and by the server's own letter widths, and nothing on the page moves. The page
 * may show it smaller with a transform. Take the attribute away and send the plot `gx-exact`, and it
 * is drawn at its box's own width.
 */
const NS = "http://www.w3.org/2000/svg";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  stop = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);

/** As wide as a drawing is on paper, where a printed page gives it one column of two. */
const PAPER = 340;

export function feel(root: HTMLElement, g: Checked) {
  const stops = [...root.querySelectorAll<HTMLElement>(".gx-plot")].map((el) => {
    const c = el.dataset.mini === undefined ? g : miniOf(g, Number(el.dataset.mini));
    return c ? one(el, c, root, el.dataset.mini === undefined) : () => {};
  });
  return () => stops.forEach((f) => f());
}

function one(el: HTMLElement, g: Checked, root: HTMLElement, main: boolean) {
  const css = getComputedStyle(el),
    look = readLook((n) => css.getPropertyValue(n)),
    pen = document.createElement("canvas").getContext("2d")!;
  // The page's own letter widths, from the faces the theme set.
  const probe = document.createElementNS(NS, "svg");
  probe.setAttribute("class", "gx");
  probe.innerHTML = '<text class="gx-t">a</text><text class="gx-t gx-b">a</text><text class="gx-t gx-f">a</text>';
  el.append(probe);
  const faces = [...probe.children].map((t) => {
    const c = getComputedStyle(t);
    return { f: `${c.fontStyle} ${c.fontWeight} 100px ${c.fontFamily}`, t: parseFloat(c.letterSpacing) || 0, z: parseFloat(c.fontSize) || 16 };
  });
  probe.remove();
  const known = new Map<string, number>();
  const measure: Measure = (text, size, weight) => {
    const k = weight === "r" ? 0 : weight === "b" ? 1 : 2,
      key = k + text;
    let w = known.get(key);
    if (w === undefined) {
      pen.font = faces[k].f;
      w = pen.measureText(text).width;
      known.set(key, w);
    }
    /* The figures face runs wider small than it does at the 100 px it is measured at. */ return (
      ((w * size) / 100) * (weight === "f" && size < 60 ? 1.07 : 1) + (weight === "f" ? 0 : (faces[k].t / faces[k].z) * size * text.length)
    );
  };

  const id = `f${Math.random().toString(36).slice(2, 8)}`,
    over = document.createElementNS(NS, "svg"),
    tip = document.createElement("div"),
    live = document.createElement("p");
  over.setAttribute("class", "gx-over");
  over.setAttribute("aria-hidden", "true");
  tip.className = "gx-tip";
  tip.setAttribute("aria-hidden", "true");
  live.className = "gx-sr";
  live.setAttribute("aria-live", "polite");
  const stage = document.createElement("div");
  let laid!: Laid,
    width = 0,
    sent = false,
    on = -1,
    held = false,
    step = -1,
    win: [number, number] | undefined,
    grab: number | null = null,
    glide = 0,
    ask = 0;
  let grip: HTMLButtonElement | null = null,
    bar: HTMLElement | null = null;

  const put = () => {
    laid = layout(g, width, {
      look,
      measure: sent ? guess(look.wide, look.one) : measure,
      id,
      // Only the graph itself gives up words or says its sums (figure.ts). The small graphs never do.
      brief: main && root.hasAttribute("data-brief"),
      over: (main && Number(root.getAttribute("data-brief"))) || 0,
      sums: main && !root.hasAttribute("data-bare"),
      noteless: root.hasAttribute("data-noteless"),
      thrift: Number(root.getAttribute("data-thrift")) || 0,
      window: win,
      head: win && laid?.width === width ? laid.scene.head : undefined,
    });
    stage.innerHTML = laid.svg;
    words = null;
    if (main) {
      const s = root.querySelector("[data-said]"),
        few = Number(s?.getAttribute("data-few") ?? 0),
        seen = fewer(laid.said, few, laid.scene.keep);
      if (s) s.textContent = seen.length ? ` ${typeset(seen.map(stop).join(" "))}` : "";
      // Words left to the press at this width, which the server's own widths had room for.
      const list = root.querySelector(".gx-more ul");
      if (list)
        for (const t of laid.scene.asides.map((q) => typeset(stop(q))))
          if (![...list.children].some((q) => q.textContent === t)) {
            const l = document.createElement("li");
            l.textContent = t;
            list.append(l);
          }
    }
    const z = laid.zoom;
    if (z) {
      const px = (v: number) => z.strip.x + ((v - z.lo) / (z.hi - z.lo)) * z.strip.w,
        a = px(z.window[0]),
        b = px(z.window[1]);
      if (!grip) {
        grip = document.createElement("button");
        grip.type = "button";
        grip.className = "gx-grip";
        grip.tabIndex = -1;
        grip.setAttribute("aria-hidden", "true");
        grip.innerHTML = '<svg viewBox="0 0 9 14"><path d="M7 1.5 2 7l5 5.5"/></svg><svg viewBox="0 0 9 14"><path d="M2 1.5 7 7 2 12.5"/></svg>';
        el.append(grip);
      }
      grip.style.left = `${Math.max(0, Math.min(width - 58, (a + b) / 2 - 29))}px`;
      grip.style.top = `${z.strip.y + z.strip.h - 15}px`;
      if (!bar && main) {
        bar = document.createElement("div");
        bar.className = "gx-jumps";
        for (const j of z.jumps) {
          const k = document.createElement("button");
          k.type = "button";
          k.textContent = j.name;
          k.onclick = () => go(j.at);
          bar.append(k);
        }
        el.after(bar);
      }
    }
  };
  const draw = () => {
    const at = Number(el.dataset.asSent) || 0,
      w = at || Math.floor(parseFloat(getComputedStyle(el).width));
    if (paper || !w || (w === width && sent === !!at)) return;
    width = w;
    sent = !!at;
    put();
    hide();
    // Out of sight it still has a place, and on a page that has got narrower that place would be past its edge.
    tip.style.transform = "";
  };
  /* On paper two columns share the page, and a drawing made for a screen would shrink into one with its letters half their size. A narrow one is drawn for it, and the reader's own comes back after. */
  let paper = false;
  const toPaper = () => {
      if (width <= PAPER) return;
      hide();
      paper = true;
      sent = false;
      width = PAPER;
      put();
    },
    fromPaper = () => {
      if (!paper) return;
      paper = false;
      width = 0;
      draw();
    };

  /** Where the graph's own words stand, but for the numbers along its scales. */
  let words: { x: number; y: number; w: number; h: number }[] | null = null;
  const named = () =>
    (words ??= (([o, all]) =>
      all.map((t) => {
        const q = t.getBoundingClientRect(),
          k = o.width / el.offsetWidth || 1;
        return { x: (q.x - o.x) / k, y: (q.y - o.y) / k, w: q.width / k, h: q.height / k };
      }))([el.getBoundingClientRect(), [...stage.querySelectorAll("text:not(.gx-tk)")]] as const));
  const hide = () => {
    on = -1;
    held = false;
    over.innerHTML = "";
    tip.removeAttribute("data-on");
  };
  const show = (k: number, touch: boolean) => {
    if (k < 0) return;
    const h = laid.hits,
      x = h.x[k],
      y = h.y[k],
      r = h.read(k),
      shade = h.shade[k];
    on = k;
    tip.replaceChildren();
    const b = document.createElement("b");
    b.textContent = typeset(r.title);
    tip.append(b);
    for (const q of r.rows) {
      const s = document.createElement("span");
      if (q.shade) {
        const i = document.createElement("i");
        i.className = `gx-s-${q.shade}`;
        s.append(i);
      }
      s.append(typeset(q.text));
      tip.append(s);
    }
    // Beside the mark for a mouse; above it for a finger, which would cover anything lower.
    const w = tip.offsetWidth,
      t = tip.offsetHeight,
      H = laid.height,
      gap = touch ? 34 : 22,
      fit = (v: number, most: number) => Math.max(0, Math.min(most, v));
    // Each spot, then the same one slid along as far as its line still reaches the mark.
    const beside = [y - t / 2, y - 14, y - t + 14].flatMap((Y) =>
      [x + gap, x - gap - w].filter((X) => X >= 0 && X + w <= width).map((X) => ({ X, Y: fit(Y, H - t), side: true, up: false })),
    );
    const across = (Y: number, up: boolean) => [x - w / 2, x - 14, x - w + 14].map((X) => ({ X: fit(X, width - w), Y, side: false, up })),
      above = y - gap - t > -40 ? across(y - gap - t, true) : [];
    const spots = [...(touch ? [...above, ...beside] : [...beside, ...above]), ...across(y + gap, false)];
    // The first of these that hides none of the graph's own words, or the one that hides least.
    const hides = (p: { X: number; Y: number }) =>
        named().reduce(
          (a, q) =>
            a + Math.max(0, Math.min(p.X + w, q.x + q.w) - Math.max(p.X, q.x)) * Math.max(0, Math.min(p.Y + t, q.y + q.h) - Math.max(p.Y, q.y)),
          0,
        ),
      { X, Y, side, up } = spots.map((p) => ({ ...p, hidden: hides(p) })).reduce((a, b) => (b.hidden < a.hidden ? b : a));
    tip.style.transform = `translate(${Math.round(X)}px,${Math.round(Y)}px)`;
    tip.setAttribute("data-on", "");
    const ex = side ? (X > x ? X : X + w) : x,
      ey = side ? Math.max(Y + 12, Math.min(Y + t - 12, y)) : up ? Y + t : Y,
      d = Math.hypot(ex - x, ey - y) || 1;
    over.innerHTML = `<g class="gx-s-${shade}"><circle class="gx-ring-back" cx="${x}" cy="${y}" r="8.5"/><circle class="gx-ring" cx="${x}" cy="${y}" r="8.5"/><circle cx="${x}" cy="${y}" r="4" style="fill:var(--c)"/><path class="gx-l gx-lead" d="M${x + ((ex - x) / d) * 9.5} ${y + ((ey - y) / d) * 9.5}L${ex} ${ey}"/></g>`;
  };
  const tell = (k: number) => {
    const r = laid.hits.read(k);
    live.textContent = typeset([r.title, ...r.rows.map((q) => q.text)].join(", "));
  };
  const near = (X: number, Y: number, far = laid.hits.x.length < 40 ? 150 : 64) => {
    const { x, y, shade } = laid.hits;
    let m = far * far,
      k = -1;
    // A picked-out mark wins a close call, so a finger finds the finding.
    for (let i = 0; i < x.length; i++) {
      const a = x[i] - X,
        b = y[i] - Y,
        d = a * a + b * b - (shade[i] === "strong" ? 20 : 0);
      if (d < m) {
        m = d;
        k = i;
      }
    }
    return k;
  };
  const spot = (e: PointerEvent): [number, number] => {
    const r = el.getBoundingClientRect(),
      k = r.width / el.offsetWidth || 1;
    return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
  };

  // The window
  const bound = (a: number): [number, number] => {
    const z = laid.zoom!,
      w = z.window[1] - z.window[0],
      lo = Math.max(z.lo, Math.min(z.hi - w, a));
    return [lo, lo + w];
  };
  const value = (X: number) => {
    const z = laid.zoom!;
    return z.lo + ((X - z.strip.x) / z.strip.w) * (z.hi - z.lo);
  };
  const slide = (a: number) => {
    win = bound(a);
    cancelAnimationFrame(ask);
    ask = requestAnimationFrame(() => {
      put();
      hide();
    });
  };
  const go = (a: number) => {
    const to = bound(a)[0],
      from = laid.zoom!.window[0],
      t0 = performance.now(),
      ms = 320;
    cancelAnimationFrame(glide);
    live.textContent = laid.zoom!.say(bound(a));
    if (still()) return slide(to);
    const f = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      win = bound(from + (to - from) * (1 - (1 - k) ** 3));
      put();
      hide();
      if (k < 1) glide = requestAnimationFrame(f);
    };
    glide = requestAnimationFrame(f);
  };
  const inStrip = (X: number, Y: number) => {
    const z = laid.zoom;
    return !!z && Y > z.strip.y - 6 && Y < z.strip.y + z.strip.h + 24 && X > z.strip.x - 10 && X < z.strip.x + z.strip.w + 10;
  };

  const down = (e: PointerEvent) => {
    if (e.button) return;
    const [X, Y] = spot(e);
    if (inStrip(X, Y)) {
      const z = laid.zoom!,
        v = value(X),
        w = z.window[1] - z.window[0],
        pad = ((z.hi - z.lo) / z.strip.w) * 14;
      cancelAnimationFrame(glide);
      if (v < z.window[0] - pad || v > z.window[1] + pad) {
        win = bound(v - w / 2);
        put();
        hide();
      }
      grab = v - laid.zoom!.window[0];
      el.classList.add("gx-drag");
      el.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    const k = near(X, Y);
    if (k < 0 || (held && k === on)) return hide();
    show(k, e.pointerType !== "mouse");
    held = true;
  };
  const move = (e: PointerEvent) => {
    const [X, Y] = spot(e);
    if (grab !== null) return slide(value(X) - grab);
    if (e.pointerType === "mouse" ? held : !e.buttons) return;
    const k = near(X, Y);
    if (k < 0) {
      if (e.pointerType === "mouse") hide();
      return;
    }
    if (k !== on) show(k, e.pointerType !== "mouse");
  };
  const up = () => {
    if (grab === null) return;
    grab = null;
    el.classList.remove("gx-drag");
    live.textContent = laid.zoom!.say(laid.zoom!.window);
  };
  const leave = () => {
    if (!held && grab === null) hide();
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      hide();
      return;
    }
    const z = laid.zoom,
      w = z ? z.window[1] - z.window[0] : 0;
    if (z && (e.key === "PageUp" || e.key === "PageDown")) {
      e.preventDefault();
      return go(z.window[0] + (e.key === "PageDown" ? w : -w));
    }
    if (z && e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      return go(z.window[0] + (e.key === "ArrowRight" ? w / 7 : -w / 7));
    }
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key],
      s = laid.hits.steps,
      to =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? s.length - 1
            : by === undefined
              ? null
              : step < 0
                ? by > 0
                  ? 0
                  : s.length - 1
                : Math.max(0, Math.min(s.length - 1, step + by));
    if (to === null || !s.length) return;
    e.preventDefault();
    step = to;
    show(s[to], false);
    held = true;
    tell(s[to]);
  };
  const blur = () => {
    hide();
    step = -1;
  };
  const go1: [string, (e: never) => void][] = [
    ["pointerdown", down],
    ["pointermove", move],
    ["pointerup", up],
    ["pointercancel", up],
    ["pointerleave", leave],
    ["keydown", key],
    ["blur", blur],
    ["gx-exact", draw],
  ];
  for (const [n, f] of go1) el.addEventListener(n, f as EventListener);

  el.setAttribute("role", "group");
  el.setAttribute("aria-label", `${stop(typeset(fill(g.recipe.title, g.recipe)))} Arrow keys read the graph point by point.`);
  el.replaceChildren(stage, over, tip, live);
  const watch = new ResizeObserver(draw);
  watch.observe(el);
  draw();
  addEventListener("beforeprint", toPaper);
  addEventListener("afterprint", fromPaper);
  return () => {
    removeEventListener("beforeprint", toPaper);
    removeEventListener("afterprint", fromPaper);
    watch.disconnect();
    cancelAnimationFrame(glide);
    cancelAnimationFrame(ask);
    for (const [n, f] of go1) el.removeEventListener(n, f as EventListener);
  };
}
