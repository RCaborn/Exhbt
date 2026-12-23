import { SiteLink } from "@/components/site/SiteLink";
import { DOT, FRAME, SMALL_DOT, SMALL_FRAME, SMALL_TILE, TILE, WORD } from "./logo-art";

/**
 * The exhbt mark: viewfinder brackets put one piece of work in focus, and the dot is the evidence. A mint tile with
 * ink brackets on white and on ink; on a mint background pass `tone="on-mint"` and the colours flip so it never
 * disappears. At 24px or less it takes the small drawing, whose edges stay sharp there. The shapes are in logo-art.ts
 * and the rules in docs/brand.md.
 */
export function Mark({
  size = 24,
  tone = "default",
  className = "",
}: {
  size?: number;
  tone?: "default" | "on-mint";
  className?: string;
}) {
  const tile = tone === "on-mint" ? "var(--color-ink)" : "var(--color-mint)";
  const line = tone === "on-mint" ? "var(--color-mint)" : "var(--color-ink)";
  const small = size <= 24;
  return (
    <svg aria-hidden width={size} height={size} viewBox={small ? "0 0 16 16" : "0 0 220 220"} className={`shrink-0 ${className}`} focusable="false">
      <path d={small ? SMALL_TILE : TILE} fill={tile} />
      <path d={small ? SMALL_FRAME : FRAME} fill={line} />
      <circle {...(small ? SMALL_DOT : DOT)} fill={line} />
    </svg>
  );
}

/**
 * The three heights whose edges land on whole pixels. `room` is the box the logo takes in the page. For sm and md it is
 * the box the logo before this one took, to a sixty-fourth of a pixel (decision 0052), so nothing beside or below it
 * moved; sm is pulled up 3px so that in a row the words beside it set the line, and stay where they were. `art` sets the drawing in that box, with
 * the word's foot, a fifth of the way up, on the baseline of any words beside it.
 */
const SIZES = {
  sm: { height: 20, room: "-mt-[3px] h-5 w-[74.59375px]", art: "align-[-4px]" },
  md: { height: 30, room: "h-7 w-[102.171875px]", art: "-my-px align-[-5px]" },
  lg: { height: 40, room: "h-10 w-36", art: "align-[-8px]" },
} as const;

/**
 * The mark and the word as one drawing. The word takes the text colour; to a screen reader it is "exhbt".
 * Pass `href` to make it a link home.
 */
export function Logo({
  size = "md",
  href,
  className = "",
}: {
  size?: keyof typeof SIZES;
  href?: string;
  className?: string;
}) {
  const s = SIZES[size];
  const body = (
    <>
      <svg aria-hidden width={s.height * 3.6} height={s.height} viewBox="0 0 792 220" className={`inline max-w-none ${s.art}`} focusable="false">
        <path d={TILE} fill="var(--color-mint)" />
        <path d={FRAME} fill="var(--color-ink)" />
        <circle {...DOT} fill="var(--color-ink)" />
        <path d={WORD} fill="currentColor" />
      </svg>
      <span className="sr-only">exhbt</span>
    </>
  );
  const cls = `relative inline-block shrink-0 leading-[0] ${s.room} ${className}`;
  return href ? (
    <SiteLink href={href} className={cls} aria-label="Exhbt home">
      {body}
    </SiteLink>
  ) : (
    <span className={cls}>{body}</span>
  );
}
