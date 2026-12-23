"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Chart } from "@/components/charts/Chart";
import { leadOf } from "@/lib/start/build-words";
import { countsLine } from "@/lib/start/files";
import { foundLine } from "@/lib/start/numbers";
import { usable, type StartFile, type StartState } from "@/lib/start/state";
import type { HomeProject } from "@/lib/portfolio-home";
import { SAMPLE, useDesk, type Desk, type Leaf } from "./files";
import { landingsOf } from "./landings";
import type { Stage } from "./stage";
import type { Look } from "./store";

/*
 * What hangs in the three frames of their page (decision 0045). First their file, by a wire. While it is written up the
 * numbers in it are found and marked on its own page. Then the page folds away to a corner, the dots fly to their places
 * on the graph the project has, and the two small pieces fall in beside it.
 */

type At = { s: StartState; look: Look; stage: Stage };
type Tilt = CSSProperties & { "--tilt": string };
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** A pause for the eye, unless less motion is asked for. */
const beat = (stage: Stage, ms: number) => (stage.still() ? Promise.resolve() : wait(ms));

const Wire = () => (
  <svg aria-hidden viewBox="0 0 72 19" className="start-wire">
    <path d="M4 18.500 36 5l32 13.500" />
    <circle cx="36" cy="4" r="3.500" />
  </svg>
);

