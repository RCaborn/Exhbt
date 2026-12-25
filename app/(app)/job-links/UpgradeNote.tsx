import { UpgradePrompt } from "@/components/site/UpgradePrompt";
import { EXHBTS_PER_JOB_LINK, type Plan } from "@/lib/entitlements";
import { portfolioUrl } from "@/lib/hosts";

/**
 * What job links are, for someone whose plan doesn't include them, with the upgrade offer.
 * `reason` and `upgradeTo` come from canMakeJobLinks (lib/plan-rules.ts). `tiles`: the page is made of tiles (decision
 * 0049), which print the advert's own words where the older page printed our reason. A card that lies in the page, with the satin
 * finish's ground and soft shadow (decision 0034); the upgrade offer inside it is a banner and stays matte.
 */
export function UpgradeNote({ username, reason, upgradeTo, tiles }: { username: string | null; reason: string; upgradeTo?: Plan; tiles: boolean }) {
  return (
    <section aria-labelledby="what" className="mt-8 rounded-[20px] border border-line bg-surface p-5 [background-image:var(--exhbt-finish-surface)] shadow-[var(--exhbt-shadow-rest)] sm:p-6">
      <h2 id="what" className="text-[1.375rem]">A page for each job you apply to</h2>
      <p className="mt-2">
        Paste a job description, or link to it, and we pick the {EXHBTS_PER_JOB_LINK} of your projects that fit it best,{" "}
        {tiles ? "and the words in it that each one answers" : "each with a reason"}. You reorder them, write a line to the
        employer, and send one address, like{" "}
        <span className="font-mono text-[0.9em]">{portfolioUrl(username ?? "name", "lloyds-x7k2")}</span>.
      </p>
      <UpgradePrompt reason={reason} upgradeTo={upgradeTo} className="mt-4" />
    </section>
  );
}
