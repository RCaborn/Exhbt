/* eslint-disable @next/next/no-img-element -- files of our own, already in the two sizes they are shown at. */
import type { CSSProperties } from "react";
import { fullAt, fullWidth, LINE, smallAt, written, type Piece, type Slot } from "@/lib/kit/pieces";

/** How wide a picture is hung, said a little small, so that a phone takes the small file: at half a screen it has a dot for each of the phone's. */
export const HUNG_AT = "(width >= 64rem) 16vw, (width >= 40rem) 24vw, 40vw";

const pc = (part: number, of: number) => `${Math.round((part / of) * 1e5) / 1e3}%`;

/** Where an address starts depends on the way it is turned: its own left end stays where the maker's example began. */
function placed(s: Slot, w: number, h: number): CSSProperties {
  if (s.turned === "90") return { left: pc(s.x + s.w / 2, w), top: pc(s.y, h), writingMode: "vertical-rl", translate: "-50% 0" };
  if (s.turned === "180") return { right: pc(w - s.x - s.w, w), top: pc(s.y + s.h / 2, h), translate: "0 -50%", rotate: "180deg" };
  return { left: pc(s.x, w), top: pc(s.y + s.h / 2, h), translate: "0 -50%" };
}

/**
 * A picture of the kit with somebody's address laid over the room it has for it (decision 0063). What is saved has it drawn in,
 * by the same measures (lib/kit/draw.ts). `sizes` says how wide it is shown. Without it the full file is asked for. `whole`: somebody
 * who can't see it is told all that is printed on it, because they are about to post it.
 */
export function Picture({ piece, shape, address, sizes, eager, whole }: { piece: Piece; shape: string; address: string; sizes?: string; eager?: boolean; whole?: boolean }) {
  const { w, h, slots } = piece.shapes[shape]!;
  // A story has no small file.
  const small = sizes && shape !== "story";
  return (
    <span className="aff-pic" style={{ aspectRatio: `${w} / ${h}` }}>
      <img
        src={small ? smallAt(piece.id, shape) : fullAt(piece.id, shape)}
        srcSet={small ? `${smallAt(piece.id, shape)} 540w, ${fullAt(piece.id, shape)} ${fullWidth(piece, shape)}w` : undefined}
        sizes={small ? sizes : undefined}
        width={w}
        height={h}
        alt={[whole && piece.did && "Ad.", piece.did && `“${piece.did}”`, piece.alt, whole && piece.says].filter(Boolean).join(" ")}
        loading={eager ? undefined : "lazy"}
        decoding="async"
      />
      {slots.map((s, i) => {
        if (s.is !== "link")
          return (
            <svg key={i} aria-hidden style={{ left: pc(s.x, w), top: pc(s.y, h), width: pc(s.w, w), height: pc(s.h, h) }}>
              <use href="#aff-code" />
            </svg>
          );
        const { lines, size } = written(s, address);
        return (
          <span key={i} aria-hidden style={{ ...placed(s, w, h), fontSize: `${Math.round((size / w) * 1e4) / 100}cqw`, lineHeight: lines.length > 1 ? LINE : undefined }}>
            {lines.join("\n")}
          </span>
        );
      })}
    </span>
  );
}

/**
 * The same as a link to itself, which Kit.tsx opens large: at once, or, pressed on a slow line before that script came, as it
 * starts. It never leads to the picture's own file, which has an empty bar where the address goes. `href`: on another page, where
 * it leads to the kit. `again`: it hangs on this page already, under its own id.
 */
export function PictureLink({ piece, shape = "post", large, href, again, ...rest }: Omit<Parameters<typeof Picture>[0], "shape"> & { shape?: string; large?: string; href?: string; again?: boolean }) {
  return (
    <a href={href ?? `#kit-${piece.id}`} id={href || again ? undefined : `kit-${piece.id}`} data-piece={href ? undefined : piece.id} data-large={large || undefined} data-tone={piece.tone} className="aff-hung">
      <span className="aff-hung-name">{piece.set === "swipe" ? `${piece.name}, ${piece.slide}` : piece.name}</span>
      <Picture piece={piece} shape={shape} {...rest} />
    </a>
  );
}
