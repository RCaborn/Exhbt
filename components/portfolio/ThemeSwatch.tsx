import "./theme-swatch.css";
import type { CSSProperties } from "react";
import type { PortfolioTheme } from "@/lib/portfolio-themes";

/*
 * A new theme's own small picture (decision 0047), in every list of themes: a corner of one graph drawn in the theme's
 * marks, on its paper. The marks come from its definition (lib/portfolio-themes-new.ts), so a change there changes the
 * picture. It is hidden from screen readers: whatever holds it says the theme's name.
 */

/**
 * Where the marks sit, across and down, in tenths of a per cent. They are 55 of the demo's own small planets (the graph
 * the pictures in docs/design/new-themes were judged on), spread so that none hides another: the ones missed, the many,
 * and the ones the result is about. Worked out once from that data; not a chart to read.
 */
const AT = {
  missed: [618, 525, 363, 715, 807, 556, 633, 479, 898, 798, 426, 525, 776, 796, 689, 819, 504, 604, 524, 742, 828, 687, 650, 885, 594, 712, 678, 700, 707, 485],
  many: [796, 198, 251, 865, 656, 398, 539, 288, 472, 183, 559, 462, 235, 338, 652, 492, 500, 431, 626, 179, 257, 585, 622, 329, 176, 488, 321, 242, 820, 287, 724, 156, 577, 200, 449, 787, 124, 300, 213, 656, 168, 735, 245, 412, 357, 723, 498, 581, 356, 417, 462, 369, 405, 323, 480, 306, 324, 144, 696, 283, 744, 402, 754, 348, 495, 258, 396, 131],
  finding: [700, 515, 193, 690, 352, 594, 878, 298, 320, 800, 551, 688],
} as const;

type Kind = keyof typeof AT;
const R2 = Math.SQRT1_2;

/** One mark at 0,0: the graph engine's shapes (components/charts/engine), as SVG. */
function Mark({ shape, size: s, weight, colour }: { shape: string; size: number; weight: number; colour: string }) {
  const w = Math.max(0.9, weight);
  const line = { fill: "none", stroke: colour, strokeWidth: w };
  const upright = { x: -w / 2, y: -s, width: w, height: s * 2, fill: colour };
  switch (shape) {
    case "ring":
      return <circle r={s} {...line} />;
    case "cross":
      return <path d={`M${-s} 0h${2 * s}M0 ${-s}v${2 * s}`} {...line} />;
    case "saltire":
      return <path d={`M${-s * R2} ${-s * R2}l${2 * s * R2} ${2 * s * R2}m0 ${-2 * s * R2}l${-2 * s * R2} ${2 * s * R2}`} {...line} />;
    case "diamond":
      return <path d={`M0 ${-s}l${s} ${s}l${-s} ${s}l${-s} ${-s}z`} fill={colour} />;
    case "square":
      return <rect x={-s} y={-s} width={2 * s} height={2 * s} fill={colour} />;
    case "stroke":
      return <rect {...upright} />;
    case "slash":
      return <rect {...upright} transform="rotate(24)" />;
    case "tri":
    case "tridown": {
      const q = shape === "tri" ? 1 : -1;
      return <path d={`M0 ${-q * s}L${s * 0.87} ${(q * s) / 2}H${-s * 0.87}Z`} {...(weight ? line : { fill: colour })} />;
    }
    default:
      return <circle r={s} fill={colour} />;
  }
}

/** `id`: a name for its marks that nothing else on the page uses, for a page that draws the same theme twice. */
export function ThemeSwatch({ theme, id = "swatch", className = "" }: { theme: PortfolioTheme; id?: string; className?: string }) {
  const vars = theme.parts?.vars;
  if (!vars) return null;
  const v = (name: string) => (vars as Record<string, string>)[`--pf-${name}`] ?? "";
  const n = (name: string) => parseFloat(v(name)) || 0;
  const at = (k: Kind) => `${id}-${theme.id}-${k}`;
  // A little over the size the graphs draw them at, and the ones the result is about larger again: it is a small picture.
  const mark = (k: Kind) => ({ shape: v(`${k}-shape`), size: n(`${k}-size`) * (k === "finding" ? 1.5 : 1.28), weight: n(`${k}-weight`) * (k === "finding" ? 1.5 : 1.28), colour: v(`${k}-colour`) });
  const glow = n("finding-glow") * 1.5;
  return (
    <svg
      aria-hidden
      className={`theme-swatch ${className}`}
      data-swatch={theme.id}
      data-axis={v("axis-style")}
      style={{ "--sw-paper": theme.palette.figure, "--sw-ground": theme.palette.ground, "--sw-radius": v("radius-swatch"), "--sw-rule": theme.palette.line } as CSSProperties}
    >
      <defs>
        {glow > 0 && (
          <radialGradient id={at("finding") + "-glow"}>
            <stop offset="0" stopColor={v("finding-colour")} stopOpacity={n("finding-glow-alpha")} />
            <stop offset="0.4" stopColor={v("finding-colour")} stopOpacity={n("finding-glow-alpha") * 0.32} />
            <stop offset="1" stopColor={v("finding-colour")} stopOpacity="0" />
          </radialGradient>
        )}
        {(Object.keys(AT) as Kind[]).map((k) => (
          <g key={k} id={at(k)}>
            {k === "finding" && glow > 0 && <circle r={glow} fill={`url(#${at("finding")}-glow)`} />}
            <Mark {...mark(k)} />
            {k === "finding" && n("finding-core") > 0 && <circle r={n("finding-core") * 1.5} fill={v("finding-core-colour")} />}
          </g>
        ))}
      </defs>
      {(Object.keys(AT) as Kind[]).map((k) => (
        <g key={k} opacity={v(`${k}-alpha`) || undefined}>
          {Array.from({ length: AT[k].length / 2 }, (_, i) => (
            <use key={i} href={`#${at(k)}`} x={`${AT[k][i * 2]! / 10}%`} y={`${AT[k][i * 2 + 1]! / 10}%`} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/**
 * A theme to press, in a picker: its swatch, ringed while it is chosen, with the radio button that says so. It goes in a
 * `position: relative` label with the theme's name, so a press anywhere on either chooses it. A menu opens with the
 * keyboard on the chosen one (`data-autofocus`: a sheet of Astryx's reads it, and ThemesPanel.tsx for the bar's popover).
 * `says`: what a screen reader hears of it after its name, where the page doesn't show that.
 */
export function ThemeChoice({ group, id, theme, checked, disabled, onPick, className = "", says }: { group: string; id: string; theme: PortfolioTheme; checked: boolean; disabled?: boolean; onPick: () => void; className?: string; says?: string }) {
  const described = says && `${id}-${theme.id}-says`;
  return (
    <>
      <input type="radio" name={group} value={theme.id} checked={checked} data-autofocus={checked || undefined} onChange={onPick} disabled={disabled} className="theme-choice" aria-describedby={described} />
      <ThemeSwatch theme={theme} id={id} className={className} />
      {described && (
        <span id={described} hidden>
          {says}
        </span>
      )}
    </>
  );
}
