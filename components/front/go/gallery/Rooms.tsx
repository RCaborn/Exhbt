import type { ReactNode } from "react";
import { ExampleLine } from "@/components/front/Alex";
import { ExampleGraph } from "@/components/front/ExampleGraph";
import { Button } from "@/components/ui/Button";
import { demoExhbts, demoOwner } from "@/lib/exhbt";
import { ACTION } from "@/lib/front/action";
import { HUNG, sideOf, VISITORS, type Hung } from "@/lib/front/go-gallery";
import { GoForm, Named, NameField } from "./Name";

/** The id of the walk's heading, which is the words on its first wall. */
export const WALL_WORDS = "gal-words";

/** A visitor: a flat figure, as an architect's drawing has them for scale. Never a photograph. The walk draws its own on its canvas. */
export function Visitor({ kind }: { kind: keyof typeof VISITORS }) {
  return (
    <svg className="gal-visitor" viewBox="0 0 120 420" aria-hidden>
      <path d={VISITORS[kind]} />
    </svg>
  );
}

/** A made-up object's picture: a drawing in the site's own inks, with nothing of anybody's in it. */
function JokePicture({ of }: { of: "group" | "sheet" }) {
  if (of === "group")
    return (
      <svg viewBox="0 0 320 240" className="gal-joke" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(40 ${46 + i * 44})`}>
            <circle cx="9" cy="9" r="9" data-ink={i === 0 ? "ink" : "line"} />
            <rect x="34" y="2" width={i === 0 ? 206 : [0, 14, 9, 20][i]} height="14" rx="2" data-ink={i === 0 ? "ink" : "line"} />
          </g>
        ))}
      </svg>
    );
  // A grid of cells, three of them filled and one of them with nothing to show.
  const cols = [0, 1, 2, 3, 4, 5];
  const rows = [0, 1, 2, 3, 4, 5, 6];
  return (
    <svg viewBox="0 0 320 240" className="gal-joke" aria-hidden>
      <rect x="28" y="22" width="264" height="28" data-ink="mist" />
      <rect x="116" y="78" width="88" height="56" data-ink="mint" />
      <rect x="248" y="134" width="44" height="28" data-ink="ink" />
      <rect x="28" y="162" width="44" height="56" data-ink="wash" />
      {cols.concat(6).map((c) => (
        <line key={`c${c}`} x1={28 + c * 44} x2={28 + c * 44} y1="22" y2="218" />
      ))}
      {rows.concat(7).map((r) => (
        <line key={`r${r}`} x1="28" x2="292" y1={22 + r * 28} y2={22 + r * 28} />
      ))}
      <text x="270" y="152" textAnchor="middle">
        #N/A
      </text>
    </svg>
  );
}

/** A museum's label: who, what, what it is made of. */
function Label({ by, title, year, children }: { by: ReactNode; title: string; year?: string; children: ReactNode }) {
  return (
    <figcaption className="gal-label">
      <p className="gal-label-by">{by}</p>
      <p className="gal-label-title">
        <i>{title}</i>
        {year && `, ${year}`}
      </p>
      {children}
    </figcaption>
  );
}

function Piece({ hung, ask, way, note }: { hung: Hung; ask: boolean; way: ReactNode; note: ReactNode }) {
  if (hung.kind === "words")
    return (
      <div className="gal-hang gal-words">
        <h2 id={WALL_WORDS} className="gal-words-title">
          Your coursework, hung properly.
        </h2>
        <p>Each project becomes a short write-up with its key graph. Together they are your exhbt, a page at your address that an employer can open.</p>
        <p className="gal-words-loan" data-nosnippet="">
          On loan until yours arrive: a project by {demoOwner.name}. The pieces by Anon. are jokes.
        </p>
        <ExampleLine />
      </div>
    );
  if (hung.kind === "project") {
    const { doc } = demoExhbts.find((e) => e.slug === hung.of)!;
    return (
      <figure className="gal-hang" data-nosnippet="">
        <div className="gal-frame" aria-hidden>
          <ExampleGraph of={hung.of} widths={[320, 480, 700]} silent />
        </div>
        <Label by={demoOwner.name} title={doc.title}>
          <p className="gal-label-medium">
            {doc.context}. {doc.skills.slice(0, 3).join(", ")}.
          </p>
          <p>{doc.summary}</p>
          <ExampleLine />
        </Label>
      </figure>
    );
  }
  if (hung.kind === "joke")
    return (
      <figure className="gal-hang">
        <div className="gal-frame" data-of={hung.of} aria-hidden>
          <JokePicture of={hung.of} />
        </div>
        <Label by="Anon." title={hung.title} year={hung.year}>
          <p className="gal-label-medium">{hung.medium}</p>
        </Label>
      </figure>
    );
  // The last wall: an empty frame with a light on it, and the frame is the button.
  const label = (
    <>
      <p className="gal-label-title">
        <i>Untitled (your coursework)</i>, 2027
      </p>
      <p className="gal-label-medium">Mixed media. On loan from a laptop.</p>
      {note}
    </>
  );
  const frame = (inside: ReactNode) => <div className="gal-frame gal-frame-empty">{inside}</div>;
  return (
    <div className="gal-hang gal-yours">
      <h2 className="sr-only">Your frame</h2>
      {ask ? (
        <GoForm className="gal-yours-form">
          {frame(
            <Button type="submit" size="xl" variant="primary" className="gal-way">
              {ACTION}
            </Button>,
          )}
          <div className="gal-label">
            <NameField id="gal-artist" label="Your name, for the label" className="gal-label-field" />
            {label}
          </div>
        </GoForm>
      ) : (
        <div className="gal-yours-form">
          {frame(way)}
          <div className="gal-label">
            <p className="gal-label-by">
              <Named none="Your name" />
            </p>
            {label}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The rooms, one piece in each, as the items of the walk's list. `ask`: the start takes a name, so the last label has a
 * field for one. `way` is the button for when it doesn't, and `note` what is free, for under the last label.
 */
export function Rooms({ ask, way, note }: { ask: boolean; way: ReactNode; note: ReactNode }) {
  return HUNG.map((hung, i) => (
    // Beside a door its label would be the last thing passed, and large: it hangs on the frame's other side.
    <li key={i} className="gal-room" data-kind={hung.kind} data-label={i < HUNG.length - 1 && sideOf(i) > 0 ? "left" : undefined}>
      <Piece hung={hung} ask={ask} way={way} note={note} />
    </li>
  ));
}
