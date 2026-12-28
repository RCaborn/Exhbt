"use client";

import "../css/job-lines.css";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Spinner } from "@astryxdesign/core/Spinner";
import { TextArea } from "@astryxdesign/core/TextArea";
import { useToast } from "@astryxdesign/core/Toast";
import { noteJobLinkCopied } from "@/app/(app)/job-links/actions";
import type { JobPage } from "@/app/(app)/portfolio/load";
import { useAtom } from "@/components/exhbt-editor/atom";
import { BlockText } from "@/components/exhbt-editor/fields/InlineText";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { allText, cardKey, cardText, dropLine, LINE_CHARS, named, partsOf, typeLine, upFirst } from "@/lib/jobs/cards";
import type { JobCard } from "@/lib/jobs/lines";
import { fieldId } from "../fields/issue";
import { hereOf } from "../refresh/here";
import { usePortfolioApi, usePortfolioData, usePortfolioJob, usePortfolioJobLines, useRuntime } from "../runtime";
import { jobLinePath } from "../runtime-core";
import { askForLines, askingOf, awaited, openOf } from "./ask-lines";
import { useJobLive } from "./live";
import { J } from "./words";

/*
 * The lines for a job, which only the student sees (decision 0067): short lines from their own projects over what the advert asks
 * for, to check, change and copy into a CV, a form or an email. Under the link's own row in the editor and over the page, never with
 * "See as a visitor". Where no project shows something the advert asks for, the card says so, and a line of their own goes there.
 *
 * Each line is typed where it stands. What they change, take out or add is theirs: it is saved with the link's page, Undo takes it
 * back, and lines written again leave it alone. The words of it are all in words.ts, and what a change does to the cards in
 * lib/jobs/cards.ts.
 */

const W = J.lines;
type Copying = (text: string, said: string) => Promise<boolean>;

export function JobLines({ link, shown }: { link: JobPage; shown: number }): ReactNode {
  const cards = usePortfolioJobLines(link.id);
  const asking = useAtom(askingOf(useRuntime()), (a) => a[link.id]);
  if (!link.forLines || (!link.forLines.advert && !cards?.length && !asking)) return null;
  return <Panel link={link} cards={cards} advert={link.forLines.advert} young={link.forLines.young} shown={shown} />;
}

