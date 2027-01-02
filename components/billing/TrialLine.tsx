import Link from "next/link";
import { trialEnds } from "@/lib/trial-words";

/** One quiet line over the page somebody is building while they're on the free trial (decision 0069): its last day, what happens then, and the way to keep it. */
export function TrialLine({ last }: { last: string }) {
  return (
    <div data-trial-line="" className="border-b border-line bg-wash px-4 py-2 sm:px-8">
      <p className="text-sm text-ink">
        {trialEnds(last)}{" "}
        <Link href="/account/billing" className="link font-semibold">
          Go to Billing
        </Link>
      </p>
    </div>
  );
}
