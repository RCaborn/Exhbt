import type { Metadata } from "next";
import Link from "next/link";
import { AuthFrame } from "../AuthFrame";
import { ResetForm } from "./ResetForm";

export const metadata: Metadata = { title: "Set a password", robots: { index: false } };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ sent?: string; dev?: string }> }) {
  const { sent, dev } = await searchParams;
  const devHref = dev?.startsWith("/login/password?token=") ? dev : null;
  return (
    <AuthFrame
      title="Set a password"
      picture={false}
      lead={
        sent
          ? "If an account uses that address, we’ve sent a link to set a password. It works for one hour. After that, log in with the password."
          : "If you already have an account, we’ll email you a link to choose a password. You only need this once."
      }
    >
      {sent ? (
        <>
          {devHref && (
            <p className="rounded-[var(--radius-element)] border border-dashed border-line p-4 text-sm">
              Development mode: email is not configured.{" "}
              <a className="link font-medium" href={devHref}>
                Open the link
              </a>
            </p>
          )}
          <p className="hint">
            <Link href="/login/reset" className="link">Use a different address</Link>
          </p>
        </>
      ) : (
        <>
          <ResetForm />
          <p className="hint">
            <Link href="/login" className="link">Back to log in</Link>
          </p>
        </>
      )}
    </AuthFrame>
  );
}
