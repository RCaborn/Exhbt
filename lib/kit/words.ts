import { DAYS_HELD, DAYS_TO_PAY, LEAST_PENCE } from "../affiliates";
import { AFFILIATE_PENCE, AFFILIATE_REWARD, ENTITLEMENTS, PRICES } from "../entitlements";
import { LIMITS } from "../exhbt/blocks";
import { CHANGE_OF_MIND_DAYS } from "../legal";
import type { Carries } from "./pieces";
import { filled, type KitWords } from "./texts";

export { picturesIn } from "./texts";

/** The figures in the kit's words (./texts.ts), each from the file that owns it. */
const SMALL = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** How many sales make up the least we pay out. */
const sales = Math.ceil(LEAST_PENCE / AFFILIATE_PENCE);
/** What of the roadmap is free, as somebody says it. */
const roadmaps = ENTITLEMENTS.free.roadmapsPer30Days;
export const FIGURES: Record<string, string> = {
  premium: PRICES.premium!,
  max: PRICES.max!,
  reward: AFFILIATE_REWARD,
  projects: String(ENTITLEMENTS.premium.exhbts),
  words: String(LIMITS.totalWords),
  days: String(CHANGE_OF_MIND_DAYS),
  held: String(DAYS_HELD),
  paydays: String(DAYS_TO_PAY),
  least: `£${LEAST_PENCE / 100}`,
  sales: SMALL[sales] ?? String(sales),
  jobs: `${SMALL[roadmaps] ?? roadmaps} ${roadmaps === 1 ? "job" : "jobs"} a month`,
};

/** All the kit says, filled in for somebody's link. */
export const kitWords = (who: Carries): KitWords => filled(FIGURES, who);
