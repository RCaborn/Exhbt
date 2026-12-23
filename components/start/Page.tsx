"use client";

import { memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Lock } from "lucide-react";
import { PortfolioHome } from "@/components/portfolio/PortfolioHome";
import { sharesOf } from "@/lib/start/dots";
import { aimFrom } from "@/lib/start/headings";
import { hasWork, type StartState, type Step } from "@/lib/start/state";
import { studyLine } from "@/lib/start/study-line";
import type { StartAccount } from "@/lib/start-types";
import { createField, type Field } from "./field";
import { useRest } from "./late";
import { boxOf, drawn, fitName, groundOf, partsOf } from "./measure";
import type { Stage } from "./stage";
import type { Shown } from "./store";

/** The build has begun and the page is the thing to look at: the build, and the finished page. */
export const isBuilt = (step: Step) => step === "build" || step === "done";
/** The sheet stands beside the page: on a laptop, and on a phone on its side. */
const BESIDE = "(min-width: 1024px), (min-width: 640px) and (max-height: 520px)";

/** "Data analyst" reads "data analyst" after "Heading for". A word with capitals inside it, like NHS, stays as it is. */
const inLine = (t: string) => (/^[A-Z][a-z']*( |,|$)/.test(t) ? t[0]!.toLowerCase() + t.slice(1) : t);
/** What the page shows of them: their answers, or what their account has where the start didn't ask. */
function saidOf(s: StartState, account: StartAccount | null) {
  return {
    name: s.name.trim() || account?.name.trim() || "",
    studies: (s.studying && studyLine(s.study)) || account?.studies[0] || "",
    aim: inLine(aimFrom(s) || account?.aim.trim() || ""),
  };
}
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0]);

export type PageHandle = {
  /** The sheet has a new size or place. */
  sized: (sheet: HTMLElement) => void;
  /** Scrolls to what this screen is about. `hard`: at once. */
  land: (hard?: boolean) => void;
  /** The next dots fly from here. */
  from: (e: Element | null) => void;
  /** The window has a new size. */
  resized: () => void;
  field: () => Field | null;
};

/**
 * Their page, behind the glass: the real one (PortfolioHome) with what they have said so far on it, empty frames where
 * the work will hang, and the dots that each answer adds. It follows the answers at once when something is pressed, and
 * after the key has painted when something is typed.
 */
