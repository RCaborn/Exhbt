/**
 * THE SWITCH for paying whoever sends a new student (decision 0062). The runtime variable EXHBT_AFFILIATES is "on" and links to
 * /with/<name> work, are saved with a new account and earn; unset, or set to anything else, only an admin trying it sees any
 * of it, and nothing is saved or earned. It is read on each request, so nothing is baked in at build and it changes without
 * a deploy. The database needs its columns first (supabase/migrations/20261226000000_affiliates.sql).
 */
export const affiliatesOn = (variable: string | undefined = process.env.EXHBT_AFFILIATES): boolean => variable === "on";
