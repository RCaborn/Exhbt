import { londonMidnight } from "./board/period";
import { TRIAL_DAYS } from "./entitlements";
import { dayLabel } from "./legal";
import { londonDay } from "./plan-facts";

/**
 * When a free trial ends (decision 0069): the midnight, in London, at the end of the seventh day after the day it starts, so nobody
 * loses the hours of the first. Where the clocks change between, it is still midnight on London's clocks.
 */
export const trialEnd = (now: number): string => new Date(londonMidnight(now, -(TRIAL_DAYS + 1))).toISOString();

/** Its last day, as "9 January 2027". */
export const lastTrialDay = (endsAt: string): string => dayLabel(londonDay(Date.parse(endsAt) - 1));
