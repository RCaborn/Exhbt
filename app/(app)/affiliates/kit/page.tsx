import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@/components/front/front.css";
import "@/components/affiliates/affiliates.css";
import "@/components/affiliates/kit/kit.css";
import { Body } from "@/components/affiliates/kit/Body";
import { TheCode } from "@/components/affiliates/kit/TheCode";
import { FrontBar } from "@/components/front/Frame";
import { Button } from "@/components/ui/Button";
import { CopyLink } from "@/components/ui/CopyLink";
import { stateOf } from "@/lib/affiliates";
import { ifReady, NOT_READY } from "@/lib/affiliates-server";
import { getCurrentUser } from "@/lib/auth";
import { priceEach } from "@/lib/entitlements";
import { carries, FILMS, inSet } from "@/lib/kit/pieces";
import { FIGURES } from "@/lib/kit/words";
import { affiliatesHere } from "@/lib/pages-here-server";
import { getStore } from "@/lib/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await affiliatesHere()) ? "The affiliate kit" : "Page not found", robots: { index: false } };
}

const PARTS = [
  ["courses", "Courses"],
  ["any-course", "Any course"],
  ["year", "The year"],
  ["swipe", "Swipe posts"],
  ["films", "Films"],
  ["paper", "Paper and slides"],
  ["texts", "Words"],
  ["film-it", "Film it yourself"],
  ["talk", "Talk"],
  ["answers", "Answers"],
  ["months", "This month"],
  ["first-five", "First five"],
  ["never", "Never"],
] as const;

/** Everything an affiliate can post, print, film or say, with their address on it (decision 0063). Anybody may look, and take it with ours alone. */
export default async function KitPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await affiliatesHere())) notFound();
  const [user, { course }] = [await getCurrentUser(), await searchParams];
  const read = user ? await ifReady(getStore().getAffiliate(user.id)) : { is: null };
  const state = read?.is ? stateOf(read.is) : null;
  const mine = state === "open" ? read!.is!.name : null;
  const who = carries(mine);
  const there = PARTS.filter(([id]) => (id === "films" ? FILMS.length : id === "swipe" ? inSet("swipe").length : id === "paper" ? inSet("print").length + inSet("slide").length : id === "year" ? inSet("season").length : id === "any-course" ? inSet("pain").length : true));
  const page = (
    <div className="aff-kit">
      <header className="aff-kit-in aff-kit-first">
        <h1 className="aff-h1">Everything you can post, print and say</h1>
        <div>
          {mine ? (
            <>
              <p>Your link is on the pictures, the print and the words. For a film, put it in the caption.</p>
              <p className="aff-kit-link">{who.address}</p>
              <CopyLink href={who.link} variant="ink" />
            </>
          ) : state ? (
            <>
              <p>Your link is {state === "left" ? "closed" : "paused"}, so all of it carries {who.address}.</p>
              <Button href="/affiliates/dashboard" variant="ink">Open your dashboard</Button>
            </>
          ) : read ? (
            <>
              <p>All of it carries {who.address}. Join, and your link goes on instead.</p>
              <Button href="/affiliates/join" variant="ink">Get your link</Button>
            </>
          ) : (
            <p>All of it carries {who.address} for now. {NOT_READY}</p>
          )}
        </div>
        <ul>
          <li>“Ad” comes first, in every post.</li>
          <li>“Free” never goes out without “{priceEach("premium")}”.</li>
          <li>Never promise a job or a reply.</li>
        </ul>
      </header>

      <nav aria-label="On this page" className="aff-parts glass-bar">
        <ul>
          {there.map(([id, name]) => <li key={id}><a href={`#${id}`}>{name}</a></li>)}
        </ul>
      </nav>

      <TheCode link={who.link} />
      <Body who={who} figures={FIGURES} state={state} month={new Date().toLocaleDateString("en-GB", { month: "long", timeZone: "Europe/London" })} typed={typeof course === "string" ? course.slice(0, 60) : ""} />
    </div>
  );
  // Somebody logged in keeps the app's own header. A stranger has the public pages', as on /affiliates.
  if (user) return page;
  return (
    <div className="front aff-page">
      <FrontBar />
      <div className="front-main">{page}</div>
    </div>
  );
}
