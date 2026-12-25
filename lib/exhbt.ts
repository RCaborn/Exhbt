import { SCHEMA_VERSION, text, type ExhbtDoc } from "./exhbt/blocks";
import { homeProject, type HomeProject } from "./portfolio-home";
import type { SectionKey, Tiles } from "./portfolio-layout";

/**
 * An exhbt is one piece of a graduate's portfolio: a short, fixed-format account of a
 * real project, with the work attached and a visual of the key result. `ExhbtData` and
 * `exampleExhbt` are the Phase 1 card (components/exhbt/Exhbt.tsx), which no page draws any more;
 * the demo portfolio below is in the Phase 2 page layout (components/portfolio/ProjectView.tsx).
 */

export type KeyResult = {
  /** What is measured, with unit, e.g. "Missed appointments (%)". */
  title: string;
  beforeLabel: string;
  afterLabel: string;
  /** True when a fall is the good outcome (e.g. error rates, waiting times). */
  lowerIsBetter: boolean;
  /** Each a before/after pair: how many is CHART_LIMITS in lib/exhbt/charts.ts. */
  rows: { label: string; before: number; after: number }[];
  /** Suffix for values, e.g. "%" or " days". */
  unit?: string;
};

export type ExhbtData = {
  /** URL segment within the owner's portfolio. */
  slug: string;
  author: string;
  context: string;
  title: string;
  outcome: string;
  /** The one number that sums the project up, shown big on portfolio tiles. */
  headline: { value: string; label: string };
  /** Optional: shown as a before/after chart when the project has numbers. */
  keyResult?: KeyResult;
  /**
   * The methodology as a flow diagram: 3-6 steps, each a short verb phrase with the
   * tool or scale as detail. The last step is the result.
   */
  methodology: { step: string; detail?: string }[];
  /** Up to 6 skills shown, as tags. */
  skills: string[];
  evidence: { label: string; href: string; kind: "file" | "link" };
  reflection: string;
  checkedOn: string;
};

/** Fixed limits. The editor (Release 2) enforces these; the type documents them. */
export const EXHBT_LIMITS = {
  titleChars: 80,
  outcomeSentences: 1,
  methodologySteps: { min: 3, max: 6 },
  skills: 6,
  chartRows: 3,
  reflectionSentences: 2,
  totalWords: 200,
} as const;

