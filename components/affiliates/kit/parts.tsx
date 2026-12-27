import { useEffect, useRef, useState, type ReactNode } from "react";
import { CopyLink } from "@/components/ui/CopyLink";
import { FILMS, inSet, isPaper, pieceOf, swipes, type Piece } from "@/lib/kit/pieces";
import { picturesIn, tipFor, type Caption, type KitWords, type Script } from "@/lib/kit/texts";
import { largeOf, widestFor } from "@/lib/kit/wall";
import { HUNG_AT, PictureLink } from "./Picture";
import { Marked, Words } from "./Words";

/* The parts of the kit's page (decision 0063). They are drawn on the server and read, opened and closed without a script. */

/** The pictures of a wall, every so often one four times the size: `data-large` says at how many across it is one. */
export function onTheWall(pieces: Piece[], address: string, eager = 0): ReactNode[] {
  const n = pieces.length, widths = [2, 4, widestFor(n)];
  return pieces.map((p, i) => {
    const at = widths.filter((w) => largeOf(n, w).has(i));
    const sizes = `(width >= 64rem) ${at.some((w) => w > 4) ? 33 : 16}vw, (width >= 40rem) ${at.includes(4) ? 48 : 24}vw, ${at.includes(2) ? 90 : 40}vw`;
    return <PictureLink key={p.id} piece={p} address={address} large={at.map((w) => (w > 4 ? "wide" : w)).join(" ")} sizes={sizes} eager={i < eager} />;
  });
}
export const Wall = ({ pieces, address }: { pieces: Piece[]; address: string }) => <div className="aff-wall" data-wide={widestFor(pieces.length)}>{onTheWall(pieces, address)}</div>;

/** A part of the page: its heading, one line, and what it holds, which may run past the page's edges. */
export function Part({ id, title, line, wide, children }: { id: string; title: string; line?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="aff-kit-part">
      <div className="aff-kit-head">
        <h2 id={`${id}-h`} className="aff-h2">{title}</h2>
        {line && <p>{line}</p>}
      </div>
      {wide ? children : <div className="aff-kit-in">{children}</div>}
    </section>
  );
}

/** The plus of every fold, drawn once on the page. Written out at each of them it came to 14,000 letters. */
export const ThePlus = () => (
  <svg aria-hidden width="0" height="0" className="aff-code">
    <symbol id="aff-plus" viewBox="0 0 24 24">
      <path d="M5 12h14M12 5v14" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
    </symbol>
  </svg>
);

/**
 * Opens and closes without a script. Its words are there from the start, for a search on the page and for somebody without one.
 * The buttons and pictures beside them come with the first opening (`seen`): there are over sixty, and all of them on a closed
 * page made up a third of its weight. Their room is kept, so no words move as they come.
 */
export function Fold({ title, more, open = false, children }: { title: string; more?: string; open?: boolean; children: (seen: boolean) => ReactNode }) {
  const [seen, setSeen] = useState(open);
  const box = useRef<HTMLDetailsElement>(null);
  // Opened on a slow line before this script came, which a fold doesn't wait for.
  useEffect(() => {
    if (box.current?.open) setSeen(true);
  }, []);
  return (
    // A search on the page opens one without a press.
    <details ref={box} open={open} onToggle={(e) => e.currentTarget.open && setSeen(true)} className="aff-fold group">
      <summary onClick={() => setSeen(true)}>
        <h3>{title}</h3>
        {more && <span>{more}</span>}
        <svg aria-hidden data-faq-icon width="20" height="20">
          <use href="#aff-plus" />
        </svg>
      </summary>
      <div>{children(seen)}</div>
    </details>
  );
}

/** Each post is one strip, for its drawings run from one picture into the next. */
export const Swipes = ({ address }: { address: string }) => (
  <>
    {swipes().map(({ of, name, slides }) => (
      <div key={of} className="aff-swipe">
        <h3>{name}</h3>
        <div role="group" aria-label={name} style={{ "--n": slides.length } as React.CSSProperties}>
          {slides.map((p) => <PictureLink key={p.id} piece={p} address={address} sizes={HUNG_AT} />)}
        </div>
      </div>
    ))}
  </>
);

/** Sheets to print, then what goes on a screen, each row as high as the widths of what is in it allow. */
export const Paper = ({ pieces, address }: { pieces: Piece[]; address: string }) => {
  const of = pieces.map((p) => ({ p, shape: Object.keys(p.shapes)[0]! }));
  return [of.filter((o) => isPaper(o.shape)), of.filter((o) => !isPaper(o.shape))].map((its, n) => (
    <div key={n} className="aff-paper">
      {its.map(({ p, shape }) => (
        <figure key={p.id} style={{ "--r": p.shapes[shape]!.w / p.shapes[shape]!.h } as React.CSSProperties}>
          <PictureLink piece={p} shape={shape} address={address} sizes="(width >= 64rem) 30vw, 90vw" />
          <figcaption>{p.name}</figcaption>
        </figure>
      ))}
    </div>
  ));
};

const length = (seconds: number) => (seconds < 60 ? `${seconds} seconds` : seconds === 60 ? "A minute" : `${Math.floor(seconds / 60)} min ${seconds % 60}`);

