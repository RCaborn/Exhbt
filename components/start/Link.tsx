"use client";

import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { Spinner } from "@astryxdesign/core/Spinner";
import { TextInput } from "@astryxdesign/core/TextInput";
import { PLAN_NAMES } from "@/lib/entitlements";
import { APEX, usernameClaimProblem } from "@/lib/hosts";
import { linkShape, tidyLink } from "@/lib/link-suggest";
import { firstName, whyNot, type StartState } from "@/lib/start/state";
import { JadeTick } from "./Choices";
import { lift, takeLifted } from "./lift";
import { freeOnes, ideasFor, linkCheck, type LinkCheck } from "./link-check";
import { Panel } from "./Panel";
import type { ScreenProps, Stage } from "./stage";
import "./link.css";

const HOST = `.${APEX}`;
/** The most the field takes before it is tidied: an address pasted whole. */
const TYPED_MAX = { maxLength: 60 };

// ---- how large the address is set ----

const gauge = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
const TIGHT = 0.025;
const widthOf = (text: string, px: number) => {
  if (!gauge) return 0;
  gauge.font = `600 ${px}px "Bricolage Grotesque Variable", sans-serif`;
  return gauge.measureText(text).width - text.length * px * TIGHT + 2;
};
/** Its size where there is room for it. A laptop's sheet is narrower than a tablet's. */
const baseSize = () => {
  const [w, h] = [innerWidth, innerHeight];
  if (w >= 1024) return 38;
  if (w >= 640 && h <= 520) return 30;
  return w >= 700 ? 40 : w < 360 ? 30 : 36;
};
type Set = { px: number; two: boolean; width: number };
/** As large as one line allows. When it can't be one line the host drops underneath, and the name shrinks until it fits. */
function setAt(text: string, room: number, base: number): Set {
  let px = base;
  while (px > 28 && widthOf(text, px) + widthOf(HOST, px) > room) px--;
  const two = widthOf(text, px) + widthOf(HOST, px) > room;
  if (two) {
    px = Math.min(base, 32);
    while (px > 16 && widthOf(text, px) > room) px--;
  }
  return { px, two, width: Math.min(room, Math.ceil(widthOf(text, px))) };
}

/** The address itself, large, with their part of it to type in. Pressing anywhere on it puts the cursor at the end of the name. */
function AddressField({ label, value, onType, wrong }: { label: string; value: string; onType: (typed: string) => void; wrong: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [room, setRoom] = useState<{ width: number; base: number } | null>(null);
  /** What a keyboard is still putting together, where tidying it would break its word. */
  const [raw, setRaw] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setRoom({ width: el.clientWidth, base: baseSize() });
    measure();
    void document.fonts?.ready.then(measure);
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    // The ring round it is for someone on the keyboard. A browser gives every text field one, however it was reached.
    const key = (e: KeyboardEvent) => e.key === "Tab" && el.setAttribute("data-keys", "");
    const press = () => el.removeAttribute("data-keys");
    addEventListener("keydown", key, true);
    addEventListener("pointerdown", press, true);
    return () => {
      watch.disconnect();
      removeEventListener("keydown", key, true);
      removeEventListener("pointerdown", press, true);
    };
  }, []);

  const shown = raw ?? value;
  const set = useMemo(() => (room ? setAt(shown || "your-name", room.width, room.base) : null), [shown, room]);
  const type = (typed: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const tidy = tidyLink(typed);
    const composing = (e.nativeEvent as InputEvent).isComposing;
    if (tidy !== typed && !composing) {
      // Tidied in place, so the cursor stays where they are typing.
      const after = typed.length - (e.target.selectionEnd ?? typed.length);
      e.target.value = tidy;
      const at = Math.max(0, tidy.length - after);
      e.target.setSelectionRange(at, at);
    }
    setRaw(composing && tidy !== typed ? typed : null);
    onType(tidy);
  };
  const toEnd = (e: React.PointerEvent) => {
    if (e.target === input.current) return;
    e.preventDefault();
    input.current!.focus({ preventScroll: true });
    input.current!.setSelectionRange(99, 99);
  };
  return (
    <>
      <div ref={box} className="start-addr" data-field="link" data-two={set?.two ? "" : undefined} style={set ? { fontSize: set.px } : undefined} onPointerDown={toEnd} onMouseDown={(e) => e.target !== input.current && e.preventDefault()}>
        <span className="start-addr-name" style={set ? { width: set.width } : undefined}>
          <TextInput
            ref={input}
            id="start-link"
            label={label}
            isLabelHidden
            value={shown}
            onChange={type}
            onCompositionEnd={() => setRaw(null)}
            placeholder="your-name"
            autoCapitalize="none"
            hasAutoCorrect={false}
            hasSpellCheck={false}
            autoComplete="off"
            enterKeyHint="go"
            {...TYPED_MAX}
            aria-describedby={wrong ? "start-problem" : "start-link-said"}
            status={wrong ? { type: "error" } : undefined}
            statusVariant="detached"
          />
        </span>
        <b aria-hidden>{HOST}</b>
      </div>
      <div className="start-rule" />
    </>
  );
}

