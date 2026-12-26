"use client";

/* eslint-disable @next/next/no-img-element -- their stored picture at a signed address, and their graph cut from its page in this browser as an object URL */

import "../../css/graph.css";
import "../../css/redraw.css";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { sourceBytes } from "@/components/editor/PickedFigure";
import { GraphBox } from "@/components/graphs/Graph";
import { drawGraph, lookOf, WIDTHS } from "@/components/graphs/drawn";
import { figure } from "@/components/graphs/draw/figure";
import { fill } from "@/components/graphs/draw/text";
import { lookAttrs, themeStyle } from "@/components/portfolio/themeFonts";
import { Button } from "@/components/ui/Button";
import { formatLimits, plain, wordCount, type Picked, type SectionOf } from "@/lib/exhbt/blocks";
import { formatOf } from "@/lib/exhbt/formats";
import { CANT, type TheirsRead } from "@/lib/graph-maker/redraw";
import { NEW_GRAPH } from "@/lib/graph-question";
import { fetchForm } from "@/lib/graphs/forms/one";
import { canRedraw, drawnInstead, roadOf, titlesFor } from "@/lib/graph-redraw";
import { useEnv, useRuntime } from "../../context";
import { useFiles } from "../../files";
import { useStoreInternal } from "../../store";
import { coloursOf, commonest, END, nearest, oursOf, paint, rgbOf, type Frame, type Rgb } from "./pair";
import { WORDS } from "./words";

/*
 * "Is this your graph?" (decision 0058): the sheet's contents, fetched on the press and never with the editor. Their
 * picture is there at once. A graph drawn in a PDF is then read from the stored report in a worker, with no AI call
 * (lib/graph-maker/redraw.ts), and ours is drawn beside it from that one table. Nothing is stored and nothing on the page
 * changes until "Yes, that's my graph": the server checks the graph then as it checks every other, and the picture's
 * section gives its place to it as one undo entry (drawnInstead, lib/graph-redraw.ts). Closing the sheet, a reload or a
 * failed call leaves everything as it was.
 */

type Image = SectionOf<"image"> & { picked: Picked };
type Read = TheirsRead & { /** Their graph cut from its page, as a picture of its own. */ crop: string };
type State = { is: "reading" } | { is: "cant"; why: string } | ({ is: "read" } & Read);

const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A file's name with the ending the reader goes by. */
const asPdf = (name: string) => (/\.pdf$/i.test(name) ? name : `${name || "report"}.pdf`);