export const StartPage = memo(function StartPage({ stage, handle, moves }: { stage: Stage; handle: RefObject<PageHandle | null>; moves: () => boolean }) {
  const [{ s, look }, setShown] = useState<Shown>(stage.store.shown);
  const rest = useRest();
  const wall = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const air = useRef<HTMLCanvasElement>(null);
  const latest = useRef(s);

  const built = isBuilt(s.step);
  const work = hasWork(s) || !!s.build.project;
  const who = saidOf(s, stage.known.account);
  /** The link their account has. Without one, the link they chose, unless it went to somebody else before we could keep it. */
  const link = s.who.link || (s.noLink || s.build.link === "taken" || s.build.link === "refused" ? "" : s.link);
  const address = !!link && (s.step === "account" || built);
  /** On a phone the file folds up beside their name while the link and the account are asked for (start.css). */
  const tucked = s.step === "link" || s.step === "account";
  const introduced = built && !!s.build.intros?.length;
  const waitsFor = { name: !who.name, studies: !who.studies && s.studying && !built };

  // ---- the page and the sheet over it ----

  const at = useMemo(() => {
    let field: Field | null = null;
    let sheet: HTMLElement | null = null;
    let [W, H] = [0, 0];
    let seed: string | null = null;
    let src: Element | null = null;
    let soon = 0;
    /** How far the page is scrolled for this screen, once it gets there. */
    let scrolled = 0;
    let fitted = "";
    const beside = () => matchMedia(BESIDE).matches && !isBuilt(latest.current.step);
    const edge = () => (!isBuilt(latest.current.step) && !beside() && sheet ? sheet.offsetTop + scrolled : 1e9);

    /** Only dots go under the glass. A line or a piece the sheet would cut is put away whole, and comes back when there is room. */
    function cut() {
      const p = page.current && partsOf(page.current);
      if (!p?.hero) return;
      const end = edge();
      const over = (e: HTMLElement | null) => {
        if (!e) return false;
        const [, y, w, h] = boxOf(e, page.current!);
        return w > 0 && y + h + 4 > end;
      };
      const was = [p.hero, p.studies, p.intro, p.prompt].map((e) => e?.hasAttribute("data-cut")).join();
      p.hero.removeAttribute("data-cut");
      for (const e of [p.intro, p.prompt]) e?.toggleAttribute("data-cut", over(e));
      if (p.studies) {
        // The studies can run to three lines: the whole lines that fit stay.
        const e = p.studies;
        e.style.maxHeight = "";
        const [, y, , h] = boxOf(e, page.current!);
        const line = parseFloat(getComputedStyle(e).lineHeight) || 20;
        const n = over(e) ? Math.floor((end - 4 - y) / line + 0.02) : 9;
        e.toggleAttribute("data-cut", n < 1);
        if (n > 0 && n * line < h - 2) e.style.maxHeight = `${n * line}px`;
      }
      p.hero.toggleAttribute("data-cut", over(p.face) || over(p.name));
      if (p.main) {
        // A piece runs on under the sheet a little and then stops, so its words never lie beneath the glass.
        const [, y, w, h] = boxOf(p.main, page.current!);
        const gone = w && p.main.querySelector("[data-piece]") ? Math.max(0, y + h - end - 10) : 0;
        p.main.style.clipPath = gone ? `inset(-90px -60px ${gone}px -60px)` : "";
      }
      if ([p.hero, p.studies, p.intro, p.prompt].map((e) => e?.hasAttribute("data-cut")).join() !== was) dots();
    }

    function dotsNow() {
      cancelAnimationFrame(soon);
      soon = 0;
      const el = page.current;
      const now = latest.current;
      if (!el || !still.current || !air.current) return;
      const w = el.clientWidth;
      const h = Math.ceil((innerHeight + 340) / 100) * 100;
      if (!w) return;
      const hasProject = !!now.build.project;
      const first = !field;
      field ??= createField(still.current, air.current, stage.still, Math.max(1, Number(stage.arrived.get("pace")) || 1));
      if (w !== W || h > H || h < H - 500) [W, H] = [w, h];
      field.size(W, H);
      const name = saidOf(now, stage.known.account).name;
      if (now.step !== "name" || seed === null) seed = name;
      const from = src;
      src = null;
      if (isBuilt(now.step) && hasProject && (first || field.shapeNow === "off" || now.step === "done")) return field.shape("off");
      const p = partsOf(el);
      if (isBuilt(now.step) && !hasWork(now) && !hasProject && p.main && p.prompt) {
        const box = boxOf(p.main, el);
        field.shape("frame", [...box, Math.round(p.prompt.offsetWidth / 2 + 14), Math.round(p.prompt.offsetHeight / 2 + 10)], moves());
      } else {
        field.shape("page");
        field.keepout(groundOf(el, p, edge()));
      }
      let out: [number, number] | null = null;
      if (moves() && from?.isConnected) {
        const [r, o] = [from.getBoundingClientRect(), el.getBoundingClientRect()];
        out = [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top];
      }
      field.set(sharesOf({ ...now, name }, seed, hasWork(now)), out);
    }
    /** The dots are drawn after the press or the key has painted, never in its way. */
    function dots() {
      soon ||= requestAnimationFrame(() => setTimeout(dotsNow, 0));
    }

    function land(hard = false) {
      const [w, el, now] = [wall.current, page.current, latest.current];
      if (!w || !el || !sheet) return;
      const p = partsOf(el);
      const y = w.scrollTop;
      const top = (e: Element) => e.getBoundingClientRect();
      const [side, built] = [beside(), isBuilt(now.step)];
      const end = side ? innerHeight : sheet.offsetTop;
      const low = now.step === "work" ? p.main : now.step === "build" && hasWork(now) ? el.querySelector<HTMLElement>("[data-frame=right]") : null;
      let to = 0;
      if (low && p.hero && p.main && !(innerWidth >= 1024 && built)) {
        const foot = top(low).bottom + y;
        const stops = [0, boxOf(p.hero, el)[1] - 8, boxOf(p.main, el)[1] - 26];
        to = Math.max(0, stops.find((t) => foot - t <= end - 6) ?? stops[2]!);
      } else if (built || !p.chip?.firstElementChild) {
        // A short screen never cuts the name in half. With the address up there the page stays at its top.
        const r = p.hero && top(p.hero);
        if (!side && r?.height && r.top + y < end && r.bottom + y + 4 > end) to = r.top + y - 14;
      }
      scrolled = to;
      cut();
      if (Math.abs(y - to) > 1) w.scrollTo({ top: to, behavior: hard || stage.still() ? "auto" : "smooth" });
    }

    function name(hard = false) {
      const h1 = page.current?.querySelector<HTMLElement>("header h1");
      const name = saidOf(latest.current, stage.known.account).name;
      const width = h1?.clientWidth ?? 0;
      const key = [name, width, innerWidth, innerHeight].join("|");
      if (!width || (!hard && key === fitted)) return;
      fitted = key;
      const wide = innerWidth >= 700;
      const px = fitName(name, width, wide, innerHeight <= 760);
      page.current!.style.setProperty("--name", `${px}px`);
      page.current!.style.setProperty("--name-line", `${Math.round(px * (px >= 46 ? 1.02 : wide ? 1.04 : 1.11))}px`);
    }

    return {
      cut, dots, dotsNow, land, name,
      from: (e: Element | null) => void (src = e),
      sheet: (e: HTMLElement) => void (sheet = e),
      field: () => field,
      end() {
        cancelAnimationFrame(soon);
        field?.stop();
      },
    };
  }, [stage, moves]);

  useImperativeHandle(handle, () => ({
    sized(sheet) {
      at.sheet(sheet);
      wall.current?.style.setProperty("--footroom", `${sheet.offsetHeight + (latest.current.step === "build" ? 260 : 24)}px`);
      at.cut();
    },
    land: at.land,
    from(e) {
      at.from(e);
      at.dots();
    },
    resized() {
      at.name();
      at.land(true);
      at.dotsNow();
    },
    field: at.field,
  }));

  // ---- following the answers ----

  /** Where the small page or the open file was, for the flight between them. */
  const leaf = useRef<DOMRect | null>(null);
  const small = () => page.current?.querySelector("[data-tile]") ?? null;
  const open = () => page.current?.querySelector("[data-frame=main] [data-leaf]") ?? null;
  useLayoutEffect(
    () =>
      stage.store.subscribe((typed) => {
        const follow = () => {
          const next = stage.store.shown();
          if (next.s.step !== latest.current.step) leaf.current = [small(), open()].find((e) => drawn(e))?.getBoundingClientRect() ?? null;
          latest.current = next.s;
          setShown(next);
        };
        if (!typed) return follow();
        stage.store.later("page", () => {
          flushSync(follow);
          at.dotsNow();
        });
      }),
    [stage, at],
  );
  useLayoutEffect(() => {
    latest.current = s;
    at.name();
    at.cut();
    at.dots();
  }, [s, look, at]);
  useLayoutEffect(() => {
    void document.fonts?.ready.then(() => {
      at.name(true);
      at.cut();
      at.dots();
    });
    return at.end;
  }, [at]);

  // The address takes its row at the top and the page moves down for it.
  const had = useRef(address);
  useLayoutEffect(() => {
    if (had.current === address) return;
    had.current = address;
    if (!moves()) return;
    for (const e of page.current!.querySelectorAll("header, .start-hang")) e.animate([{ transform: `translateY(${address ? -60 : 60}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.3,1,.5,1)" });
  }, [address, moves]);
  // The file folds down to the small page beside the lock, and opens again.
  const folded = useRef(tucked);
  useLayoutEffect(() => {
    if (folded.current === tucked) return;
    folded.current = tucked;
    const [from, to] = [leaf.current, [small(), open()].find((e) => drawn(e))];
    const z = to?.getBoundingClientRect();
    if (!moves() || !from?.width || !z?.width || Math.abs(from.width - z.width) < 2) return;
    const whole = tucked ? to! : (to!.closest("[data-piece]") ?? to!);
    whole.animate(
      [
        { transformOrigin: "0 0", rotate: "0deg", transform: `translate(${from.left - z.left}px, ${from.top - z.top}px) scale(${from.width / z.width})`, opacity: tucked ? 1 : 0.4 },
        { transformOrigin: "0 0", transform: "none", opacity: 1 },
      ],
      { duration: 360, easing: "cubic-bezier(.3,0,.1,1)" },
    );
  }, [tucked, moves]);

  const live = s.step === "done" && !look.open;
  const label = built ? (s.step === "build" ? "Your page so far" : "Your exhbt") : `Your page so far: ${list([who.name && "your name", who.studies && "your studies", work && "one project"].filter(Boolean) as string[]) ?? "nothing yet"}`;
  return (
    <div
      ref={wall}
      className="start-wall"
      role={built ? "region" : "img"}
      aria-label={label}
      tabIndex={built ? 0 : undefined}
      data-built={built ? "" : undefined}
      data-tucked={tucked ? "" : undefined}
      data-alone={built && !work ? "" : undefined}
      data-waiting={waitsFor.name ? "name" : undefined}
      data-waiting-studies={waitsFor.studies ? "" : undefined}
    >
      <div ref={page} className="start-page" inert={!live}>
        <canvas ref={still} aria-hidden className="start-dots" />
        <PortfolioHome
          person={{ username: null, name: who.name, headline: who.studies || (waitsFor.studies ? "\u00a0" : null), photoUrl: look.photo }}
          projects={s.home ? [s.home] : []}
          featuredId={null}
          sections={["featured"]}
          tiles={{}}
          chipSlot={<div className="start-address">{address && rest && <rest.Address link={link} mine={s.build.link === "yours" || !!s.who.link} s={s} stage={stage} />}</div>}
          introSlot={
            <div className="start-intro" data-none={built && !work ? "" : undefined}>
              {introduced ? (
                rest && <rest.Hung place="intro" s={s} look={look} stage={stage} />
              ) : (
                <>
                  {who.aim && (
                    <p className="start-tag">
                      <Lock aria-hidden size={14} strokeWidth={1.75} />
                      <span>Heading for {who.aim}</span>
                    </p>
                  )}
                  <i className="start-pale" />
                </>
              )}
              {tucked && work && rest && <rest.Hung place="tile" s={s} look={look} stage={stage} />}
            </div>
          }
          bandSlot={
            <>
              <div className="start-hang">
                <div className="start-frame" data-frame="main">
                  <p>
                    <span>{built ? "Your first project goes here" : "Your best project goes here"}</span>
                  </p>
                  {rest && <rest.Hung place="main" s={s} look={look} stage={stage} />}
                </div>
                <div className="start-frame" data-frame="left">
                  {rest && <rest.Hung place="left" s={s} look={look} stage={stage} />}
                </div>
                <div className="start-frame" data-frame="right">
                  {rest && <rest.Hung place="right" s={s} look={look} stage={stage} />}
                </div>
              </div>
              {rest && <rest.Hung place="below" s={s} look={look} stage={stage} />}
            </>
          }
        />
        <canvas ref={air} aria-hidden className="start-dots start-dots-air" />
      </div>
    </div>
  );
});
