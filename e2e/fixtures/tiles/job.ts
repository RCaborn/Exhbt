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
/** What no project shows. Only the student is told. */
export const MISSING = "SQL";

export async function jobPage(username: string, look: string | null, { picks = PICKS, status, ...link }: { picks?: JobPick[]; status?: "off"; company?: string; roleTitle?: string; intro?: string; missing?: string } = {}): Promise<PortfolioFixture> {
  const page = await tilePage(username, look ?? "exhbt2", { power: 4, galaxies: 3, rota: 1, planets: 1 });
  const { person } = page;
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
    jobLinks: [{ ...JOB, intro: JOB_BIO, missing: MISSING, matched: ["power", "galaxies", "rota", "planets"], picks, ...(status ? { status } : {}), ...link }] as PortfolioFixture["jobLinks"],
  };
}
