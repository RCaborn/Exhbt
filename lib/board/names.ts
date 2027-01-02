import { LANDINGS } from "../landings";
import { NO_SUCH_PAGE } from "../our-pages";
import type { Step } from "../start/steps";

/** WHAT EACH PAGE IS CALLED on the board (decision 0061). e2e/board-rules.spec.ts fails when a page of lib/our-pages.ts has no name here. */

/** The start's steps, as somebody would say them. */
export const STEP_NAMES: Record<Step, string> = {
  name: "Your name",
  heading: "Where you’re heading",
  studying: "What you study",
  work: "Add your work",
  link: "Pick your link",
  account: "Your email",
  build: "Building it",
  done: "Your exhbt, built",
};

const NAMES: Record<string, string> = {
  "/": "Home",
  "/what-is-an-exhbt": "What is an exhbt?",
  "/how-to-read-an-exhbt": "How to read an exhbt",
  "/pricing": "Pricing",
  "/universities": "For universities",
  "/unsubscribed": "Unsubscribed",
  ...Object.fromEntries(LANDINGS.map((l) => [l.path, l.called])),
  "/demo": "The example",
  "/demo/small-planets": "Example: small planets",
  "/demo/power-demand": "Example: power demand",
  "/demo/galaxy-distances": "Example: galaxy distances",
  "/demo/volunteer-rota": "Example: volunteer rota",
  "/legal/privacy": "Privacy",
  "/legal/terms": "Terms",
  "/legal/cookies": "Cookies",
  "/affiliates": "Affiliates",
  "/affiliates/terms": "Terms for affiliates",
  "/affiliates/kit": "The affiliate kit",
  "/affiliates/join": "Get an affiliate link",
  "/affiliates/dashboard": "An affiliate’s dashboard",
  "/build": "The start",
  "/login": "Log in",
  "/login/new": "Sign up",
  "/login/link": "Log in by email",
  "/login/password": "Log in by password",
  "/login/reset": "Reset a password",
  "/check-email": "Check your email",
  "/roadmap": "Roadmaps",
  "/roadmap/new": "New roadmap",
  "/roadmap/saved": "Saved ideas",
  "/roadmap/:id": "A roadmap",
  "/exhbts": "Projects",
  "/exhbts/new": "Add a project",
  "/exhbts/:id": "A project",
  "/exhbts/:id/edit": "Project editor",
  "/exhbts/:id/team": "A project’s team",
  "/team/accept": "Join a team",
  "/portfolio": "Exhbt editor",
  "/portfolio/customise": "Customise an exhbt",
  "/job-links": "Job links",
  "/job-links/new": "New job link",
  "/job-links/opened": "Job links opened",
  "/job-links/:id": "A job link",
  "/job-links/:id/preview": "Job link preview",
  "/account": "Account",
  "/account/billing": "Billing",
  "/account/billing/order": "Check your order",
  "/account/portfolio": "Link and address",
  portfolio: "A student’s page",
  [NO_SUCH_PAGE]: "A page that isn’t there",
  "?": "Another page of ours",
};

const STEP = /^\/build\/([a-z]+)$/;
/** "Start: add your work" */
const stepPage = (page: string): string | undefined => {
  const name = STEP_NAMES[STEP.exec(page)?.[1] as Step];
  return name && `Start: ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
};
export const hasName = (page: string): boolean => Boolean(NAMES[page] ?? stepPage(page));
/** A page in plain words, or its path when it has none. */
export const nameOf = (page: string): string => NAMES[page] ?? stepPage(page) ?? page;
/** The name inside a sentence: in quotation marks unless it is one word, as Home and Pricing are. */
export const quoted = (page: string): string => (/ /.test(nameOf(page)) ? `“${nameOf(page)}”` : nameOf(page));
