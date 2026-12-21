import { SCHEMA_VERSION, text } from "./blocks";
import type { DemoExhbt, PortfolioOwner } from "@/lib/exhbt";
import { homeProject, type HomeProject } from "@/lib/portfolio-home";
import type { SectionKey, Tiles } from "@/lib/portfolio-layout";

/**
 * A made-up person for the design lab (/lab/design) and the dev pages (/dev/finish): Amara Okafor, a data science
 * graduate who does not exist, with a made-up address (amara.exhbt.co.uk), a made-up portfolio and four made-up
 * exhbts. The person, the projects, their numbers and their checks are invented. The lab and the dev pages draw
 * this, never the site's example portfolio (lib/exhbt.ts, /demo), so what they say about the person being made up
 * stays true whoever the example is.
 *
 * It is the demo data lib/exhbt.ts held when the lab and /dev/finish were built, value for value and in the same
 * shapes (PortfolioOwner, DemoExhbt): their words and pictures, and e2e/finish.spec.ts, were written against it.
 */

/** The made-up owner. */
export const fictionalOwner: PortfolioOwner = {
  username: "amara",
  name: "Amara Okafor",
  headline: "Data analyst, health and public services",
  course: "BSc Data Science, University of Example, 2026",
  lookingFor: "Junior data analyst roles in the NHS or local government",
};

const bold = (t: string) => ({ t, b: true });

/** The four made-up exhbts, in the portfolio's order. */
export const fictionalExhbts: DemoExhbt[] = [
  {
    slug: "gp-reminders",
    checkedOn: "12 March 2026",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      title: "Does the timing of a reminder text cut missed GP appointments?",
      context: "BSc Data Science, final-year project",
      whereWhen: "Two GP practices, autumn 2025",
      summary: "Sending the reminder 3 hours before instead of 24 cut missed appointments by 18%.",
      skills: ["Python", "pandas", "Logistic regression", "Trial design", "Data cleaning"],
      gap: [{ t: "Two GP practices lost about 8% of appointments to no-shows. " }, bold("Nobody had tested whether the timing of the reminder mattered.")],
      flow: [
        { step: "Collected appointment records", detail: "14,200 rows" },
        { step: "Cleaned and matched reminders", detail: "pandas" },
        { step: "Modelled no-shows by timing", detail: "logistic regression" },
        { step: "Piloted 3-hour reminders", detail: "6 weeks, 2 practices" },
        { step: "Missed appointments down 18%" },
      ],
      sections: [
        {
          id: "findings",
          kind: "findings",
          items: [
            text("3-hour reminders cut missed appointments from 7.9% to 6.5%."),
            text("Under-30s gained most: 11.2% down to 8.4%."),
            text("Same-day bookings were unaffected, so the change costs nothing to keep."),
          ],
        },
        {
          id: "graph-1",
          kind: "graph",
          chart: {
            kind: "beforeAfter",
            title: "Missed appointments (%)",
            beforeLabel: "24-hour reminder",
            afterLabel: "3-hour reminder",
            lowerIsBetter: true,
            unit: "%",
            rows: [
              { label: "All patients", before: 7.9, after: 6.5 },
              { label: "Under 30", before: 11.2, after: 8.4 },
            ],
          },
        },
        { id: "reflection-1", kind: "reflection", text: text("Agree data-sharing terms before writing the proposal: getting the data took longer than the analysis.") },
      ],
      evidence: { kind: "file", fileId: "demo-gp-reminders", label: "Dissertation.pdf" },
    },
  },
  {
    slug: "ae-forecast",
    checkedOn: "2 April 2026",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      title: "Can open NHS data forecast A&E waiting times a week ahead?",
      context: "Personal project, open NHS data",
      whereWhen: "Self-directed, January 2026",
      summary: "A seasonal model forecast four-hour A&E performance to within 2.1 percentage points on held-out months.",
      skills: ["Python", "Time series", "SARIMA", "Back-testing", "Open data"],
      gap: [{ t: "Trusts plan staffing a week at a time. " }, bold("Could published data alone say how the next week would go?")],
      flow: [
        { step: "Pulled open data", detail: "NHS England, 6 years" },
        { step: "Cleaned in Python", detail: "pandas" },
        { step: "Modelled seasonality", detail: "SARIMA, statsmodels" },
        { step: "Back-tested on held-out months", detail: "12 months" },
        { step: "Forecast within 2.1 points" },
      ],
      sections: [
        {
          id: "findings",
          kind: "findings",
          items: [
            text("The seasonal model's error was under half that of last year's figure."),
            text("Bank holidays broke the first model, so I added them as features."),
            text("Winter weeks were the hardest to call."),
          ],
        },
        {
          id: "graph-1",
          kind: "graph",
          chart: {
            kind: "bar",
            title: "Average forecast error (percentage points)",
            lowerIsBetter: true,
            highlight: 2,
            rows: [
              { label: "Same week last year", value: 5.8 },
              { label: "Four-week average", value: 3.9 },
              { label: "Seasonal model", value: 2.1 },
            ],
          },
        },
        { id: "reflection-1", kind: "reflection", text: text("Test a simpler baseline first, to show the model earns its complexity.") },
      ],
      evidence: { kind: "file", fileId: "demo-ae-forecast", label: "forecast-notebook.ipynb" },
    },
  },
  {
    slug: "bed-dashboard",
    checkedOn: "20 June 2025",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      title: "Would ward nurses use a live bed dashboard instead of the whiteboard?",
      context: "Placement project, acute medical ward",
      whereWhen: "NHS placement, spring 2025",
      summary: "All six charge nurses in the trial kept using the dashboard after it ended.",
      skills: ["SQL", "Power BI", "User interviews", "Dashboard design"],
      gap: [{ t: "Charge nurses tracked beds on a hand-filled whiteboard. " }, bold("Would they trust a live dashboard enough to replace it?")],
      flow: [
        { step: "Interviewed charge nurses", detail: "6 interviews" },
        { step: "Wrote SQL on the bed system" },
        { step: "Built the dashboard", detail: "Power BI" },
        { step: "Tested it on shift", detail: "3 weeks" },
        { step: "6 of 6 nurses kept it" },
      ],
      sections: [
        {
          id: "findings",
          kind: "findings",
          items: [
            text("The first version showed too much, and nobody opened it twice."),
            text("Cutting it to the three numbers checked at handover made it stick."),
            text("All six charge nurses still used it a month after the trial."),
          ],
        },
        { id: "reflection-1", kind: "reflection", text: text("Ask what people check first before designing anything.") },
      ],
      evidence: { kind: "file", fileId: "demo-bed-dashboard", label: "Placement report.pdf" },
    },
  },
  {
    slug: "study-habits",
    checkedOn: "8 May 2025",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      title: "Do students who space out their revision get better grades?",
      context: "Second-year module, survey research",
      whereWhen: "University of Example, spring 2025",
      summary: "Students who spaced out their revision reported averages 0.4 grade points higher, after allowing for year and subject.",
      skills: ["R", "Survey design", "Regression", "Report writing"],
      gap: [{ t: "Revision advice is everywhere and rarely checked. " }, bold("Does spaced practice show up in students' grades?")],
      flow: [
        { step: "Designed the survey", detail: "18 questions" },
        { step: "Collected responses", detail: "412 students" },
        { step: "Ran a regression in R", detail: "allowing for year and subject" },
        { step: "Spaced revision: +0.4 grade points" },
      ],
      sections: [
        {
          id: "graph-1",
          kind: "graph",
          chart: {
            kind: "bar",
            title: "Reported average grade points, by how students revise",
            highlight: 2,
            rows: [
              { label: "Mostly cramming", value: 2.9 },
              { label: "A mix", value: 3.1 },
              { label: "Mostly spaced out", value: 3.3 },
            ],
          },
        },
        {
          id: "findings",
          kind: "findings",
          items: [
            text("Spaced revision went with averages 0.4 grade points higher."),
            text("The gap held after allowing for year of study and subject."),
            text("Grades were self-reported, which limits what this can show."),
          ],
        },
        { id: "reflection-1", kind: "reflection", text: text("Ask permission to use real module marks instead of self-reported grades.") },
      ],
      evidence: { kind: "file", fileId: "demo-study-habits", label: "Module report.pdf" },
    },
  },
];

