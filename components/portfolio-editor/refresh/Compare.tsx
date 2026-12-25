"use client";

import "../css/refresh.css";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as Press, type ReactNode, type SyntheticEvent } from "react";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { Dialog } from "@astryxdesign/core/Dialog";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MediaTheme } from "@astryxdesign/core/theme";
import type { PortfolioData } from "@/app/(app)/portfolio/load";
import { ThemeChoice } from "@/components/portfolio/ThemeSwatch";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { HomePage } from "@/components/portfolio/themes/pages-lazy";
import type { DrawTile } from "@/components/portfolio/tiles/tile-ctx";
import { Button } from "@/components/ui/Button";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import { frontFirst, looksFor, reachOf } from "@/lib/updates";
import { GROUND } from "../geometry";
import { visitorHome, type Home } from "../home-props";
import { useJobLive } from "../jobs/live";
import { usePortfolioData, useRuntime } from "../runtime";
import { wear } from "../tiles/first";
import { landFocus, useAnswers } from "./answers";
import { leaveHistory } from "./open";
import { R } from "./words";

/*
 * Trying a new look on (decision 0055): their own page twice, one copy exactly over the other and scrolling as one, with a
 * line between them. What they have is on the left of it. On the right is the page in the new look, just as it would be
 * once they press Use. The line starts in the middle and moves when they move it.
 *
 * Nothing is saved until they press Use. Closing it any other way keeps their page, and is their answer to the offer if
 * they had one: "Keep mine", the cross, Escape and the browser's Back all do the same.
 *
 * The copies are pictures. The one on the left is read out, once, with nothing in it to press or to stop at; the other is
 * hidden from assistive technology.
 */

const SAYS = { view: "pe-try-says", use: "pe-try-use-says" };
/** How long the line takes to go where a press sends it, in milliseconds. */
const SWEEP_MS = 300;
/** How far a finger goes before the pill is being dragged and not pressed, in pixels. */
const DRAG_FROM = 4;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Does it once what is drawn by now is on the screen. What it gives back calls it off. */
function onceShown(then: () => void): () => void {
  let timer = 0;
  const frame = requestAnimationFrame(() => (timer = window.setTimeout(then)));
  return () => (cancelAnimationFrame(frame), clearTimeout(timer));
}

