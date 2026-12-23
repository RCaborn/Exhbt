/* eslint-disable @next/next/no-img-element -- signed Storage URLs change hourly; next/image would cache the wrong one. */
import { initialsOf } from "@/lib/portfolio-profile";

/**
 * The round picture of a page in a new theme (decision 0047): the photo, or the initials in the theme's heading face, in
 * the theme's own ring. The photo sits just inside the circle's colour, so the ring shows round any picture.
 * Its size is `--face` where the page sets one, and the theme's own for the width if not. Drawing's ring has the ticks
 * of a centre mark. Anything inside `[data-theme-set="new"]` can use it.
 */
export function RoundPicture({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
  const initials = initialsOf(name) || "?";
  return (
    <span className="rp" data-avatar={photoUrl ? "photo" : "initials"} aria-hidden={photoUrl ? undefined : true} data-wide={[...initials].length > 1 ? undefined : "one"}>
      <style href="exhbt-round-picture" precedence="medium">
        {ROUND}
      </style>
      {photoUrl ? <img src={photoUrl} alt="" width={160} height={160} /> : <span>{initials}</span>}
    </span>
  );
}

const TICKS = "linear-gradient(var(--pf-accent),var(--pf-accent))";
const ROUND = `
.rp{--d:var(--face,var(--pf-photo-size));position:relative;flex:none;display:grid;place-items:center;width:var(--d);height:var(--d);border-radius:50%;background:var(--pf-avatar);color:var(--pf-avatar-ink);box-shadow:var(--pf-photo-ring);font:var(--pf-display-weight) calc(var(--d)*.38)/1 var(--font-display);font-stretch:var(--pf-display-stretch);letter-spacing:-.02em;white-space:nowrap}
.rp img{display:block;width:calc(100% - 8px);height:calc(100% - 8px);border-radius:50%;object-fit:cover}
.rp[data-wide=one]{font-size:calc(var(--d)*.46)}
[data-theme=plate] .rp{font-family:var(--pf-font-second);font-style:italic}
[data-theme=night2] .rp{padding-bottom:.04em}[data-theme=night2] .rp[data-avatar=photo]{padding:0}
[data-theme=logbook] .rp{letter-spacing:-.06em}
[data-theme=gallery] .rp{font-size:calc(var(--d)*.46);letter-spacing:-.03em}
[data-theme=drawing] .rp{letter-spacing:.02em}
[data-theme=drawing] .rp::before,[data-theme=drawing] .rp::after{content:"";position:absolute;inset:calc(50% - .5px) calc(var(--d)*-.13) auto;height:1px;background:${TICKS} 0 0/calc(var(--d)*.25) 1px no-repeat,${TICKS} 100% 0/calc(var(--d)*.25) 1px no-repeat}
[data-theme=drawing] .rp::after{transform:rotate(90deg)}
`;
