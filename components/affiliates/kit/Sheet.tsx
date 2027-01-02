"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Dialog } from "@astryxdesign/core/Dialog";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Check, ChevronLeft, ChevronRight, Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import * as draw from "@/lib/kit/draw";
import { HUNG, isPaper, pieceOf, placeOf, shapesOf, smallAt, swipes } from "@/lib/kit/pieces";
import type { Told } from "./Kit";
import { Picture } from "./Picture";
import { Words } from "./Words";

const RATHER = "post";

/** Whether this phone hands files to its own share sheet, the one good way to a phone's photos. A laptop saves. */
function canShare(): boolean {
  try {
    return window.matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

type Did = "busy" | "saved" | "again" | "refused" | "failed" | null;
/** This picture, every picture of its post, or those as the pages of one file. */
type What = "one" | "all" | "pages";
export type SheetProps = Told & { id: string; isOpen: boolean; onGo(id: string): void; onClose(): void };

/** One picture, large, with somebody's address on it: its shapes, Save, Share on a phone, and the words that go with it. */
export default function Sheet({ id, isOpen, onGo, onClose, who, captions, places }: SheetProps) {
  const piece = pieceOf(id)!;
  const at = HUNG.indexOf(piece);
  const [wants, setWants] = useState(RATHER);
  const shapes = shapesOf(piece);
  const shape = (shapes.find((s) => s.id === wants) ?? shapes[0]!).id;
  const slides = piece.of ? (swipes().find((s) => s.of === piece.of)?.slides ?? []) : [];

  const [shares] = useState(canShare);
  const key = `${id}-${shape}`;
  /** Each button's own state, for one may be pressed while another is still at it, and the one pressed last, which is what is told. */
  const [did, setDid] = useState<Record<string, Did>>({});
  const [last, setLast] = useState("");
  const nameOf = (way: "save" | "share", what: What) => `${key} ${way} ${what}`;
  const now = last.startsWith(`${key} `) ? did[last] : null;
  /** The files made for this picture and its post. A phone's share sheet opens only straight after a press, so on a phone they are made before it. */
  const made = useRef(new Map<string, Promise<File[]>>());
  const make = useCallback(
    (what: What) => {
      const all = made.current, of = what === "one" ? key : `${piece.of}-${what}`;
      for (const had of all.keys()) if (had !== key && !(piece.of && had.startsWith(`${piece.of}-`))) all.delete(had);
      if (!all.has(of)) {
        const files = what === "pages" ? draw.pagesOf(slides, shape, who, `exhbt-${piece.of}.pdf`).then((f) => [f]) : draw.filesOf(what === "all" ? slides : [piece], shape, who);
        all.set(of, files);
        files.catch(() => all.delete(of));
      }
      return all.get(of)!;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key says the piece and the shape, and a piece its slides
    [key, who],
  );
  useEffect(() => {
    if (!isOpen || !shares) return;
    const t = setTimeout(() => void make(slides.length ? "all" : "one").catch(() => {}), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [isOpen, shares, make]);

  /** The file itself over what stands for it, once it is drawn: a finger held on it, a right click and the printer all take what is on the screen. */
  const [shown, setShown] = useState<{ of: string; at: string } | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    let gone = false, at = "";
    const t = setTimeout(() => {
      // On a phone a post's pictures are all made already, to be shared.
      const post = shares && slides.length > 0, file = isPaper(shape) ? draw.shown(piece, shape, who) : make(post ? "all" : "one").then((files) => files[post ? slides.indexOf(piece) : 0]!);
      file.then(
        (f) => {
          if (gone) return;
          at = URL.createObjectURL(f);
          setShown({ of: key, at });
        },
        // It stays as it is, and Save says what is wrong.
        () => {},
      );
    }, 200);
    return () => {
      gone = true;
      clearTimeout(t);
      if (at) URL.revokeObjectURL(at);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key says the piece and the shape
  }, [isOpen, key, who]);

  async function hand(way: "save" | "share", what: What) {
    const name = nameOf(way, what), before = did[name];
    const tell = (is: Did) => setDid((all) => ({ ...all, [name]: is }));
    setLast(name);
    tell("busy");
    let files: File[];
    try {
      files = await make(what);
      if (way === "save") {
        draw.save(files.length > 1 ? await draw.zipOf(files, `exhbt-${piece.of}.zip`) : files[0]!);
        return tell("saved");
      }
    } catch {
      return tell("failed");
    }
    try {
      await navigator.share({ files });
      tell(null);
    } catch (e) {
      // Closed without sharing is no fault. Too long after the press, a second one does it, for the files are there.
      const why = (e as Error).name;
      tell(why === "AbortError" ? null : why === "NotAllowedError" && before !== "again" ? "again" : "refused");
    }
  }

  const go = (by: number) => {
    // Past the last comes the first, so neither button ever goes dead under a finger.
    onGo(HUNG[(at + by + HUNG.length) % HUNG.length]!.id);
  };
  function keys(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    go(e.key === "ArrowRight" ? 1 : -1);
  }
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => void scroller.current?.scrollTo(0, 0), [id]);

  const place = placeOf(piece, shape);
  const tip = places.find((p) => p.where === place)?.tip;
  const goes = captions.filter((c) => c.with.includes(id));
  const save = (what: What, words: string, main = false) => (
    <Button variant={main ? "primary" : "secondary"} size={main ? "lg" : "md"} loading={did[nameOf("save", what)] === "busy"} label={words} onClick={() => void hand("save", what)}>
      {now === "saved" && last === nameOf("save", what) ? <Check aria-hidden size={17} strokeWidth={2.25} className="tick-drawn" /> : <Download aria-hidden size={17} strokeWidth={2.25} />}
      {words}
    </Button>
  );
  const count = slides.length, every = count ? "all" : "one";
  return (
    <Dialog isOpen={isOpen} onOpenChange={(open) => !open && onClose()} variant="fullscreen" padding={0} className="aff-sheet-window" aria-labelledby="aff-sheet-name" data-sheet="kit">
      <div ref={scroller} className="aff-sheet" onKeyDown={keys}>
        <div className="aff-sheet-top">
          <h2 id="aff-sheet-name">{piece.name}</h2>
          <IconButton label="Previous" variant="ghost" icon={<ChevronLeft aria-hidden size={22} />} onClick={() => go(-1)} />
          <IconButton label="Next" variant="ghost" icon={<ChevronRight aria-hidden size={22} />} onClick={() => go(1)} />
          <IconButton label="Close" variant="ghost" icon={<X aria-hidden size={22} />} onClick={onClose} />
          <p role="status" className="sr-only">
            {piece.name}
            {piece.slide ? `, picture ${piece.slide} of ${count}` : ""}
          </p>
        </div>
        {/* The small file is there from the page, so it stands in until the full one has come. A story has none. */}
        <div className="aff-stage" data-tone={piece.tone} style={{ "--r": piece.shapes[shape]!.w / piece.shapes[shape]!.h, "--small": shape === "story" ? undefined : `url("${smallAt(id, shape)}")` } as React.CSSProperties}>
          <div key={key}>
            <Picture piece={piece} shape={shape} address={who.address} eager whole />
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn in this browser a moment ago. */}
            {shown?.of === key && <img src={shown.at} alt="" className="aff-made" />}
          </div>
        </div>
        <div className="aff-sheet-side">
          {shapes.length > 1 && (
            <div role="group" aria-label="Shape" className="aff-shapes">
              {shapes.map((s) => (
                <Button key={s.id} variant={s.id === shape ? "ink" : "secondary"} aria-pressed={s.id === shape} onClick={() => setWants(s.id)}>
                  {s.name}
                </Button>
              ))}
            </div>
          )}
          {count > 0 && (
            <p className="aff-sheet-of">
              Picture {piece.slide} of {count}
            </p>
          )}
          <div className="aff-do">
            {shares && (
              <Button variant="primary" size="lg" loading={did[nameOf("share", every)] === "busy"} label={count ? `Share all ${count}` : "Share"} onClick={() => void hand("share", every)}>
                <Share aria-hidden size={17} strokeWidth={2.25} />
                {count ? `Share all ${count}` : "Share"}
              </Button>
            )}
            {count > 0 && save("all", `Save all ${count}`, !shares)}
            {count > 0 && save("pages", "Save for LinkedIn")}
            {save("one", count ? "Save this one" : "Save", !shares && !count)}
          </div>
          <div role="status" className="aff-sheet-says">
            {now === "saved" && <p>{last === nameOf("save", "all") ? "Saved, in one zip file" : last === nameOf("save", "pages") ? `Saved as a PDF of ${count} pages. Add it to your post as a document.` : isPaper(shape) ? "Saved as a PDF of A4" : "Saved"}</p>}
            {now === "again" && <p>It’s ready. Press Share once more.</p>}
            {now === "refused" && <Notice status="error" live="off" title="Your phone wouldn’t share it. Press Save instead." />}
            {now === "failed" && <Notice status="error" live="off" title="That didn’t work. Check your connection and try again." />}
          </div>
          {tip && <p className="aff-small">{tip}</p>}
          {goes.map((c) => (
            <Words key={c.id} words={c.words} note={c.note} name={c.where} heading="h3" />
          ))}
        </div>
      </div>
    </Dialog>
  );
}
