import type { ReactNode } from "react";
import { Address, AlexCard, ExampleLine } from "@/components/front/Alex";
import { BuildButton } from "@/components/front/Action";
import { Found } from "@/components/front/feed/HomeTop";
import { Title } from "@/components/front/Title";
import { Button } from "@/components/ui/Button";
import { along, BEST, lastWords, RINGS, STRIP, TRIES } from "@/lib/front/coins";
import { atRest, countsOf, ONLY, planetRows, planetWords, say, STEPS, stepWords } from "@/lib/front/planets";
import { PlanetsHand } from "./PlanetsHand";
import { Sky, SkyTable } from "./Sky";
import "./planets.css";

const PANEL = "front-luck";

/** What is pressed on the card before the page's scripts are running, kept for them. It is a line in the page, so it is there as soon as the card is. */
const EARLY = `(c=>{c.early=[];for(const n of["click","keydown"])c.addEventListener(n,e=>c.early&&c.early.push(e))})(document.currentScript.previousElementSibling)`;

/** The longest thing the line under the graph can say. Its room is kept from the start, at any size of type, so the page never moves as the words change. */
function longest(): string {
  const rows = planetRows();
  const c = countsOf(rows), said = [[RINGS], atRest(c), ...STEPS.map((s) => stepWords(c)[s]), planetWords(rows, rows.found.findIndex((f, i) => f === ONLY && i > 9999 && rows.noise[i >> 3]! >= 100))];
  return said.map((s) => s.join(" ")).sort((a, b) => b.length - a.length)[0]!;
}

/**
 * Home's first screen with 12,000 planets (decision 0060): the opening line and the one button, beside one project on Alex's
 * page. Every dot is a row and can be read, "How it was done" draws the graph again in the student's own steps, and "Could it
 * be luck?" tosses the coins. Nothing moves until somebody presses.
 *
 * All of it is here before any script. What answers a hand is live.ts, which PlanetsHand asks for at the first sign of one.
 * `under` is a line under the button, for some visitors.
 */
export function PlanetsTop({ under }: { under?: ReactNode }) {
  const c = countsOf(planetRows());
  return (
    <section className="front-wrap front-first">
      <div className="front-planets-words">
        <Title lines={["Turn coursework", "into a page", "for employers."]} size="home" />
        <p className="front-planets-lead">This is one project on Alex’s page. Every dot is a row in its spreadsheet.</p>
        {/* A phone's, beside the address that floats over the card. */}
        <p className="front-planets-from">From Alex’s page</p>
        <div className="front-planets-go">
          <BuildButton size="xl" />
          {under}
        </div>
      </div>
      <div className="front-planets-page">
        <div className="front-planets-card" data-planets="" data-at="found" data-nosnippet="">
          <Address on="white" />
          <AlexCard />
          <Found />
          <Sky />
          <SkyTable />
          <p className="front-planets-line" data-longest={longest()}>
            <span data-line="">
              {atRest(c)[0]} <span className="front-planets-press">{atRest(c)[1]}</span>
            </span>
          </p>
          <p className="sr-only" role="status" data-say="" />
          <div className="front-planets-do">
            <Button id="front-how" label="How it was done">
              <svg viewBox="0 0 14 14" aria-hidden focusable="false">
                <path data-go="" d="M3 1.6v10.8L12 7z" />
                <path data-stop="" d="M3 3h8v8H3z" />
              </svg>
              <span>
                <span data-go="">How it was done</span>
                <span data-stop="">Stop</span>
              </span>
            </Button>
            <Button id="front-luck-ask" aria-expanded={false} aria-controls={PANEL}>
              Could it be luck?
            </Button>
          </div>
          <div id={PANEL} className="front-luck" hidden>
            <p>
              If the per-star filter were no better, luck would decide which filter gets a star’s extra planets. So toss a coin for each of the {say(c.stars)} stars, count again, and do that {say(TRIES)} times.
            </p>
            <p className="front-luck-said" data-longest={lastWords(BEST, c.small.only)}>
              <span data-tries="" />
            </p>
            <Strip real={c.small.only} />
          </div>
        </div>
        <script dangerouslySetInnerHTML={{ __html: EARLY }} />
        <PlanetsHand />
        <ExampleLine />
      </div>
      {/* On a phone the one button stands over the foot of the window for as long as this screen is in it. */}
      <div className="front-planets-float glass-bar glass-behind glass-pill">
        <BuildButton size="xl" />
        {under}
      </div>
    </section>
  );
}

/** Where the thousand tries pile up, with the real search in its place. The script lays the tries and says what they came to. */
function Strip({ real }: { real: number }) {
  return (
    <div className="front-strip" role="img" aria-label={`A thousand tries pile up round nought. The real search is far to the right, at ${real}.`}>
      <svg viewBox={`${STRIP.from} 0 ${STRIP.to - STRIP.from} 100`} preserveAspectRatio="none" aria-hidden focusable="false">
        <path data-pile="" />
      </svg>
      <i className="front-strip-last" hidden data-last="" />
      <i className="front-strip-real" style={{ left: `${along(real)}%` }} />
      <b className="front-strip-real-name" style={{ right: `${100 - along(real)}%` }}>
        {real} in the real search
      </b>
      <span className="front-strip-best" hidden data-best="" />
      {[-100, 0, 100, 200, 300, 400, 500].map((v) => (
        <span key={v} className="front-strip-at" data-odd={v === 200 || v === 400 || undefined} style={{ left: `${along(v)}%` }}>
          {v < 0 ? `−${-v}` : v}
        </span>
      ))}
      <span className="front-strip-name">Extra small planets for the per-star filter</span>
    </div>
  );
}
