import { expect, test, type Page } from "./editor-test";
import type { ExhbtDoc } from "../lib/exhbt/blocks";
import { openBankingDoc } from "../lib/exhbt/sample";
import { atRest, freshName, jump, openDoc, openNew, sampleDoc, waitSaved } from "./page-editor";

/*
 * A probe, not a test, for the throwaway branch phase-2-s2-webkit-probe. In CI's WebKit three of Stage 2's sheet tests
 * failed on a first try and passed on the retry: e2e/editor-sheets.spec.ts:386 and :434, and e2e/editor-inplace.spec.ts:1082,
 * each reading a sheet mid-slide or 1px off its edge just after atRest (e2e/page-editor.ts) returned. Three explanations:
 *  H  atRest returns early: its predicate is true while the sheet still moves (the slide pending, paused, idle or not listed);
 *  S  a second slide: a new transition starts after atRest returned (the dialog closed and opened again, or restyled);
 *  P  the product: in this WebKit the sheet does not reliably come to rest (transform none, its right side on the edge).
 *
 * Each scenario walks a failing test's path up to its read, with the same calls and waits, and records the page meanwhile:
 *  a  a plain open of the card sheet (editor-sheets :386): firstFrame, atRest, the read;
 *  b  the held jump (editor-sheets :434): holdSlide, a jump to the summary, letGo, atRest, the read;
 *  c  from the open publish sheet, a jump to the card or the work sheet (editor-inplace :1082), each of its three paths.
 * Each runs twice: `frames` reads the page on every animation frame; `passive` reads nothing per frame (only what atRest's
 * own calls return, attribute changes and transition events), in case the frame-by-frame reading hides what it looks for.
 *
 * What it records, from just before the sheet opens until 1.2 s after (b: after letGo too), and past atRest's reads:
 *  - frames (frames mode), one per animation frame: `i`, `t` (the frame's time) and `n` (when it was read), ms since the
 *    probe started; `pred`, atRest's predicate on that frame, computed first, as atRest computes it; `cw`, the window's
 *    clientWidth; `sx`, scrollX; `f`, what has the focus; `d`, each open sheet and the target: `n` name, `el` the dialog
 *    element's number (a new number is a new element), `open`, `tf` its computed transform, `r` its right side (unrounded),
 *    `o` r - cw (unrounded), `rt` Math.round(r) - cw as the tests compute it, `sl` its scrollLeft, `an` its own
 *    getAnimations() by number; `a`, every animation in document.getAnimations() or a sheet's getAnimations(): [number,
 *    playState, pending, currentTime, startTime, "d" listed by the document only, "s" by a sheet only, "ds" both]. What
 *    each number is (CSSTransition T, CSSAnimation A, other W; its property or name; what it runs on; its endTime) is in
 *    the summary's animIds.
 *  - polls: every call to document.getAnimations() other than the probe's own, which is atRest's predicate (nothing else
 *    in the page calls it): when, after which frame, the predicate's value, each animation's state, and, when the value is
 *    true (a calm call; atRest returns on the second of two in a row), the target's transform and right side at that
 *    instant. Since run 50923908343 atRest checks only at the start of a frame (that run found its first check, made at
 *    once between frames, true while WebKit still drew the sheet part of the way out).
 *  - events: the sheets' open, class and style attributes as they change (a MutationObserver, so a close and an open
 *    inside one frame still shows), and every transitionrun, transitionstart, transitionend and transitioncancel.
 *  - read and later: the page as the real test reads it just after atRest returned, and again 300 ms later.
 *
 * It prints one line per scenario run, "[probe] {...}" (c: one per path), and the record itself, one "[probe-frame] {...}"
 * per line, only when something is odd, at most about 150 lines a test (PROBE_FRAMES=all prints it always, =none never).
 * It asserts nothing: a test fails only when the page cannot be set up (openNew, openDoc, a save).
 *
 * The "[probe]" line. Times (t) are ms from the phase's start: the target sheet's open (a, c) or letGo (b); off is
 * right - clientWidth unrounded, rt is Math.round(right) - clientWidth as the tests compute it. scenario, mode, focus
 * (E2E_FOCUS or "none"), rep (repeatEachIndex), nth (the worker's how-manyth probe test), engine; frames recorded,
 * frameMs (median gap) and gapMaxMs; animIds, every animation seen; firstTrue, the first frame in the phase where the
 * predicate was true (passive: the call atRest returned on), with the sheet's transform and right side then;
 * trueWhileMoving (and trueMovingFrames); secondSlide, a second transition on the sheet (slides: [number, first frame,
 * last frame listed, its state then, still listed at the end]; runs: its transitionrun events); newAfterReturn, animations
 * first seen after atRest's returning call; openToggled and els (dialog elements seen under its name); restFrame, the
 * frame after the last one on which its transform was not none; flips, rest-to-moving changes after that; end; atRest:
 * ok, ms, polls, firstPoll (its immediate check), ret (the call it returned on: frame, ms after that frame was read,
 * transform, right, the animations it saw), read (just after, as the real test reads) and later (300 ms on); events,
 * the sheet's open and transition events; first (a: firstFrame's reading), held (b: whileHeld's), path (c); notes, the
 * waits that missed; odd, why the record was printed.
 * How each explanation would show: H, ret or firstTrue with tf not "none" (trueWhileMoving), or ret's animations empty,
 * paused, idle or "running" with pending, while the slide's transitionend comes after ret (newAfterReturn naming the one
 * slide is H too: a slide atRest's list left out is first seen on that call or on the read); S, secondSlide, a second
 * slide in newAfterReturn or a second transitionrun after ret, openToggled or els > 1, flips > 0; P, every call on time
 * but end or later not at rest (tf not none, or off not 0) after the slide's transitionend.
 */

