import type { Project, SkillLevel } from "@/lib/ai/schemas";

/**
 * The example of the skill radar, for the example portfolio's person (Alex McNeil; lib/exhbt.ts) against a graduate data
 * scientist job, and three ideas in the shape a real roadmap's have (ProjectSchema). Alex is real; the job, the levels and the
 * ideas are made up, and wherever they show a note says so. Home and the roadmap's landing page share them.
 *
 * The levels follow the scale in lib/ai/roadmap.ts, and each current level is the lowest the demo's exhbts support: machine
 * learning and Python are the job's core skills and the exhbts report results with them, while no exhbt shows SQL, A/B testing
 * or cloud tools.
 */
export const GAP_LEVELS: SkillLevel[] = [
  { skill: "Machine learning", needed: 3, current: 3, evidence: "" },
  { skill: "Python", needed: 3, current: 3, evidence: "" },
  { skill: "Statistics", needed: 2, current: 3, evidence: "" },
  { skill: "SQL", needed: 2, current: 0, evidence: "" },
  { skill: "A/B testing", needed: 2, current: 0, evidence: "" },
  { skill: "Cloud tools", needed: 1, current: 0, evidence: "" },
];

/** One for each gap, its skill spelt exactly as above. */
export const GAP_IDEAS: Project[] = [
  {
    title: "Put a public planet catalogue into a database",
    brief: "Load a published catalogue of planets into a SQL database and write the queries that answer five questions about them. Write it up for a hiring manager who knows SQL and no astronomy.",
    closesGaps: ["SQL"],
    deliverable: "The database, the queries and a two-page write-up",
    weeks: 3,
  },
  {
    title: "Run the power forecast by itself every morning",
    brief: "Move the forecast of power demand onto a cloud service’s free tier, so it fetches the new data and updates once a day. Note what happens when a run fails and what it would cost without the free tier.",
    closesGaps: ["Cloud tools"],
    deliverable: "A page with today’s forecast, and its code",
    weeks: 4,
  },
  {
    title: "Test two sign-up emails for a student society",
    brief: "Send two versions of one email to a society’s members, split at random, and compare how many sign up. Work out beforehand how many people you’d need, and say so if there are too few to tell.",
    closesGaps: ["A/B testing"],
    deliverable: "A short report with the plan, the numbers and the answer",
    weeks: 3,
  },
];

export const GAPS_NOTE = "Example: Alex is real, but the target job and these levels are made up.";
export const GAPS_TITLE = "Alex, against a graduate data scientist job";