/** A piece on its wire. A new one is drawn first and falls after, so the drawing never costs the fall its first frames. */
function Piece({ tilt, late = 0, falls, className, children }: { tilt: string; late?: number; falls: boolean; className: string; children: ReactNode }) {
  const [at, setAt] = useState<"wait" | "drop" | null>(falls ? "wait" : null);
  useEffect(() => {
    if (!falls) return;
    let frame = 0;
    const ids = [
      window.setTimeout(() => {
        frame = requestAnimationFrame(() => setAt("drop"));
      }, late + 30),
      window.setTimeout(() => setAt(null), late + 960),
    ];
    return () => {
      ids.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
    // Once, as it is first hung.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div data-piece className={`start-piece ${className}`} data-move={at ?? undefined} style={{ "--tilt": tilt } as Tilt}>
      <Wire />
      {children}
    </div>
  );
}

// ---- the figure the project has ----

export type Figure = { title: string; from: string | null } & ({ kind: "chart"; home: HomeProject } | { kind: "image"; url: string; alt: string } | { kind: "flow"; steps: string[] });

const fromPage = (s: StartState) => (s.build.figurePage ? `From page ${s.build.figurePage}` : usable(s).length > 1 ? "From your files" : "From your file");

/** What hangs in the large frame once there is a project: its graph, else the picture picked from their file, else how they did it. Null while that isn't known. */
export function figureOf(s: StartState, desk: Desk): Figure | null {
  const { home } = s;
  if (!s.build.project || !home) return null;
  const f = home.figure;
  if (f.kind === "chart") return { kind: "chart", home, title: f.chart.title.trim() || home.title, from: null };
  if (s.build.figure === "todo") return null;
  const { cut, work } = desk.marks();
  if (cut) return { kind: "image", url: cut.url, alt: cut.alt, title: home.title, from: fromPage(s) };
  if (f.kind === "image" && home.imageUrl) return { kind: "image", url: home.imageUrl, alt: f.alt, title: home.title, from: fromPage(s) };
  const steps = f.kind === "flow" && f.steps.length ? f.steps : (work?.steps ?? []);
  return { kind: "flow", steps, title: steps.length ? "How I did it" : home.title, from: null };
}

function FigurePiece({ figure, face, landed, tilt, children }: { figure: Figure; face: Leaf | null; landed: "set" | "fly" | "settle" | "rest"; tilt: string; children?: ReactNode }) {
  return (
    <div data-piece data-lead={figure.kind} className="start-piece start-lead" data-move={landed === "set" ? "wait" : landed === "fly" ? "fly" : landed === "settle" ? "settle" : undefined} style={{ "--tilt": tilt } as Tilt}>
      <Wire />
      <div className="start-graph" data-figure>
        {figure.kind === "chart" && figure.home.figure.kind === "chart" && (
          <Fit>
            <Chart data={figure.home.figure.chart} />
          </Fit>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- their own picture, from this browser or signed for them */}
        {figure.kind === "image" && <img src={figure.url} alt={figure.alt} />}
        {figure.kind === "flow" && <Steps steps={figure.steps} />}
      </div>
      <h3>{figure.title}</h3>
      {figure.kind === "image" && figure.from && <p>{figure.from}</p>}
      {face && (
        <div className="start-from" role="img" aria-label="Your file" style={{ backgroundImage: `url(${face.url})` }}>
          <span aria-hidden>Your file</span>
        </div>
      )}
      {children}
    </div>
  );
}

const Steps = ({ steps }: { steps: string[] }) => (
  <ol className="start-steps">
    {steps.map((t, i) => (
      <li key={`${i}-${t}`}>{t}</li>
    ))}
  </ol>
);

/** A graph drawn whole in the room there is. It is laid out a little wider and made smaller to fit, never cut. */
function Fit({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [b, i] = [box.current!, inner.current!];
    const fit = () => {
      const [w, h] = [b.clientWidth, b.clientHeight];
      if (!w || !h) return;
      let k = 1;
      // Its height goes with its width, so a few goes find the size.
      for (let n = 0; n < 5; n++) {
        i.style.width = `${w / k}px`;
        const tall = i.offsetHeight;
        if (tall * k <= h + 1) break;
        k = Math.max(0.5, Math.min(k * 0.94, h / tall));
      }
      i.style.transform = k === 1 ? "" : `scale(${k})`;
      // Short graphs stand in the middle of their room.
      i.style.top = `${Math.max(0, (h - i.offsetHeight * k) / 2)}px`;
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(b);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={box} className="start-fit">
      <div ref={inner}>{children}</div>
    </div>
  );
}

// ---- the large frame ----

type Phase = "file" | "set" | "fly" | "settle" | "rest";

export function MainPiece({ s, stage }: At) {
  const desk = useDesk(stage);
  const sample = desk.sample() === "on" && !s.files.length;
  const lead = leadOf(s);
  const face = desk.paper(sample ? SAMPLE.id : (lead?.id ?? ""))?.face ?? null;
  const built = s.step === "build" || s.step === "done";
  const figure = built ? figureOf(s, desk) : null;
  const showsFile = !!face && (sample || !!lead);
  const [phase, setPhase] = useState<Phase>("file");
  const [falls] = useState(() => desk.up());
  /** What the dots went to stays up for as long as this page is open: a second figure hangs beside it. */
  const [first, setFirst] = useState<Figure | null>(null);

  if (figure && phase === "file") {
    setPhase(showsFile && s.step === "build" && !stage.still() ? "set" : "rest");
    setFirst(figure);
  }
  if (!s.build.project && phase !== "file") {
    // They went back for more work, or began again.
    setPhase("file");
    setFirst(null);
  }
  const shown = first?.kind === "chart" && figure?.kind === "chart" ? figure : first;

  const file = useRef<HTMLDivElement>(null);
  const peel = useRef<HTMLDivElement>(null);
  const [from, setFrom] = useState<{ box: number[] } | null>(null);
  // The graph is in its place but out of sight, under the file. It is measured, and then everything moves at once.
  useLayoutEffect(() => {
    if (phase === "rest" && !desk.marks().landed) {
      desk.mark({ landed: shown?.kind ?? "flow" });
      // Drawn at once, so the dots go without a flight.
      if (stage.still()) stage.gather(() => [0, 0, "#fff", 0], () => {});
    }
    if (phase === "file" && desk.marks().landed) desk.mark({ landed: null });
    if (phase !== "set") return;
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => {
        const frame = file.current?.closest<HTMLElement>("[data-frame]");
        const paper = file.current?.querySelector(".start-paper")?.getBoundingClientRect();
        if (!frame || !paper?.width) return setPhase("rest");
        const o = frame.getBoundingClientRect();
        setFrom({ box: [paper.left - o.left, paper.top - o.top, paper.width, paper.height] });
        setPhase("fly");
      });
    });
    return () => cancelAnimationFrame(id);
  }, [phase, desk, stage, shown?.kind]);
  useLayoutEffect(() => {
    if (phase !== "fly") return;
    const page = document.querySelector<HTMLElement>(".start-page");
    const frame = page?.querySelector<HTMLElement>("[data-frame=main]");
    const piece = frame?.querySelector<HTMLElement>("[data-lead]");
    if (!page || !piece) return setPhase("rest");
    let on = true;
    const corner = piece.querySelector(".start-from")?.getBoundingClientRect();
    const p = peel.current;
    const a = p?.getBoundingClientRect();
    if (p && a && corner?.width) {
      const move = p.animate([{ transform: "none" }, { transform: `translate(${corner.left - a.left}px, ${corner.top - a.top}px) scale(${corner.width / a.width}, ${corner.height / a.height})` }], { duration: 520, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards" });
      move.onfinish = () => {
        p.style.visibility = "hidden";
        piece.dataset.cornered = "";
      };
    } else if (p) p.style.visibility = "hidden";
    const flight = new Promise<void>((done) => stage.gather(landingsOf(piece, page), () => done()));
    // Turned, resized or stalled, the page always ends with its graph.
    const pace = Math.max(1, Number(stage.arrived.get("pace")) || 1);
    desk.act(
      Promise.race([flight, wait(1_500 * pace)]).then(async () => {
        if (on) setPhase("settle");
        await wait(620);
      }),
    );
    return () => {
      on = false;
    };
  }, [phase, desk, stage]);
  // It swings once as the last dots land, and then the two small pieces can hang.
  useEffect(() => {
    if (phase !== "settle") return;
    const id = setTimeout(() => setPhase("rest"), 620);
    return () => clearTimeout(id);
  }, [phase]);

  const flying = phase === "set" || phase === "fly";
  return (
    <>
      {phase !== "file" && shown && <FigurePiece figure={shown} face={face} landed={phase as Exclude<Phase, "file">} tilt="-1.6deg" />}
      {(phase === "file" || phase === "set") && showsFile && (
        <div ref={file} className="start-hold">
          <Piece key={sample ? "sample" : "file"} tilt="-2.6deg" falls={falls || desk.up()} className="start-filed">
            <FileFace key={`${lead?.id}`} id={sample ? SAMPLE.id : lead!.id} face={face} lead={sample ? null : lead} s={s} stage={stage} desk={desk} still={flying} />
          </Piece>
        </div>
      )}
      {phase === "fly" && from && <div ref={peel} aria-hidden className="start-peel" style={{ left: from.box[0], top: from.box[1], width: from.box[2], height: from.box[3], backgroundImage: `url(${face?.url})` }} />}
    </>
  );
}

type Found = { leaves: Leaf[]; marks: { leaf: number; x: number; y: number; w: number; h: number }[]; line: string | null };

/** Their file's first page, and while it is written up, every number in it found and marked on its own page. */
function FileFace({ id, face, lead, s, stage, desk, still }: { id: string; face: Leaf; lead: StartFile | null; s: StartState; stage: Stage; desk: Desk; still: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Found | null>(null);
  const writing = !!lead && lead.status === "ready" && s.step === "build" && s.build.sentAt !== null && !s.build.project && !s.trouble;

  useEffect(() => {
    if (!writing) return;
    let on = true;
    // The dots that will fly are chosen while the draft is still out, so the flight has nothing to do but fly.
    const ready = setTimeout(stage.ready, 1_500);
    const paper = strip.current!.parentElement!;
    const look = (n: { x: number; y: number; w: number; h: number }, leaf: number, { page, ratio }: Leaf) => {
      const e = strip.current?.children[leaf] as HTMLElement | undefined;
      if (!e) return;
      // The number stands in the middle of its own paragraph: the view stays inside the page's words, never on its margin or across two pages.
      const [l, t, r, b] = page?.ends ?? [0.06, 0.06, 0.94, ratio - 0.06];
      const [W, H] = [paper.clientWidth, paper.clientHeight];
      const z = Math.max(1, Math.min(1.3, 0.96 / (r - l)));
      const [w, h] = [W / z, H / z];
      const mid = (c: number, v: number, a: number, end: number) => Math.max(a, Math.min(end - v, c - v / 2));
      const x = (r - l) * W <= w ? ((l + r) * W - w) / 2 : mid((n.x + n.w / 2) * W, w, l * W - 8, r * W + 8);
      const y = e.offsetTop + mid((n.y + n.h / 2) * W, h, t * W - 10, Math.max(t * W - 10 + h, Math.min(ratio * W, b * W + 10)));
      strip.current!.style.transform = `translate(${-x * z}px, ${-y * z}px) scale(${z})`;
    };
    const run = async () => {
      const seen: string[] = [];
      const leaves: Leaf[] = [];
      const marks: Found["marks"] = [];
      const show = () => setFound({ leaves: [...leaves], marks: [...marks], line: seen.length ? foundLine(seen) : null });
      await beat(stage, 500);
      for (let i = 0; on && i < 12; i++) {
        const leaf = await desk.leaf(id, i).catch(() => null);
        if (!leaf || !on) break;
        const nums = leaf.page?.nums ?? [];
        // A page with nothing new on it is passed over.
        if (i && !nums.some((n) => !seen.includes(n.t))) continue;
        leaves.push(leaf);
        show();
        const at = leaves.length - 1;
        await beat(stage, 30);
        for (const n of nums) {
          if (!on) return;
          if (seen.includes(n.t)) continue;
          if (!stage.still()) look(n, at, leaf);
          await beat(stage, 400);
          if (!on) return;
          seen.push(n.t);
          marks.push({ leaf: at, x: n.x * 100, y: (n.y / leaf.ratio) * 100, w: n.w * 100, h: (n.h / leaf.ratio) * 100 });
          if (!stage.still()) show();
          await beat(stage, 230);
        }
      }
      if (!on) return;
      show();
      if (strip.current) strip.current.style.transform = "none";
      if (seen.length) stage.say(`${seen.length} ${seen.length === 1 ? "number" : "numbers"} found in your file.`);
    };
    void run();
    return () => {
      clearTimeout(ready);
      on = false;
    };
  }, [writing, id, desk, stage]);

  const more = usable(s).length - 1;
  const counts = lead ? countsLine(lead.counts) : countsLine(desk.sampleCounts());
  const leaves = found?.leaves.length ? found.leaves : [face];
  return (
    <>
      <div className="start-paper">
        <div ref={strip} className="start-strip" data-still={still ? "" : undefined}>
          {leaves.map((l, i) => (
            <div key={i} className="start-leaf" data-leaf={i ? undefined : ""} style={{ aspectRatio: `1 / ${l.ratio}`, backgroundImage: `url(${l.url})` }}>
              {found?.marks.filter((m) => m.leaf === i).map((m, j) => <i key={j} style={{ left: `${m.x}%`, top: `${m.y}%`, width: `${m.w}%`, height: `${m.h}%` }} />)}
            </div>
          ))}
        </div>
      </div>
      <h3>{lead ? "From your file" : "From the sample file"}</h3>
      <p>{found?.line ?? `${counts}${more > 0 && lead ? `, and ${more} more ${more === 1 ? "file" : "files"}` : ""}`}</p>
    </>
  );
}

// ---- the two small frames ----

/** The picture picked from their file on the left, and how they did it on the right, 300ms after. Only what the project has. */
export function SidePiece({ place, s, stage }: At & { place: "left" | "right" }) {
  const desk = useDesk(stage);
  const { landed, cut, work } = desk.marks();
  const [falls] = useState(() => desk.up());
  const built = s.step === "build" || s.step === "done";
  if (!built || !landed || s.build.figure === "todo") return null;
  if (place === "left") {
    // The picture may have become the project's own figure since, and the graph that is up stays up.
    if (!cut || landed !== "chart") return null;
    return (
      <Piece tilt="5deg" falls={falls || desk.up()} className="start-second">
        <div className="start-graph" data-figure>
          {/* eslint-disable-next-line @next/next/no-img-element -- cut from their own file in this browser */}
          <img src={cut.url} alt={cut.alt} />
        </div>
        <h3>{fromPage(s)}</h3>
      </Piece>
    );
  }
  const steps = work?.steps ?? [];
  if (steps.length < 2 || landed === "flow") return null;
  return (
    <Piece tilt="-4.6deg" late={300} falls={falls || desk.up()} className="start-how">
      <Steps steps={steps} />
      <h3>How I did it</h3>
    </Piece>
  );
}

/** The file as a small page beside the lock. */
export function Tile({ s, stage }: At) {
  const face = useDesk(stage).paper(leadOf(s)?.id ?? "")?.face;
  return face ? <div data-tile className="start-tile" role="img" aria-label="Your file" style={{ backgroundImage: `url(${face.url})` }} /> : null;
}