type Mode = "frames" | "passive";
/** An animation on one reading: its number, playState, pending, currentTime and startTime, and where it was listed. */
type AnimState = [id: number, playState: string, pending: boolean, currentTime: number | null, startTime: number | null, src?: string];
type AnimInfo = { k: string; p: string; on: string; end: number | string | null; n: number };
type SheetRow = { n: string; el: number; open: boolean; tf: string; r: number; o: number; rt: number; sl: number; an: number[] };
type Frame = { i: number; t: number; n: number; pred: boolean; cw: number; sx: number; f: string; d: SheetRow[]; a: AnimState[] };
type Poll = { k: number; i: number; n: number; pred: boolean; a: AnimState[]; at?: SheetRow; cw?: number };
type Ev = { e: string; on: string; el?: number; p?: string; et?: number; v?: string | null; i: number; n: number };
type Snap = { i: number; n: number; pred: boolean; cw: number; sx: number; f: string; d: SheetRow[]; doc: AnimState[]; focusIn: boolean; inside: boolean | null };
type Rec = { mode: Mode; target: string; frames: Frame[]; polls: Poll[]; events: Ev[]; marks: Record<string, { i: number; n: number }>; anims: Record<number, AnimInfo>; openN: number | null; endSnap?: Snap };
type PageProbe = Rec & { stopped: boolean; stop(): void; mark(name: string): void; poll(list: Animation[]): void; snap(field?: string): Snap; finish(minMs: number): Promise<Rec> };
type Probed = Window & { __probe?: PageProbe };

/**
 * The recorder, in the page (sent as text: it uses nothing from this file). It replaces any probe already there, wraps
 * Document.prototype.getAnimations once per page to log atRest's calls, and in frames mode reads every animation frame.
 */
