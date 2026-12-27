import "server-only";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/store";
import { SEED_JOBS } from "./seed";

/**
 * UK job profiles with the skills each one needs. Source of truth: the `job_profiles`
 * table, filled from the ~3,000-role dataset by `scripts/import-jobs.mjs`. While it is
 * empty, or has no such job, there is no profile, and the prompt goes by the job's own
 * advert and by what the job commonly needs. Development, which has no database, reads a
 * few sample jobs instead: made-up lists, which no real roadmap may stand on.
 */
export type JobProfile = {
  id: string;
  title: string;
  altTitles: string[];
  skills: string[];
  summary?: string;
  source: string;
};

/** Best-matching profile for a free-text job description, or null if nothing fits. */
export async function findJobProfile(description: string): Promise<JobProfile | null> {
  const query = description.trim().slice(0, 200);
  if (!query) return null;

  if (isSupabaseConfigured()) {
    const { data, error } = await supabaseAdmin()
      .from("job_profiles")
      .select("id, title, alt_titles, skills, summary, source")
      .textSearch("search", query, { type: "websearch", config: "english" })
      .limit(1);
    if (error || !data?.[0]) return null;
    const r = data[0] as { id: string; title: string; alt_titles: string[]; skills: string[]; summary: string | null; source: string };
    return { id: r.id, title: r.title, altTitles: r.alt_titles, skills: r.skills, summary: r.summary ?? undefined, source: r.source };
  }
  return sampleJob(query);
}

const plain = (s: string) => s.toLowerCase().replace(/\b(?:junior|graduate|trainee)\b/g, " ").replace(/[^a-z0-9&]+/g, " ").trim();

/** The sample whose title is the whole job, where it is left out: "Junior data analyst in the NHS". One word in common isn't the same job, or a mechanical engineer is told to learn JavaScript. */
export function sampleJob(typed: string): JobProfile | null {
  const job = plain(typed.split(/\s(?:in|at|for|with)\s|[,(]/)[0]!);
  return SEED_JOBS.find((j) => [j.title, ...j.altTitles].some((t) => plain(t) === job)) ?? null;
}
