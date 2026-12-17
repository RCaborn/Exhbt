import { headlineFor } from "@/lib/exhbt/headline";
import { portfolioHost } from "@/lib/hosts";
import { projectCard } from "@/lib/og/card";
import { LONG_NAME, SAMPLE, devEnabled } from "../sample";

/**
 * The link preview of the dev page's sample exhbt (/dev/finish): the real picture, drawn by the real renderer
 * (projectCard in lib/og/card.tsx) with the fields the live route passes
 * (app/(portfolio)/p/[username]/[slug]/preview.png/route.tsx). The live route reads a portfolio from the
 * database; this one reads the made-up sample (../sample.ts) instead. A route handler sits under no layout, so it carries the gate itself.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!devEnabled()) return new Response("Not found", { status: 404 });
  const { owner, exhbt } = SAMPLE;
  // ?name=long: the state with the longest name an address takes.
  const username = new URL(req.url).searchParams.get("name") === "long" ? LONG_NAME : owner.username;
  return projectCard({
    name: owner.name,
    photo: null,
    host: `${portfolioHost(username)}/${exhbt.slug}`,
    title: exhbt.doc.title,
    headline: headlineFor(exhbt.doc),
    skills: exhbt.doc.skills,
  });
}