function probeInPage({ target, mode }: { target: string; mode: Mode }) {
  type W = Window & { __probe?: PageProbe; __probeAnimIds?: Map<Animation, number>; __probeElIds?: Map<Element, number>; __probeGet?: () => Animation[] };
  const w = window as W;
  w.__probe?.stop();
  // Strong maps: a number never changes while the page lives (a WeakMap could let a wrapper go and come back as a new one).
  const animIds = (w.__probeAnimIds ??= new Map<Animation, number>());
  const elIds = (w.__probeElIds ??= new Map<Element, number>());
  if (!w.__probeGet) {
    const original = Document.prototype.getAnimations;
    w.__probeGet = original;
    Document.prototype.getAnimations = function (this: Document) {
      const list = original.call(this);
      try {
        const p = w.__probe;
        if (p && !p.stopped) p.poll(list);
      } catch {
        // The probe never gets in the way of what it watches.
      }
      return list;
    };
  }
  const get = w.__probeGet;
  const t0 = performance.now();
  const ms = (v: number) => Math.round(v * 10) / 10;
  const now = () => ms(performance.now() - t0);
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? ms(v) : null);
  const elId = (el: Element) => {
    let v = elIds.get(el);
    if (v === undefined) elIds.set(el, (v = elIds.size + 1));
    return v;
  };
  const desc = (el: EventTarget | Element | null | undefined, pseudo?: string | null) => {
    if (!(el instanceof Element)) return "-";
    const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
    const name = el.matches("dialog[data-sheet]") ? `sheet:${el.getAttribute("data-sheet")}` : `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls}`;
    return name + (pseudo ?? "");
  };
  const kind = (a: Animation) => (typeof CSSTransition === "function" && a instanceof CSSTransition ? "T" : typeof CSSAnimation === "function" && a instanceof CSSAnimation ? "A" : "W");
  const p: PageProbe = {
    mode,
    target,
    frames: [],
    polls: [],
    events: [],
    marks: {},
    anims: {},
    openN: null,
    stopped: false,
    stop() {},
    mark() {},
    poll() {},
    snap: () => ({ i: -1, n: 0, pred: true, cw: 0, sx: 0, f: "", d: [], doc: [], focusIn: false, inside: null }),
    finish: async () => p,
  };
  const fi = () => p.frames.length - 1;
  const reg = (a: Animation) => {
    let id = animIds.get(a);
    if (id === undefined) animIds.set(a, (id = animIds.size + 1));
    if (!p.anims[id]) {
      const e = a.effect as KeyframeEffect | null;
      const k = kind(a);
      const end = e?.getComputedTiming().endTime;
      p.anims[id] = { k, p: k === "T" ? (a as CSSTransition).transitionProperty : k === "A" ? (a as CSSAnimation).animationName : a.id, on: desc(e?.target, e?.pseudoElement), end: end === Infinity ? "inf" : num(end), n: now() };
    }
    return id;
  };
  const state = (a: Animation, src?: string): AnimState => (src ? [reg(a), a.playState, a.pending, num(a.currentTime), num(a.startTime), src] : [reg(a), a.playState, a.pending, num(a.currentTime), num(a.startTime)]);
  // atRest's predicate, exactly as e2e/page-editor.ts writes it (it returns on the second of two calm frames in a row).
  const pred = (list: Animation[]) => list.every((a) => !a.pending && (a.playState !== "running" || a.effect?.getComputedTiming().endTime === Infinity));
  const row = (d: HTMLDialogElement, an: number[]): SheetRow => {
    const b = d.getBoundingClientRect();
    const cw = document.documentElement.clientWidth;
    return { n: d.dataset.sheet ?? "?", el: elId(d), open: d.open, tf: getComputedStyle(d).transform, r: Math.round(b.right * 1000) / 1000, o: Math.round((b.right - cw) * 1000) / 1000, rt: Math.round(b.right) - cw, sl: d.scrollLeft, an };
  };
  const focus = () => {
    const a = document.activeElement;
    return !a || a === document.body ? "body" : a.id ? `#${a.id}` : a.tagName.toLowerCase();
  };
  const targetDialog = () => document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${target}"][open]`) ?? document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${target}"]`);
  /** One reading of the page: the predicate first, as atRest reads the page, then the sheets and their animations. */
  const look = () => {
    const list = get.call(document);
    const pr = pred(list);
    const states = new Map<number, AnimState>();
    for (const a of list) states.set(reg(a), state(a, "d"));
    const rows: SheetRow[] = [];
    for (const d of document.querySelectorAll<HTMLDialogElement>("dialog[data-sheet]")) {
      if (!d.open && d.dataset.sheet !== target) continue;
      const own = d.getAnimations();
      for (const a of own) {
        const s = states.get(reg(a));
        if (s) s[5] = "ds";
        else states.set(reg(a), state(a, "s"));
      }
      rows.push(row(d, own.map(reg)));
    }
    return { pred: pr, cw: document.documentElement.clientWidth, sx: window.scrollX, f: focus(), d: rows, a: [...states.values()] };
  };

  const mo = new MutationObserver((records) => {
    for (const m of records) {
      const el = m.target;
      if (!(el instanceof HTMLDialogElement) || !el.hasAttribute("data-sheet") || !m.attributeName) continue;
      const opened = m.attributeName === "open" && m.oldValue === null;
      const e = m.attributeName === "open" ? (opened ? "open+" : "open-") : m.attributeName;
      if (p.events.length < 800) p.events.push({ e, on: desc(el), el: elId(el), v: m.attributeName === "open" ? undefined : (el.getAttribute(m.attributeName) ?? "").slice(0, 120), i: fi(), n: now() });
      if (opened && el.dataset.sheet === target && p.openN === null) p.openN = now();
    }
  });
  mo.observe(document.body, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["open", "class", "style"] });
  const onTransition = (ev: Event) => {
    const t = ev as TransitionEvent;
    if (p.events.length < 800) p.events.push({ e: t.type, on: desc(t.target, t.pseudoElement), p: t.propertyName, et: Math.round(t.elapsedTime * 1000) / 1000, i: fi(), n: now() });
  };
  const types = ["transitionrun", "transitionstart", "transitionend", "transitioncancel"];
  for (const type of types) document.addEventListener(type, onTransition, true);

  p.stop = () => {
    if (p.stopped) return;
    p.stopped = true;
    mo.disconnect();
    for (const type of types) document.removeEventListener(type, onTransition, true);
  };
  p.mark = (name) => void (p.marks[name] = { i: fi(), n: now() });
  p.poll = (list) => {
    if (p.polls.length >= 1500) return;
    const pr = pred(list);
    const entry: Poll = { k: p.polls.length, i: fi(), n: now(), pred: pr, a: list.map((a) => state(a)) };
    // Read the sheet only on the call atRest returns on, so the polls before it read nothing that atRest does not.
    const d = pr ? targetDialog() : null;
    if (d) {
      entry.at = row(d, d.getAnimations().map(reg));
      entry.cw = document.documentElement.clientWidth;
    }
    p.polls.push(entry);
  };
  p.snap = (field) => {
    const v = look();
    const d = targetDialog();
    const a = document.activeElement;
    let inside: boolean | null = null;
    const el = field ? document.getElementById(field) : null;
    if (d && el) {
      const b = d.getBoundingClientRect();
      const fb = el.getBoundingClientRect();
      inside = fb.left >= b.left && fb.right <= b.right;
    }
    return { i: fi(), n: now(), pred: v.pred, cw: v.cw, sx: v.sx, f: v.f, d: v.d, doc: v.a, focusIn: Boolean(d && a && d.contains(a)), inside };
  };
  p.finish = async (minMs) => {
    const opened = p.frames.find((f) => f.d.some((s) => s.n === target && s.open))?.n ?? p.openN;
    const from = Math.max(opened ?? -1, p.marks.letGo?.n ?? -1);
    const due = Math.max(from >= 0 ? from + minMs : 0, now() + 50);
    await new Promise((done) => setTimeout(done, Math.max(0, due - now())));
    await new Promise((done) => requestAnimationFrame(() => done(null)));
    // One last reading, the passive mode's "end" (frames mode has its last frame).
    const endSnap = p.snap();
    p.stop();
    return { mode: p.mode, target: p.target, frames: p.frames, polls: p.polls, events: p.events, marks: p.marks, anims: p.anims, openN: p.openN, endSnap };
  };

  if (mode === "frames") {
    const tick = (ts: number) => {
      if (p.stopped) return;
      p.frames.push({ i: p.frames.length, t: ms(ts - t0), n: now(), ...look() });
      if (p.frames.length < 2400) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  w.__probe = p;
}

const install = (page: Page, target: string, mode: Mode) => page.evaluate(probeInPage, { target, mode });
const snap = (page: Page, field?: string) => page.evaluate((f) => (window as Probed).__probe?.snap(f) ?? null, field);
const finish = (page: Page) => page.evaluate(() => (window as Probed).__probe?.finish(1200) ?? null);

/* ------------------------------------------------------------------------------------------------
 * The real tests' helpers, copied (a spec cannot import a spec, and editing them would move the lines CI selects by)
 * ---------------------------------------------------------------------------------------------- */

const complete = (extra: Partial<ExhbtDoc> = {}): ExhbtDoc => ({ ...openBankingDoc, ...extra }) as ExhbtDoc;
async function setDoc(page: Page, id: string, doc: ExhbtDoc) {
  await page.evaluate((d) => window.__exhbtEditor!.patchDoc(() => d), doc as never);
  await waitSaved(page, id);
}

/**
 * e2e/editor-sheets.spec.ts's asItOpens: opens a sheet as its button does and reads it the moment its `open` is set,
 * before its first frame. Also what styled the sheet then (position, transition-duration, whether any stylesheet holds
 * a .xe-sheet rule, how many sheets): on a cold dev server the first sheet opened has come up unstyled.
 */
const asItOpens = (page: Page, name: string) =>
  page.evaluate(
    (n) =>
      new Promise<{ moving: string[]; right: number; edge: number; focusIn: boolean; pos: string; dur: string; rule: boolean | null; sheets: number }>((done) => {
        new MutationObserver((changes, watch) => {
          const d = changes.map((c) => c.target as HTMLDialogElement).find((t) => t.matches(`dialog[data-sheet="${n}"]`) && t.open);
          if (!d) return;
          watch.disconnect();
          const right = d.getBoundingClientRect().right;
          const moving = d.getAnimations().map((a) => (a as CSSTransition).transitionProperty);
          const cs = getComputedStyle(d);
          let rule: boolean | null = false;
          for (const s of document.styleSheets) {
            try {
              if ([...s.cssRules].some((r) => r.cssText.includes(".xe-sheet"))) {
                rule = true;
                break;
              }
            } catch {
              rule = null;
            }
          }
          done({ moving, right, edge: document.documentElement.clientWidth, focusIn: d.contains(document.activeElement), pos: cs.position, dur: cs.transitionDuration, rule, sheets: document.styleSheets.length });
        }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
        window.__exhbtUi!.open(n as "card");
      }),
    name,
  );

type Held = Window & { __landed: { id: string; out: boolean }[]; __letGo?: () => void };
/** e2e/editor-sheets.spec.ts's holdSlide: pauses the sheet's slide the moment its `open` is set, before its first frame. */
const holdSlide = (page: Page, name: string) =>
  page.evaluate((n) => {
    const w = window as unknown as Held;
    w.__landed = [];
    const open = () => document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${n}"][open]`);
    document.addEventListener("focusin", (e) => {
      const d = open();
      if (d?.contains(e.target as Node)) w.__landed.push({ id: (e.target as HTMLElement).id, out: d.getBoundingClientRect().right > document.documentElement.clientWidth + 1 });
    });
    new MutationObserver((changes, watch) => {
      const d = changes.map((c) => c.target as HTMLDialogElement).find((t) => t.matches(`dialog[data-sheet="${n}"]`) && t.open);
      if (!d) return;
      watch.disconnect();
      d.getBoundingClientRect();
      const slide = d.getAnimations();
      slide.forEach((a) => a.pause());
      w.__letGo = () => slide.forEach((a) => a.play());
    }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["open"] });
  }, name);
