"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { saveIntroAction } from "@/app/(start)/build/actions";
import { MAX_ENTRIES, walkEntries } from "./drop";
import { startBuild } from "./build-run";
import { useDesk } from "./files";
import type { Stage } from "./stage";
import type { Look } from "./store";
import type { StartState } from "@/lib/start/state";
import { dropFiles, takesDrops } from "./Work";

type At = { s: StartState; look: Look; stage: Stage };

// ---- the intro ----

/** The line they put on their page this visit, so a refresh of the finished page still shows it as theirs. */
const USED = "exhbt-build-intro";
const usedLine = () => {
  try {
    return sessionStorage.getItem(USED);
  } catch {
    return null;
  }
};

/** Lines written from their project, in the place of the intro. They are only suggested: one goes on their page when they press it. */
export function Intro({ s, stage }: At) {
  const desk = useDesk(stage);
  const lines = s.build.intros ?? [];
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const used = desk.marks().used ?? lines.find((l) => l === usedLine()) ?? null;
  const line = used ?? lines[at % lines.length] ?? "";
  if (!line) return null;
  const another = () => {
    const next = (at + 1) % lines.length;
    setAt(next);
    stage.say(lines[next]!);
  };
  const use = async () => {
    if (busy) return;
    setBusy(true);
    const got = await saveIntroAction(line).catch(() => null);
    setBusy(false);
    if (!got?.ok) return stage.say(got?.error ?? "We couldn’t save that line just now. Try again in a moment.");
    try {
      sessionStorage.setItem(USED, line);
    } catch {
      // Private windows can refuse. The line is on their page either way.
    }
    desk.mark({ used: line });
    stage.say("Your intro is on your page.");
  };
  return (
    <div className="start-line">
      <p data-words>{line}</p>
      {!used && (
        <div className="start-line-ways">
          <span className="start-small" data-words>
            Suggested
          </span>
          <button type="button" className="start-pill" data-round onClick={() => void use()} aria-busy={busy || undefined}>
            Use this line
          </button>
          {lines.length > 1 && (
            <button type="button" className="start-pill" data-round onClick={another}>
              Try another line
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---- under the frames ----

/** Under the frames once the page is finished: what the project says. The build and the drop belong to the page, so they are kept here. */
export function Below({ s, stage }: At) {
  const desk = useDesk(stage);
  useEffect(() => startBuild(stage), [stage]);
  const ids = s.files.map((f) => f.id).join();
  useEffect(() => void desk.wake(), [desk, ids]);
  useEffect(() => {
    let id = requestAnimationFrame(() => (id = requestAnimationFrame(desk.opened)));
    return () => cancelAnimationFrame(id);
  }, [desk]);
  const { home } = s;
  const { work } = desk.marks();
  return (
    <>
      <Drop stage={stage} />
      {s.step === "done" && s.build.project && home && (
        <div className="start-below">
          <div>
            <h2>{home.title}</h2>
            {home.summary && home.summary !== work?.findings[0] && <p>{home.summary}</p>}
          </div>
          {!!work?.findings.length && (
            <div>
              <h2>What I found</h2>
              <ul>
                {work.findings.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          {work?.next && (
            <div>
              <h2>What I’d do next</h2>
              <ul>
                <li>{work.next}</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}

const never = () => () => {};
/** The whole window takes a file, or a folder, while their work can still be added. */
function Drop({ stage }: { stage: Stage }) {
  const [over, setOver] = useState(false);
  const here = useSyncExternalStore(never, () => true, () => false);
  useEffect(() => {
    let off = 0;
    const files = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes("Files");
    const drag = (e: DragEvent) => {
      if (!files(e)) return;
      // A file dropped anywhere on the start never opens in place of it.
      e.preventDefault();
      const takes = takesDrops(stage);
      if (e.dataTransfer) e.dataTransfer.dropEffect = takes ? "copy" : "none";
      setOver(takes);
      clearTimeout(off);
      off = window.setTimeout(() => setOver(false), 200);
    };
    const drop = (e: DragEvent) => {
      if (!files(e)) return;
      e.preventDefault();
      setOver(false);
      if (!takesDrops(stage) || !e.dataTransfer) return;
      const items = [...e.dataTransfer.items].flatMap((i) => i.webkitGetAsEntry?.() ?? []);
      const loose = [...e.dataTransfer.files];
      void (items.some((i) => i.isDirectory) ? walkEntries(items, MAX_ENTRIES) : Promise.resolve(loose)).then((got) => dropFiles(stage, got));
    };
    addEventListener("dragover", drag);
    addEventListener("drop", drop);
    return () => {
      clearTimeout(off);
      removeEventListener("dragover", drag);
      removeEventListener("drop", drop);
    };
  }, [stage]);
  const home = here ? document.querySelector("main.start") : null;
  return home && over ? createPortal(<div className="start-veil" aria-hidden>Drop it anywhere</div>, home) : null;
}
