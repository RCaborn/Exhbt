const within = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
/** How far a key moves the glass, in pixels. */
const KEYS: Record<string, number> = { ArrowDown: 24, ArrowRight: 24, ArrowUp: -24, ArrowLeft: -24, PageDown: 160, PageUp: -160, Home: -Infinity, End: Infinity };

/**
 * The hand on the glass (Feed.tsx): a mouse, a finger or the keys on `grip`, its slider. Scrolling needs none of this. The
 * stylesheet does it, so the first screen is right before this has loaded. This takes over only while a hand has moved the
 * glass, and in a browser that can't tie a picture to the scroll by itself.
 *
 * `line` is how much of the files has come out as the page: the middle of the glass, from the top of the feed.
 */
export function hand(grip: HTMLElement): () => void {
  const pane = grip.closest<HTMLElement>("[data-pane]")!, feed = grip.closest<HTMLElement>("[data-feed]")!;
  const scrolls = feed.dataset.feed === "scroll";
  const cuts = [...feed.querySelectorAll<HTMLElement>("[data-cut]")].map((el) => {
    const face = el.querySelector<HTMLElement>(".front-face")!;
    return { el, face, page: face.firstElementChild as HTMLElement, file: el.querySelector<HTMLElement>(".front-file")!, heads: el.querySelector<HTMLElement>(".front-file-heads"), top: 0, tall: 0, low: 0 };
  });
  const less = matchMedia("(prefers-reduced-motion: reduce)");
  /** How far a hand has the glass from where it rests. */
  let pull = 0;
  let held = false, y0 = 0, was = 0, low = 0, high = 0, stop = 0, wide = 0, frame = 0, glide = 0, y = scrollY;
  let top = 0, tall = 0, ph = 0, rest = 0, hold = 0, row = 0, byItself = false;

  const base = () => (scrolls ? within(scrollY + hold - top, rest, tall - ph / 2) : rest);
  const lineAt = () => within(base() + ph / 2 + pull, scrolls ? ph : ph / 2, tall);

  /** The stylesheet reads --by. A page that isn't under the glass isn't touched, so a drag on a slow phone writes three styles and no more. */
  const move = (el: HTMLElement, by: number) => {
    const to = `translateY(${Math.round(by * 100) / 100}px)`;
    if (el.style.getPropertyValue("--by") !== to) el.style.setProperty("--by", to);
  };

  function draw() {
    const line = lineAt();
    pull = line - base() - ph / 2;
    if (Math.abs(pull) < 0.5) pull = 0;
    // With less motion the page is whole until a hand moves the glass.
    const byHand = pull !== 0 || !scrolls || !(byItself || less.matches);
    pane.style.translate = pull ? `0 ${pull}px` : "";
    feed.toggleAttribute("data-hand", byHand);
    cuts.forEach((c, i) => {
      if (i) feed.toggleAttribute("data-second", line > c.top + c.low);
      if (!byHand) return;
      const out = within(line - c.top, 0, c.tall);
      move(c.face, out - c.tall);
      move(c.page, c.tall - out);
      if (c.heads) move(c.heads, within(line - c.top - c.low + ph / 2 - 1, row, c.tall - c.low));
    });
    const v = Math.round(((byHand || !less.matches ? line : tall) / tall) * 100);
    if (grip.ariaValueNow !== String(v)) {
      grip.ariaValueNow = String(v);
      grip.ariaValueText = `${v}% has become the page`;
    }
  }

  function size() {
    if (wide !== innerWidth) {
      wide = innerWidth;
      pull = 0;
    }
    const box = feed.getBoundingClientRect();
    top = box.top + scrollY;
    tall = box.height;
    ph = pane.offsetHeight;
    for (const c of cuts) {
      const b = c.el.getBoundingClientRect();
      // Its file starts lower down where the page comes up over the one before (--tail).
      [c.top, c.tall, c.low] = [b.top - box.top, b.height, c.file.offsetTop];
    }
    row = (cuts[0]!.heads?.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    const found = feed.querySelector<HTMLElement>("[data-rest]")?.getBoundingClientRect();
    // The glass never rests over what was found. The stylesheet has these for each width; here they are exact.
    if (scrolls && found) feed.style.setProperty("--rest", `${Math.round(found.top - box.top + (feed.querySelector("[data-rest=under]") ? found.height * +getComputedStyle(feed).getPropertyValue("--most") + 10 : 8))}px`);
    const css = getComputedStyle(pane);
    rest = parseFloat(css.marginTop);
    hold = parseFloat(css.top);
    byItself = getComputedStyle(feed).getPropertyValue("--by-itself").trim() === "yes";
    draw();
  }

  function to(v: number) {
    cancelAnimationFrame(glide);
    const from = pull, t0 = performance.now();
    if (less.matches) {
      pull = v;
      return draw();
    }
    const go = (t: number) => {
      const k = within((t - t0) / 480, 0, 1);
      pull = from + (v - from) * (1 - (1 - k) ** 3);
      draw();
      if (k < 1) glide = requestAnimationFrame(go);
    };
    glide = requestAnimationFrame(go);
  }

  const off = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, name: K, f: (e: HTMLElementEventMap[K]) => void) => el.addEventListener(name, f, { signal: off.signal });

  on(pane, "pointerdown", (e) => {
    const t = e.target as Element;
    // A finger moves it by the short bar. A swipe that starts on the rest of the glass scrolls the page.
    if (e.button || t.closest("a, button") || (e.pointerType !== "mouse" && !t.closest(".front-pane-hold"))) return;
    cancelAnimationFrame(glide);
    [held, y0, was] = [true, e.clientY, pull];
    // On Home the button is on it, so a hand can't take it out of the window or under the header.
    const own = top + base() - scrollY, bar = document.querySelector(".front-bar")?.getBoundingClientRect().bottom ?? 0;
    [low, high] = scrolls ? [Math.min(was, Math.max(0, bar) + 8 - own), Math.max(was, innerHeight - ph - 16 - own)] : [-Infinity, Infinity];
    pane.setPointerCapture(e.pointerId);
    pane.toggleAttribute("data-held", true);
  });
  on(pane, "pointermove", (e) => {
    if (!held) return;
    pull = within(was + e.clientY - y0, low, high);
    draw();
  });
  for (const name of ["pointerup", "pointercancel"] as const)
    on(pane, name, () => {
      held = false;
      pane.removeAttribute("data-held");
    });
  // A press on the file brings the glass to the hand.
  on(feed, "click", (e) => {
    if ((e.target as Element).closest("[data-pane], a, button")) return;
    const y = e.clientY - feed.getBoundingClientRect().top;
    if (scrolls && (y < lineAt() || (less.matches && !pull))) return;
    to(y - base() - ph / 2);
  });
  on(grip, "keydown", (e) => {
    const d = KEYS[e.key];
    if (!d || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    cancelAnimationFrame(glide);
    if (scrolls && !less.matches) {
      // Here the keys scroll, so the glass the focus is on stays in view.
      const from = Math.max(0, top + rest - hold), end = top + tall - ph / 2 - hold;
      pull = 0;
      scrollTo(0, within(Math.max(from, scrollY) + d, d < 0 && scrollY <= from ? 0 : from, Math.max(from, end)));
    } else pull = within(pull + d, -tall, tall);
    draw();
  });
  on(grip, "focus", draw);
  addEventListener(
    "scroll",
    () => {
      if (!scrolls) return;
      if (!pull && byItself && document.activeElement !== grip) {
        y = scrollY;
        // The stylesheet has it. The slider only says where it came to rest.
        clearTimeout(stop);
        stop = window.setTimeout(draw, 150);
        return;
      }
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const by = Math.abs(scrollY - y);
        y = scrollY;
        // What a hand did gives way to the scroll.
        if (pull && !held) pull *= less.matches ? 0 : Math.max(0, 1 - by / 260);
        draw();
      });
    },
    { passive: true, signal: off.signal },
  );
  addEventListener("resize", size, { signal: off.signal });
  less.addEventListener("change", size, { signal: off.signal });
  const watch = new ResizeObserver(size);
  watch.observe(feed);
  feed.toggleAttribute("data-ready", true);
  size();
  return () => {
    off.abort();
    watch.disconnect();
    clearTimeout(stop);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(glide);
  };
}