// ---- the line under it ----

type Said = { state: "wait" | "empty" | "bad" | "taken" | "yours" | "unsure" | "free"; line: string; more?: string };

/** What the line under the address says. "Nobody has it yet" only once the server has said so of this very name. */
function saidOf(s: StartState, others: boolean, ideas: boolean, paymentsOpen: boolean): Said {
  const { link } = s;
  if (!link) return { state: "empty", line: ideas ? "Type a name, or tap one below." : "A link uses a to z, numbers and hyphens. Type your name in those letters." };
  const shape = linkShape(link);
  if (shape) return { state: "bad", line: shape };
  const said = usernameClaimProblem(link) ? "not-free" : s.linkSaid?.link === link ? s.linkSaid.said : null;
  if (said === "not-free") return { state: "taken", line: others ? "That one isn\u2019t free. Try one of these." : `${link} isn\u2019t free. Add a surname or a word you like.` };
  if (said === "yours") return { state: "yours", line: "This one\u2019s already yours." };
  if (said === "unsure") return { state: "unsure", line: `We can\u2019t check that right now. Carry on and we\u2019ll check it ${s.who.signedIn ? "next" : "when you sign up"}.` };
  if (!said) return { state: "wait", line: "Checking" };
  const keeps = s.who.signedIn ? "" : "A free account keeps it for you. ";
  const online = s.who.plan === PLAN_NAMES.free ? `Your page goes online with ${PLAN_NAMES.premium}${paymentsOpen ? "" : ", once payments open"}.` : "";
  return { state: "free", line: "Nobody has it yet.", more: keeps + online };
}

/** The names that can be had, one press each. Those that don't fit on the one line are left off. */
function Names({ names, onPick, waiting }: { names: string[]; onPick: (name: string) => void; waiting: boolean }) {
  const row = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState<{ of: string; n: number } | null>(null);
  const key = names.join();
  const shown = cut?.of === key ? names.slice(0, cut.n) : names;
  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const edge = el.getBoundingClientRect().right + 0.5;
    const n = Math.max(1, [...el.children].filter((c) => c.getBoundingClientRect().right <= edge).length);
    if (n < el.children.length) setCut({ of: key, n });
  }, [key]);
  if (!names.length) return waiting ? <div className="start-names" aria-hidden /> : null;
  return (
    <div ref={row} role="group" aria-label="Free links" className="start-names" onMouseDown={(e) => e.preventDefault()}>
      {shown.map((n) => (
        <button key={n} type="button" className="start-pill" onClick={() => onPick(n)}>
          <span>{n}</span>
        </button>
      ))}
    </div>
  );
}

// ---- the screen ----

const addr = () => document.querySelector<HTMLElement>(".start-addr");

/** Remembers where the address is on the sheet, so it can fly to their page. */
function liftFrom(stage: Stage) {
  const el = addr();
  const name = el?.querySelector("input")?.getBoundingClientRect();
  if (el && name) lift(stage, { link: stage.get().link, left: name.left, middle: name.top + name.height / 2, px: parseFloat(getComputedStyle(el).fontSize) });
}

/**
 * Question five: their link, on the page as it will read. We fill in the first of theirs that is free, and the server is
 * asked again as they type (./link-check.ts). "Make it mine" while it is being asked goes on as soon as it knows.
 *
 * It stays up with `screen` "saving", its button waiting, while there is nothing to build and the answers are stored.
 */
