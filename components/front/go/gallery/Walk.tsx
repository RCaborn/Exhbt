"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { acrossOf, eyeAt, roomsAt, shareOf, wallAt, type Plan } from "@/lib/front/go-gallery";
import { drawRooms, throughDoor, type Box, type Inks, type Look } from "./draw";
import { useName } from "./Name";

/** How quickly the eye catches up with the scroll, in milliseconds: long enough to smooth a mouse wheel's steps, too short to feel late under a thumb. */
const CATCH_UP = 90;
/** How far back the eye may stand to fit a piece in the window, in looking distances. Further, and the labels are too small to read. */
const SMALLEST = 1.3;
/** The inks the canvas draws in, and the custom property each is (gallery.css). */
const INKS: Inks = { wall: "--gal-wall", lit: "--color-surface", side: "--gal-side", ceiling: "--gal-ceiling", floor: "--gal-floor-ink", edge: "--gal-edge", trim: "--color-field", figure: "--gal-figure", bench: "--gal-bench", ink: "--color-ink", ghost: "--gal-side" };

/**
 * The walk through the rooms. The server sends a list of pieces, each with its label, down a white wall: that is the
 * page with no script, with less motion asked for, and on paper. Here the stage sticks while its section scrolls past, and
 * the scroll moves the eye through rooms: one canvas draws the walls (draw.ts), and each piece of the list is moved and sized
 * to where its wall is, so its words stay the page's own. The page's scroll is the walk, so a thumb, a wheel, the arrow keys
 * and the space bar all move it, and nothing is ever held.
 *
 * It draws only when the scroll has moved, and nothing while the stage is out of view or the tab is hidden, because no scroll
 * happens then. The eye never turns, so a piece only ever moves and changes size: no 3D is asked of the browser.
 */