export function Compare({ draw }: { draw?: DrawTile }): ReactNode {
  const rt = useRuntime();
  const { api } = rt;
  const data = usePortfolioData();
  const answers = useAnswers();
  const jobLive = useJobLive();
  // Their page as it was when they opened this: nothing here changes it until they press Use.
  const [was] = useState(() => rt.state.get());

  const { newThemes, locks, username, projects } = data.builder;
  const looks = useMemo(() => looksFor(newThemes, locks).filter((t) => t.id !== was.arrangement.themeId), [newThemes, locks, was]);
  // It opens on the one they were trying in the Look menu, or on the front one of the offer's pictures.
  const [tried, setTried] = useState(() => rt.ui.get().previewing);
  const look = looks.find((t) => t.id === tried) ?? frontFirst(looks)[0];
  const name = look?.name ?? "";
  // The buttons answer at once, and the page is drawn once that is on the screen. As it opens, their own page is drawn first.
  // Never useDeferredValue or a transition: React would hold it until a save that is on its way has been answered.
  const [drawnLook, setDrawnLook] = useState<PortfolioTheme>();
  useEffect(() => onceShown(() => setDrawnLook(look)), [look]);

  const reach = reachOf({
    publicPlan: data.visitor.publicPlan,
    username,
    published: data.visitor.published.map((p) => p.id),
    hidden: was.arrangement.hidden,
    jobLinks: data.jobLinks,
    on: data.jobPages.links.filter(jobLive).length,
  });
  const seen = R.whoSees(reach);

  // On a plan with no public page nobody else gets a copy, so it is their own projects, drawn as a visitor would get them.
  const shownFrom = useMemo<PortfolioData>(() => (data.visitor.publicPlan ? data : { ...data, visitor: { ...data.visitor, published: projects } }), [data, projects]);
  const mine = useMemo(() => visitorHome(was, shownFrom), [was, shownFrom]);
  const theirs = useMemo(() => drawnLook && visitorHome(wear(was, drawnLook, data), shownFrom), [was, drawnLook, data, shownFrom]);

  // ---- The line ----

  const line = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const cut = useRef<HTMLDivElement>(null);
  const uncut = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  // The slider has the focus as this opens, and its ring is for somebody who came by the keyboard. Safari draws one after any press.
  const [ringless, setRingless] = useState(() => !document.querySelector(":focus-visible"));
  // The browser gives a dialog's focus to its first control unless another is marked, and React doesn't write the mark. The
  // cross would have it for a moment, and its tooltip could stay on the screen and take the first press of Escape.
  useLayoutEffect(() => slider.current?.setAttribute("autofocus", ""), []);
  /** How much of the window shows their page as it is, 0 to 100. Kept out of React: a drag moves it many times a second. */
  const at = useRef(50);
  /** Ends the line's own way there, while it is on one. */
  const stopLine = useRef<(() => void) | null>(null);
  const put = useCallback(
    (to: number) => {
      const now = (at.current = Math.max(0, Math.min(100, to)));
      // Four boxes as wide as the window, moved and never drawn again, so it keeps up with a finger: the line, its pill
      // (kept clear of the edges), the edge the new look begins at, and the new look itself, moved back to where it was.
      const moved = (el: HTMLElement | null, by: string) => el && (el.style.transform = `translateX(${by})`);
      moved(line.current, `${now}%`);
      moved(pill.current, `clamp(6.5rem, ${now}%, 100% - 6.5rem)`);
      moved(cut.current, `${now}%`);
      moved(uncut.current, `${-now}%`);
      line.current?.toggleAttribute("data-end", now < 0.5 || now > 99.5);
      if (!slider.current) return;
      slider.current.value = String(now);
      slider.current.setAttribute("aria-valuetext", R.lineAt(Math.round(now), name));
    },
    [name],
  );
  // Again when the look's name changes, which is in what the slider says.
  useLayoutEffect(() => put(at.current), [put]);

  /** Sends the line there, in answer to a press. */
  const sweep = useCallback(
    (to: number): Promise<void> => {
      stopLine.current?.();
      const from = at.current;
      if (from === to || calm() || document.hidden) {
        put(to);
        return Promise.resolve();
      }
      return new Promise((done) => {
        let frame = 0;
        const end = () => {
          cancelAnimationFrame(frame);
          clearTimeout(timer);
          stopLine.current = null;
          done();
        };
        const start = performance.now();
        const step = (now: number) => {
          const t = Math.min(1, Math.max(0, (now - start) / SWEEP_MS));
          put(from + (to - from) * (1 - (1 - t) ** 3));
          if (t < 1) frame = requestAnimationFrame(step);
          else end();
        };
        frame = requestAnimationFrame(step);
        // A tab put out of sight draws no more frames.
        const timer = setTimeout(() => {
          put(to);
          end();
        }, SWEEP_MS + 300);
        stopLine.current = end;
      });
    },
    [put],
  );
  useEffect(() => () => stopLine.current?.(), []);

  const frame = useRef<HTMLDivElement>(null);
  // The line is dragged by itself or by its pill. A press on the pill that didn't move is its buttons', and an upright drag is the browser's, to scroll with.
  const holding = useRef<AbortController | null>(null);
  const hold = (e: Press<HTMLElement>) => {
    if (holding.current || e.button !== 0) return;
    stopLine.current?.();
    const { currentTarget: handle, pointerId, clientX: x } = e;
    const { clientWidth: width } = line.current!;
    // From where it is drawn: at an end the pill is clear of the edge, and the line comes to it.
    const drawn = handle.getBoundingClientRect();
    const from = ((drawn.left + drawn.width / 2 - frame.current!.getBoundingClientRect().left) / width) * 100;
    let moved = false;
    const held = (holding.current = new AbortController());
    // Heard by the window: a quick mouse is off the line before the line has heard of it.
    const hear = (on: "pointermove" | "pointerup" | "pointercancel", then: (e: PointerEvent) => void) =>
      addEventListener(on, (e) => e.pointerId === pointerId && then(e), { signal: held.signal });
    const drop = () => {
      held.abort();
      holding.current = null;
    };
    hear("pointermove", (e) => {
      const by = e.clientX - x;
      if (!moved && Math.abs(by) < DRAG_FROM) return;
      // Held from here on, the pointer is let go on the pill, and no name in it is pressed.
      if (!moved) handle.setPointerCapture(pointerId);
      moved = true;
      put(from + (by / width) * 100);
    });
    hear("pointerup", drop);
    hear("pointercancel", drop);
  };
  useEffect(() => () => holding.current?.abort(), []);
  const send = (to: number) => () => void sweep(to);

  // ---- The ways out ----

  const leaving = useRef(false);
  /** Closes it, once the browser's history is as it was. Until then it lies over the page: a link pressed while the browser is still going back would go nowhere. */
  const shut = async () => {
    await leaveHistory();
    api.close();
  };
  const keep = async () => {
    if (leaving.current) return;
    leaving.current = true;
    await sweep(100);
    await shut();
    answers.later();
    landFocus();
  };
  const putOn = async () => {
    if (leaving.current || !look) return;
    leaving.current = true;
    await sweep(0);
    const saySo = answers.putOn(look, reach);
    await shut();
    void saySo();
    landFocus();
  };
  const back = useRef(keep);
  useEffect(() => {
    back.current = keep;
  });
  useEffect(() => {
    // A preview from the Look menu ends here: this has its place.
    api.previewLook(null);
    const gone = () => void back.current();
    addEventListener("popstate", gone);
    return () => removeEventListener("popstate", gone);
  }, [api]);

  // The dock lies over the foot of the pages, so they end that much higher, and the pill keeps clear of it.
  const dock = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [all, el] = [frame.current, dock.current];
    if (!all || !el) return;
    const size = new ResizeObserver(() => all.style.setProperty("--dock", `${all.clientHeight - el.offsetTop}px`));
    size.observe(el);
    return () => size.disconnect();
  }, []);

  if (!look) return null;
  return (
    <Dialog isOpen onOpenChange={(open) => !open && void keep()} variant="fullscreen" padding={0} className="pe-try-window" aria-label={R.trying} aria-describedby={SAYS.view} data-refresh-view="">
      <div ref={frame} className="pe-try">
        <MediaTheme mode="dark">
          <div className="pe-try-bar">
            <Eye aria-hidden size={18} />
            <p>{R.onlyYou(reach)}</p>
            <IconButton label={R.close} tooltip={R.close} variant="ghost" size="md" icon={<X aria-hidden size={20} />} onClick={() => void keep()} />
          </div>
        </MediaTheme>

        <section className="pe-try-view" tabIndex={0} aria-label={R.bothWays}>
          <div className="pe-try-over">
            <div ref={line} aria-hidden className="pe-try-moves">
              <span className="pe-try-line" onPointerDown={hold} />
            </div>
            <div ref={pill} className="pe-try-moves">
              <div className="pe-try-pill glass-bar glass-behind glass-pill" data-ringless={ringless || undefined} onPointerDown={hold}>
                <input
                  ref={slider}
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  defaultValue={50}
                  data-autofocus
                  aria-label={R.line(name)}
                  onKeyDown={() => setRingless(false)}
                  onBlur={() => setRingless(false)}
                  onChange={(e) => {
                    stopLine.current?.();
                    put(Number(e.target.value));
                  }}
                />
                <Button variant="ghost" label={R.lineAt(100, name)} onClick={send(100)}>
                  {R.now}
                </Button>
                <span aria-hidden className="pe-try-grip">
                  <ChevronLeft size={17} strokeWidth={2.4} />
                  <ChevronRight size={17} strokeWidth={2.4} />
                </span>
                <Button variant="ghost" label={R.lineAt(0, name)} onClick={send(0)}>
                  {name}
                </Button>
              </div>
            </div>
          </div>
          <div className="pe-try-pages">
            <Copy home={mine} draw={draw} read />
            {/* The look's own ground, until its page is drawn on it. */}
            <div ref={cut} className="pe-try-cut" style={{ backgroundColor: look.palette.ground }}>
              <div ref={uncut}>{theirs && <Copy home={theirs} draw={draw} />}</div>
            </div>
          </div>
        </section>

        {/* What the view and its button say of themselves to a screen reader, which can come to either before the rest. */}
        <span id={SAYS.view} hidden>
          {R.tryingSays}
        </span>
        <span id={SAYS.use} hidden>
          {R.putOnSays(reach)}
        </span>
        <div ref={dock} className="pe-try-dock glass-panel glass-behind glass-pill" data-refresh-dock="">
          {looks.length > 1 && (
            <Looks
              looks={looks}
              chosen={look}
              drawn={drawnLook === look}
              onPick={(t) => {
                setTried(t.id);
                // With most of it out of sight there would be little to see.
                if (at.current > 70) void sweep(50);
              }}
            />
          )}
          <div className="pe-try-does">
            {seen && <p>{seen}</p>}
            <Button variant="ghost" onClick={() => void keep()}>
              {R.keep}
            </Button>
            <Button variant="primary" aria-describedby={SAYS.use} onClick={() => void putOn()}>
              {R.putOn(name)}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

/** The row's own padding at its first look (css/refresh.css), in pixels. */
const EDGE = 8;
/** How wide each look is for a third of the next to show at the row's edge, or null where they all fit, or where enough of one is cut off already. */
function cutAcross(room: number, many: number, rem: number): number | null {
  const wide = 4 * rem;
  const gap = 0.625 * rem;
  if (many * (wide + gap) - gap <= room) return null;
  const cut = (room % (wide + gap)) / wide;
  if (cut > 0.2 && cut < 0.8) return null;
  const whole = Math.max(1, Math.floor((room - wide / 3) / (wide + gap)));
  return (room - whole * gap) / (whole + 1 / 3);
}

/** The new looks in a row: radio buttons, so the arrow keys go along it. `drawn`: the chosen one's page is drawn. */
function Looks({ looks, chosen, drawn, onPick }: { looks: readonly PortfolioTheme[]; chosen: PortfolioTheme; drawn: boolean; onPick: (t: PortfolioTheme) => void }): ReactNode {
  const row = useRef<HTMLFieldSetElement>(null);
  const last = useRef<PortfolioTheme | null>(null);
  // Safari gives a radio button that an arrow key has come to no ring of its own.
  const [keys, setKeys] = useState(false);
  // Where they don't all fit, the edge falls across one, so it is plain that there are more.
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const fit = () => {
      el.style.removeProperty("--look");
      const wide = cutAcross(el.clientWidth - EDGE, looks.length, parseFloat(getComputedStyle(document.documentElement).fontSize));
      if (wide) el.style.setProperty("--look", `${wide}px`);
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(el);
    return () => size.disconnect();
  }, [looks.length]);
  // The row opens with the chosen one in its middle. After a pick it stays where it is while the looks on both sides of that
  // one are in sight with some of the next, so nothing slides under the pointer, and otherwise goes no further than that. It
  // waits for the page to be on the screen: drawing one holds the browser up, and Safari's engine gives up a glide that was on its way.
  useEffect(() => {
    const bring = (glide: boolean) => {
      last.current = chosen;
      const el = row.current;
      const on = el?.querySelector<HTMLElement>(`[data-try="${chosen.id}"]`);
      // The row alone: scrollIntoView would move everything round it as well.
      if (!el || !on) return;
      const side = on.offsetWidth * 1.5;
      const [least, most] = [on.offsetLeft + on.offsetWidth + side - el.clientWidth, on.offsetLeft - side];
      const left = glide && least <= most ? Math.min(most, Math.max(least, el.scrollLeft)) : (least + most) / 2;
      el.scrollTo({ left, behavior: glide && !calm() ? "smooth" : "auto" });
    };
    if (!last.current) bring(false);
    else if (drawn && last.current !== chosen) return onceShown(() => bring(true));
  }, [chosen, drawn]);
  return (
    <fieldset ref={row} className="pe-try-looks" data-keys={keys || undefined} onKeyDown={() => setKeys(true)} onPointerDown={() => setKeys(false)}>
      <legend className="sr-only">{R.newLooks}</legend>
      {looks.map((t) => (
        <label key={t.id} data-try={t.id}>
          <ThemeChoice group="pe-try" id="pe-try" theme={t} checked={t.id === chosen.id} onPick={() => onPick(t)} says={t.blurb} />
          <span>{t.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** Makes a picture of a copy. `read`: the one that is read out, which `inert` can't be put on. */
function still(copy: HTMLElement, read: boolean): void {
  // The editor's page behind has the same ids and comes first. So a part that points at its name says it, and the copy answers to none.
  for (const el of copy.querySelectorAll("[aria-labelledby]")) {
    const names = el.getAttribute("aria-labelledby")!.split(" ").map((id) => copy.querySelector(`#${CSS.escape(id)}`)?.textContent?.trim());
    if (!names.every(Boolean)) continue;
    el.setAttribute("aria-label", names.join(" "));
    el.removeAttribute("aria-labelledby");
  }
  for (const el of copy.querySelectorAll("[id]")) if (document.getElementById(el.id) !== el) el.removeAttribute("id");
  if (!read) return;
  // No address, and nowhere for Tab to stop.
  for (const el of copy.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex]")) {
    if (el.matches("a")) {
      el.removeAttribute("href");
      el.removeAttribute("tabindex");
    } else if (el.tabIndex !== -1) el.tabIndex = -1;
  }
}
const stop = (e: SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/** One of the two: the page as a visitor gets it, in one look. `read`: it is the one that is read out. */
const Copy = memo(function Copy({ home, draw, read = false }: { home: Home; draw?: DrawTile; read?: boolean }): ReactNode {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    still(el, read);
    const later = new MutationObserver(() => still(el, read));
    later.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["href", "id", "tabindex"] });
    return () => later.disconnect();
  }, [read]);
  // A tile's graph is drawn as the server draws it for a visitor, and is a picture: without its rows there is nothing in it for a hand to read.
  const wall = useMemo(
    () =>
      home.wall && {
        ...home.wall,
        draw: ((place) => {
          const drawn = draw?.(place);
          return drawn ? { ...drawn, data: null } : null;
        }) satisfies DrawTile,
      },
    [home, draw],
  );
  return (
    <div ref={box} {...lookAttrs(home.theme)} style={themeStyle(home.theme)} className={`${GROUND} pe-try-page`} data-copy={read ? "now" : "new"} aria-hidden={!read || undefined} inert={!read} onClickCapture={stop}>
      <HomePage {...home} {...(wall ? { wall } : {})} mode="public" />
    </div>
  );
});
