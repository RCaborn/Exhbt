"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Button } from "@/components/ui/Button";
import { DRAFT_WITH_AI } from "@/lib/add-exhbt";
import { handOver } from "@/lib/draft-handover";
import { FolderProblem, openFolder, type FolderWork } from "@/lib/folder/client";
import { prepare, sending } from "@/lib/folder/edit";
import { canPickFolder } from "@/lib/folder/pick";
import type { FolderProblemCode, Picked, Sorted } from "@/lib/folder/types";
import { Choose } from "./Choose";
import { Drafting } from "./Drafting";
import { Projects } from "./Projects";
import { titleOf, type Change } from "./Pile";
import { useDrafting } from "./use-drafting";
import { AGAIN, PROJECTS, READING, SAY, type Mode } from "./words";
import "./folder.css";

type Screen = { at: "choose"; problem?: { code: FolderProblemCode; file?: string } } | { at: "reading"; done: number; total: number } | { at: "projects" } | { at: "drafting" };

/** A sort quicker than this shows no screen of its own: one that came and went would only flicker. */
const READING_AFTER_MS = 300;
/** The bar is redrawn this often at most, however fast the files are read. */
const BAR_EVERY_MS = 120;

/** The folder page's screens, one after another: choose, reading, the projects, and the drafting with its end. */
export function FolderFlow(props: {
  back: ReactNode;
  free: ReactNode;
  /** The server's guess at what this device can pick. */
  start: Mode;
  /** How many they can draft now: the smaller of their drafts and their places left. */
  room: number;
  /** Drafts made in the last hour, for somebody whose page closed half-way. */
  recent: number;
  owner: string | null;
  /** The files already on their projects. */
  kept: { name: string; bytes: number }[];
  maxFileMb: number;
  portfolioFirst: boolean;
}) {
  const { room, owner, kept, maxFileMb, portfolioFirst } = props;
  const router = useRouter();
  const [screen, setScreen] = useState<Screen>({ at: "choose" });
  const [mode, setMode] = useState<Mode>(props.start);
  const [canFolder, setCanFolder] = useState(props.start === "folder");
  const [touch, setTouch] = useState(props.start === "files");
  const [sorted, setSorted] = useState<Sorted | null>(null);
  const [said, say] = useState("");
  const work = useRef<FolderWork | null>(null);
  const turn = useRef(0);
  const top = useRef<HTMLHeadingElement>(null);
  const focus = useRef<string[] | null>(null);
  const drafts = useDrafting({ maxFileMb, say });

  // What this device can really do, before the first paint after the page's scripts arrive.
  useLayoutEffect(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const can = canPickFolder();
    setTouch(coarse);
    setCanFolder(can);
    setMode(can && !coarse ? "folder" : "files");
  }, []);

  useEffect(
    () => () => {
      turn.current++;
      work.current?.stop();
    },
    [],
  );

  // A drop that misses the box would open the file in place of the page.
  useEffect(() => {
    if (screen.at === "drafting") return;
    const hold = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", hold);
    window.addEventListener("drop", hold);
    return () => {
      window.removeEventListener("dragover", hold);
      window.removeEventListener("drop", hold);
    };
  }, [screen.at]);

  // One screen after another: the reader starts at the new one's heading.
  const shown = useRef(screen.at);
  useEffect(() => {
    if (shown.current === screen.at) return;
    shown.current = screen.at;
    top.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen.at]);

  const toChoose = useCallback((problem?: { code: FolderProblemCode; file?: string }) => {
    turn.current++;
    work.current?.stop();
    work.current = null;
    setScreen({ at: "choose", problem });
  }, []);

  async function take(picked: Picked[] | Promise<Picked[]>) {
    const mine = ++turn.current;
    const old = () => mine !== turn.current;
    work.current?.stop();
    work.current = null;
    setScreen((s) => (s.at === "choose" ? { at: "choose" } : s));
    let slow: ReturnType<typeof setTimeout> | undefined;
    try {
      const files = await picked;
      if (old()) return;
      const w = (work.current = openFolder());
      let at = { done: 0, total: files.length };
      let drawn = 0;
      let reading = false;
      slow = setTimeout(() => {
        reading = true;
        if (!old()) setScreen({ at: "reading", ...at });
      }, READING_AFTER_MS);
      const got = await w.sort(files, owner, (done, total) => {
        at = { done, total };
        const now = Date.now();
        if (!reading || old() || (now - drawn < BAR_EVERY_MS && done < total)) return;
        drawn = now;
        setScreen({ at: "reading", ...at });
      });
      if (old()) return;
      const ready = prepare(got, kept, room);
      setSorted(ready);
      setScreen({ at: "projects" });
      const left = ready.left.reduce((n, g) => n + g.ids.length, 0);
      say(SAY.sorted(ready.piles.length, ready.files.length, left, ready.piles.length && !ready.piles.some((p) => p.ticked) ? PROJECTS.pick(room, ready.piles.length) : undefined));
    } catch (e) {
      if (old()) return;
      if (!(e instanceof FolderProblem)) console.error("folder sort failed", e);
      toChoose(e instanceof FolderProblem ? { code: e.code, file: e.file } : { code: "failed" });
    } finally {
      clearTimeout(slow);
    }
  }

  const change: Change = useCallback((next, words, to) => {
    setSorted(next);
    if (words) say(words);
    focus.current = to ?? null;
  }, []);

  // A moved file leaves its own menu behind, so the focus goes to what is next, once the menu has closed.
  useEffect(() => {
    const to = focus.current;
    if (!to) return;
    focus.current = null;
    const later = setTimeout(() => to.map((q) => document.querySelector<HTMLElement>(q)).find(Boolean)?.focus(), 60);
    return () => clearTimeout(later);
  }, [sorted]);

  const byId = useMemo(() => new Map(sorted?.files.map((f) => [f.id, f])), [sorted?.files]);
  const again = (main = false) => (
    <Button size="lg" variant={main ? "primary" : "secondary"} onClick={() => toChoose()}>
      {AGAIN[mode]}
    </Button>
  );

  return (
    <div className="folder editor-touch" data-screen={screen.at}>
      <p role="status" aria-live="polite" className="sr-only">
        {said}
      </p>
      {screen.at === "choose" && (
        <Choose
          {...props}
          top={top}
          touch={touch}
          mode={mode}
          canFolder={canFolder}
          setMode={setMode}
          problem={screen.problem}
          onPick={(files) => void take(files)}
          seeDrafts={portfolioFirst ? "/portfolio" : "/exhbts"}
        />
      )}
      {screen.at === "reading" && (
        <section className="folder-reading">
          <h1 ref={top} tabIndex={-1} className="folder-heading">
            {READING.heading(screen.total)}
          </h1>
          <div className="folder-bar">
            <ProgressBar value={screen.done} max={Math.max(1, screen.total)} label={READING.heading(screen.total)} isLabelHidden />
            <span className="tabular-nums">{READING.count(screen.done, screen.total)}</span>
          </div>
          <div>{again()}</div>
        </section>
      )}
      {screen.at === "projects" && sorted && (
        <Projects
          top={top}
          sorted={sorted}
          byId={byId}
          room={room}
          mode={mode}
          again={again}
          change={change}
          onDraft={() => {
            const jobs = sorted.piles.filter((p) => p.ticked).map((p) => ({ id: p.id, name: p.name, send: sending(sorted, p.id), title: titleOf(byId.get(p.stacks[0]![0]!)!), behind: p.stacks.flat().length - 1 }));
            setScreen({ at: "drafting" });
            drafts.start(jobs, work.current!);
          }}
          onAddAll={(ids) => {
            handOver(ids.map((id) => work.current!.file(id)));
            router.push(DRAFT_WITH_AI);
          }}
        />
      )}
      {screen.at === "drafting" && <Drafting top={top} drafts={drafts} mode={mode} portfolioFirst={portfolioFirst} onAgain={() => void drafts.again(work.current!)} />}
    </div>
  );
}
