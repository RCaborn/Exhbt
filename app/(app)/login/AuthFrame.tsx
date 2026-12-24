import type { ReactNode } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { AuthFront } from "@/components/front/AuthFront";

/**
 * The frame of the sign-up and log-in pages (decision 0033, Astryx's login-card shape): one heading, one line, the form,
 * then the links, in a single narrow column. On a wide window a small picture of a portfolio sits beside the column. The
 * picture is decoration: it is hidden from a screen reader and carries no words a student must read.
 *
 * The frame lies on the satin finish's hero ground (decision 0034), across the window: a little mint in white at the top,
 * plain white by the form's foot, read from the theme's token. Nothing on it is lighter than slate (4.71:1 at its deepest).
 *
 * With `front` the same form stands in the new frame instead (decision 0051), which has no line under its heading. Log in
 * and Create an account pass it while the new Home is on for this browser (lib/home-here-server.ts).
 */
export function AuthFrame({ title, lead, picture = true, front = false, children }: { title: string; lead?: ReactNode; picture?: boolean; front?: boolean; children: ReactNode }) {
  if (front) return <AuthFront title={title}>{children}</AuthFront>;
  return (
    <div className="[background-image:var(--exhbt-finish-ground)]">
      <div className={`mx-auto grid max-w-[64rem] gap-16 px-4 pt-12 pb-20 sm:px-8 lg:pt-20 ${picture ? "lg:grid-cols-[minmax(0,26rem)_1fr]" : "lg:grid-cols-[minmax(0,26rem)]"}`}>
        <div className="min-w-0">
          <Heading level={1}>{title}</Heading>
          {lead && (
            <div className="mt-3">
              <Text as="p" color="secondary">
                {lead}
              </Text>
            </div>
          )}
          <div className="mt-8 flex flex-col gap-6">{children}</div>
        </div>
        {picture && (
          <div className="hidden lg:block" aria-hidden>
            <PortfolioPicture />
          </div>
        )}
      </div>
    </div>
  );
}

/** A small drawing of a person's portfolio in a browser frame: a name, a line, and three exhbts. Theme tokens only. */
function PortfolioPicture() {
  const bar = (x: number, y: number, w: number, h: number, on = false) => (
    <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={on ? "var(--color-success)" : "var(--color-background-muted)"} />
  );
  return (
    <svg viewBox="0 0 360 260" width="100%" style={{ maxWidth: "30rem" }} focusable="false" role="presentation">
      <rect x="1" y="1" width="358" height="258" rx="14" fill="var(--color-background-surface)" stroke="var(--color-border)" strokeWidth="2" />
      <path d="M1 36h358" stroke="var(--color-border)" strokeWidth="2" />
      <circle cx="18" cy="19" r="4" fill="var(--color-border)" />
      <circle cx="32" cy="19" r="4" fill="var(--color-border)" />
      <circle cx="46" cy="19" r="4" fill="var(--color-border)" />
      <rect x="84" y="10" width="190" height="16" rx="8" fill="var(--color-background-muted)" />
      {bar(24, 62, 120, 16, true)}
      {bar(24, 90, 200, 7)}
      {bar(24, 104, 150, 7)}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={24 + i * 108} y="136" width="96" height="100" rx="10" fill="none" stroke="var(--color-border)" strokeWidth="2" />
          {bar(34 + i * 108, 148, 60, 8)}
          <rect x={34 + i * 108} y="166" width="76" height="34" rx="5" fill="var(--color-background-muted)" />
          {[0, 1, 2].map((j) => (
            <rect key={j} x={42 + i * 108 + j * 22} y={194 - [10, 20, 14][j]!} width="12" height={[10, 20, 14][j]} rx="2" fill="var(--color-success)" />
          ))}
          {bar(34 + i * 108, 210, 76, 5)}
          {bar(34 + i * 108, 220, 50, 5)}
        </g>
      ))}
    </svg>
  );
}