function Panel({ link, cards, advert, young, shown }: { link: JobPage; cards: JobCard[] | undefined; advert: boolean; young: boolean; shown: number }): ReactNode {
  const { id } = link;
  const rt = useRuntime();
  const api = usePortfolioApi();
  const data = usePortfolioData();
  const live = useJobLive()(link);
  const asking = useAtom(askingOf(rt), (a) => a[id]);
  const picks = usePortfolioJob(id)?.picks;
  const { owner } = data;

  // Only where it starts: turning the link on, or taking in newer data, never folds it under a finger.
  const [first] = useState(!live || young);
  const open = useAtom(openOf(rt), (o) => o[id]) ?? first;

  // By itself once, for a link still being made: one that has never been on, and never had lines. Or an answer from a visit before.
  // Not while the page offers back what an earlier visit left unsaved: its lines may be in it, and would be written over.
  const making = advert && !live && link.viewCount === 0 && cards === undefined && asking === undefined;
  const offered = useAtom(hereOf(rt), (h) => h.unsaved);
  useEffect(() => {
    // Read now: the offer is made after this was drawn (KeptOffer, Notices.tsx).
    if (hereOf(rt).get().unsaved) return;
    if (making || (awaited(owner, id) && askingOf(rt).get()[id] === undefined)) void askForLines(rt, owner, id);
  }, [making, offered, rt, owner, id]);

  const status = useRef<HTMLDivElement>(null);
  const ask = () => {
    // The button that was pressed goes: what is said in its place takes the focus.
    status.current?.focus({ preventScroll: true });
    void askForLines(rt, owner, id);
  };

  const [byHand, setByHand] = useState<string | null>(null);
  const toast = useToast();
  const copy = useCallback<Copying>(
    async (text, said) => {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        setByHand(text);
        return false;
      }
      toast({ body: said, uniqueID: "pe-job-lines-copied" });
      api.say(`${said}.`);
      return true;
    },
    [api, toast],
  );

  const titles = useMemo(() => new Map(data.visitor.published.map((p) => [p.id, p.home.title])), [data.visitor.published]);
  const list = cards ?? [];
  const many = list.filter((c) => c.from).length > 1;
  const footOf = (c: JobCard) => {
    if (!c.from) return undefined;
    const title = titles.get(c.from);
    if (!title) return W.notLive;
    return picks?.some((p) => p.exhbtId === c.from) ? (many ? title : undefined) : W.notOnPage(title);
  };
  const draw = (c: JobCard, at: number) => <Card key={cardKey(c)} id={id} card={c} at={at} title={c.from ? titles.get(c.from) : undefined} foot={footOf(c)} copy={copy} />;
  const placed = list.map((c, at) => ({ c, at }));
  const asked = placed.filter(({ c }) => named(c));
  const more = placed.filter(({ c }) => !named(c));

  // The link goes with them where Copy link would copy it (JobBar, JobCanvas.tsx).
  const { username, viewHref } = data.builder;
  const address = live && shown > 0 && username && viewHref ? `${viewHref}/${link.slug}` : null;
  const copyAll = async () => {
    const full = address?.startsWith("/") ? `${window.location.origin}${address}` : (address ?? undefined);
    const now = rt.jobs.get()[id]?.lines ?? [];
    const done = await copy(allText(now, full), full ? W.copiedAll : W.copied(now.reduce((n, c) => n + c.lines.length, 0)));
    if (done && full && link.opened !== undefined) noteJobLinkCopied(id).catch((e) => console.error("That the link was copied wasn't kept.", e));
  };

  const said = asking === "writing" ? W.writing : asking ? W.none[asking] : list.length === 0 && cards ? W.nothingHere : null;
  const retry = asking === "ai" || asking === "empty";
  return (
    <section className="pe-cv" aria-labelledby={`pe-cv-${id}`} data-job-lines={asking ?? (cards ? "here" : "none")}>
      <details open={open} onToggle={(e) => rememberOpen(openOf(rt), id, e.currentTarget.open, open)}>
        <summary>
          <h2 id={`pe-cv-${id}`}>{W.heading}</h2>
          <ChevronDown aria-hidden size={20} strokeWidth={2} className="pe-cv-chevron" />
        </summary>
        <div className="pe-cv-top">
          <p className="pe-cv-what">{W.what}</p>
          {advert && !asking && list.length > 0 && !list.every((c) => c.mine) && (
            <Button size="sm" label={W.againTip} onClick={ask}>
              {W.again}
            </Button>
          )}
        </div>
        <div ref={status} tabIndex={-1} aria-live="polite" className="pe-cv-status" data-lines-said>
          {asking === "writing" && (
            <span aria-hidden className="contents">
              <Spinner size="md" />
            </span>
          )}
          {said && <p>{said}</p>}
        </div>
        {advert && (retry || (!asking && list.length === 0)) && (
          <Button size="sm" onClick={ask} className="pe-cv-ask">
            {retry ? W.tryAgain : W.write}
          </Button>
        )}
        {asked.length > 0 && <ul className="pe-cv-cards">{asked.map(({ c, at }) => draw(c, at))}</ul>}
        {more.length > 0 && (
          <>
            {asked.length > 0 && <h3 className="pe-cv-more">{W.more}</h3>}
            <ul className="pe-cv-cards">{more.map(({ c, at }) => draw(c, at))}</ul>
          </>
        )}
        {list.some((c) => cardText(c)) && (
          <Button variant="primary" className="pe-cv-all" onClick={copyAll}>
            {address ? W.copyAllLinked : W.copyAll}
          </Button>
        )}
      </details>
      <ByHand text={byHand} onClose={() => setByHand(null)} />
    </section>
  );
}

/** A press on the heading is kept. The browser says the same of a panel that is drawn open or folded, which is nobody's choice. */
function rememberOpen(atom: ReturnType<typeof openOf>, id: string, now: boolean, was: boolean): void {
  if (now !== was) atom.set((o) => ({ ...o, [id]: now }));
}

/** Where the browser won't copy: the same words, rows and all, selected in a box of their own. */
function ByHand({ text, onClose }: { text: string | null; onClose(): void }): ReactNode {
  const box = useRef<HTMLTextAreaElement>(null);
  const [last, setLast] = useState("");
  useEffect(() => {
    if (text === null) return;
    setLast(text);
    // Once the sheet has come in and put the focus where it does.
    const t = setTimeout(() => {
      box.current?.focus();
      box.current?.select();
    }, 60);
    return () => clearTimeout(t);
  }, [text]);
  return (
    <Sheet name="copy-lines" title={W.byHand} subtitle={W.byHandWhy} open={text !== null} onOpenChange={(o) => !o && onClose()}>
      <TextArea ref={box} label={W.byHand} isLabelHidden isReadOnly value={text ?? last} rows={14} onFocus={(e) => e.currentTarget.select()} />
    </Sheet>
  );
}