export default function Redraw({ sectionId, onTitle }: { sectionId: string; onTitle: (title: string) => void }): ReactNode {
  const env = useEnv(), store = useStoreInternal(), files = useFiles(), { ui, uiApi } = useRuntime();
  // The picture as it stood when the sheet opened: the sheet is about that one, whatever the page does meanwhile.
  const [image] = useState(() => {
    const s = store.section(sectionId);
    return canRedraw(store.get(), s) ? (s as Image) : null;
  });
  const [state, setState] = useState<State>({ is: "reading" });
  const [busy, setBusy] = useState(false), [said, setSaid] = useState(""), [failed, setFailed] = useState(0);
  // The picture's own tick, "I may share this" (decision 0017). Ours shows what the figure showed, so a figure that isn't
  // ticked yet is ticked here before the yes.
  const [may, setMay] = useState(() => image?.picked.shareOk ?? false);
  const bench = useRef<{ close(): void } | null>(null);
  // The call that keeps the graph, while it is on its way. It ends with the sheet: a yes that hasn't landed when the
  // sheet is shut, by "No, keep mine", the close button or Escape, never lands.
  const saving = useRef<AbortController | null>(null);
  useEffect(() => () => saving.current?.abort(), []);
  /** Whether this sheet is still the one that is open, on this picture. */
  const here = () => {
    const open = ui.get().sheet;
    return open?.name === "redraw" && open.sectionId === sectionId;
  };

  useEffect(() => {
    let live = true, crop = "";
    const cant = (why: string) => live && setState({ is: "cant", why });
    (async () => {
      if (!image) return cant(WORDS.failed);
      const p = image.picked;
      // A picture that was never a page of a stored PDF has one question asked about it, which is another road.
      if (roadOf(p) !== "pdf") return cant(WORDS.failed);
      const url = env.figureSources?.[p.sourceFileId!] ?? env.reportFiles.find((f) => f.fileId === p.sourceFileId)?.url;
      if (!url) return cant(WORDS.noReport);
      try {
        const bytes = await sourceBytes(p.sourceFileId!, url);
        const opened = await (await import("@/lib/graph-maker/redraw-open")).openRedraw();
        bench.current = opened;
        const read = await opened.pdf({ name: asPdf(p.from), bytes: bytes.slice() }, { page: p.page!, ...(p.box ? { box: p.box } : {}) }, titlesFor(plain(image.caption), null, ""));
        opened.close();
        if (!live) return;
        if ("cant" in read) return cant(read.cant);
        // The worker drew it with code of its own. The page fetches the code of the graph's form before it draws ours.
        await fetchForm(String((read.graph.recipe as { form?: unknown }).form ?? ""));
        const [l, t, r, b] = read.box;
        const blob = await (await import("@/lib/figures/pdf")).pdfFigure(bytes.slice(), read.page, { x: l, y: t, w: r - l, h: b - t }, { margin: false });
        if (!live) return;
        crop = URL.createObjectURL(blob);
        setState({ is: "read", ...read, crop });
      } catch (e) {
        console.error("the graph wasn't read", (e as Error)?.message);
        cant(WORDS.failed);
      }
    })();
    return () => {
      live = false;
      bench.current?.close();
      if (crop) URL.revokeObjectURL(crop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the picture the sheet was opened on
  }, []);

  useEffect(() => onTitle(state.is === "cant" ? WORDS.cantTitle : WORDS.title), [state.is, onTitle]);

  // "No" is a no at any moment: while a yes is on its way it stops it, and the page stays as it was.
  const close = () => {
    saving.current?.abort();
    if (here()) uiApi.close();
  };
  async function yes(read: Read) {
    if (saving.current || !image) return;
    const fail = (text: string) => {
      setSaid(text);
      setFailed((n) => n + 1);
    };
    if (!may) return fail(WORDS.mayFirst);
    const ask = new AbortController(), still = () => !ask.signal.aborted && here();
    saving.current = ask;
    setBusy(true);
    setSaid(WORDS.saving);
    try {
      const res = await fetch(`/api/exhbts/${env.id}/graph`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sectionId: NEW_GRAPH, recipe: read.graph.recipe, rows: read.graph.rows }), signal: ask.signal });
      const data = (await res.json().catch(() => ({}))) as { section?: SectionOf<"graph">; error?: string };
      // The sheet was shut, or another is open, while the server answered: nothing changes on the page.
      if (!still()) return;
      // The server found something our own check didn't: there is no redraw, and the picture stays.
      if (res.status === 422) return setState({ is: "cant", why: CANT.checks });
      if (!res.ok || !data.section) return fail(res.status === 413 && data.error ? data.error : WORDS.notSaved);
      // The picture is kept as it stands now, ticked as theirs to share.
      const now = store.get(), ticked = { ...now, sections: now.sections.map((x) => (x.id === image.id && x.kind === "image" && x.picked ? { ...x, picked: { ...x.picked, shareOk: true } } : x)) };
      const section = data.section, next = drawnInstead(ticked, image.id, section);
      if (!next) return fail(WORDS.notSaved);
      store.patchDoc(() => next, "draw your graph in our style");
      uiApi.close();
      uiApi.say(WORDS.done);
    } catch {
      if (still()) fail(WORDS.notSaved);
    } finally {
      if (saving.current === ask) saving.current = null;
      if (!ask.signal.aborted) setBusy(false);
    }
  }

  // What a screen reader hears of the whole sheet, in one place that is there from the start: that it is being read, that it
  // was read and how many points there are to check, or why it can't be.
  const heard = state.is === "reading" ? WORDS.reading : state.is === "cant" ? cantSaid(state.why) : WORDS.heard(state.rings.length);
  const status = (
    <p role="status" className="sr-only" data-testid="redraw-heard">
      {heard}
    </p>
  );

  if (state.is === "reading" || state.is === "cant") {
    const src = image ? files.url(image.fileId) : null;
    return (
      <>
        {status}
        <div className="xe-redraw xe-redraw-one" data-state={state.is} data-testid="redraw">
          {src && <img src={src} alt={image?.alt || "Your graph"} width={image?.w} height={image?.h} />}
          <div>
            {state.is === "reading" ? (
              <p className="xe-redraw-say">{WORDS.reading}</p>
            ) : (
              <>
                <p className="xe-redraw-say">{cantSaid(state.why)}</p>
                <div className="xe-redraw-acts">
                  <Button variant="primary" onClick={close}>
                    {WORDS.keepMine}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </>
    );
  }
  // What the sheet says before the yes about ours' own words: a caption that couldn't be its title, and a page that ours
  // would take past its word limit.
  const doc = store.get(), caption = image ? plain(image.caption).trim() : "", most = formatLimits(formatOf(doc)).totalWords;
  const after = image ? wordCount({ ...doc, sections: doc.sections.map((x) => (x.id === image.id ? { id: image.id, kind: "graph" as const, chart: state.chart, recipe: state.graph.recipe } : x)) }) : 0;
  const notes = [...(caption && state.titled !== 0 ? [WORDS.titled(fill(state.graph.recipe.title, state.graph.recipe))] : []), ...(after > most ? [WORDS.tooLong(after, most)] : [])];
  return (
    <>
      {status}
      <Pair read={state} notes={notes} theme={env.theme} busy={busy} said={said} failed={failed} may={image?.picked.shareOk ? null : may} onMay={setMay} onYes={() => void yes(state)} onNo={close} />
    </>
  );
}

/** Why it can't be read, and that the picture stays, said once: many of the reader's own reasons end by saying so. */
const cantSaid = (why: string): string => (/stays as your own picture/.test(why) || /try again\.$/.test(why) ? why : `${why} ${WORDS.stays}`);

function Pair({ read, notes, theme, busy, said, failed, may, onMay, onYes, onNo }: { read: Read; notes: string[]; theme: ReturnType<typeof useEnv>["theme"]; busy: boolean; said: string; /** How many times a yes has failed. */ failed: number; /** The picture's tick where it came unticked, or null where it was ticked already. */ may: boolean | null; onMay: (on: boolean) => void; onYes: () => void; onNo: () => void }) {
  const pair = useRef<HTMLDivElement>(null), theirs = useRef<HTMLImageElement>(null), ours = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), acts = useRef<HTMLDivElement>(null);
  // "Yes" can't be pressed while it is on its way, and a button that can't be pressed loses the keyboard's focus. After a
  // yes that failed the focus goes back to it, to be tried again.
  useEffect(() => {
    if (failed && !busy) acts.current?.querySelector<HTMLElement>("button")?.focus();
  }, [failed, busy]);
  const [picked, setPicked] = useState(-1), [colours, setColours] = useState<(Rgb | null)[]>([]), [landed, setLanded] = useState(calm);
  const { rings } = read, n = rings.length;
  // Ours as a page draws it, at its three widths, of which the stylesheet shows one. It stands still here: what answers a
  // press in this sheet is a reading, on both pictures, so the graph's own hand is left off.
  const drawn = useMemo(() => drawGraph(read.graph.recipe, read.graph.rows, theme), [read.graph, theme]);
  // Where each reading stands in our drawing, at each of those widths.
  const at = useMemo(() => (drawn ? oursOf(rings, figure(drawn.graph, WIDTHS, { id: "redraw", look: lookOf(theme), live: true }).drawings.slice(0, WIDTHS.length)) : []), [drawn, rings, theme]);
  const flies = at.length > 0 && at.every((w) => w.every(Boolean));
  const live = useRef({ picked, colours, t0: 0, done: calm(), raf: 0 });
  live.current.picked = picked;
  live.current.colours = colours;

  const frame = useCallback((): Frame | null => {
    const els = { canvas: canvas.current, pair: pair.current, theirs: theirs.current, ours: ours.current };
    if (!els.canvas || !els.pair || !els.theirs || !els.ours) return null;
    const look = getComputedStyle(els.ours.querySelector(".graph") ?? els.ours), now = live.current;
    return { ...(els as Required<{ [K in keyof typeof els]: NonNullable<(typeof els)[K]> }>), rings, at, colours: now.colours, soft: rgbOf(look.getPropertyValue("--g-soft"), [47, 199, 151]), paper: look.getPropertyValue("--g-ground").trim() || "#fff", t: now.done ? 1e9 : performance.now() - now.t0, picked: now.picked, flies };
  }, [rings, at, flies]);
  const ask = useCallback(() => {
    const now = live.current;
    now.raf ||= requestAnimationFrame(() => {
      now.raf = 0;
      const f = frame();
      if (!f) return;
      paint(f);
      if (now.done) return;
      if (f.t >= (flies ? END : 0) + 1200) now.done = true;
      if (f.t >= (flies ? END - 320 : 0)) setLanded(true);
      ask();
    });
  }, [frame, flies]);

  // The readings set off once their picture is on the screen. Under reduced motion everything is simply there.
  const started = useRef(false);
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    if (theirs.current) setColours(coloursOf(theirs.current, rings));
    live.current.t0 = performance.now();
    ask();
  }, [ask, rings]);
  useLayoutEffect(() => {
    if (theirs.current?.complete && theirs.current.naturalWidth) start();
  }, [start]);
  useEffect(() => {
    ask();
  }, [picked, colours, landed, ask]);
  useEffect(() => {
    const el = pair.current, scroller = el?.closest("dialog");
    if (!el) return;
    const sized = new ResizeObserver(ask);
    sized.observe(el);
    if (ours.current) sized.observe(ours.current);
    scroller?.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      sized.disconnect();
      scroller?.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      cancelAnimationFrame(live.current.raf);
      // eslint-disable-next-line react-hooks/exhaustive-deps -- the frame that is waiting when the sheet shuts
      live.current.raf = 0;
    };
  }, [ask]);

  const near = (e: { clientX: number; clientY: number }) => {
    const f = frame();
    return f ? nearest(f, e.clientX, e.clientY) : -1;
  };
  const names = useMemo(() => read.sets.map((name, k) => ({ name, colour: commonest(colours.filter((_, i) => rings[i]!.set === k && rings[i]!.part === "v")) })).filter((s) => s.name), [read.sets, colours, rings]);
  const step = (by: number) => setPicked((now) => (now + by + n + (now < 0 && by < 0 ? 1 : 0)) % n);

  return (
    <div className="xe-redraw" data-state="read" data-testid="redraw" data-landed={landed ? "" : undefined} data-flies={flies ? "" : undefined}>
      <div
        ref={pair}
        className="xe-redraw-pair"
        onPointerMove={(e) => e.pointerType === "mouse" && live.current.done && setPicked(near(e))}
        onPointerDown={(e) => live.current.done && setPicked(near(e))}
        onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(-1)}
      >
        <div className="xe-redraw-ask">
          <p className="xe-redraw-say">{WORDS.read(n, read.figure)}</p>
          {/* What to do when a ring is off: a sentence of its own, straight after. */}
          <p className="xe-redraw-wrong" data-testid="redraw-wrong">
            {WORDS.wrong}
          </p>
          {/* What ours' own words will be, said here at the top where it is read before the yes. */}
          {notes.map((t) => (
            <p key={t} className="xe-redraw-note" data-testid="redraw-note">
              {t}
            </p>
          ))}
          <p className="xe-redraw-lab">{WORDS.yours}</p>
        </div>
        <div className="xe-redraw-yours">
          <div className="xe-redraw-theirs">
            <img ref={theirs} src={read.crop} alt={WORDS.alt(n)} onLoad={start} />
            <div
              className="xe-redraw-rings"
              role="slider"
              tabIndex={0}
              aria-label={WORDS.readings(n, read.figure)}
              aria-valuemin={0}
              aria-valuemax={n}
              aria-valuenow={picked + 1}
              aria-valuetext={picked >= 0 ? rings[picked]!.says : WORDS.none}
              data-testid="redraw-readings"
              onKeyDown={(e) => {
                const by = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key];
                if (by) {
                  e.preventDefault();
                  step(by);
                } else if (e.key === "Home" || e.key === "End") {
                  e.preventDefault();
                  setPicked(e.key === "Home" ? 0 : n - 1);
                } else if (e.key === "Escape" && picked >= 0) {
                  // The first Escape lets go of the reading. The next one shuts the sheet.
                  e.preventDefault();
                  e.stopPropagation();
                  setPicked(-1);
                }
              }}
            />
          </div>
          {names.length > 0 && (
            <ul className="xe-redraw-names" aria-label={WORDS.names}>
              {names.map((s) => (
                <li key={s.name}>
                  {s.colour && <span aria-hidden style={{ "--swatch": `rgb(${s.colour.join(" ")})` } as CSSProperties} />}
                  {s.name}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="xe-redraw-head">
          <p className="xe-redraw-lab">
            {WORDS.ours} <span>{WORDS.sameAxes}</span>
          </p>
        </div>
        <div ref={ours} {...lookAttrs(theme)} style={themeStyle(theme)} className="xe-redraw-ours xe-graph-look">
          {drawn && (
            <GraphBox theme={theme}>
              <div dangerouslySetInnerHTML={{ __html: drawn.html }} />
            </GraphBox>
          )}
        </div>
        <canvas ref={canvas} aria-hidden />
      </div>
      {read.told.length > 0 && (
        <ul className="xe-redraw-told" data-testid="redraw-told">
          {read.told.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      <div className="xe-redraw-foot">
        <p className="xe-redraw-read" data-testid="redraw-read">
          {picked >= 0 ? rings[picked]!.says : <span>{WORDS.keep}</span>}
        </p>
        {may !== null && (
          <label className="xe-redraw-may">
            <input type="checkbox" checked={may} onChange={(e) => onMay(e.target.checked)} data-testid="redraw-may" />
            {WORDS.may}
          </label>
        )}
        <div ref={acts} className="xe-redraw-acts">
          <Button variant="primary" disabled={busy} onClick={onYes}>
            {WORDS.yes}
          </Button>
          <Button onClick={onNo}>{WORDS.no}</Button>
        </div>
        <p role="status" className="xe-redraw-status empty:hidden">
          {said}
        </p>
      </div>
    </div>
  );
}
