import Link from "next/link";

/**
 * The terms and the privacy policy, at the form, on each page that can make an account: Create an account, Log in (a
 * first Google log-in makes one) and Email me a link (a link to a new address makes one). In the hint style of the
 * ideas gate (components/roadmap/ProjectsGate.tsx). The privacy policy is a notice, not something to agree to, so the
 * line only says what it is for.
 */
export function AgreeLine() {
  return (
    <p className="hint" data-agree-line="">
      By continuing you agree to the <Link href="/legal/terms" className="link">terms</Link>. The{" "}
      <Link href="/legal/privacy" className="link">privacy policy</Link> says how we use your data.
    </p>
  );
}