/** e2e/editor-sheets.spec.ts's whileHeld. */
const whileHeld = (page: Page, name: string) =>
  page.evaluate((n) => {
    const d = document.querySelector<HTMLDialogElement>(`dialog[data-sheet="${n}"][open]`)!;
    return {
      slide: d.getAnimations().map((a) => a.playState),
      out: d.getBoundingClientRect().right > document.documentElement.clientWidth + 1,
      sideways: [window.scrollX, d.scrollLeft],
      landed: (window as unknown as Held).__landed,
    };
  }, name);
/** e2e/editor-sheets.spec.ts's letGo, with the probe's mark in the same call. */
const letGo = (page: Page) =>
  page.evaluate(() => {
    (window as Probed).__probe?.mark("letGo");
    (window as unknown as Held).__letGo!();
  });

/* ------------------------------------------------------------------------------------------------
 * Reading the record
 * ---------------------------------------------------------------------------------------------- */

type Outcome = { ok: boolean; ms: number; err?: string };
type Run = { label: string; mode: Mode; rep: number; nth: number; engine: string; focus: string; target: string; phase: "open" | "letGo"; budget: { left: number }; reserve: number };

const FRAMES = process.env.PROBE_FRAMES ?? "odd";
const first = (e: unknown) => String(e instanceof Error ? e.message : e).split("\n")[0]!.slice(0, 200);
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const off = (s: SheetRow | null | undefined, cw: number | undefined) => (s && cw !== undefined ? r3(s.r - cw) : null);
/** The target sheet in a list of rows: the open one of that name, else any of that name. */
const tgt = (rows: SheetRow[] | undefined, name: string) => rows?.find((s) => s.n === name && s.open) ?? rows?.find((s) => s.n === name) ?? null;
const moving = (s: SheetRow | null) => Boolean(s?.open && s.tf !== "none");
/** Waits as the real test waits, and notes a miss instead of failing. */
async function quietly(what: string, p: Promise<unknown>, notes: string[]) {
  try {
    await p;
  } catch (e) {
    notes.push(`${what}: ${first(e)}`);
  }
}
async function timedAtRest(page: Page): Promise<Outcome> {
  const t = Date.now();
  try {
    await atRest(page);
    return { ok: true, ms: Date.now() - t };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, err: first(e) };
  }
}

