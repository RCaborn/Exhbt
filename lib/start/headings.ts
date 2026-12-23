import { fitAim } from "@/lib/aim";

/**
 * The choices under "Where are you heading?" (the start, decision 0045). One answer only: the intro leads with the work
 * that fits one job or industry (decision 0042), and a page has one intro. "Not sure yet" is an answer like the rest.
 */
export const HEADINGS = [
  { id: "data", label: "Data" },
  { id: "tech", label: "Tech" },
  { id: "engineering", label: "Engineering" },
  { id: "finance", label: "Finance" },
  { id: "business", label: "Business" },
  { id: "science", label: "Science" },
  { id: "health", label: "Health" },
  { id: "teaching", label: "Teaching" },
  { id: "marketing", label: "Marketing" },
  { id: "design", label: "Design" },
  { id: "law", label: "Law" },
  { id: "unsure", label: "Not sure yet" },
] as const;
export type HeadingId = (typeof HEADINGS)[number]["id"];

/** The aim the answers give (lib/aim.ts): the job they typed, else the choice in lower case, else "" for not sure. */
export function aimFrom({ heading, job }: { heading: HeadingId | null; job: string }): string {
  const typed = fitAim(job);
  if (typed || !heading || heading === "unsure") return typed;
  return HEADINGS.find((h) => h.id === heading)!.label.toLowerCase();
}
