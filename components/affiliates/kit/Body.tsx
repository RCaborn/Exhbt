"use client";

import { useMemo } from "react";
import Link from "next/link";
import { FILMS, inSet, pieceOf, type Carries } from "@/lib/kit/pieces";
import { filled } from "@/lib/kit/texts";
import { Courses, Kit } from "./Kit";
import { Captions, Films, Months, onTheWall, Paper, Part, Replies, Scripts, Stickers, Swipes, ThePlus, Wall } from "./parts";
import { PictureLink } from "./Picture";
import { Words } from "./Words";

/**
 * All of the kit's page under its first screen (decision 0063). The server draws it, and the browser takes it over from the
 * same few files, so the page brings each word once and not twice more as data. `state`: how somebody's own link stands, null for
 * whoever has none. `figures`: lib/kit/words.ts. `month`: the one it is, "March". `typed`: the course the address asks for.
 */
export function Body({ who, figures, state, month, typed }: { who: Carries; figures: Record<string, string>; state: "open" | "paused" | "left" | null; month: string; typed: string }) {
  const words = useMemo(() => filled(figures, who), [figures, who]);
  const courses = inSet("course"), paper = [...inSet("print"), ...inSet("slide")], swipe = inSet("swipe"), slide = pieceOf("slide-work");
  return (
    <Kit who={who} captions={words.captions} places={words.places}>
      <ThePlus />
      <Part id="courses" title="Find your course" line="Press a picture to save it or share it. Post two or three of these at most, with something else in between." wide>
        <noscript><p className="aff-kit-in aff-small">These pictures need JavaScript, which writes your link on them. Your browser has it switched off.</p></noscript>
        <Courses courses={courses} pictures={onTheWall(courses, who.address, 6)} typed={typed} />
      </Part>
      {inSet("pain").length > 0 && (
        <Part id="any-course" title="For any course" wide>
          <Wall pieces={inSet("pain")} address={who.address} />
        </Part>
      )}
      {inSet("season").length > 0 && (
        <Part id="year" title="For the time of year" wide>
          <Wall pieces={inSet("season")} address={who.address} />
        </Part>
      )}
      {swipe.length > 0 && (
        <Part id="swipe" title="Swipe posts" line="Start with one of these if your followers have never heard of Exhbt. Only the last picture sells anything." wide>
          <Swipes address={who.address} />
        </Part>
      )}
      {FILMS.length > 0 && (
        <Part id="films" title="Films" line="They have no sound, so add one in the app. Your link goes in the caption.">
          <Films captions={words.captions} />
          {inSet("sticker").length > 0 && <Stickers address={who.address} />}
        </Part>
      )}
      {paper.length > 0 && (
        <Part id="paper" title="Paper and slides" line="The pictures for a course, for any course and for the time of year are A4 posters too. Press one and choose Poster.">
          <Paper pieces={paper} address={who.address} />
        </Part>
      )}
      <Part id="texts" title="Words to paste" line={<>Change what isn’t true of you, and fill in the <mark>[brackets]</mark>.{state === "open" ? "" : ` “I get ${figures.reward}” ${state ? `isn’t true while your link is ${state === "left" ? "closed" : "paused"}` : "is true once you’ve joined"}.`}</>}>
        <Captions words={words} address={who.address} />
      </Part>
      <Part id="film-it" title="Film it yourself" line="Your phone, your coursework, and your face or only your hands.">
        <Scripts scripts={words.scripts} />
      </Part>
      <Part id="talk" title="A minute in front of a room">
        <div className="aff-talk">
          <div>
            <h3>In a minute</h3>
            <Words words={words.talk.minute} name="A minute" />
          </div>
          <div>
            {slide && <PictureLink piece={slide} shape={Object.keys(slide.shapes)[0]} address={who.address} sizes="(width >= 64rem) 40vw, 90vw" again />}
            <h3>In ten seconds</h3>
            <Words words={words.talk.ten} name="Ten seconds" />
            <h3>Afterwards</h3>
            <p>{words.talk.after}</p>
          </div>
        </div>
      </Part>
      <Part id="answers" title="When they ask" line="A TikTok comment holds about 150 letters, so the long answers have a short one too.">
        <Replies replies={words.replies} />
      </Part>
      <Part id="months" title="What to post this month">
        <Months months={words.months} now={month} address={who.address} />
      </Part>
      <Part id="first-five" title="Your first five sign-ups" line="A plan for ten days.">
        <ol className="aff-days">
          {words.firstfive.map((d) => <li key={d.day}><h3>Day {d.day}</h3><p>{d.do}</p></li>)}
        </ol>
      </Part>
      <Part id="never" title="What never to do">
        <ul className="aff-never">
          {words.never.map((n) => <li key={n}>{n}</li>)}
          <li>The rest is in the <Link href="/affiliates/terms" className="link">terms for affiliates</Link>.</li>
        </ul>
      </Part>
    </Kit>
  );
}
