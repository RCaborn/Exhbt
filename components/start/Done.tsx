"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { portfolioHost } from "@/lib/hosts";
import { PLAN_NAMES, priceEach, TRIAL_DAYS } from "@/lib/entitlements";
import { curly } from "@/lib/start/build-words";
import { dropKept } from "@/lib/start/keep-files";
import { firstName } from "@/lib/start/state";
import { TRIAL_OF_IT } from "@/lib/trial-words";
import { count } from "./build-run";
import { JadeTick } from "./Choices";
import { Panel } from "./Panel";
import type { ScreenProps } from "./stage";
import { Whole } from "./Whole";

const PRIVATE = "Only you can see it for now.";

function Next({ title, small, done, plain, onClick }: { title: string; small: string; done?: boolean; plain?: boolean; onClick: (e: React.MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <li>
      <button type="button" className="start-pill start-next" data-plain={plain ? "" : undefined} onClick={onClick}>
        {!plain && (done ? <JadeTick className="start-ring" /> : <i aria-hidden className="start-ring" />)}
        <span>
          <b>{title}</b>
          <small>{small}</small>
        </span>
        <ChevronRight aria-hidden size={16} strokeWidth={2} />
      </button>
    </li>
  );
}

/** The page is finished and whole, with one line under it. "What’s next" opens the few things worth doing. */
export function Done({ s, look, stage }: ScreenProps) {
  const [online, setOnline] = useState(false);
  const [busy, setBusy] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const { project } = s.build;
  const first = firstName(s);
  const link = s.who.link || (s.build.link === "yours" ? s.link : "");
  const free = s.who.plan === PLAN_NAMES.free;

  // Their files are in their account now, so this browser lets go of them. The answers stay until they go to their page.
  const ids = project ? s.files.map((f) => f.id).join() : "";
  useEffect(() => {
    for (const id of ids.split(",").filter(Boolean)) void dropKept(id);
  }, [ids]);

  const fold = (open: boolean) => {
    setOnline(false);
    stage.look({ open, problem: null });
    document.getElementById("start-q")?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!look.open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && fold(false);
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  const edit = (to: "read" | "online") => {
    count({ name: "build_next", to });
    stage.leave(`/exhbts/${project!.id}/edit`);
  };
  const took = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || busy) return;
    setBusy(true);
    stage.look({ problem: null });
    const { addPhoto } = await import("./photo");
    const got = await addPhoto(file);
    setBusy(false);
    if ("error" in got) return stage.look({ problem: { field: "photo", say: curly(got.error) } });
    stage.look({ photo: got.url });
    stage.say("Photo added.");
  };
  const pick = () => {
    count({ name: "build_next", to: "photo" });
    photo.current?.click();
  };
  const input = <input ref={photo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => void took(e)} data-pick="photo" />;
  const problem = look.problem?.say;

  if (!project) {
    return (
      <Panel
        level={2}
        shape="end"
        glass="solid"
        q={first ? `Your exhbt has a start, ${first}` : "Your exhbt has a start"}
        go="Add your first project"
        onNext={() => {
          count({ name: "build_next", to: "project" });
          stage.dispatch({ do: "go", step: "work", now: new Date() });
        }}
        ways={[
          { label: look.photo ? "Change your photo" : "Add a photo", onClick: pick },
          {
            label: "See my exhbt",
            onClick: () => {
              count({ name: "build_next", to: "exhbt" });
              stage.leave("/portfolio", false);
            },
          },
        ]}
        problem={problem}
      >
        <p className="start-hint">{PRIVATE}</p>
        <ul className="start-nexts" data-one>
          <Next
            plain
            title="Get project ideas"
            small="For the job you want."
            onClick={() => {
              count({ name: "build_next", to: "ideas" });
              stage.leave("/roadmap/new");
            }}
          />
        </ul>
        {input}
      </Panel>
    );
  }

  if (online) {
    const host = link && portfolioHost(link);
    const price = priceEach("premium");
    if (s.who.trial)
      return (
        <Panel level={2} shape="end" glass="solid" q="Your exhbt is private on Free" go="Put it online" onNext={() => stage.leave("/account/billing")} ways={[{ label: "Not now", onClick: () => fold(true) }]}>
          <p className="start-hint">
            <Whole>{`Only you can see your exhbt for now. ${host ? `${host} is reserved for you, and you can put your exhbt online there with ${TRIAL_OF_IT}.` : `You can put it online with ${TRIAL_OF_IT}.`}`}</Whole>
          </p>
        </Panel>
      );
    if (!stage.known.paymentsOpen || !price) {
      return (
        <Panel level={2} shape="end" glass="solid" q="Your exhbt is private on Free" go="OK" onNext={() => fold(true)}>
          <p className="start-hint">
            <Whole>{`Only you can see your exhbt for now. ${host ? `${host} is reserved for you, and Premium will put your exhbt online there once payments open.` : "Premium will put it online once payments open. You’ll pick a link first."}`}</Whole>
          </p>
        </Panel>
      );
    }
    return (
      <Panel level={2} shape="end" glass="solid" q="Your exhbt is private on Free" go="Put it online" onNext={() => stage.leave("/account/billing")} ways={[{ label: "Not now", onClick: () => fold(true) }]}>
        <p className="start-hint">
          <Whole>{`Only you can see your exhbt for now. ${host ? `${host} is reserved for you, and Premium puts your exhbt online there for ${price}.` : `Premium puts it online, for ${price}.`}`}</Whole>
        </p>
      </Panel>
    );
  }

  const { flagged } = project;
  const wantsLink = !s.who.link && !s.noLink && (s.build.link === "taken" || s.build.link === "refused");
  return (
    <Panel
      level={2}
      shape={look.open ? "wide" : "fold"}
      glass="solid"
      q={first ? `Here’s your exhbt, ${first}` : "Here’s your exhbt"}
      go={look.open ? "See my exhbt" : "What’s next"}
      onNext={() => {
        if (!look.open) return fold(true);
        count({ name: "build_next", to: "exhbt" });
        stage.leave("/portfolio", false);
      }}
      problem={problem}
    >
      <p className="start-hint">{PRIVATE}</p>
      <ul className="start-nexts" data-n={wantsLink ? 4 : 3}>
        {wantsLink && (
          <Next
            title="Pick your link"
            small={s.build.link === "taken" ? `${s.link} was taken.` : `We couldn’t reserve ${s.link}.`}
            onClick={() => {
              count({ name: "build_next", to: "link" });
              stage.dispatch({ do: "go", step: "link", now: new Date() });
            }}
          />
        )}
        <Next title={flagged ? `Check ${flagged} ${flagged === 1 ? "number" : "numbers"}` : "Read it through"} small={flagged ? `We couldn’t find ${flagged === 1 ? "it" : "them"} in your file.` : "A first draft to check."} onClick={() => edit("read")} />
        <Next title={look.photo ? "Photo added" : "Add a photo"} small={busy ? "Saving your photo" : look.photo ? "Press to change it." : "Your initials show until you do."} done={!!look.photo} onClick={pick} />
        <Next
          title="Put it online"
          small={!free ? (flagged ? "Check the numbers first." : "On its own link, for anyone you send it to.") : s.who.trial ? `Free for ${TRIAL_DAYS} days.` : stage.known.paymentsOpen ? "With Premium." : "With Premium, once payments open."}
          onClick={() => {
            if (!free) return edit("online");
            count({ name: "build_next", to: "online" });
            setOnline(true);
            document.getElementById("start-q")?.focus({ preventScroll: true });
          }}
        />
      </ul>
      {input}
    </Panel>
  );
}
