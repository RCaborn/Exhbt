import { PLAN_NAMES } from "@/lib/entitlements";
import { APEX } from "@/lib/hosts";
import { saysReserved } from "@/lib/start-everyone-server";

/** What Home answers, and the landing page for a CV with it. `open`: a plan can be bought, which the last one is about. */
export async function homeQuestions(open: boolean) {
  // As Pricing's line for Free asks (decision 0045).
  const reserves = await saysReserved();
  return [
    { q: "Will the AI make things up?", a: "It’s told to use only what you gave it, and we flag any number we can’t find in your files. Nothing goes live until you’ve confirmed it’s accurate and your own." },
    { q: "Who can see my projects?", a: "Only you, until you publish one. Then it’s on your public exhbt, and you can ask search engines to leave it out." },
    {
      q: "Is the address really mine?",
      a: `${reserves ? `On ${PLAN_NAMES.free} it’s reserved for you, and nobody else can take it. Nothing opens at it until you’re on a paid plan.` : "You choose it once you’re on a paid plan, and nobody else can take it."} It’s a name on ${APEX}, so there’s nothing to set up.`,
    },
    ...(open ? [{ q: "What if I stop paying?", a: "Nothing is deleted. Your exhbt goes back to being private, and opens again when you’re back on a paid plan." }] : []),
  ];
}