export const Films = ({ captions }: { captions: Caption[] }) => (
  <ul className="aff-films">
    {FILMS.map((f) => {
      const goes = captions.find((c) => c.with.includes(f.id));
      return (
        <li key={f.id}>
          {/* No sound is on them, and what they say is written in them. */}
          <video controls playsInline muted preload="none" width={1080} height={1920} poster={`/kit/film/${f.id}.jpg`} aria-label={f.alt}>
            <source src={`/kit/film/${f.id}.mp4`} type="video/mp4" />
          </video>
          <h3>{f.name}</h3>
          <p>{length(f.seconds)}</p>
          <div>
            <a href={`/kit/film/${f.id}.mp4`} download={`exhbt-${f.id}.mp4`} className="link">Save<span className="sr-only"> the film: {f.name}</span></a>
            {goes && <CopyLink href={goes.words} words label="Copy words" name={`Copy words for the film: ${f.name}`} size="sm" />}
          </div>
        </li>
      );
    })}
  </ul>
);

/** The room a film leaves at its end for somebody's own address, and the address to put there. */
export const Stickers = ({ address }: { address: string }) => (
  <div className="aff-stickers">
    <h3>Your address, for the end of a film</h3>
    <p>Each film leaves room for it in its last three seconds. Save it, then add it in the app as a picture on top.</p>
    {inSet("sticker").map((p) => <PictureLink key={p.id} piece={p} shape={Object.keys(p.shapes)[0]} address={address} sizes="(width >= 40rem) 30rem, 90vw" />)}
  </div>
);

/** The texts, by where they go. All start folded: a picture opened large brings its own text, and all of them open are eleven screens of a phone. */
export function Captions({ words, address }: { words: KitWords; address: string }) {
  const places = [...new Set(words.captions.map((c) => c.where))];
  return (
    <div className="faq aff-folds">
      {places.map((where) => {
        const its = words.captions.filter((c) => c.where === where), tip = tipFor(words.places, where);
        return (
          <Fold key={where} title={where} more={its.length === 1 ? "1 text" : `${its.length} texts`}>
            {(seen) => (
              <>
                {tip && <p className="aff-tip">{tip}</p>}
                <div className="aff-texts">
                  {its.map((c, n) => {
                    const piece = c.with.map(pieceOf).find(Boolean);
                    return (
                      <div key={c.id}>
                        {piece && <PictureThumb piece={piece} address={address} seen={seen} />}
                        <Words words={c.words} note={c.note} name={its.length > 1 ? `${where}, ${n + 1}` : where} bare={!seen} />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Fold>
        );
      })}
    </div>
  );
}

/** A picture named beside words. It is the same link as on the wall, so it opens the same way. Not `seen` yet, it is only its room. */
function PictureThumb({ piece, address, seen }: { piece: Piece; address: string; seen: boolean }) {
  const [shape, { w, h }] = Object.entries(piece.shapes)[0]!;
  return (
    <span className="aff-thumb" style={{ aspectRatio: `${w} / ${h}` }}>
      {seen && <PictureLink piece={piece} shape={shape} address={address} sizes="6rem" again />}
    </span>
  );
}

const asText = (s: Script) => s.beats.map((b) => `${b.show}\n${b.say}`).join("\n\n");
export const Scripts = ({ scripts }: { scripts: Script[] }) => (
  <div className="faq aff-folds">
    {scripts.map((s) => (
      <Fold key={s.id} title={s.name} more={length(s.seconds)}>
        {(seen) => (
          <div className="aff-script">
            <table>
              <thead>
                <tr>
                  <th scope="col">Show</th>
                  <th scope="col">Say</th>
                </tr>
              </thead>
              <tbody>
                {s.beats.map((b) => (
                  <tr key={b.show}>
                    <td>{b.show}</td>
                    <td>
                      <Marked words={b.say} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div>
              {seen && <CopyLink href={asText(s)} words label="Copy script" name={`Copy script: ${s.name}`} size="sm" />}
              <h4>To post with it</h4>
              <Words words={s.caption} name={s.name} bare={!seen} />
            </div>
          </div>
        )}
      </Fold>
    ))}
  </div>
);

/** On a laptop two lists side by side, and not one shared out over two columns: opening an answer would share it out again, and move the question from under the pointer. */
export const Replies = ({ replies }: { replies: KitWords["replies"] }) => {
  const half = Math.ceil(replies.length / 2);
  return (
    <div className="aff-lists">
      {[replies.slice(0, half), replies.slice(half)].map((its, n) => (
        <div key={n} className="faq aff-folds">
          {its.map((r) => (
            <Fold key={r.they} title={r.they}>
              {(seen) => (
                <>
                  <Words words={r.you} name={r.they} copy="Copy answer" bare={!seen} />
                  {r.short && (
                    <div className="aff-short">
                      <h4>For a TikTok comment</h4>
                      <Words words={r.short} name={r.they} copy="Copy short answer" bare={!seen} />
                    </div>
                  )}
                </>
              )}
            </Fold>
          ))}
        </div>
      ))}
    </div>
  );
};

/** The twelve months from this one (`now`, "March") on. This and the next are open. */
export function Months({ months, now, address }: { months: KitWords["months"]; now: string; address: string }) {
  const at = Math.max(0, months.findIndex((m) => m.month === now));
  return (
    <div className="faq aff-folds">
      {[...months.slice(at), ...months.slice(0, at)].map((m, i) => {
        const pictures = picturesIn(m.post);
        return (
          <Fold key={m.month} title={m.month} open={i < 2}>
            {(seen) => (
              <div className="aff-month">
                <div>
                  <p>{m.on}</p>
                  <p>{m.post}</p>
                </div>
                {pictures.length > 0 && <div>{pictures.map((p) => <PictureThumb key={p.id} piece={p} address={address} seen={seen} />)}</div>}
              </div>
            )}
          </Fold>
        );
      })}
    </div>
  );
}