export function Walk({ children, labelledBy, style }: { children: ReactNode; labelledBy: string; style?: CSSProperties }) {
  const root = useRef<HTMLElement>(null);
  // The name goes over the way in, so a new one is drawn there at once.
  const name = useName();
  const named = useRef({ name, draw: () => {} });
  useEffect(() => {
    named.current.name = name;
    named.current.draw();
  }, [name]);

  useEffect(() => {
    const el = root.current!;
    const stage = el.querySelector<HTMLElement>(".gal-stage")!;
    const world = el.querySelector<HTMLElement>(".gal-world")!;
    const canvas = el.querySelector<HTMLCanvasElement>("canvas")!;
    const ctx = canvas.getContext("2d", { alpha: false });
    const rooms = [...world.children] as HTMLElement[];
    const less = matchMedia("(prefers-reduced-motion: reduce)");
    if (!ctx) return;
    let plan: Plan | null = null;
    let inks: Inks | null = null;
    let k = 1;
    let back = 1;
    let look: Omit<Look, "name"> | null = null;
    let at = 0;
    let want = 0;
    let frame = 0;
    let last = 0;

    const measure = () => {
      const s = getComputedStyle(stage);
      const px = (name: string) => parseFloat(s.getPropertyValue(name));
      const p = px("--gal-p");
      // A piece and its label are in the window whole: where they wouldn't be at their real size, the eye stands further back.
      const hangs = rooms.map((room) => room.firstElementChild as HTMLElement);
      const tall = Math.max(...hangs.map((hang) => hang.offsetHeight)) + px("--gal-clear");
      // Where each piece hangs on its wall, from the wall's middle: a hang is set by its middle line, so half its height is above where it is put.
      const boxOf = (hang: HTMLElement): Box => {
        const t = hang.offsetTop - hang.offsetHeight / 2;
        return { l: hang.offsetLeft, t, r: hang.offsetLeft + hang.offsetWidth, b: t + hang.offsetHeight };
      };
      look = { face: s.getPropertyValue("--font-display"), wide: stage.clientWidth, hangs: hangs.map(boxOf) };
      // A label hangs on one side only, so a piece reaches further one way than the other, and the further way has to fit.
      const wide = 2 * Math.max(...look.hangs.map((box) => Math.max(-box.l, box.r))) + 32;
      back = Math.max(1, tall / innerHeight, wide / stage.clientWidth);
      plan = {
        p,
        view: p * back,
        deep: px("--gal-deep"),
        door: px("--gal-door-at"),
        doorW: px("--gal-door-w"),
        doorH: px("--gal-door-h"),
        half: px("--gal-half"),
        floor: px("--gal-floor"),
        ceil: px("--gal-ceil"),
        thick: px("--gal-thick"),
        rooms: rooms.length,
      };
      // A mixed colour comes back from a custom property as its recipe, so each is read as the colour of something.
      const probe = stage.appendChild(document.createElement("i"));
      inks = Object.fromEntries(Object.entries(INKS).map(([ink, from]) => ((probe.style.color = `var(${from})`), [ink, getComputedStyle(probe).color]))) as Inks;
      probe.remove();
      // Two canvas pixels to one of the page's at most: a phone with three gains nothing a walk shows.
      k = Math.min(1.5, devicePixelRatio || 1);
      canvas.width = Math.round(stage.clientWidth * k);
      canvas.height = Math.round(stage.clientHeight * k);
    };
    const target = () => {
      const r = el.getBoundingClientRect();
      return roomsAt(Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))), rooms.length);
    };
    const draw = () => {
      if (!plan || !inks || !look) return;
      const { p, deep, door } = plan;
      const eye = eyeAt(at, plan);
      drawRooms(ctx, canvas.width, canvas.height, world.offsetLeft * k, world.offsetTop * k, k, eye, plan, inks, { ...look, name: named.current.name });
      const first = Math.floor(at);
      // The way in says how, until somebody is through it.
      el.toggleAttribute("data-outside", at < -0.82);
      rooms.forEach((room, i) => {
        const d = eye.z - wallAt(i, deep);
        // What can be seen of it through the doorways between.
        const seen = { l: -Infinity, t: -Infinity, r: Infinity, b: Infinity };
        let through = false;
        for (let j = Math.max(-1, first - 1); j < i; j++) {
          const box = throughDoor(j, eye, plan!);
          if (!box) continue;
          through = true;
          seen.l = Math.max(seen.l, box.l);
          seen.t = Math.max(seen.t, box.t);
          seen.r = Math.min(seen.r, box.r);
          seen.b = Math.min(seen.b, box.b);
        }
        const away = d < p * 0.5 || i > first + 3 || seen.r <= seen.l || seen.b <= seen.t;
        room.toggleAttribute("data-away", away);
        if (away) return;
        const s = p / d;
        const x = (acrossOf(i) * door - eye.x) * s;
        room.style.transform = `translate(${x.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
        // The room is a point, and the doorway is measured from it in the room's own size.
        room.style.clipPath = through ? `inset(${(seen.t / s).toFixed(1)}px ${(-(seen.r - x) / s).toFixed(1)}px ${(-seen.b / s).toFixed(1)}px ${((seen.l - x) / s).toFixed(1)}px)` : "";
      });
    };
    const step = (now: number) => {
      frame = 0;
      const gap = Math.min(64, now - last);
      last = now;
      at += (want - at) * (1 - Math.exp(-gap / CATCH_UP));
      if (Math.abs(want - at) < 0.0005) at = want;
      else frame = requestAnimationFrame(step);
      draw();
    };
    const follow = () => {
      want = target();
      if (!frame && want !== at) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    };
    const resize = () => {
      measure();
      at = want = target();
      draw();
    };
    // A window that changes may suit the other way of showing them.
    const fit = () => {
      if (!on) return start();
      measure();
      if (back > SMALLEST) stop();
      else resize();
    };
    // The keyboard reaches a field the eye hasn't got to: go and stand in front of it.
    const focus = (e: FocusEvent) => {
      const i = rooms.findIndex((room) => room.contains(e.target as Node));
      if (i < 0 || Math.abs(want - i) < 0.3) return;
      const r = el.getBoundingClientRect();
      scrollTo(0, scrollY + r.top + shareOf(i, rooms.length) * (r.height - innerHeight));
    };

    let on = false;
    const start = () => {
      // Somebody already reading the pieces as a list keeps the list: standing it up under them would move the page.
      if (on || less.matches || el.getBoundingClientRect().top <= innerHeight * 0.4) return;
      el.setAttribute("data-walk", "");
      measure();
      // Somebody who reads at twice the size, or in a very short window, would get the labels small. They keep the list.
      if (back > SMALLEST) return el.removeAttribute("data-walk");
      on = true;
      named.current.draw = draw;
      resize();
      // The name over the way in is drawn in the site's own face, once it has come.
      void document.fonts.ready.then(() => on && draw());
      addEventListener("scroll", follow, { passive: true });
      el.addEventListener("focusin", focus);
    };
    const stop = () => {
      if (!on) return;
      on = false;
      named.current.draw = () => {};
      cancelAnimationFrame(frame);
      frame = 0;
      removeEventListener("scroll", follow);
      el.removeEventListener("focusin", focus);
      el.removeAttribute("data-walk");
      el.removeAttribute("data-outside");
      rooms.forEach((room) => {
        room.removeAttribute("data-away");
        room.style.transform = room.style.clipPath = "";
      });
    };
    const change = () => (less.matches ? stop() : start());
    start();
    less.addEventListener("change", change);
    addEventListener("resize", fit);
    return () => {
      less.removeEventListener("change", change);
      removeEventListener("resize", fit);
      stop();
    };
  }, []);

  return (
    <section ref={root} className="gal-walk" aria-labelledby={labelledBy} style={style}>
      <div className="gal-stage">
        <canvas aria-hidden />
        {/* For the eye only: a keyboard and a screen reader have the list itself. */}
        <p className="gal-cue" aria-hidden>
          Scroll to walk in
        </p>
        <ol className="gal-world">{children}</ol>
      </div>
    </section>
  );
}
