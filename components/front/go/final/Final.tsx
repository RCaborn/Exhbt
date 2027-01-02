import type { CSSProperties } from "react";
import { BuildButton } from "@/components/front/Action";
import { ExampleLine } from "@/components/front/Alex";
import { Bars } from "@/components/front/Bars";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { demoOwner } from "@/lib/exhbt";
import { EXAMPLES, foundTitle } from "@/lib/front/example-graphs";
import { exampleOf } from "@/lib/front/example-project";
import { HEAP, YOURS, type HeapFile } from "@/lib/front/go-final";
import { APEX } from "@/lib/hosts";
import { FinalHand } from "./FinalHand";
import "./final.css";

/** The small pictures beside the names: a sheet of writing, a table, a slide, a photograph, code and a folder. */
const DRAWN: Record<HeapFile["draws"], string> = {
  doc: "M4 1.5h5.5L13 5v9.5H4zM9.5 1.5V5H13M6.2 8h4.6M6.2 10.3h4.6M6.2 12.5h3",
  sheet: "M2.5 3h11v10h-11zM2.5 6.4h11M2.5 9.7h11M6.5 3v10",
  slides: "M2 3h12v8H2zM8 11v3M5.5 14h5M5 8.5V7M8 8.5V5.5M11 8.5V6.5",
  picture: "M2.5 3h11v10h-11zM2.5 11l3.4-3.6 2.6 2.6 1.7-1.6 3.3 3.1M10.6 6.1h.01",
  code: "M6 4.5 2.5 8 6 11.5M10 4.5 13.5 8 10 11.5",
  folder: "M2 4h4.2l1.5 1.7H14v7.3H2z",
};

const Glyph = ({ of }: { of: HeapFile["draws"] }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden focusable="false">
    <path d={DRAWN[of]} />
  </svg>
);

/** A corner of the mark's viewfinder (components/brand/Logo.tsx), drawn for the top left. The other is the same one turned. */
const Corner = ({ at }: { at: "a" | "b" }) => (
  <svg className="final-corner" data-at={at} viewBox="0 0 40 40" aria-hidden focusable="false">
    <path d="M4 36V16A12 12 0 0 1 16 4h20" />
  </svg>
);

/**
 * /go/final's picture: a heap of badly named files under the mark's viewfinder. A file put in the viewfinder becomes one of
 * the example's four projects, with its question for a title, what it found and its graph.
 *
 * It is a group of radio buttons, so it works with no script: choosing a file puts it in the viewfinder, and the stylesheet
 * shows that file's project (final.css). The script (heap.ts) gives the files weight, lets a hand drag and throw them, and
 * puts the first one in by itself, once. With less motion asked for, without script and on paper the first file is in.
 * `sender` goes on the button of the page that is the visitor's own.
 */
export function Final({ sender }: { sender: string | null }) {
  return (
    <div className="final">
      <p className="sr-only">A heap of files with names like {HEAP[0]!.name}. Choose one and it becomes a project on a page, with the question the work answers, what it found and its graph.</p>
      <div className="final-pic">
        <div className="final-stage" role="radiogroup" aria-label="Files. Choose one to put it in the viewfinder." data-nosnippet="">
          <div className="final-zone">
            <Corner at="a" />
            <Corner at="b" />
            <p className="final-idle">
              <i aria-hidden />
              <span>Drop a file here</span>
            </p>
            <div className="final-cards" aria-live="polite">
              {EXAMPLES.map((key) => (
                <article key={key} className="final-card" data-makes={key}>
                  <div className="final-side">
                    <p className="final-addr" aria-hidden>
                      <b>{demoOwner.username}</b>.{APEX}
                    </p>
                    <h2 className="final-q">{exampleOf(key).doc.title}</h2>
                  </div>
                  <div className="final-main">
                    <p className="final-found">
                      <mark>{foundTitle(key)}</mark>
                    </p>
                    <Bars of={key} className="final-chart" />
                  </div>
                </article>
              ))}
              {/* Theirs, once the field under the heap has put a file of their own in. */}
              <article className="final-card" data-makes="yours">
                <div className="final-side">
                  <p className="final-addr" aria-hidden>
                    <b>your-name</b>.{APEX}
                  </p>
                  <h2 className="final-q">The question yours answers goes here.</h2>
                </div>
                <div className="final-main">
                  <p className="final-graph" aria-hidden>
                    <span>Your graph</span>
                  </p>
                  <BuildButton variant="ink" sender={sender} className="final-go" />
                </div>
              </article>
            </div>
            {/* The file's own name, where the title is, while it is rewritten into the question. The script writes it. */}
            <p className="final-was" aria-hidden />
          </div>
          {/* Without the script it is true as it stands. With it, the script says what a hand can do, and takes it away once one has. */}
          <p className="final-hint">Press another file to put it in.</p>
          {HEAP.map((file, i) => {
            const [n, w] = file.at;
            const spot = { "--x": n[0], "--y": n[1], "--a": n[2], "--wx": w[0], "--wy": w[1], "--wa": w[2] } as CSSProperties;
            return (
              // The radio button comes first, so the stylesheet can tell its file that it is chosen.
              <span key={file.name} className="final-item" data-wide={file.wide}>
                <input className="final-pick" type="radio" name="final-file" id={`final-${i}`} data-makes={file.makes} />
                <label className="final-file" htmlFor={`final-${i}`} style={spot}>
                  <Glyph of={file.draws} />
                  <span>{file.name}</span>
                </label>
              </span>
            );
          })}
        </div>
        <ExampleLine />
      </div>
      <form className="final-yours" hidden>
        <TextField id="final-yours" label="What’s yours called?" hint="It stays in this page. Nothing is sent." placeholder={YOURS} maxLength={40} autoComplete="off" />
        <Button type="submit" variant="secondary" size="md">
          Add it
        </Button>
      </form>
      <FinalHand />
    </div>
  );
}
