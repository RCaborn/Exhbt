import "./sent-by.css";
import { SiteLink } from "@/components/site/SiteLink";
import { carry } from "@/lib/with";
import { sent } from "./sent";

/**
 * Under Home's one button, for somebody who came by an affiliate's link and nobody else (decision 0065): the affiliates' adverts
 * say to paste a job's advert, so this is the way to it. When the database didn't say who sent them, SentBy sees to it that no
 * copy of the page is kept.
 */
export async function PasteAdvert({ sender }: { sender: string | string[] | undefined }) {
  const by = await sent(sender);
  if (!by || by === "unread") return null;
  return (
    <p className="sent-paste">
      <SiteLink href={carry("/roadmap/new", by.name)}>Or paste a job advert and see which skills you&rsquo;re missing</SiteLink>
    </p>
  );
}
