import type { PortfolioFixture } from "../portfolio-pages";
import { tilePage } from "./pages";

/*
 * A job link whose page is one of tiles (decision 0049), for POST /dev/portfolio-parity: four of the made-up projects,
 * matched to a made-up advert. Two matches are printed until the student answers, two wait, and one thing no project shows.
 */

export type JobPick = { exhbt: string; reason: string; asks?: string; by?: string; yes?: boolean; size?: number; shows?: string };
export const JOB = { slug: "skerrow", company: "Skerrow Energy", roleTitle: "Demand forecaster" };
export const JOB_BIO = "I cut the error in next-day power forecasts from 4.1% to 2.6%, and halved it in galaxy distances.";
/** The reason the AI gave each, which no page of tiles prints, the student's own included. */
export const REASON = "PRIVATEREASON";
export const PICKS: JobPick[] = [
  { exhbt: "power", reason: `${REASON} one`, asks: "next-day forecasts", by: "Tested on an unseen winter" },
  { exhbt: "galaxies", reason: `${REASON} two`, asks: "machine learning", by: "Trained on 160,000 galaxies" },
  { exhbt: "rota", reason: `${REASON} three`, asks: "present to site teams", by: "Interviewed three organisers" },
  { exhbt: "planets", reason: `${REASON} four`, asks: "Python" },
];
/** A card of the lines for the job (decision 0067), its project by its key. */
export type LineCard = { from?: string; ask?: string; lines: { text: string; ask?: string }[]; mine?: true };
/** The advert, for the lines. */
export const ADVERT = `Demand forecaster, Skerrow Energy

You will build and look after our next-day forecasts of power demand, using machine learning where it helps.

What you'll need:
- experience of machine learning in Python
- present to site teams
- SQL and working with large databases
- a driving licence`;
/** Lines as an answer has them: two that say what they answer, one that names nothing, one from a project the page hasn't got, and two gaps. */
export const LINES: LineCard[] = [
  {
    from: "power",
    lines: [
      { text: "Built next-day forecasts of power demand and cut the typical error from 4.1% to 2.6%.", ask: "next-day forecasts of power demand" },
      { text: "Tested the model on a winter it had never seen before trusting it." },
    ],
  },
  { from: "galaxies", lines: [{ text: "Trained a model on 160,000 galaxies and halved the error in their distances.", ask: "machine learning in Python" }] },
  { from: "rota", lines: [{ text: "Interviewed three organisers, then rebuilt their volunteer rota around what they said.", ask: "present to site teams" }] },
  { ask: "SQL and working with large databases", lines: [] },
  { ask: "a driving licence", lines: [] },
  { from: "planets", lines: [{ text: "Sorted planet candidates from false alarms in Python." }] },
];
/** What no project shows. Only the student is told. */
export const MISSING = "SQL";

export async function jobPage(username: string, look: string | null, { picks = PICKS, status, ...link }: { picks?: JobPick[]; status?: "off"; company?: string; roleTitle?: string; intro?: string; missing?: string; listingText?: string; lines?: LineCard[]; daysOld?: number } = {}): Promise<PortfolioFixture> {
  const page = await tilePage(username, look ?? "exhbt2", { power: 4, galaxies: 3, rota: 1, planets: 1 });
  const { person } = page;
  const jobLinks = [{ ...JOB, intro: JOB_BIO, missing: MISSING, matched: ["power", "galaxies", "rota", "planets"], picks, ...(status ? { status } : {}), ...link }];
  return {
    ...page,
    look,
    person: { ...person, name: "Alex McNeil", linkedin: "https://www.linkedin.com/in/alex-mcneil-example" },
    layout: {
      ...(page.layout as object),
      v: 1,
      slots: ["featured", "work", "about", "education", "experience", "contact"],
      tiles: { education: { lines: ["First-class degree in physics, University of St Andrews"], tools: "" }, experience: { lines: ["Volunteer, holiday sessions at a charity"] } },
      header: { skills: true, linkedin: true },
    },
    jobLinks,
  };
}
