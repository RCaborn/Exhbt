import "./sent-by.css";
import { NoCopy } from "@/components/site/NoCopy";
import { Button } from "@/components/ui/Button";
import { nameShown } from "@/lib/affiliates";
import { sentBy } from "@/lib/affiliates-server";
import { AFFILIATE_REWARD } from "@/lib/entitlements";

/**
 * What somebody who came by an affiliate's link is told, over the page they land on (decision 0062): who sent them, what that
 * person gets, and that their own price is the same. It can't know whether they have an account already, so it says that it takes a new one. `ask` adds the one question there is a cookie for, with a Yes and a No of
 * the same size and look. It's a plain form (app/api/with), so it works before any script does. `asked` is what brings them
 * back here once they've answered, so they aren't asked twice.
 */
export async function SentBy({ sender, ask, at }: { sender: string | string[] | undefined; ask?: { asked: boolean }; at: string }) {
  const sent = await sentBy(sender);
  if (!sent) return null;
  if (sent === "unread") return <NoCopy />;
  const who = nameShown(sent.name);
  const next = `${at}?asked=1`;
  const asks = !!ask && !sent.kept && !ask.asked;
  return (
    <aside aria-label="Who sent you" className="sent-by">
      <div>
        <p>
          {/* The question says what they get, so it isn't said twice. */}
          <b>{who} sent you.</b> {asks ? "" : `${who} gets ${AFFILIATE_REWARD} if you make a new account and pay for a year. `}Your price is the same.
        </p>
        {ask && (sent.kept || asks) && (
          <form method="post" action="/api/with">
            <input type="hidden" name="with" value={sent.name} />
            <input type="hidden" name="next" value={next} />
            {sent.kept ? (
              <>
                <p>We&rsquo;ll remember that for 30 days, with a cookie.</p>
                <Button type="submit" name="yes" value="0" size="sm">Forget it</Button>
              </>
            ) : (
              <>
                <p id="sent-by-ask">Remember for 30 days, with a cookie, that {who} sent me, so they get {AFFILIATE_REWARD} if I make a new account and pay.</p>
                <div role="group" aria-labelledby="sent-by-ask">
                  <Button type="submit" name="yes" value="1" size="sm">Yes</Button>
                  <Button type="submit" name="yes" value="0" size="sm">No</Button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </aside>
  );
}
