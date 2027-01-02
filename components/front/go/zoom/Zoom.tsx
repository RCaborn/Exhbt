import type { CSSProperties, ReactNode } from "react";
import { ExampleLine } from "@/components/front/Alex";
import { Title } from "@/components/front/Title";
import { CV_LINE, zoomFacts } from "@/lib/front/go-zoom";
import { ZoomHand } from "./ZoomHand";
import "./zoom.css";

/**
 * /go/zoom: one line of Alex's CV, and the fall into its full stop. The dot grows into dark space, the project's 12,000 test
 * planets are in it, they fall into place as the project's graph, and the dark turns out to be Alex's page in its Night look.
 *
 * All of it is here before any script, as a still: the CV, then the words, then the page with every dot drawn by the server.
 * That is also what print, reduced motion and a browser without WebGL get. The script (fall.ts, asked for by ZoomHand once
 * the page is up) marks the section `data-live`, which stands the parts on one sticky stage and lets the scroll drive them.
 * It reads the dots out of the paths below, so it is sent no rows of its own.
 *
 * `action` is the button and its note, for the first screen; `again` is the same for the end of the fall.
 */
export function Zoom({ action, again }: { action: ReactNode; again: ReactNode }) {
  const f = zoomFacts();
  const letters = f.owner.name.split(" ").map((w) => w[0]).join("");
  const look = { "--zoom-ground": f.look.ground, "--zoom-ink": f.look.ink, "--zoom-soft": f.look.soft, "--zoom-faint": f.look.faint, "--zoom-line": f.look.line, "--zoom-many": f.look.many, "--zoom-found": f.look.found, "--zoom-missed": f.look.missed } as CSSProperties;
  return (
    <section className="go-zoom" data-zoom="" style={look} aria-labelledby="go-zoom-title">
      <div className="go-zoom-stage" data-stage="">
        <div className="go-zoom-first" data-first="">
          <div className="front-wrap go-zoom-top">
            <div className="go-zoom-say">
              <div id="go-zoom-title">
                <Title lines={["There’s more", "behind this line."]} size="home" />
              </div>
              <p className="front-lead">A CV gives a project one line. Your exhbt gives it a page at your address, to send to employers.</p>
              <div className="front-go-act">{action}</div>
            </div>
            <div className="go-zoom-paper">
              <div className="go-zoom-cv" aria-hidden data-nosnippet="">
                <p className="go-zoom-cv-name">{f.owner.name}</p>
                {/* A short phone has room for the line and not for this. */}
                <div className="go-zoom-cv-more">
                  <p className="go-zoom-cv-head">Education</p>
                  <p>{f.owner.course}</p>
                </div>
                <p className="go-zoom-cv-head">Projects</p>
                <p className="go-zoom-cv-line">
                  <mark>
                    {CV_LINE}
                    {/* The way in. Drawn, so the script knows exactly where it is and how big. */}
                    <i className="go-zoom-dot" data-dot="" />
                  </mark>
                </p>
                <p className="go-zoom-hint">
                  <svg viewBox="0 0 24 24" aria-hidden focusable="false">
                    <path d="M20 21C19 12 13 5 4 4M4 4l7-1M4 4l2 7" />
                  </svg>
                  Scroll into the full stop
                </p>
              </div>
              <ExampleLine />
            </div>
          </div>
          <p className="sr-only">{f.told}</p>
        </div>
        <canvas className="go-zoom-sky" data-sky="" aria-hidden />
        <div className="go-zoom-beats front-wrap">
          <h2 className="go-zoom-still front-h2">Behind that full stop.</h2>
          {f.beats.map(([big, small], i) => (
            <p key={big} className="go-zoom-beat" data-beat={i}>
              <b>{big}</b> <span>{small}</span>
            </p>
          ))}
        </div>
        <div className="go-zoom-fit">
          <div className="go-zoom-page" data-page="" data-nosnippet="">
            <p className="go-zoom-address" data-part="chrome" aria-hidden>
              <b>{f.address[0]}</b>
              <wbr />
              {f.address[1]}
            </p>
            <div className="go-zoom-alex" data-part="chrome">
              <span aria-hidden>{letters}</span>
              <div>
                <p>{f.owner.name}</p>
                <p>{f.owner.headline}</p>
              </div>
            </div>
            <p className="go-zoom-found" data-part="found">
              {f.found}
            </p>
            <div className="go-zoom-graph">
              <p className="go-zoom-up" data-part="axes" aria-hidden>
                Planet size, in Earths
              </p>
              <div className="go-zoom-plot" data-plot="" role="img" aria-label={f.alt}>
                <svg viewBox={`0 0 ${f.box[0]} ${f.box[1]}`} preserveAspectRatio="none" aria-hidden focusable="false">
                  {f.paths.map(([kind, d]) => (
                    <path key={kind} data-kind={kind} vectorEffect="non-scaling-stroke" d={d} />
                  ))}
                </svg>
                <div data-part="axes" aria-hidden>
                  <i className="go-zoom-half" style={{ top: f.half }} />
                  {f.sizes.map(({ v, top }) => (
                    <span key={v} className="go-zoom-size" style={{ top }}>
                      {v}
                    </span>
                  ))}
                  {f.noises.map(({ v, left }) => (
                    <span key={v} className="go-zoom-noise" style={{ left }}>
                      {v}
                    </span>
                  ))}
                  <span className="go-zoom-note" data-note="half" style={{ top: f.half }}>
                    {f.notes.half}
                  </span>
                </div>
                <span className="go-zoom-note" data-note="both" data-part="usual" aria-hidden>
                  {f.notes.both}
                </span>
                <span className="go-zoom-note" data-note="only" data-part="only" aria-hidden>
                  {f.notes.only}
                </span>
              </div>
              <p className="go-zoom-ends" data-part="axes" aria-hidden>
                <b>Quiet stars</b>
                <span>Noise, parts per million</span>
                <b>Noisy stars</b>
              </p>
            </div>
            <p className="go-zoom-under" data-part="under">
              {f.under}
            </p>
          </div>
          <div className="go-zoom-end" data-end="">
            <ExampleLine />
            <div className="front-go-act">{again}</div>
          </div>
        </div>
      </div>
      <ZoomHand />
    </section>
  );
}