export function exhbtWordCount(e: ExhbtData): number {
  const text = [e.title, e.outcome, ...e.methodology.flatMap((m) => [m.step, m.detail ?? ""]), e.reflection].join(" ");
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * The Phase 1 card's example, which no page draws any more (see the top of this file). Its author is made up, and is
 * not the example person of the demo below.
 */
export const exampleExhbt: ExhbtData = {
  slug: "gp-reminders",
  author: "Amara Okafor",
  context: "BSc Data Science, final-year project",
  title: "Cutting missed GP appointments by changing when reminders are sent",
  outcome:
    "Sending reminder texts 3 hours before an appointment instead of 24 hours cut missed appointments by 18% across two GP practices.",
  headline: { value: "−18%", label: "missed appointments" },
  keyResult: {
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
  methodology: [
    { step: "Collected data", detail: "14,200 records" },
    { step: "Cleaned in Python", detail: "pandas" },
    { step: "Ran a trial", detail: "6 weeks, 2 practices" },
    { step: "Regressed", detail: "logistic, statsmodels" },
    { step: "Graphed", detail: "matplotlib" },
    { step: "Result", detail: "−18% missed" },
  ],
  skills: ["Python", "pandas", "statsmodels", "Logistic regression", "Trial design", "Working with clinicians"],
  evidence: { label: "Dissertation, 42 pages (PDF)", href: "#", kind: "file" },
  reflection:
    "Getting access to the data took longer than the analysis, so next time I would agree data-sharing terms before writing the proposal. I also learned to report effect sizes, not only p-values.",
  checkedOn: "12 March 2026",
};

/** The owner of a portfolio. The public host is portfolioHost() in lib/hosts.ts. */
export type PortfolioOwner = {
  username: string;
  name: string;
  headline: string;
  course: string;
  lookingFor: string;
};

/**
 * The owner of the example portfolio (Home, /demo, the guide, What is an exhbt, the universities page and the
 * Chooser): Alex McNeil, who is real. The name, the headline and the course hold the only facts in the demo, a
 * first-class degree in physics from the University of St Andrews. Everything else in it is made up, and Alex
 * approved every line (decision 0038). The address is only an example; lib/hosts.ts keeps it from being claimed.
 */
export const demoOwner: PortfolioOwner = {
  username: "alex-mcneil",
  name: "Alex McNeil",
  headline: "Physics graduate, University of St Andrews",
  // Home's CV band, under Education: no degree title and no year.
  course: "First-class degree in physics, University of St Andrews",
  // Empty on purpose: a target job would be a guess about a real person.
  lookingFor: "",
};

/**
 * The example portfolio's exhbts, for Home, /demo and the guide. The person is real; the projects, their numbers and
 * their checks are made up, and every place that shows them says so, beside the ticks too (demoNotes, below). No
 * exhbt names a real lab, survey, telescope, mission, charity or company, and none is in the first person. Every
 * exhbt is in the page layout Rory drew (decision 0022): the title is the question, the context line has its gap in
 * bold (drawn highlighted), and each has what it is, where and when, and a one-sentence summary. They keep to the
 * product's own limits (validateForPublish in lib/exhbt/blocks.ts; checked in e2e/home.spec.ts), so the demo can't
 * drift from what a real exhbt can be.
 */
export type DemoExhbt = {
  /** Its path under /demo. */
  slug: string;
  /** When the checks are said to have run, as the page prints it. In the demo it is made up, like the checks. */
  checkedOn: string;
  doc: ExhbtDoc;
};

const bold = (t: string) => ({ t, b: true });

/** The featured exhbt: Home, the guide, What is an exhbt, the universities page, the Chooser and the CV band show it. */
const smallPlanets: DemoExhbt = {
  slug: "small-planets",
  checkedOn: "2 December 2026",
  doc: {
    schemaVersion: SCHEMA_VERSION,
    title: "Can a filter tuned to each star's noise find more small planets?",
    context: "Final-year physics project",
    // The university is a fact; that this project ran there is made up.
    whereWhen: "University of St Andrews",
    summary: "A per-star noise filter found 26% more small test planets, with no extra false alarms.",
    skills: ["Python", "Signal processing", "Fourier analysis", "Monte Carlo"],
    gap: [
      // (2 × 6,371 km / 695,700 km)² = 0.034% of the star's light.
      { t: "A planet twice Earth's size dims a Sun-like star by about 0.03%. " },
      bold("One filter for every star can hide dips that faint."),
    ],
    flow: [
      { step: "Downloaded survey light curves", detail: "1,500 Sun-like stars" },
      { step: "Measured each star's noise spectrum" },
      // Spread evenly in log radius, so half (6,000) are under twice Earth's size.
      { step: "Hid 12,000 test planets", detail: "1 to 4 Earth radii" },
      { step: "Searched with both filters", detail: "same false-alarm rate" },
      { step: "26% more small test planets found" },
    ],
    sections: [
      {
        id: "findings",
        kind: "findings",
        items: [
          text("Small planets, under twice Earth's size: 43% found, up from 34%."), // 2,580 and 2,040 of 6,000
          text("All 12,000: 67% found, up from 61%."), // 8,040 and 7,320 of 12,000
          text("Active stars gained most: starspots force a short median window, which trims dips."),
        ],
      },
      {
        id: "graph-1",
        kind: "graph",
        chart: {
          kind: "beforeAfter",
          title: "Test planets found (6,000 per group)",
          beforeLabel: "Median filter",
          afterLabel: "Per-star filter",
          lowerIsBetter: false,
          rows: [
            { label: "Small planets", before: 2040, after: 2580 }, // prints +26%
            { label: "Larger planets", before: 5280, after: 5460 }, // prints +3%
          ],
        },
      },
      {
        id: "reflection-1",
        kind: "reflection",
        text: text("A bug put every test planet's first dip in one data gap. Plot the test dips before trusting a result."),
      },
    ],
    evidence: { kind: "file", fileId: "demo-small-planets", label: "Final-year report.pdf" },
  },
};

/** Five boxes and a "Checked by exhbt" date (e2e/phase1.spec.ts opens this one). */
const powerDemand: DemoExhbt = {
  slug: "power-demand",
  checkedOn: "25 November 2026",
  doc: {
    schemaVersion: SCHEMA_VERSION,
    title: "Can a heat-loss model sharpen next-day forecasts of power demand?",
    context: "Personal project, public energy data",
    whereWhen: "Self-directed, over one winter",
    summary: "A fitted heat-loss term cut next-day forecast error from 4.1% to 2.6% over a held-out winter.",
    skills: ["Python", "Statistics", "Forecasting", "Physical modelling", "Back-testing"],
    gap: [
      { t: "Cold snaps push electricity demand up, but buildings cool slowly. " },
      bold("Could modelling that delay beat a calendar-only forecast?"),
    ],
    flow: [
      { step: "Matched demand to weather records", detail: "5 winters, half-hourly" },
      { step: "Built calendar-only baselines", detail: "holiday flags" },
      { step: "Fitted a heat-loss term", detail: "34-hour thermal lag" },
      // October to March, so both clock changes fall inside it.
      { step: "Back-tested on a held-out winter", detail: "October to March" },
      { step: "Error down from 4.1% to 2.6%" },
    ],
    sections: [
      {
        id: "findings",
        kind: "findings",
        items: [
          text("Error was under half that of the same-day-last-week forecast."), // 2.6 against 5.4
          text("Demand trailed the temperature by about 34 hours, as slow-cooling buildings would."),
          text("The Christmas fortnight was hardest: the calendar mattered more than the weather."),
        ],
      },
      {
        id: "graph-1",
        kind: "graph",
        chart: {
          kind: "bar",
          title: "Average next-day forecast error (%)",
          unit: "%",
          lowerIsBetter: true,
          highlight: 2,
          rows: [
            { label: "Same day last week", value: 5.4 },
            { label: "Calendar-only model", value: 4.1 },
            { label: "With heat-loss term", value: 2.6 },
          ],
        },
      },
      {
        id: "reflection-1",
        kind: "reflection",
        text: text("Most early error was a clock-change bug: two days a year have 46 or 50 half-hours. Test the dates before the physics."),
      },
    ],
    evidence: { kind: "file", fileId: "demo-power-demand", label: "demand-forecast.ipynb" },
  },
};

/** No graph; a team project with a role line ("My role"). */
const volunteerRota: DemoExhbt = {
  slug: "volunteer-rota",
  checkedOn: "18 November 2026",
  doc: {
    schemaVersion: SCHEMA_VERSION,
    title: "Could a small charity plan its volunteer shifts from its own records?",
    context: "Student volunteering project, team of four",
    // No charity named.
    whereWhen: "Two-week sprint with a local charity",
    myRole: "Data work and the handover",
    summary: "A spreadsheet planner, built with the charity's coordinators, was still in use a term later.",
    skills: ["User interviews", "Teamwork", "Data cleaning", "Spreadsheet design"],
    gap: [
      { t: "Coordinators planned from memory, and some sessions ran short. " },
      bold("Could the charity's own sign-in records say how many to call in?"),
    ],
    flow: [
      { step: "Interviewed the volunteer coordinators", detail: "3 interviews" },
      { step: "Cleaned two years of sign-in counts", detail: "208 sessions" },
      { step: "Found what fills a session" },
      { step: "Rebuilt the planner as a spreadsheet", detail: "two inputs" },
      { step: "Still in use a term later" },
    ],
    sections: [
      {
        id: "findings",
        kind: "findings",
        items: [
          text("School holidays, not the weather, brought the busiest sessions."),
          text("Coordinators wanted a number to check by hand, not a model to trust."),
          text("Updating the planner takes five minutes a week, so it stuck."),
        ],
      },
      {
        id: "reflection-1",
        kind: "reflection",
        text: text("Ask who will run the tool before building it: the first week went on a notebook nobody at the charity could open."),
      },
    ],
    evidence: { kind: "file", fileId: "demo-volunteer-rota", label: "Handover notes.pdf" },
  },
};

/** The graph comes first. */
const galaxyDistances: DemoExhbt = {
  slug: "galaxy-distances",
  checkedOn: "11 November 2026",
  doc: {
    schemaVersion: SCHEMA_VERSION,
    title: "Can a galaxy's colours tell you how far away it is?",
    context: "Personal project, machine learning",
    // No survey named, and no year.
    whereWhen: "Self-directed, public survey data",
    summary: "A machine-learning model estimated galaxy distances from colours alone, with half the error of the standard method.",
    skills: ["Python", "scikit-learn", "Machine learning", "Feature engineering"],
    gap: [
      { t: "Measuring distance properly needs a spectrum, and most galaxies will never get one. " },
      bold("Can cheap colour images stand in?"),
    ],
    flow: [
      // Downloaded, not queried: the radar puts SQL at 0.
      { step: "Downloaded a public galaxy catalogue", detail: "200,000 measured redshifts" },
      // Each colour is the difference of two bands' magnitudes.
      { step: "Turned five-band magnitudes into four colours" },
      { step: "Trained two machine-learning models", detail: "20% held back for testing" },
      { step: "Compared with the standard method", detail: "template fitting" },
      { step: "Typical error halved, to 0.019" },
    ],
    sections: [
      {
        id: "graph-1",
        kind: "graph",
        chart: {
          kind: "bar",
          title: "Typical error in redshift, a measure of distance",
          lowerIsBetter: true,
          highlight: 2,
          rows: [
            { label: "Template fitting", value: 0.038 },
            { label: "Nearest neighbours", value: 0.024 },
            { label: "Gradient boosting", value: 0.019 },
          ],
        },
      },
      {
        id: "findings",
        kind: "findings",
        items: [
          text("Gradient boosting halved the template method's typical error, from 0.038 to 0.019."),
          text("Badly wrong estimates fell from 3.2% of galaxies to 0.9%."),
          text("Re-weighting the training set fixed faint galaxies coming out too close."),
        ],
      },
      {
        id: "reflection-1",
        kind: "reflection",
        text: text("Hold back the test set before looking at anything: an early peek meant rerunning the whole comparison on fresh galaxies."),
      },
    ],
    evidence: { kind: "file", fileId: "demo-galaxy-distances", label: "redshift-notebook.ipynb" },
  },
};

export const demoExhbts: DemoExhbt[] = [smallPlanets, powerDemand, volunteerRota, galaxyDistances];

/**
 * The example portfolio's home page (PortfolioHome): the person, the tiles and the sections. The intro, the location
 * and "Looking for" are empty on purpose, so the page draws none of them: each would be a guess about a real person.
 * There is no about tile; About shows the education line and the tools.
 */
export const demoPortfolio: {
  person: { username: string; name: string; headline: string; bio: string; location: string; lookingFor: string; photoUrl: null };
  tiles: Tiles;
  sections: SectionKey[];
} = {
  person: {
    username: demoOwner.username,
    name: demoOwner.name,
    headline: demoOwner.headline,
    bio: "",
    location: "",
    lookingFor: demoOwner.lookingFor,
    photoUrl: null,
  },
  tiles: {
    education: {
      lines: ["First-class degree in physics, University of St Andrews"],
      tools: "Python, NumPy, SciPy, pandas, scikit-learn, Git",
    },
  },
  sections: ["featured", "work", "about"],
};

/** The line under "Projects" on the CV in Home's CV band (components/home/CvBeside.tsx): the featured exhbt, as a CV puts it. */
export const CV_PROJECT_LINE = "Final-year project on finding small test planets in noisy starlight.";

/**
 * Notes the demo prints beside the made-up work, word for word as Alex approved them (decision 0038). Only the demo's
 * own places pass them: never make one a component's default, because the same components draw real people's pages.
 */
export const demoNotes = {
  /**
   * Above the ticks of an example exhbt (ProjectView's `checksNote`): /demo/<slug>, Home, the guide, What is an exhbt
   * and the Chooser. Above, not below, so any crop that shows a tick shows the note.
   */
  ticks: "Example: Alex is real, but this project, its numbers and these ticks are made up.",
  /**
   * Above "See how I did it" and the tick line of the portfolio home's best piece of work (PortfolioHome's
   * `checksNote`): /demo, Home's look picture and the universities page.
   */
  featuredTicks: "Example: Alex is real, but this project, its numbers and its checks are made up.",
  /** Under a picture of the portfolio home (the universities page). */
  portfolioPicture: "Example: Alex McNeil and the physics degree are real. The address is only an example, and the rest is made up.",
  /** Ends the label (read by screen readers) of a picture of the portfolio home. */
  portfolioLabel: "Alex and the physics degree are real; everything else is made up.",
  /** Ends the label (read by screen readers) of a picture of an example exhbt. */
  exhbtLabel: "Alex is real, but the project, its numbers and its ticks are made up.",
} as const;

/** Each demo exhbt as the portfolio home shows it (title, summary, key figure), linking to its /demo page. */
export const demoHomeProjects = (): HomeProject[] => demoExhbts.map((e) => homeProject(e.slug, e.doc, `/demo/${e.slug}`));

/**
 * Catalogue number for the exhbt at `position` (1-based) in a portfolio, like a
 * museum accession number: EX·01, EX·02… Derived from order, never stored.
 */
export function catalogueNo(position: number): string {
  return `EX·${String(position).padStart(2, "0")}`;
}