/** The made-up person's home page (PortfolioHome): the profile, the tiles and the sections. The intro and the about tile are in the first person. */
export const fictionalPortfolio: {
  person: { username: string; name: string; headline: string; bio: string; location: string; lookingFor: string; photoUrl: null };
  tiles: Tiles;
  sections: SectionKey[];
} = {
  person: {
    username: fictionalOwner.username,
    name: fictionalOwner.name,
    headline: fictionalOwner.headline,
    bio: "I'm a data science graduate who likes messy public data and the people who rely on it. My final-year project changed when two GP practices send their reminder texts.",
    location: "Leeds",
    lookingFor: fictionalOwner.lookingFor,
    photoUrl: null,
  },
  tiles: {
    about: {
      text: "I learn most from the people the numbers are about: receptionists, charge nurses, students. I like a clear question, a small test and a chart someone can read in ten seconds.",
    },
    education: { lines: ["BSc Data Science, University of Example 2026", "A levels: Maths, Biology, Economics 2022"], tools: "Python, SQL, R, Power BI, Excel" },
  },
  sections: ["featured", "work", "about"],
};

/**
 * Each made-up exhbt as a portfolio home shows it (title, summary, key figure). Its link is /demo/<slug>, as the
 * demo's are: inside the lab, the home mock-up catches those links (components/lab/home/HeroPage.tsx) and the finish
 * finds its tiles by slug (app/lab/design/finish/page.tsx).
 */
export const fictionalHomeProjects = (): HomeProject[] => fictionalExhbts.map((e) => homeProject(e.slug, e.doc, `/demo/${e.slug}`));