export function Link({ screen, s, look, stage }: ScreenProps) {
  const asking = screen === "link";
  const name = s.name.trim() || stage.known.account?.name.trim() || "";
  const ideas = useMemo(() => ideasFor(s, name), [s, name]);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const [opened, setOpened] = useState(false);
  const [wants, setWants] = useState(false);
  /** The link they pressed "Make it mine" on while it was being asked about. */
  const wanted = useRef<string | null>(null);
  const check = useRef<LinkCheck | null>(null);
  const want = (link: string | null) => {
    wanted.current = link;
    setWants(link !== null);
  };

  const others = freeOnes(ideas, s.link);
  const saidNow = (now: StartState) => saidOf(now, freeOnes(ideas, now.link).length > 0, ideas.names.length > 0 || !!ideas.chip, stage.known.paymentsOpen);
  const said = saidNow(s);

  const goOn = () => {
    liftFrom(stage);
    if (!stage.next()) takeLifted(stage);
  };
  const next = () => {
    const now = stage.get();
    const no = whyNot(now, new Date());
    if (!no) return goOn();
    if (said.state === "wait") {
      want(now.link);
      return check.current?.soon(0);
    }
    // One sentence, in one place: the line under the address gives way to it. With names to press, a phone's keyboard stays down.
    const line = now.link ? said.line : "Type the link you want, or pick one later.";
    if (others.length && !matchMedia("(pointer: fine)").matches) stage.look({ problem: { field: "link", say: line } });
    else stage.problem("link", line);
  };
  const settled = useRef(() => {});
  useEffect(() => {
    settled.current = () => {
      const now = stage.get();
      const { state, line } = saidNow(now);
      const pressed = wanted.current === now.link;
      want(null);
      if (pressed && !whyNot(now, new Date())) return goOn();
      stage.say(state === "free" ? `${now.link}${HOST} is free.` : state === "taken" ? `${now.link} isn\u2019t free.` : line);
    };
  });

  useEffect(() => {
    if (!asking) return;
    const now = stage.get();
    // They said "later" and have come back to it.
    if (now.noLink) stage.dispatch({ do: "link", link: now.link, typed: now.linkTyped });
    const first = ideasFor(now, name).names[0];
    if (!now.link && !now.linkTyped && first) stage.dispatch({ do: "link", link: first }, addr());
    const c = (check.current = linkCheck(stage, name, { settled: () => settled.current(), heard: again }));
    void c.open().finally(() => setOpened(true));
    const online = () => stage.get().linkSaid?.said === "unsure" && void c.open();
    addEventListener("online", online);
    return () => {
      c.end();
      removeEventListener("online", online);
    };
  }, [stage, asking, name]);

  const change = (link: string, from?: Element | null) => {
    want(null);
    stage.dispatch({ do: "link", link, typed: true }, from);
  };
  const type = (link: string) => {
    if (link === stage.get().link) return;
    change(link);
    check.current?.soon(350);
  };
  const pick = (link: string) => {
    change(link, addr());
    check.current?.soon(0);
    const to = matchMedia("(pointer: fine)").matches ? ".start-addr input" : ".start-go";
    document.querySelector<HTMLElement>(to)?.focus({ preventScroll: true });
  };

  const first = firstName({ name });
  const q = first ? `Pick your link, ${first}` : "Pick your link";
  const problem = look.problem?.field === "link" ? look.problem.say : null;
  const stuck = !asking && s.trouble ? (s.trouble.say ?? (s.trouble.kind === "offline" ? "You\u2019re offline. We\u2019ll carry on when you\u2019re back." : "We couldn\u2019t save your answers just now. They\u2019re still in this browser. Try again in a moment.")) : null;
  // Nothing of theirs to show here: they are only being stored.
  if (!asking && (!s.link || s.who.link)) return <Panel q="Saving your answers" go={stuck ? "Try again" : "Saving"} busy={!stuck} onNext={() => stuck && stage.dispatch({ do: "again" })} problem={stuck} />;
  return (
    <Panel
      q={q}
      go={stuck ? "Try again" : "Make it mine"}
      busy={wants || (!asking && !stuck)}
      onNext={() => (asking ? next() : stuck && stage.dispatch({ do: "again" }))}
      problem={problem ?? stuck}
      ways={asking ? [{ label: "I\u2019ll pick a link later", onClick: () => stage.dispatch({ do: "link-later" }) }] : undefined}
    >
      <AddressField label={q} value={s.link} onType={asking ? type : () => {}} wrong={!!problem} />
      {!problem && asking && (
        <p id="start-link-said" className="start-link-said" data-said={said.state} data-long={said.more || (said.state === "wait" && !opened) ? (stage.known.paymentsOpen ? "open" : "") : undefined}>
          {said.state === "wait" && <Spinner size="md" shade="subtle" aria-hidden />}
          {(said.state === "free" || said.state === "yours") && <JadeTick key={s.link} />}
          <span>
            <b>{said.line}</b>
            {said.more && <span className="start-link-more"> {said.more}</span>}
          </span>
        </p>
      )}
      {asking && <Names names={others} onPick={pick} waiting={!opened && ideas.names.length > 0} />}
    </Panel>
  );
}