/** Prints the run's "[probe]" line, and its record when something is odd (or PROBE_FRAMES=all). */
function report(run: Run, rec: Rec | null, rest: Outcome | null, read: Snap | null, later: Snap | null, extra: Record<string, unknown>, notes: string[]) {
  const name = run.target;
  const frames = rec?.frames ?? [];
  const polls = rec?.polls ?? [];
  const events = rec?.events ?? [];
  const anims = rec?.anims ?? {};
  const openIdx = frames.findIndex((f) => f.d.some((s) => s.n === name && s.open));
  const letGoIdx = rec?.marks.letGo ? rec.marks.letGo.i + 1 : -1;
  const phaseIdx = run.phase === "letGo" ? letGoIdx : openIdx;
  // Times in the line are ms from the phase's start: the sheet's open (its open attribute), or letGo.
  const phaseN = run.phase === "letGo" ? (rec?.marks.letGo?.n ?? null) : (rec?.openN ?? frames[openIdx]?.n ?? null);
  const rel = (n: number) => (phaseN === null ? n : Math.round((n - phaseN) * 10) / 10);
  const inPhase = phaseIdx >= 0 ? frames.slice(phaseIdx) : [];
  const at = (s: SheetRow | null, cw: number | undefined) => (s ? { tf: s.tf, r: s.r, off: off(s, cw), rt: s.rt, open: s.open, el: s.el } : null);

  const firstTrueFrame = inPhase.find((f) => f.pred);
  const trueMoving = inPhase.filter((f) => f.pred && moving(tgt(f.d, name)));
  // The call atRest returned on: the second of two calm calls in a row, each at the start of a frame.
  const ret = polls.find((p, k) => p.pred && k > 0 && polls[k - 1]!.pred) ?? null;
  // A slide is a CSS transition on the target sheet; a second one (a new number) is a new slide.
  const slideIds = Object.entries(anims)
    .filter(([, a]) => a.k === "T" && a.on === `sheet:${name}`)
    .sort((x, y) => x[1].n - y[1].n)
    .map(([id]) => Number(id));
  const lastState = (id: number) => {
    for (const src of [later?.doc, read?.doc, ...[...frames].reverse().map((f) => f.a), ...[...polls].reverse().map((p) => p.a)]) {
      const s = src?.find((x) => x[0] === id);
      if (s) return s[1];
    }
    return "?";
  };
  // Each slide: [number, first frame, last frame it was listed on, its state then, whether it is still listed at the end].
  const slides = slideIds.map((id) => {
    const seen = frames.filter((f) => f.a.some((x) => x[0] === id)).map((f) => f.i);
    const atEnd = Boolean(later?.doc.some((x) => x[0] === id) || frames.at(-1)?.a.some((x) => x[0] === id));
    return [id, seen[0] ?? null, seen.at(-1) ?? null, lastState(id), atEnd];
  });
  const mine = events.filter((e) => e.on === `sheet:${name}`);
  const runs = mine.filter((e) => e.e === "transitionrun").length;
  const firstOpen = mine.findIndex((e) => e.e === "open+");
  const closes = firstOpen >= 0 ? mine.slice(firstOpen).filter((e) => e.e === "open-").length : 0;
  let frameCloses = 0;
  for (let k = Math.max(1, openIdx + 1); openIdx >= 0 && k < frames.length; k++) if (tgt(frames[k - 1]!.d, name)?.open && !tgt(frames[k]!.d, name)?.open) frameCloses++;
  const els = new Set([...frames.flatMap((f) => f.d.filter((s) => s.n === name).map((s) => s.el)), ...mine.flatMap((e) => (e.el ? [e.el] : [])), ...[read, later].flatMap((s) => s?.d.filter((x) => x.n === name).map((x) => x.el) ?? [])]);
  const newAfterReturn = ret ? Object.entries(anims).filter(([, a]) => a.n > ret.n).map(([id, a]) => `${id} ${a.k} ${a.p} ${a.on}`) : [];
  // A slide that began after atRest returned is a second one: a slide after the first, first seen after that call, or a
  // transitionrun on the sheet after it other than the first. Not the first slide: one that atRest's list left out (H) is
  // first seen on that call or on the read, though it began before it (firstFrame and whileHeld saw it).
  const newSlideAfterReturn = ret ? slideIds.slice(1).filter((id) => anims[id]!.n > ret.n) : [];
  const runsAfterReturn = ret ? mine.filter((e) => e.e === "transitionrun").slice(1).filter((e) => e.n > ret.n).length : 0;

  // "The transform became none": the frame after the last one on which it was not none.
  let lastMoving = -1;
  let flips = 0;
  inPhase.forEach((f, k) => {
    const m = moving(tgt(f.d, name));
    if (m) lastMoving = k;
    if (k > 0 && m && !moving(tgt(inPhase[k - 1]!.d, name))) flips++;
  });
  const restAt = inPhase.length ? (lastMoving < 0 ? inPhase[0] : inPhase[lastMoving + 1]) : undefined;
  const restRow = restAt ? tgt(restAt.d, name) : null;
  const endFrame = frames.at(-1);
  const endSnap = rec?.endSnap ?? later;
  const end = endFrame ? at(tgt(endFrame.d, name), endFrame.cw) : at(tgt(endSnap?.d, name), endSnap?.cw);
  const readAt = read ? at(tgt(read.d, name), read.cw) : null;
  const laterAt = later ? at(tgt(later.d, name), later.cw) : null;
  const gaps = frames.slice(1).map((f, k) => f.t - frames[k]!.t).sort((x, y) => x - y);

  const summary = {
    scenario: run.label,
    mode: run.mode,
    focus: run.focus,
    rep: run.rep,
    nth: run.nth,
    engine: run.engine,
    frames: frames.length,
    frameMs: gaps.length ? Math.round(gaps[Math.floor(gaps.length / 2)]! * 10) / 10 : null,
    gapMaxMs: gaps.length ? Math.round(gaps.at(-1)! * 10) / 10 : null,
    animIds: Object.entries(anims).map(([id, a]) => `${id} ${a.k} ${a.p || "-"} ${a.on} end=${a.end}`),
    phase: { from: run.phase, i: phaseIdx, n: phaseN, openFrame: openIdx },
    firstTrue: run.mode === "frames" ? (firstTrueFrame ? { i: firstTrueFrame.i, t: rel(firstTrueFrame.n), ...at(tgt(firstTrueFrame.d, name), firstTrueFrame.cw) } : null) : ret ? { poll: ret.k, t: rel(ret.n), ...at(ret.at ?? null, ret.cw) } : null,
    trueWhileMoving: run.mode === "frames" ? trueMoving.length > 0 : Boolean(ret?.at && ret.at.tf !== "none"),
    trueMovingFrames: trueMoving.map((f) => f.i).slice(0, 12),
    secondSlide: slideIds.length > 1 || runs > 1,
    slides,
    runs,
    newAfterReturn,
    openToggled: closes > 0 || frameCloses > 0,
    els: els.size,
    restFrame: restAt ? { i: restAt.i, t: rel(restAt.n), ...at(restRow, restAt.cw) } : null,
    flips,
    end,
    atRest: {
      ...(rest ?? { ok: false, ms: 0, err: "not reached" }),
      polls: polls.length,
      firstPoll: polls[0] ? { i: polls[0].i, t: rel(polls[0].n), pred: polls[0].pred } : null,
      ret: ret ? { k: ret.k, i: ret.i, t: rel(ret.n), dtFrame: ret.i >= 0 && frames[ret.i] ? Math.round((ret.n - frames[ret.i]!.n) * 10) / 10 : null, ...at(ret.at ?? null, ret.cw), a: ret.a } : null,
      read: read ? { i: read.i, t: rel(read.n), pred: read.pred, ...readAt, cw: read.cw, sx: read.sx, focusIn: read.focusIn, inside: read.inside, f: read.f, doc: read.doc } : null,
      later: later ? { i: later.i, t: rel(later.n), pred: later.pred, ...laterAt, doc: later.doc } : null,
    },
    events: mine.filter((e) => e.e !== "class" && e.e !== "style").map((e) => `${e.e}${e.p ? `(${e.p})` : ""}@${rel(e.n)}${e.i >= 0 ? `#${e.i}` : ""}`),
    restyles: mine.filter((e) => e.e === "class" || e.e === "style").length,
    ...extra,
    notes,
  };

  const odd: string[] = [];
  const away = (s: { tf: string; off: number | null } | null) => Boolean(s && (s.tf !== "none" || (s.off !== null && Math.abs(s.off) > 0.05)));
  if (!rest?.ok) odd.push("atRest did not return");
  if (away(readAt)) odd.push("not at rest when atRest returned");
  if (away(laterAt)) odd.push("not at rest 300 ms later");
  if (summary.trueWhileMoving) odd.push("predicate true while moving");
  if (summary.secondSlide) odd.push("a second slide");
  if (newSlideAfterReturn.length || runsAfterReturn) odd.push("a slide began after atRest returned");
  if (summary.openToggled || els.size > 1) odd.push("the sheet closed or was replaced");
  if (flips > 0) odd.push("it moved again after resting");
  if (away(end)) odd.push("not at rest at the end");
  if (restRow && restAt && away(at(restRow, restAt.cw))) odd.push("right not 0 at rest");
  if (notes.length) odd.push("a wait missed or the run stopped");
  // What the real tests check before the wait: as it opens, a slide on its way in (a); held out past the edge (b).
  const fr = extra.first as { moving?: string[]; right?: number; edge?: number } | null | undefined;
  if (fr && !(fr.moving?.length === 1 && fr.moving[0] === "transform" && (fr.right ?? 0) > (fr.edge ?? 0) + 1)) odd.push("not on its way in as it opened");
  const hd = extra.held as { slide?: string[]; out?: boolean } | null | undefined;
  if (hd && !(hd.out === true && hd.slide?.length === 1 && hd.slide[0] === "paused")) odd.push("not held out past the edge");
  run.budget.left -= 1;
  console.log(`[probe] ${JSON.stringify({ ...summary, odd })}`);
  if (FRAMES === "none" || (FRAMES !== "all" && !odd.length)) return;

  // The record, a line each: frames (runs of identical ones as one, with x: how many, to: the last), atRest's calls, the sheets' events and the marks.
  const tag = { s: run.label, m: run.mode, rep: run.rep };
  const lines: { n: number; i: number; frame: boolean; text: string }[] = [];
  let prevKey = "";
  let same: (Frame & { x?: number; to?: number }) | null = null;
  const flush = () => same && lines.push({ n: same.n, i: same.i, frame: true, text: JSON.stringify({ ...tag, ...same }) });
  for (const f of frames) {
    const key = JSON.stringify([f.pred, f.cw, f.sx, f.f, f.d, f.a]);
    if (same && key === prevKey) {
      same.x = (same.x ?? 1) + 1;
      same.to = f.i;
      continue;
    }
    flush();
    same = { ...f };
    prevKey = key;
  }
  flush();
  const line = (n: number, i: number, payload: Record<string, unknown>) => lines.push({ n, i, frame: false, text: JSON.stringify({ ...tag, ...payload }) });
  // atRest's calls, one a line; past 40 of them (a long wait), a run of calls alike but for the times as one, with x: how
  // many, toK: the last call's number and lastA: its animations.
  let prevPoll = "";
  let polled: (Poll & { x?: number; toK?: number; lastA?: AnimState[] }) | null = null;
  const flushPoll = () => polled && line(polled.n, polled.i, { poll: polled.k, i: polled.i, n: polled.n, pred: polled.pred, a: polled.a, ...(polled.at ? { at: polled.at, cw: polled.cw } : {}), ...(polled.x ? { x: polled.x, toK: polled.toK, lastA: polled.lastA } : {}) });
  for (const p of polls) {
    const key = JSON.stringify([p.pred, p.a.map((s) => s.slice(0, 3)), p.at ?? null]);
    if (polled && polls.length > 40 && key === prevPoll) {
      polled.x = (polled.x ?? 1) + 1;
      polled.toK = p.k;
      polled.lastA = p.a;
      continue;
    }
    flushPoll();
    polled = { ...p };
    prevPoll = key;
  }
  flushPoll();
  for (const e of events.filter((x) => x.on.startsWith("sheet:"))) line(e.n, e.i, { ev: e.e, on: e.on, ...(e.p ? { p: e.p, et: e.et } : {}), ...(e.v !== undefined ? { v: e.v } : {}), el: e.el, i: e.i, n: e.n });
  for (const [k, m] of Object.entries(rec?.marks ?? {})) line(m.n, m.i, { mark: k, i: m.i, n: m.n });
  for (const [k, s] of [["read", read], ["later", later], ["end", rec?.endSnap ?? null]] as const) if (s) line(s.n, s.i, { snap: k, ...s });
  lines.sort((x, y) => x.n - y.n);
  // At most about 150 lines a test, shared evenly with the paths still to come (c): frames from well before the phase go
  // first, then the middle.
  const allowed = Math.max(0, Math.floor((run.budget.left - run.reserve) / (run.reserve + 1)));
  let shown = lines;
  if (shown.length > allowed) shown = shown.filter((l) => !l.frame || l.i >= phaseIdx - 3);
  if (shown.length > allowed) {
    const tail = Math.min(20, Math.floor(allowed / 3));
    const head = Math.max(0, allowed - tail - 1);
    shown = [...shown.slice(0, head), { n: 0, i: 0, frame: false, text: JSON.stringify({ ...tag, cut: shown.length - head - tail }) }, ...shown.slice(shown.length - tail)];
  }
  shown = shown.slice(0, allowed);
  for (const l of shown) console.log(`[probe-frame] ${l.text}`);
  run.budget.left -= shown.length;
}

/* ------------------------------------------------------------------------------------------------
 * The scenarios
 * ---------------------------------------------------------------------------------------------- */

let nth = 0;
const MODES: Mode[] = ["frames", "passive"];

const start = async (page: Page, browserName: string, label: string, mode: Mode, target: string, phase: Run["phase"], reserve = 0): Promise<Run> => ({
  label,
  mode,
  rep: test.info().repeatEachIndex,
  nth: ++nth,
  engine: `${browserName} ${page.context().browser()?.version() ?? "?"}`,
  focus: process.env.E2E_FOCUS || "none",
  target,
  phase,
  budget: { left: 150 },
  reserve,
});

test.describe("sheet slide probe", () => {
  for (const mode of MODES) {
    test(`a ${mode}: a plain open of the card sheet, as e2e/editor-sheets.spec.ts:386`, async ({ page, browserName }) => {
      await openNew(page, freshName("shslide"));
      const run = await start(page, browserName, "a", mode, "card", "open");
      const notes: string[] = [];
      let rest: Outcome | null = null;
      let read: Snap | null = null;
      let later: Snap | null = null;
      let firstRead: unknown = null;
      let rec: Rec | null = null;
      try {
        await install(page, "card", mode);
        firstRead = await asItOpens(page, "card");
        rest = await timedAtRest(page);
        read = await snap(page);
        await page.waitForTimeout(300);
        later = await snap(page);
      } catch (e) {
        notes.push(`stopped: ${first(e)}`);
      } finally {
        rec = await finish(page).catch((e) => (notes.push(`finish: ${first(e)}`), null));
        report(run, rec, rest, read, later, { first: firstRead }, notes);
      }
    });

    test(`b ${mode}: a slide held, a jump to the summary, let go, as e2e/editor-sheets.spec.ts:434`, async ({ page, browserName }) => {
      const id = await openNew(page, freshName("shjump"));
      await setDoc(page, id, complete());
      const run = await start(page, browserName, "b", mode, "card", "letGo");
      const notes: string[] = [];
      let rest: Outcome | null = null;
      let read: Snap | null = null;
      let later: Snap | null = null;
      let held: unknown = null;
      let rec: Rec | null = null;
      try {
        await install(page, "card", mode);
        await holdSlide(page, "card");
        await jump(page, "summary");
        await quietly("#summary focused", expect(page.locator("#summary")).toBeFocused(), notes);
        held = await whileHeld(page, "card");
        await letGo(page);
        rest = await timedAtRest(page);
        read = await snap(page, "summary");
        await page.waitForTimeout(300);
        later = await snap(page, "summary");
      } catch (e) {
        notes.push(`stopped: ${first(e)}`);
      } finally {
        rec = await finish(page).catch((e) => (notes.push(`finish: ${first(e)}`), null));
        report(run, rec, rest, read, later, { held }, notes);
      }
    });

    test(`c ${mode}: from the open publish sheet, a jump to the card or the work sheet, as e2e/editor-inplace.spec.ts:1082`, async ({ page, browserName }) => {
      await openDoc(page, freshName("sheetjump"), sampleDoc("case-study"));
      const paths = [
        ["summary", "Card and link details", "summary", "card"],
        ["headline.value", "Card and link details", "", "card"],
        ["evidence", "The work", "evidence-href", "work"],
      ] as const;
      const budget = { left: 150 };
      // What went wrong while closing one path's sheet is told with the next path.
      const carry: string[] = [];
      for (const [k, [path, title, fieldId, target]] of paths.entries()) {
        const run = { ...(await start(page, browserName, `c:${path}`, mode, target, "open", paths.length - 1 - k)), budget };
        const notes: string[] = carry.splice(0);
        let rest: Outcome | null = null;
        let read: Snap | null = null;
        let later: Snap | null = null;
        let rec: Rec | null = null;
        const dialog = page.getByRole("dialog", { name: title });
        try {
          await install(page, target, mode);
          await page.getByRole("button", { name: "Review and publish" }).click();
          await quietly("publish visible", expect(page.getByRole("dialog", { name: "Review and publish" })).toBeVisible(), notes);
          await jump(page, path);
          await quietly("sheet visible", expect(dialog).toBeVisible(), notes);
          if (fieldId) await quietly(`#${fieldId} focused`, expect(page.locator(`#${fieldId}`)).toBeFocused(), notes);
          else await quietly("Headline number focused", expect(dialog.getByRole("textbox", { name: "Headline number" })).toBeFocused(), notes);
          await page.waitForTimeout(300);
          await quietly("sheet still visible", expect(dialog).toBeVisible(), notes);
          await quietly("publish gone", expect(page.getByRole("dialog", { name: "Review and publish" })).toHaveCount(0), notes);
          rest = await timedAtRest(page);
          read = await snap(page, fieldId || undefined);
          await page.waitForTimeout(300);
          later = await snap(page, fieldId || undefined);
        } catch (e) {
          notes.push(`stopped: ${first(e)}`);
        } finally {
          rec = await finish(page).catch((e) => (notes.push(`finish: ${first(e)}`), null));
          report(run, rec, rest, read, later, { path }, notes);
        }
        await quietly(`Escape after ${path}`, page.keyboard.press("Escape"), carry);
        await quietly(`all closed after ${path}`, expect(page.getByRole("dialog")).toHaveCount(0), carry);
      }
      if (carry.length) console.log(`[probe-frame] ${JSON.stringify({ s: "c", m: mode, rep: test.info().repeatEachIndex, notes: carry })}`);
    });
  }
});
