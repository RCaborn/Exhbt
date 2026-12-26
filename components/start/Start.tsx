"use client";

import { useLayoutEffect, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { countLeaving, countPage } from "@/components/site/count";
import { PROFILE_LIMITS } from "@/lib/portfolio-profile";
import { readGiven } from "@/lib/start/given";
import { inAppBrowser } from "@/lib/start/in-app";
import { clearGraph, openKeep, seenThisVisit } from "@/lib/start/keep";
import { holdsFiles } from "@/lib/start/keep-files";
import { backFrom, cleanStart, hasSaid, openStart, questionsFor, screenOf, stepParam, whyNot, type Question, type Screen, type StartAction, type StartState } from "@/lib/start/state";
import type { StartKnown } from "@/lib/start-types";
import { carry, senderIn } from "@/lib/with";
import { countAccount } from "./account-done";
import { loadRest, useRest } from "./late";
import { Name } from "./Name";
import { isBuilt, StartPage, type PageHandle } from "./Page";
import type { Toast } from "./rest";
import { Sheet } from "./Sheet";
import type { Stage } from "./stage";
import { createStartStore } from "./store";
// Every screen's style, in this order: the last has the final word.
import "./link.css";
import "./work.css";
import "./start.css";

const LINE_FOR = 4_000;
/** A browser that won't hold a file is asked again after this long before it is believed: leaving the page cuts short what it was asked. */
const willHold = async () => (await holdsFiles()) || (await new Promise((r) => setTimeout(r, 2_000)), holdsFiles());
/** The id of the style that hides the start while a browser's copy waits to be read (WAIT, app/(start)/build/page.tsx). */
const WAIT_STYLE = "start-waits";

/** With whoever sent them, who is on the way to being saved with their account (decision 0062). */
const stepUrl = (step: string) => carry(`${location.pathname}?step=${step}`, senderIn(location.search));
/**
 * Another step in the same place in the history. Next keeps a note of its own there, which has to stay. Once Next listens
 * to the history (its replaceState is then history's own) it has to hear of the new address too, or its next server
 * action puts the old one back. It takes a state with its note in it for one of its own and doesn't listen, so the note
 * is left out for it to add again.
 */
const rename = (step: string) => {
  const { __NA: note, ...ours } = (history.state ?? {}) as Record<string, unknown>;
  history.replaceState(Object.hasOwn(history, "replaceState") || note === undefined ? ours : { ...ours, __NA: note }, "", stepUrl(step));
};
/** The step this entry of the browser's history was reached from, when it was one of ours. */
const cameFrom = (): string | null => (history.state as { startFrom?: string } | null)?.startFrom ?? null;

/**
 * The start at /build (decision 0045): questions on a sheet of glass, and the person's page behind it, made of their
 * answers. The state is lib/start/state.ts; this file wires it to the browser: its history, its copy of the answers
 * (lib/start/keep.ts), its other tabs and its keyboard. Each screen is a component of its own and gets ScreenProps.
 *
 * `waits`: the server already knows the first screen isn't the name, so nothing shows until the browser has decided.
 */
export function Start({ known, waits = false }: { known: StartKnown; waits?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const live = useRef<HTMLDivElement>(null);
  const page = useRef<PageHandle>(null);
  const toast = useRef<Toast | null>(null);
  /** Said before the toasts were here. */
  const unsaid = useRef<string[]>([]);

  // Made once. Everything in it reads the newest state, so it never goes out of date.
  const [{ stage, sees, open, write, cleared, countAgain }] = useState(() => {
    const store = createStartStore(known);
    const keep = openKeep(cleanStart, known.account?.id ?? null);
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    /** Whether a change may be seen to move: not before the first screen has been drawn, nor as a keyboard comes and goes. `name`: it opened on the first question. */
    const sees = { up: false, held: false, name: false };
    let arrived = new URLSearchParams();
    let saving = 0;
    let [said, gone] = [0, 0];
    let dropped = false;
    /** The step they had got to when this page was loaded. */
    let was: string | undefined;

    /** A copy of the answers, unless there is nothing in them to keep. `leaving`: the page is going, or may be. */
    const write = (leaving = false) => {
      clearTimeout(saving);
      saving = 0;
      const s = store.get();
      const { ready, holds } = store.shown().look;
      // Nothing is put in anybody's name until they have said the answers are theirs. Nor is a copy made for somebody on
      // the way to the exhbt they have: it would say nothing, and the next visit would open on a question. A build that
      // has ended is written, or the next visit would carry it on and save the same answers again.
      const nothingBuilt = screenOf(s) === "leave" && !s.build.begun;
      if (!ready || s.whose || s.aside === "moved" || nothingBuilt || (!hasSaid(s) && s.step === questionsFor(s)[0])) return;
      // Answers without their file would open in another tab as if they were whole. So it is all of it or none. Nothing is
      // taken out on the way out, though: the page then says which file is missing, and the answers are still theirs.
      if (!holds && !dropped && !leaving) {
        keep.clear();
        dropped = true;
      }
      if (dropped) return;
      const did = keep.write(s);
      if (did === "failed") store.look({ holds: false });
      if (did === "moved") store.dispatch({ do: "aside", aside: "moved" });
      if (did === "cleared") again();
    };
    const again = () => {
      const s = store.get();
      // Reading begins again: a tab that was told its copy had gone writes nothing until it does.
      store.replace(openStart({ saved: keep.read(), who: s.who, mine: keep.ours(), buildId: crypto.randomUUID(), now: new Date(), sameVisit: true, inApp: false }));
      show(s, true);
    };
    /** The copy went in another tab. Signed in by now, they finished there, so this tab says that still; otherwise it begins again. */
    const cleared = async () => {
      const left = store.get().aside === "moved";
      again();
      if (left && (await fetch("/api/build/state", { cache: "no-store" }).catch(() => null))?.ok) store.dispatch({ do: "aside", aside: "moved" });
    };
    store.subscribe(() => {
      if (store.shown().look.ready) saving ||= window.setTimeout(write, 200);
    });
    /** The address says which step it is, so the browser's Back and a refresh both work. */
    const show = (was: StartState, instead: boolean) => {
      const to = stepParam(store.get().step);
      if (new URLSearchParams(location.search).get("step") === to) return;
      if (instead) rename(to);
      else history.pushState({ startFrom: stepParam(was.step) }, "", stepUrl(to));
    };
    const say = (line: string) => {
      clearTimeout(said);
      clearTimeout(gone);
      if (live.current) live.current.textContent = "";
      said = window.setTimeout(() => {
        if (live.current) live.current.textContent = line;
        gone = window.setTimeout(() => live.current && (live.current.textContent = ""), LINE_FOR);
      }, 150);
    };

    const stage: Stage = {
      known,
      get arrived() {
        return arrived;
      },
      store,
      keep,
      get: store.get,
      dispatch(a: StartAction, from) {
        const was = store.get();
        if (from) page.current?.from(from);
        const now = store.dispatch(a);
        // A screen over another gets a place of its own in the history, so the browser's Back closes it.
        if ((now.aside === "pause" || now.aside === "clear") && now.aside !== was.aside) history.pushState({ startFrom: stepParam(was.step), startAside: true }, "", location.href);
        else if (now.step !== was.step) show(was, isBuilt(now.step) || isBuilt(was.step));
        return now;
      },
      look: store.look,
      next(line) {
        const now = store.get();
        const no = whyNot(now, new Date());
        if (no) {
          stage.problem(no.field, no.say);
          return false;
        }
        const to = stage.dispatch({ do: "next", now: new Date() });
        if (line && to.step !== now.step) say(line);
        return to.step !== now.step;
      },
      problem(field, line) {
        store.look({ problem: { field, say: line } });
        // A choice of a chip or a typed job has no one field to go to, and on a phone it would bring the keyboard up.
        if (field !== "job") document.querySelector<HTMLElement>(`[data-field="${field}"] input`)?.focus({ preventScroll: true });
      },
      back() {
        const s = store.get();
        if (s.aside) {
          if ((history.state as { startAside?: boolean } | null)?.startAside) history.back();
          else store.dispatch({ do: "aside", aside: null });
          return;
        }
        const to = backFrom(s);
        if (!to) return;
        // The entry before this one is only ours when we came from there. After a link or a new visit it is another page.
        // The email screen is the account's own step, with a place in the history to itself (./Account.tsx).
        if ((to !== s.step || s.sent) && cameFrom() === stepParam(to)) return history.back();
        store.dispatch({ do: "back" });
        show(s, true);
      },
      say,
      toast: (line) => (toast.current ? toast.current(line) : void unsaid.current.push(line)),
      later: store.later,
      flush: store.flush,
      burst: (from) => page.current?.from(from),
      gather(to, done) {
        const field = page.current?.field();
        const sheet = root.current?.querySelector<HTMLElement>(".start-sheet");
        if (!field) return done(0);
        // Solid while they fly, or the blur is made again for every frame.
        const was = sheet?.dataset.glass;
        if (sheet) sheet.dataset.glass = "solid";
        field.gather(to, (seen) => {
          if (sheet?.dataset.glass === "solid") {
            if (was) sheet.dataset.glass = was;
            else delete sheet.dataset.glass;
          }
          done(seen);
        });
      },
      ready: () => void page.current?.field()?.ready(),
      still: calm,
      typing: () => root.current?.hasAttribute("data-typing") ?? false,
      pause: () => void stage.dispatch({ do: "aside", aside: "pause" }),
      clear() {
        keep.clear();
        void clearGraph();
        again();
        say("Your answers and files are cleared.");
      },
      takeOver() {
        const s = store.get();
        const saved = keep.takeOver();
        // The other tab has finished with the answers. The page is asked for afresh, and somebody with a project goes to it.
        if (!saved) return void stage.restart(false);
        store.replace(openStart({ saved, who: s.who, mine: keep.ours(), buildId: crypto.randomUUID(), now: new Date(), sameVisit: true, inApp: false }));
        show(s, true);
      },
      leave(href, kept = true) {
        if (kept) write(true);
        else keep.clear();
        store.look({ ready: false });
        countLeaving(href);
        location.assign(href);
      },
      async restart(leaving) {
        store.look({ ready: false });
        // The tab that logs out clears the browser first and tells the server after, so the server is asked until it knows.
        for (let i = 0; leaving && i < 15; i++) {
          await new Promise((r) => setTimeout(r, 400));
          const said = await fetch("/api/build/state", { cache: "no-store" }).catch(() => null);
          if (said?.status === 401 || (said?.ok && ((await said.json().catch(() => null)) as { id?: string } | null)?.id !== known.account?.id)) break;
        }
        location.replace(carry(location.pathname, senderIn(location.search)));
      },
    };

    /** The first state: the browser's copy, and what the address asks for. */
    const open = () => {
      arrived = new URLSearchParams(location.search);
      // Typed before this script had loaded: the letters are in the field and nowhere else.
      const early = document.querySelector<HTMLInputElement>("#start-name")?.value ?? "";
      const given = readGiven(location.hash, PROFILE_LIMITS.nameChars);
      const now = new Date();
      const saved = keep.read();
      // Theirs for certain: their account is on the copy, or they came by the link it asked for.
      const mine = keep.ours() || (!!saved && arrived.get("for") === saved.build.id);
      let s = openStart({ saved, who: store.get().who, mine, buildId: crypto.randomUUID(), now, param: arrived.get("step"), sameVisit: seenThisVisit(), inApp: !!inAppBrowser(navigator.userAgent), roadmapJob: known.roadmapJob ?? undefined });
      store.replace(s);
      // The browser's copy knows better than the address, where the account and the build are one step.
      was = saved?.step ?? arrived.get("step") ?? s.step;
      if (early.trim() && !s.name && s.step === "name") s = store.dispatch({ do: "name", name: early }, false);
      // Typed on Home or the ads page, so it isn't asked again. What they had here already, or have on their account, stays.
      else if (given && !s.name && s.step === "name") {
        s = store.dispatch({ do: "name", name: given.name }, false);
        if (given.link && !s.who.link) s = store.dispatch({ do: "link", link: given.link, typed: true }, false);
        s = store.dispatch({ do: "next", now }, false);
      }
      const to = stepParam(s.step);
      if (arrived.get("step") !== to || arrived.size > 1 || given) rename(to);
      sees.name = screenOf(s) === "name";
      if (!sees.name) void loadRest();
      countAccount(store, saved, s.aside === "elsewhere");
      store.look({ ready: true });
      setTimeout(() => {
        void loadRest();
        void willHold().then((yes) => yes || store.look({ holds: false }));
      }, 1_000);
    };
    /** Counts the start itself when it was loaded again, which only it can: the page before is the step that was up. Otherwise it is counted already. */
    const countAgain = () => {
      if (was) countPage(location.pathname, `${location.pathname}/${was}`);
      was = undefined;
    };
    return { stage, sees, open, write, cleared, countAgain };
  });

  const { s, look } = useSyncExternalStore(stage.store.subscribe, stage.store.shown, stage.store.shown);
  const rest = useRest();
  const asked = screenOf(s);
  // Until the rest is here the first question stays up, its button waiting; a browser that opens on another screen shows nothing yet.
  const screen = rest ? asked : "name";
  const ready = look.ready && (!!rest || sees.name);
  const built = isBuilt(s.step);
  /** A screen over the question they were on. */
  const over = !!s.aside || s.whose;
  const [moves] = useState(() => () => sees.up && !sees.held && !stage.still());

  // ---- arriving ----

  useLayoutEffect(() => {
    if (stage.store.shown().look.ready) return;
    open();
    document.getElementById(WAIT_STYLE)?.remove();
  }, [open, stage]);
  // Said again once Next can hear it: the address was put right before anything had been drawn.
  useEffect(() => {
    const id = setTimeout(() => stage.store.shown().look.ready && screenOf(stage.get()) !== "leave" && rename(stepParam(stage.get().step)), 0);
    return () => clearTimeout(id);
  }, [stage]);
  useEffect(() => {
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(() => (sees.up = true))));
    return () => cancelAnimationFrame(id);
  }, [sees]);

  // There is nothing for them here: they have a project already, and nothing half done. A whole page load, because Next
  // drops a move of its own when the address is put right during it.
  useEffect(() => {
    if (ready && screen === "leave") location.replace("/portfolio");
  }, [screen, ready]);

  // ---- the browser ----

  useEffect(() => {
    const pop = () => {
      stage.store.dispatch({ do: "aside", aside: null });
      const s = stage.store.dispatch({ do: "go", step: new URLSearchParams(location.search).get("step") ?? questionsFor(stage.get())[0]!, now: new Date() });
      const to = stepParam(s.step);
      if (new URLSearchParams(location.search).get("step") !== to) rename(to);
    };
    const gone = () => write(true);
    const hidden = () => document.visibilityState === "hidden" && gone();
    const stop = stage.keep.watch({ moved: () => stage.store.dispatch({ do: "aside", aside: "moved" }), cleared: () => void cleared(), out: () => void stage.restart(true) });
    let told = false;
    const offline = () => {
      if (told) return;
      told = true;
      stage.toast(stage.store.shown().look.holds ? "You’re offline. Carry on, your answers are kept in this browser." : "You’re offline. Carry on, and keep this tab open.");
    };
    if (!navigator.onLine) offline();
    addEventListener("popstate", pop);
    // Come back to with the browser's Back after leaving: the page is as it was left, which was finished with.
    const back = (e: PageTransitionEvent) => e.persisted && !stage.store.shown().look.ready && location.reload();
    addEventListener("pageshow", back);
    addEventListener("pagehide", gone);
    addEventListener("offline", offline);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      stop();
      removeEventListener("popstate", pop);
      removeEventListener("pageshow", back);
      removeEventListener("pagehide", gone);
      removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [stage, write, cleared]);

  // ---- a phone's keyboard, and the window ----

  useEffect(() => {
    const el = root.current!;
    const view = window.visualViewport;
    const height = () => view?.height ?? innerHeight;
    let late = 0;
    let free = 0;
    const measure = () => {
      const up = view ? Math.max(0, innerHeight - view.height - view.offsetTop) : 0;
      el.style.setProperty("--kb", `${up > 60 ? up : 0}px`);
      el.style.setProperty("--vh", `${height()}px`);
    };
    /** With the keyboard up there is room for the field, its suggestions and the button, and nothing else. */
    const typing = () => {
      const was = el.hasAttribute("data-typing");
      const on = innerWidth < 700 && height() < 560 && !!document.activeElement?.matches(".start-mid input:not([type=radio])");
      if (was !== on) {
        sees.held = true;
        cancelAnimationFrame(free);
        free = requestAnimationFrame(() => (free = requestAnimationFrame(() => (sees.held = false))));
      }
      el.toggleAttribute("data-typing", on);
      el.toggleAttribute("data-tiny", on && height() < 420);
      return was !== on;
    };
    const keyboard = () => {
      measure();
      typing();
      page.current?.land(true);
    };
    const left = () => setTimeout(() => typing() && page.current?.land(true), 0);
    const resized = () => {
      clearTimeout(late);
      late = window.setTimeout(() => {
        measure();
        typing();
        page.current?.resized();
      }, 60);
    };
    measure();
    el.addEventListener("focusin", typing);
    el.addEventListener("focusout", left);
    view?.addEventListener("resize", keyboard);
    view?.addEventListener("scroll", measure);
    addEventListener("resize", resized);
    return () => {
      clearTimeout(late);
      cancelAnimationFrame(free);
      el.removeEventListener("focusin", typing);
      el.removeEventListener("focusout", left);
      view?.removeEventListener("resize", keyboard);
      view?.removeEventListener("scroll", measure);
      removeEventListener("resize", resized);
    };
  }, [sees]);

  // ---- a screen comes up ----

  const drawn = useRef<Screen | null>(null);
  useLayoutEffect(() => {
    if (!ready || drawn.current === screen) return;
    const first = drawn.current === null;
    drawn.current = screen;
    const el = root.current!;
    page.current?.sized(el.querySelector<HTMLElement>(".start-sheet")!);
    page.current?.land(first);
    const field = el.querySelector<HTMLInputElement>(".start-mid input:not([type=radio])");
    // Where the first thing to do is type, the field has the focus. On the link it would bring a phone's keyboard up over the names to choose from.
    const type = field && (screen === "name" || (screen === "link" && matchMedia("(pointer: fine)").matches));
    const to = type ? field : screen === "clear" ? el.querySelector<HTMLElement>(".start-go") : el.querySelector<HTMLElement>("#start-q");
    if (!first || type || screen === "welcome") to?.focus({ preventScroll: true });
  }, [screen, ready]);

  // A step is counted as a page of its own once its screen is up, by its name alone (decision 0061). A screen over it isn't one.
  useEffect(() => {
    if (!ready || (screen !== s.step && screen !== "sent")) return;
    countAgain();
    countPage(`${location.pathname}/${s.step}`);
  }, [ready, screen, s.step, countAgain]);

  // ---- a press ----

  useEffect(() => {
    const el = root.current!;
    // The light under the mouse on a chip (ButtonLight does the buttons), and a press that shows even when it is very quick.
    const light = (e: PointerEvent) => {
      const chip = e.pointerType === "mouse" && (e.target as Element).closest<HTMLElement>(".start-chip, .start-pill");
      if (!chip) return;
      const r = chip.getBoundingClientRect();
      chip.style.setProperty("--light-x", `${e.clientX - r.left}px`);
      chip.style.setProperty("--light-y", `${e.clientY - r.top}px`);
    };
    const press = (e: PointerEvent) => {
      const at = (e.target as Element).closest<HTMLElement>(".start-chip, .start-pill, .start-option, .start-link");
      if (!at) return;
      at.dataset.down = "";
      setTimeout(() => delete at.dataset.down, 110);
    };
    // The main button leaves the keyboard where it is, so it can't move out from under the thumb.
    const hold = (e: MouseEvent) => {
      if ((e.target as Element).closest(".start-go") && (el.hasAttribute("data-typing") || innerWidth >= 1024)) e.preventDefault();
    };
    el.addEventListener("pointermove", light, { passive: true });
    el.addEventListener("pointerdown", press, { passive: true });
    el.addEventListener("mousedown", hold);
    return () => {
      el.removeEventListener("pointermove", light);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("mousedown", hold);
    };
  }, []);

  /** While nothing is being built the last question stays up, its button waiting, and "leave" draws nothing new. */
  const [lastAsked, setLastAsked] = useState<Question>("link");
  if ((screen === "link" || screen === "work") && lastAsked !== screen) setLastAsked(screen);
  const at = screen === "saving" ? lastAsked : screen === "leave" ? "done" : screen;
  const At = at === "name" || !rest ? Name : rest.SCREENS[at];
  const onSize = useMemo(() => (sheet: HTMLElement) => page.current?.sized(sheet), []);
  return (
    <main ref={root} id="main" tabIndex={-1} className="start" data-start={known.account ? "signed-in" : "signed-out"} data-hidden={(waits || look.ready ? !ready : false) || (ready && screen === "leave") ? "" : undefined} data-ready={ready ? "" : undefined}>
      <Sheet s={s} stage={stage} top={!over && !built} back={!over && backFrom(s) !== null} moves={moves} onSize={onSize}>
        <At key={at} screen={asked} s={s} look={look} stage={stage} />
      </Sheet>
      <StartPage stage={stage} handle={page} moves={moves} />
      <div ref={live} aria-live="polite" className="sr-only" />
      {rest && <rest.Toasts hold={toast} unsaid={unsaid} />}
    </main>
  );
}