/** One project's lines, under what each shows, or something nobody has answered. Memoised: a key typed in one draws no other. */
const Card = memo(function Card({ id, card, at, title, foot, copy }: { id: string; card: JobCard; at: number; title?: string; foot?: string; copy: Copying }): ReactNode {
  const rt = useRuntime();
  const box = useRef<HTMLLIElement>(null);
  const key = cardKey(card);
  /** A line of their own is being started, and has no word yet: nothing of the card has changed. */
  const [adding, setAdding] = useState(false);
  /** The card as it was when the cursor came into one of its lines. */
  const before = useRef(card);

  const empty = card.lines.length === 0;
  const parts = empty ? [{ ask: card.ask, lines: adding ? [{ text: "", at: 0 }] : [] }] : partsOf(card);
  const about = card.ask ?? parts.find((p) => p.ask)?.ask;
  const aboutIt = about ? W.forAsk(about) : title ? W.fromProject(title) : W.ofYours;

  const put = (update: (cards: JobCard[]) => JobCard[], undo?: string) => rt.api.changeJob(id, (d) => ({ ...d, lines: update(d.lines ?? []) }), undo);
  const focus = (line: number) => box.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(jobLinePath(id, at, line))}"]`)?.focus();
  useEffect(() => {
    if (adding) focus(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adding]);

  /**
   * The cursor has left a line. What was typed in it is one step for Undo, from the card as it stood when the cursor came, and a line
   * left empty goes.
   */
  function left(line: number, next: EventTarget | null) {
    setAdding(false);
    const was = before.current;
    const now = rt.jobs.get()[id]?.lines?.find((c) => cardKey(c) === key);
    if (!now || now === was) return;
    const text = now.lines[line]?.text.trim() ?? "";
    const had = was.lines[line]?.text ?? "";
    put((cards) => cards.map((c) => (cardKey(c) === key ? was : c)));
    if (text === had) return;
    put((cards) => (text ? typeLine(cards, key, line, text) : dropLine(cards, key, line)), text ? (had ? W.typed : W.added) : W.removed);
    if (text || !(next instanceof HTMLElement)) return;
    // What the keyboard was going to may have moved or gone with the line.
    requestAnimationFrame(() => {
      if (next.isConnected) return;
      const near = box.current?.querySelectorAll<HTMLElement>("textarea");
      (near?.[Math.min(line, near.length - 1)] ?? box.current?.querySelector("button") ?? document.getElementById(`pe-cv-${id}`)?.closest("summary"))?.focus();
    });
  }

  const count = Math.max(1, card.lines.length);
  const text = cardText(card);
  return (
    <li ref={box} className="pe-cv-card" data-line-card={empty ? "gap" : "lines"} data-mine={card.mine ? "" : undefined}>
      {parts.map((p, i) => (
        <div key={i} className="pe-cv-part">
          {p.ask && (
            <>
              <p className="pe-cv-asks">{W.asks}</p>
              <h3>{upFirst(p.ask)}</h3>
            </>
          )}
          {p.lines.length > 0 && (
            <ul className="pe-cv-lines">
              {p.lines.map((l) => (
                <Line
                  key={l.at}
                  path={jobLinePath(id, at, l.at)}
                  value={l.text}
                  label={W.line(p.ask ? W.forAsk(p.ask) : aboutIt, l.at + 1, count)}
                  onFocus={() => (before.current = rt.jobs.get()[id]?.lines?.find((c) => cardKey(c) === key) ?? card)}
                  onText={(t) => put((cards) => typeLine(cards, key, l.at, t))}
                  onLeave={(next) => left(l.at, next)}
                />
              ))}
            </ul>
          )}
        </div>
      ))}
      {empty && !adding && (
        <>
          <p className="pe-cv-gap">{card.from ? W.noLine : W.noProject}</p>
          <Button size="sm" label={W.addOwnFor(about ?? "")} onClick={() => setAdding(true)}>
            {W.addOwn}
          </Button>
        </>
      )}
      {text && (
        <div className="pe-cv-foot">
          {foot && <p>{foot}</p>}
          <Button size="sm" label={W.copyOf(card.lines.length, aboutIt)} onClick={() => copy(text, W.copied(card.lines.length))}>
            {W.copy}
          </Button>
        </div>
      )}
    </li>
  );
});

function Line({ path, value, label, onFocus, onText, onLeave }: { path: string; value: string; label: string; onFocus(): void; onText(t: string): void; onLeave(next: EventTarget | null): void }): ReactNode {
  const api = usePortfolioApi();
  const full = value.length >= LINE_CHARS;
  return (
    <li>
      <span className="xe-field" onFocus={onFocus} onBlur={(e: FocusEvent) => onLeave(e.relatedTarget)}>
        <BlockText
          path={path}
          id={fieldId(path)}
          value={value}
          label={label}
          placeholder={W.placeholder}
          maxChars={LINE_CHARS}
          issue=""
          onText={(t) => {
            if (t.length >= LINE_CHARS && !full) api.say(W.full(LINE_CHARS));
            onText(t);
          }}
        />
      </span>
      {full && <p className="pe-cv-full">{W.full(LINE_CHARS)}</p>}
    </li>
  );
}
