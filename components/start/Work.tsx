"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { MB } from "@/lib/draft-limits";
import { DOC_ACCEPT } from "@/lib/doc-readers";
import { ENTITLEMENTS } from "@/lib/entitlements";
import { curly } from "@/lib/start/build-words";
import { countsLine, shortName } from "@/lib/start/files";
import { usable, type StartFile } from "@/lib/start/state";
import { Saving } from "./Asides";
import { deskOf, SAMPLE, useDesk, type Desk } from "./files";
import { Full } from "./Full";
import { Panel } from "./Panel";
import type { ScreenProps, Stage } from "./stage";

const inWords = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** What Free has, from its own table. A paid plan has enough that nobody has to choose. */
const freeLine = () => {
  const n = ENTITLEMENTS.free.draftsPer30Days;
  return `Free writes up ${inWords[n] ?? n} ${n === 1 ? "project" : "projects"} every 30 days, so pick your best.`;
};
/** A whole folder can be chosen with a mouse. A phone's own picker has none to give. */
const takesFolders = () => typeof window !== "undefined" && "webkitdirectory" in HTMLInputElement.prototype && matchMedia("(pointer: fine)").matches && !/android|iphone|ipad/i.test(navigator.userAgent);
/** Rows shown before the rest are folded away. */
const ROWS = 3;

/** Question four: their work. `screen` is "full" when they can't have another draft, and `s.who.draft` says why. */
export function Work(props: ScreenProps) {
  if (props.screen === "full") return <Full {...props} />;
  return props.screen === "saving" && props.s.trouble ? <Saving {...props} /> : <Add {...props} />;
}

function Add({ screen, s, look, stage }: ScreenProps) {
  const saving = screen === "saving";
  const desk = useDesk(stage);
  const file = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [folders] = useState(takesFolders);
  const [all, setAll] = useState(false);
  const [sampleFailed, setSampleFailed] = useState(false);
  const pick = () => file.current?.click();
  const later = () => {
    desk.dropSample();
    stage.dispatch({ do: "work-later" });
  };
  const took = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    // The same file can be chosen again after it has been taken off.
    e.target.value = "";
    setSampleFailed(false);
    void desk.add(files);
  };
  const inputs = (
    <>
      <input ref={file} type="file" multiple accept={DOC_ACCEPT} hidden onChange={took} data-pick="file" />
      <input ref={folder} type="file" multiple hidden onChange={took} data-pick="folder" {...{ webkitdirectory: "" }} />
    </>
  );
  const later1 = { label: "I’ll add work later", onClick: later };
  const say = look.problem ? curly(look.problem.say) : sampleFailed ? "We couldn’t open the sample just now. Choose a file of your own." : null;

  if (!s.files.length && desk.sample() !== "off") {
    const on = desk.sample() === "on";
    return (
      <Panel q="Add one piece of work" go="Choose a file" onNext={pick} problem={say} ways={[{ label: "Take the sample off", onClick: () => desk.dropSample() }, later1]}>
        <ul className="start-files">
          <li className="start-file">
            <Thumb desk={desk} id={SAMPLE.id} name={SAMPLE.name} />
            <span>
              <b>{SAMPLE.name}</b>
              <small>{on ? countsLine(desk.sampleCounts()) : "Reading"}</small>
            </span>
          </li>
        </ul>
        <p className="start-hint start-after">This one is ours, to show how your page takes a file. Choose your own to carry on.</p>
        {inputs}
      </Panel>
    );
  }
  if (!s.files.length) {
    const kinds = `PDF, Word, PowerPoint or a spreadsheet, up to ${Math.floor(s.who.perFileBytes / MB)} MB.`;
    return (
      <Panel
        q="Add one piece of work"
        go="Choose a file"
        busy={saving}
        onNext={pick}
        side={folders ? { label: "Choose a folder", onClick: () => folder.current?.click() } : undefined}
        under={s.who.plan === "Free" ? freeLine() : null}
        ways={[{ label: "Try a sample file", onClick: () => void desk.trySample().then((ok) => setSampleFailed(!ok)) }, later1]}
        problem={say}
      >
        <p className="start-hint">An essay, a report, slides or a poster.</p>
        {/* The whole window takes a drop. This says so, where there is a mouse to drop with. */}
        <div className="start-zone">
          <p>Drop a file or a folder here</p>
          <p className="start-small">{kinds}</p>
        </div>
        <p className="start-hint start-kinds">{kinds}</p>
        <p className="start-hint">Read on this device. Nothing is sent until you sign up.</p>
        {inputs}
      </Panel>
    );
  }

  // What needs an answer from them comes first, so it is never one of the rows folded away.
  const rows = [...s.files].sort((a, b) => +(b.status === "scan") - +(a.status === "scan"));
  const shown = all || rows.length <= ROWS + 1 ? rows : rows.slice(0, ROWS);
  return (
    <Panel q="Add one piece of work" go="Continue" busy={saving} onNext={() => stage.next()} problem={say} ways={[{ label: "Add another file", onClick: pick }, ...(usable(s).length ? [] : [later1])]}>
      <ul className="start-files">
        {shown.map((f) => (
          <FileRow key={f.id} f={f} desk={desk} signedIn={s.who.signedIn} />
        ))}
        {shown.length < rows.length && (
          <li className="start-another">
            <button type="button" className="start-link" onClick={() => setAll(true)}>
              {rows.length - shown.length} more
            </button>
          </li>
        )}
      </ul>
      {!look.holds && <p className="start-hint start-after">Keep this tab open. This browser won’t hold your file while you’re away.</p>}
      {usable(s).length > 1 && <p className="start-hint start-after">Several files become one project.</p>}
      {s.left && <p className="start-small start-after">{curly(s.left)}</p>}
      {inputs}
    </Panel>
  );
}

const kindOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.slice(0, 4).toUpperCase() : "FILE");

function Thumb({ desk, id, name }: { desk: Desk; id: string; name: string }) {
  const face = desk.paper(id)?.face;
  return (
    <span className="start-thumb" aria-hidden style={face ? { backgroundImage: `url(${face.url})` } : undefined}>
      {!face && kindOf(name)}
    </span>
  );
}

function FileRow({ f, desk, signedIn }: { f: StartFile; desk: Desk; signedIn: boolean }) {
  const [asks, setAsks] = useState(false);
  const paper = desk.paper(f.id);
  const photo = paper?.needs === "image";
  const what =
    f.status === "reading" ? (paper?.at ? `Reading page ${paper.at} of ${paper.pages.toLocaleString("en-GB")}` : "Reading")
    : f.status === "ready" ? countsLine(f.counts)
    : f.status === "agreed" ? (signedIn ? "We’ll read it when you carry on." : "We’ll read it once you’ve signed up.")
    : f.status === "bad" ? curly(f.why)
    : `This is a ${photo ? "photo" : "scan"}, so your device can’t read it. Add the typed version if you have it. ${signedIn ? "We can read it for you." : "We can read it once you’ve signed up."}`;
  const off = (e: React.MouseEvent<HTMLButtonElement>) => {
    // The keyboard goes to the next row's own button, or back to the question.
    const row = e.currentTarget.closest("li");
    const next = (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector("button");
    desk.remove([f.id]);
    (next ?? document.getElementById("start-q"))?.focus({ preventScroll: true });
  };
  return (
    <li className="start-file" data-file={f.id} data-status={f.status}>
      <Thumb desk={desk} id={f.id} name={f.name} />
      <span>
        <b title={f.name}>{shortName(f.name)}</b>
        <small>{what}</small>
        {f.status === "reading" && <i className="start-reading" aria-hidden />}
      </span>
      <button type="button" className="start-icon" aria-label={`Remove ${f.name}`} onClick={off}>
        <X aria-hidden size={18} strokeWidth={2} />
      </button>
      {f.status === "scan" && (
        <div className="start-consent">
          {asks ? (
            <>
              <p>
                {photo
                  ? "We can send it to our AI reader, which turns it into text and checks whether it should be the main picture for your project. Only the text, a short description and a caption come back. The file stays private to you."
                  : "We can send it to our AI reader, which turns it into text and looks for a figure for your project, such as a graph. Only the text, where the figure is, a short description and a caption come back. The file stays private to you."}
              </p>
              <Button size="sm" onClick={() => desk.agree(f.id)}>
                Read it for me
              </Button>
            </>
          ) : (
            <Button size="sm" onClick={() => setAsks(true)}>
              {signedIn ? "Read it for me" : "Read it after I sign up"}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/** Files dragged onto the window, on any screen where their work can still be added. */
export function takesDrops(stage: Stage): boolean {
  const s = stage.get();
  return !s.aside && !s.whose && (s.step === "work" || (!s.build.begun && (s.step === "heading" || s.step === "studying"))) && s.who.draft.ok;
}
export const dropFiles = (stage: Stage, files: File[]) => void deskOf(stage).add(files);
