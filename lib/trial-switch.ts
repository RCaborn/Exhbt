/**
 * THE SWITCH for the free trial (decision 0069). The runtime variable EXHBT_TRIAL is "on" and somebody on Free can start one;
 * unset, or set to anything else, no page says a word of it, none can start, and nothing asks the database about it. So a trial
 * in progress stops counting too, and goes on, with the end it always had, if this is turned back on in time. It is read on
 * each request, so nothing is baked in at build and it changes without a deploy. The database needs the table in
 * supabase/migrations/20270102000000_plan_trials.sql first; without it the site behaves as if this were off, and says so in the log.
 */
export const trialOn = (variable: string | undefined = process.env.EXHBT_TRIAL): boolean => variable === "on";
