"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PlotData } from "@/lib/graphs/recipe";
import type { Checked } from "./draw";
import type { Depths } from "./depths";

/** A graph's rows from the project's own file. */
const rowsAt = async (url: string): Promise<PlotData> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
/** Does to the script's drawing what a hand did to the server's, on the plot it was over: what it touched has gone from the page by now. A finger's press comes back as a touch that moved, because the press itself is over. */
const answer = (e: Event, plot?: HTMLElement) => {
  if (e instanceof KeyboardEvent) plot?.dispatchEvent(new KeyboardEvent("keydown", { key: e.key, shiftKey: e.shiftKey, bubbles: true, cancelable: true }));
  else if (e instanceof PointerEvent) plot?.dispatchEvent(new PointerEvent("pointermove", { clientX: e.clientX, clientY: e.clientY, pointerType: e.pointerType, pointerId: e.pointerId, buttons: e.pointerType === "mouse" ? 0 : 1, bubbles: true }));
};

/**
 * Loads the script that lets a graph be touched (touch.ts, with the code of its own form) once the graph is within a screen of the
 * window, and shows or hides the numbers. The server's drawing stays until the script has drawn its own, and
 * stays for good if the script can't load.
 *
 * Nothing on the page moves when the two change places. Below the window the script draws at the box's exact
 * width. In view it draws what the server drew, at the width on show and by the server's own letter widths
 * (`data-as-sent`, draw/feel.ts), and shrinks it as the page did where the box is narrower. If its height differs
 * even so, the difference comes out of the gap over the plot, and where that gap is too small the server's drawing
 * goes back. The exact width waits until the graph is below the window or the window changes size.
 *
 * A graph with too many rows to go in the page has `rowsUrl` instead: the script and the rows are fetched the first time a
 * reader touches it, and what the hand did last is then answered. With `rowsUrl` null there is nowhere to fetch them, so
 * the graph stays a picture with its numbers under it.
 *
 * "How it was done" and "Could it be luck?" (`depths`, decision 0057) are the server's buttons. All they do is in
 * depths-press.ts, which comes with the first press on one.
 */
export function GraphFeel({ graph, rowsUrl, depths, children }: { graph: Checked; rowsUrl?: string | null; depths?: Depths; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current!, sent = el.firstElementChild!;
    let stop: (() => void) | undefined, busy = false, gone = false;
    setReady(true);
    if (rowsUrl === null) return;

    const plots = () => [...sent.querySelectorAll<HTMLElement>(".gx-plot")], below = () => el.getBoundingClientRect().top >= innerHeight;
    const start = async (moving = false) => {
      if (busy) return;
      busy = true;
      // Where the rows or the script don't come, the server's drawing stays as it is and the next touch asks again.
      const got = await Promise.all([import("./touch").then((m) => m.touch(graph)), rowsUrl ? rowsAt(rowsUrl) : undefined, document.fonts.ready]).catch(() => null);
      busy = false;
      if (gone || !got) return;
      const [feel, rows] = got;
      const said = el.querySelector("[data-said]"), words = said?.innerHTML ?? "", html = sent.innerHTML, was = plots().map((p) => p.offsetHeight), pin = !moving && !below();
      if (pin) for (const p of plots()) {
        const shown = [...p.children].find((c) => (c as HTMLElement).offsetWidth)?.querySelector("svg");
        if (!shown) continue;
        const wide = shown.viewBox.baseVal.width, k = p.clientWidth / wide;
        p.dataset.asSent = String(wide);
        p.style.width = `${wide}px`;
        // A drawing wider than its box is shown whole, in the middle of the height it has (css.ts).
        if (k < 1) p.style.transform = `translateY(${(shown.viewBox.baseVal.height * (1 - k)) / 2}px) scale(${k})`;
      }
      sent.querySelector("[data-held]")?.remove();
      stop = feel(el, rows);
      if (!pin) return;
      const gaps = plots().map((p, i) => parseFloat(getComputedStyle(p).marginTop) - (p.offsetHeight - was[i]!));
      if (gaps.every((g) => g >= 0)) return plots().forEach((p, i) => (p.style.marginTop = `${gaps[i]}px`));
      stop();
      stop = undefined;
      sent.innerHTML = html; // The plots in it are new, with nothing of the above on them.
      // The small print can stand apart from the drawing (LineGraph), and the script had changed it.
      if (said?.isConnected) said.innerHTML = words;
    };
    const quietly = (moving = false) => start(moving).catch(() => (busy = false));
    /** Out of sight, or moving anyway: the exact width, and the script if it had to wait. */
    const settle = (moving = false) => {
      if (stop) plots().forEach((p) => {
        p.removeAttribute("style");
        p.removeAttribute("data-as-sent");
        p.dispatchEvent(new Event("gx-exact"));
      });
      else if (reached) quietly(moving);
    };

    let reached = false, last: Event | undefined, on = -1;
    const HANDS = ["pointerover", "pointerdown", "keydown"] as const;
    const touched = (e: Event) => {
      const plot = (e.target as Element).closest<HTMLElement>(".gx-plot");
      if (!plot) return;
      [last, on] = [e, plots().indexOf(plot)];
      reached = true;
      start().then(() => stop && last && (hands(false), answer(last, plots()[on]), (last = undefined)), () => (busy = false));
    };
    const hands = (on: boolean) => HANDS.forEach((n) => (on ? el.addEventListener(n, touched) : el.removeEventListener(n, touched)));
    if (rowsUrl) hands(true);

    const near = new IntersectionObserver(
      (seen) => {
        if (!seen.some((s) => s.isIntersecting)) return;
        near.disconnect();
        reached = true;
        quietly();
      },
      { rootMargin: "100% 0px" },
    );
    if (!rowsUrl) near.observe(el);
    const away = new IntersectionObserver(() => {
      if (below()) settle();
    });
    away.observe(el);
    let wide = innerWidth;
    const size = () => {
      if (innerWidth !== wide) settle(true);
      wide = innerWidth;
    };
    addEventListener("resize", size);
    return () => {
      gone = true;
      hands(false);
      near.disconnect();
      away.disconnect();
      removeEventListener("resize", size);
      stop?.();
    };
  }, [graph, rowsUrl]);

  /** One press at a time on each: a second while its script is on the way, or as the end of a double tap, would shut what the first opened. */
  const held = useRef(new Set<HTMLElement>());
  const ask = (b: HTMLElement) => {
    if (held.current.has(b)) return;
    held.current.add(b);
    const slow = setTimeout(() => (b.textContent = "Loading"), 500);
    import("./depths-press")
      .then((m) => m.press(b, depths!, graph, () => rowsAt(rowsUrl!)))
      .then(() => 400, () => ((b.textContent = "That didn\u2019t load. Press again."), 0))
      .then((ms) => {
        clearTimeout(slow);
        setTimeout(() => held.current.delete(b), ms);
      });
  };

  const see = (e: React.MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>(".graph-see,[data-ask]");
    if (b?.dataset.ask) return ask(b);
    const row: (Element & { shut?: () => void }) | null | undefined = b?.closest(".graph-asks"), table = (row ?? b)?.nextElementSibling;
    if (!b || !table) return;
    // The numbers stand right under their button, so the pile that was there goes.
    row?.shut?.();
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    b.textContent = open ? "Hide the numbers" : "See the numbers";
    // Wide enough to scroll on a phone, so a keyboard has to be able to reach it.
    if (open) table.setAttribute("tabindex", "0");
    else table.removeAttribute("tabindex");
  };

  return (
    <div ref={box} data-ready={ready || undefined} onClick={see}>
      {children}
    </div>
  );
}
