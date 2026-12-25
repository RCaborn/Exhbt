"use client";

import { useState } from "react";
import { saveForLaterAction } from "@/app/(start)/build/actions";
import { curly } from "@/lib/start/build-words";
import { PLAN_NAMES } from "@/lib/entitlements";
import { usable } from "@/lib/start/state";
import { uploadTime } from "./build-run";
import { deskOf } from "./files";
import { inTime } from "./in-time";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** In place of adding work, for somebody who can't have another draft now. Said before anything is sent. */
export function Full({ s, stage }: ScreenProps) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { draft, plan } = s.who;
  if (draft.ok) return null;
  const files = usable(s).filter((f) => f.status === "ready");
  const [your, them] = files.length > 1 ? ["Your files are", "your files"] : ["Your file is", "your file"];
  const later = { label: files.length ? "Not now" : "I’ll add work later", onClick: () => stage.dispatch({ do: "work-later" }) };
  const open = () => stage.leave("/portfolio");

  if (draft.why === "room") {
    return (
      <Panel q={`You already have ${s.who.projects > 1 ? `${s.who.projects} projects` : "a project"} on ${plan}`} glass="solid" go="Open my exhbt" onNext={open} ways={[{ label: "Clear them", onClick: () => stage.leave("/portfolio", false) }]}>
        <p className="start-hint">Your answers are still here.</p>
      </Panel>
    );
  }
  if (draft.why === "connection") {
    return (
      <Panel q="Try again tomorrow" glass="solid" go="Open my exhbt" onNext={open} ways={[later]}>
        <p className="start-hint">
          That’s today’s limit for new drafts from this connection. {files.length > 0 && `${your} still in this browser.`}
        </p>
      </Panel>
    );
  }

  const until = draft.freeAt ? ` until ${day(draft.freeAt)}` : "";
  const said = plan === PLAN_NAMES.free ? `Your free draft is used${until}.` : curly(draft.reason);
  /** The files go to their account and into an empty project that has the first one's name. */
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const { storeFile } = await import("@/lib/draft-intake");
      const desk = deskOf(stage);
      for (const f of files) {
        if (f.fileId) continue;
        await desk.load(f);
        const file = desk.paper(f.id)?.file;
        if (file) stage.dispatch({ do: "stored", id: f.id, fileId: await storeFile(file, { signal: uploadTime(file.size) }) });
      }
      const ids = stage.get().files.flatMap((f) => (files.some((x) => x.id === f.id) && f.fileId ? [f.fileId] : []));
      const saved = await inTime(saveForLaterAction({ buildId: s.build.id, title: files[0]!.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "), fileIds: ids }), 20_000);
      if (saved.ok) return stage.leave(`/exhbts/${saved.id}/edit`, false);
      setProblem(curly(saved.error));
    } catch {
      setProblem(`We couldn’t save ${them} just now. Nothing was lost. Try again in a moment.`);
    }
    setBusy(false);
  };
  return files.length ? (
    <Panel q="Save it for later" glass="solid" go="Save it" busy={busy} onNext={() => void save()} ways={[later]} problem={problem}>
      <p className="start-hint">
        {said} We can save {them} as a project for you to write up.
      </p>
    </Panel>
  ) : (
    <Panel q="Add work later" glass="solid" go="Carry on" onNext={later.onClick}>
      <p className="start-hint">{said}</p>
    </Panel>
  );
}
