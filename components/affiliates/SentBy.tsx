import "./sent-by.css";
import { NoCopy } from "@/components/site/NoCopy";
import { nameShown } from "@/lib/affiliates";
import { AFFILIATE_REWARD } from "@/lib/entitlements";
import { sent } from "./sent";

/**
 * What somebody who came by an affiliate's link is told, over the page they land on (decision 0062): who sent them, what that
 * person gets, and that their own price is the same. It can't know whether they have an account already, so it says that it takes
 * a new one. It asks nothing and keeps nothing: the name is in the address, and whoever comes back another day types it at Billing.
 */
export async function SentBy({ sender }: { sender: string | string[] | undefined }) {
  const by = await sent(sender);
  if (!by) return null;
  if (by === "unread") return <NoCopy />;
  const who = nameShown(by.name);
  // Short, because on a phone it stands over the page they came for.
  return (
    <aside aria-label="Who sent you" className="sent-by">
      <p>
        <b>{who} sent you.</b> They get {AFFILIATE_REWARD} if you&rsquo;re new here and pay for a year. Your price is the same.
      </p>
    </aside>
  );
}
