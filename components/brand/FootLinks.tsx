import { reportPageMailto } from "@/lib/business";
import { MARKETING_HOST } from "@/lib/hosts";

/** Our privacy policy, always on our own site: a relative link would stay on the person's host. */
export const PRIVACY_URL = `https://${MARKETING_HOST}/legal/privacy`;

/**
 * The two links after the sign-off at the foot of every public portfolio, exhbt and job-link page (audit P8, X3,
 * H11, L9): our privacy policy, and "Report this page", an email to us that names the page (lib/business.ts). Each
 * takes the class the foot gives its own link, so they are as quiet as the rest of it. `pageUrl` is the page's
 * public address, built from the username and never from the request; without one the email has no body.
 */
export function FootLinks({ pageUrl, className }: { pageUrl?: string | null; className: string }) {
  return (
    <>
      <a href={PRIVACY_URL} className={className}>
        Privacy
      </a>
      <a href={reportPageMailto(pageUrl)} className={className}>
        Report this page
      </a>
    </>
  );
}
