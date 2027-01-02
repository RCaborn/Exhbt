import { PLAN_NAMES, TRIAL_DAYS, TRIAL_PLAN } from "./entitlements";

/**
 * WHAT IS SAID OF THE FREE TRIAL (decision 0069), wherever it is said: the offer, Billing, the exhbt's own page, Pricing, its landing page and the terms.
 * The plan and the days are lib/entitlements.ts's. `last` is the trial's last day, as "9 January 2027" (lib/trial.ts). Plain
 * words with no server in them, since the offer is drawn in the browser.
 */
const PLAN = PLAN_NAMES[TRIAL_PLAN];
const DAYS = `${TRIAL_DAYS} days`;
/** When it ends, counted from the day the button is pressed. */
const NTH = `${TRIAL_DAYS === 7 ? "seventh" : `${TRIAL_DAYS}th`} day`;

export const TRY_IT = `Try ${PLAN} free for ${DAYS}`;
export const START_IT = "Start your free trial";
/** Under the button, wherever it stands. */
export const NO_CARD = "You don’t need a card for the trial, and nothing is charged when it ends.";
/** What being back on Free means for somebody whose page was online. */
const BACK_TO_FREE = `you go back to ${PLAN_NAMES.free}. Your page stops opening for other people until you’re on a plan, and nothing is deleted.`;

export const trialStarted = (last: string): string => `Your free trial of ${PLAN} has started. It runs to the end of ${last}.`;

/** At the end of the start (components/start/Done.tsx), for the end of a sentence. */
export const TRIAL_OF_IT = `a free trial of ${PLAN}: ${DAYS}, with no card`;

/** Billing, to somebody who can have one. `last`: its last day if they start it now. */
export const OFFER = `Put your page online and use everything in ${PLAN}. ${NO_CARD}`;
export const offerEnds = (last: string): string => `Start it today and it runs to the end of ${last}. After that ${BACK_TO_FREE} Each account can have one trial.`;

/** Billing, to somebody on one. */
export const onTrial = (last: string): string => `This is your free trial. It runs to the end of ${last}, and nothing is charged for it. After that ${BACK_TO_FREE}`;
export const BUY_ON_TRIAL = "A plan you choose now starts as soon as you’ve paid, and takes the place of the trial.";

/** Over the page they're editing, since a page that stops opening after an employer has its address is the worst this could do. */
export const trialEnds = (last: string): string => `Your free trial runs to the end of ${last}. After that your page stops opening for other people until you’re on a plan.`;

/** Pricing, under the plan's button. The page is the same for every reader, so it says what the trial is and never "you can have one". */
export const pricingLine = (price?: string): string => `${NO_CARD}${price ? ` It’s ${price} after that if you choose to keep it.` : ""}`;
export const PRICING_TITLE = `How does the ${TRIAL_DAYS}-day free trial work?`;
export const PRICING_ANSWER = `Log in, press the button in Billing and you’re on ${PLAN} until the end of the ${NTH} after that. We don’t ask for a card and nothing is charged at the end. ${PLAN_NAMES.free} is what you go back to, so your page stops opening for other people until you choose a plan, but nothing is deleted. It’s one trial for each account, for people who haven’t had a paid plan or a university licence.`;

/** The landing page, /go/trial (decision 0070). The same for every reader, as Pricing is. `price`: what the plan costs, if it can be bought. */
export const LANDING_TITLE = `Your work online, free for ${DAYS}`;
export const LANDING_LEAD = `On a free trial of ${PLAN}, your exhbt opens at your address for any employer you send it to. ${NO_CARD}`;
export const landingNote = (price?: string): string =>
  `Free to build. The ${DAYS} start when you press a button in Billing, so get your page ready first. Keeping it online after that ${price ? `is ${price}.` : "needs a paid plan, and you can’t buy one yet."}`;
export const FIRST_BUILD = "Build your exhbt. It’s free, it can take as long as you like, and only you can see it.";
export const THEN_PRESS = `When it’s ready, press “${START_IT}” in Billing. You’re then on ${PLAN}, with no card.`;
export const THEN_SEND = `Publish your projects and send employers your address. The trial runs to the end of the ${NTH} after the day you press the button.`;
export const WHO_TITLE = "Who can have the trial?";
export const WHO = "Anyone who hasn’t had a paid plan or a university licence. It’s one trial for each account.";
export const CHARGED_TITLE = "Will I be charged when it ends?";
export const chargedAnswer = (price?: string): string =>
  `No. We don’t ask for a card, and the trial never turns into a paid plan. ${price ? `If you want your page to stay online, ${PLAN} is ${price}.` : "To keep your page online after it you need a paid plan, and you can’t buy one yet."}`;
/** What an employer finds on one day of it. Day 1 is the day after the button is pressed, and it can have been open since then. */
export const onDay = (day: number): string =>
  day === 1
    ? "Your page is open to anyone who has its address. Day 1 is the day after you start the trial, and you can publish as soon as you’ve started."
    : day === TRIAL_DAYS
      ? "The last day. Your page is open until midnight, UK time."
      : `Your page is open, and stays open for ${TRIAL_DAYS - day} more ${TRIAL_DAYS - day === 1 ? "day" : "days"}.`;
export const DAY_AFTER = `The trial is over, so ${BACK_TO_FREE}`;
/** Beside the page that no longer opens: what its owner has. */
export const STILL_YOURS = "You can still log in and work on everything you made.";

/** The terms, "Paid plans". */
export const TERMS = `You can try ${PLAN} free for ${DAYS}, once for each account, if you haven’t had a paid plan and no university licence covers you. The trial starts when you press the button and runs to the end of the ${NTH} after that day. We don’t ask for a card, it never turns into a paid plan and we never charge you for it. When it ends you’re on ${PLAN_NAMES.free}, so your page stops being public. We don’t delete your projects or your address because of that, and your page is public again if you buy a plan. You can buy one during the trial, and it then takes the trial’s place.`;
/** The privacy policy, in the list of what we keep. */
export const PRIVACY = "If you start a free trial: which plan it was, when it began and when it ends.";

/** Why one didn't start. */
export const TRIAL_OFF = "The free trial isn’t open at the moment.";
export const TRIAL_FAILED = "We couldn’t start your trial. Please try again in a minute.";
export const TRIAL_FULL = "A lot of trials have been started from this internet connection today, so we’ve paused them here. Try again tomorrow, or from another connection.";
export const UNSAVED = "Your last changes haven’t been saved yet, so we haven’t started your trial. Check your connection and try again.";
