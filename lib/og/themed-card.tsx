import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import { isLatin, leadingOf, nameRun } from "@/lib/name-fit";
import { ringOf } from "@/lib/photo-ring";
import { initialsOf } from "@/lib/portfolio-profile";
import type { PortfolioTheme } from "@/lib/portfolio-themes";
import type { NewThemeId } from "@/lib/portfolio-themes-new-types";
import { base64Bytes, CARD_KEPT, clip, loadFonts, Mark, OG_SIZE, type PortfolioCard, type ProjectCard } from "./card";
import * as FACES from "./theme-fonts";

/**
 * The link's picture for a page in one of the eight new themes (decision 0047): the theme's own ground, ink, heading
 * face and round picture, and the one thing that marks each out: Plate's double rule, Drawing's dimension lines,
 * Logbook's box. The same words as every other look's card (card.tsx), which stays on the brand band. Only a page in a
 * new theme loads this file and its faces. Everything here is flexbox, which is all next/og draws.
 */

type Vars = NonNullable<PortfolioTheme["parts"]>["vars"];
type Look = { theme: PortfolioTheme; look: NewThemeId; p: PortfolioTheme["palette"]; vars: Vars; tracking: number; size: (px: number) => React.CSSProperties; upper: boolean };

/** Each theme's faces on the card: its heading face, and the one its other words are in. */
const FACE: Record<NewThemeId, { display: string; body: string }> = {
  exhbt2: { display: "Bricolage", body: "Inter" },
  plate: { display: "Newsreader", body: "Newsreader" },
  field: { display: "Nunito", body: "Inter" },
  drawing: { display: "Mona 84", body: "Inter" },
  night2: { display: "Instrument", body: "Inter" },
  ledger2: { display: "Plex", body: "Inter" },
  logbook: { display: "JetBrains", body: "Plex" },
  gallery: { display: "Mona 75", body: "Mona 84" },
};
const FILE: Record<string, [face: keyof typeof FACES, letters: keyof typeof FACES]> = {
  Newsreader: ["NEWSREADER_500", "NEWSREADER_LETTERS_500"],
  Nunito: ["NUNITO_800", "NUNITO_LETTERS_800"],
  "Mona 84": ["MONA_SANS_84_640", "MONA_SANS_LETTERS_84_640"],
  "Mona 75": ["MONA_SANS_75_850", "MONA_SANS_LETTERS_75_850"],
  Instrument: ["INSTRUMENT_SERIF_400", "INSTRUMENT_SERIF_LETTERS_400"],
  Plex: ["IBM_PLEX_SANS_600", "IBM_PLEX_SANS_LETTERS_600"],
  JetBrains: ["JETBRAINS_MONO_700", "JETBRAINS_MONO_LETTERS_700"],
};
/** A face with its accented letters after it: loadFonts in card.tsx says why they come in two files. */
const family = (name: string) => `${name}, ${name} letters`;

const lookOf = (theme: PortfolioTheme): Look => {
  const look = theme.look as NewThemeId;
  const tracking = parseFloat(theme.type.tracking) || 0;
  return {
    theme,
    look,
    p: theme.palette,
    vars: theme.parts!.vars,
    tracking,
    upper: theme.parts!.vars["--pf-name-case"] === "uppercase",
    size: (px) => ({ fontFamily: family(FACE[look].display), fontSize: px, letterSpacing: `${tracking}em`, color: theme.palette.heading }),
  };
};

const draw = (l: Look, node: React.ReactElement) => {
  const own = [...new Set(Object.values(FACE[l.look]))].filter((name) => FILE[name]);
  const files = own.flatMap((name) => [[name, FILE[name]![0]] as const, [`${name} letters`, FILE[name]![1]] as const]);
  const fonts = [...loadFonts(), ...files.map(([name, file]) => ({ name, data: base64Bytes(FACES[file]), weight: 400 as const, style: "normal" as const }))];
  return new ImageResponse(node, { ...OG_SIZE, fonts, headers: CARD_KEPT });
};

const ROOM = { side: 72, top: 60 };

/** The round picture in the theme's ring, at `size` px. `scale` is how much thicker than on a page the ring is drawn. */
function Face({ l, name, photo, size, scale = 2 }: { l: Look; name: string; photo: string | null; size: number; scale?: number }) {
  const rings = ringOf(l.theme);
  const circle = (d: number, more: React.CSSProperties): React.CSSProperties => ({ position: "absolute", left: (size - d) / 2, top: (size - d) / 2, width: d, height: d, borderRadius: d, ...more });
  const inside = size - 8 * scale;
  const ticks = l.look === "drawing";
  const tick = size * 0.13;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size, flexShrink: 0 }}>
      {rings
        .filter((r) => !r.inset)
        .map((r, i) =>
          r.blur ? (
            <Glow key={i} at={circle(size + 2 * r.blur * GLOW * scale, {})} from={size / (size + 2 * r.blur * GLOW * scale)} colour={r.colour} />
          ) : (
            <div key={i} style={circle(size + 2 * r.reach * scale, { background: r.colour })} />
          ),
        )}
      <div
        style={circle(size, {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: l.p.avatar,
          color: l.p.avatarInk,
          fontFamily: family(FACE[l.look].display),
          fontSize: size * (l.look === "gallery" ? 0.46 : 0.38),
          letterSpacing: "-0.02em",
        })}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>.
          <img src={photo} width={inside} height={inside} alt="" style={{ borderRadius: inside, objectFit: "cover" }} />
        ) : (
          initialsOf(name) || "?"
        )}
      </div>
      {rings
        .filter((r) => r.inset)
        .map((r, i) => (
          <div key={i} style={circle(size, { border: `${r.reach * scale}px solid ${r.colour}` })} />
        ))}
      {ticks &&
        [
          { left: -tick, top: size / 2 - 1, width: size * 0.25, height: 2 },
          { left: size * 0.88, top: size / 2 - 1, width: size * 0.25, height: 2 },
          { top: -tick, left: size / 2 - 1, height: size * 0.25, width: 2 },
          { top: size * 0.88, left: size / 2 - 1, height: size * 0.25, width: 2 },
        ].map((at, i) => <div key={i} style={{ position: "absolute", background: l.p.link, ...at }} />)}
    </div>
  );
}

/** How far a blur reaches, as a share of its CSS length. */
const GLOW = 0.8;

/** The light round Night's picture: full at the picture's edge (`from`, a share of the glow's own radius) and gone at its own. */
function Glow({ at, from, colour }: { at: React.CSSProperties; from: number; colour: string }) {
  const [r, g, b, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
  // A gradient runs to the corner of its box, which is √2 times as far as the edge.
  const stop = (t: number, alpha: number) => `rgba(${r}, ${g}, ${b}, ${(a * alpha).toFixed(3)}) ${((from + (1 - from) * t) * 70.7).toFixed(1)}%`;
  return <div style={{ ...at, backgroundImage: `radial-gradient(circle, ${stop(0, 0.8)}, ${stop(0.3, 0.42)}, ${stop(0.6, 0.15)}, ${stop(1, 0)})` }} />;
}

/** Two rules with a gap: Plate's at the top of the card. */
const DoubleRule = ({ colour }: { colour: string }) => (
  <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: 8, width: "100%", borderTop: `4px solid ${colour}`, borderBottom: `2px solid ${colour}` }} />
);

function Card({ l, host, children }: { l: Look; host: string; children: ReactNode }) {
  const { p, look } = l;
  const boxed = look === "logbook";
  const foot = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", ...(boxed ? { borderTop: `2px solid ${p.edge}`, padding: "20px 36px" } : look === "ledger2" ? { borderTop: `2px solid ${p.rule}`, paddingTop: 24 } : {}) }}>
      <span style={{ fontSize: 28, color: p.soft }}>{host}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 14, color: p.ink }}>
        <Mark size={42} />
        <span style={{ fontFamily: "Bricolage", fontWeight: 600, fontSize: 38, letterSpacing: "-0.04em" }}>exhbt</span>
      </div>
    </div>
  );
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: p.ground,
        color: p.ink,
        fontFamily: family(FACE[look].body),
        padding: boxed ? 36 : `${ROOM.top}px ${ROOM.side}px 46px`,
      }}
    >
      {look === "plate" && <DoubleRule colour={p.rule} />}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, ...(boxed ? { border: `2px solid ${p.ink}` } : {}) }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", ...(boxed ? { padding: "0 36px" } : { paddingBottom: 26 }) }}>{children}</div>
        {foot}
      </div>
    </div>
  );
}

/** How large some words may be set: as large as `most`, with the longest word on one line and all of it on `lines`. */
function fit(l: Look, words: string, room: number, most: number, lines: number) {
  const run = nameRun(l.look, l.upper ? words.toUpperCase() : words, l.tracking);
  return Math.floor(Math.min(most, room / run.longest, lines === 1 ? room / run.all : (room * lines * 0.76) / run.all));
}

/** How close the lines of some words may sit: `least`, or further where a tail or an accent would meet the next line, wherever it breaks. */
const lead = (words: string, least: number) => Math.max(least, leadingOf(words.split(" "), isLatin(words)));

/** A line under some words with a stop at each end: Drawing's dimension line. */
const Dimension = ({ colour, children }: { colour: string; children: ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", alignSelf: "flex-start" }}>
    {children}
    <div style={{ marginTop: 14, height: 9, borderLeft: `2px solid ${colour}`, borderRight: `2px solid ${colour}`, borderBottom: `2px solid ${colour}` }} />
    <div style={{ height: 7, borderLeft: `2px solid ${colour}`, borderRight: `2px solid ${colour}` }} />
  </div>
);

/** The page itself: the person's name in the theme's hand, their picture and their line. */
export function themedPortfolioCard(theme: PortfolioTheme, { name, headline, photo, host }: PortfolioCard) {
  const l = lookOf(theme);
  const { p, look } = l;
  const shown = clip(name, 40);
  const words = l.upper ? shown.toUpperCase() : shown;
  const centred = look === "plate";
  const right = look === "drawing" || look === "ledger2" || look === "gallery";
  const face = { gallery: 240, plate: 128 }[look as string] ?? 208;
  const gap = 48;
  const room = 1200 - 2 * ROOM.side - (centred ? 0 : face + gap + (look === "drawing" ? 24 : 0));
  // On one line a name may stand taller than on two.
  const [one, two] = { gallery: [270, 168], night2: [190, 150], plate: [116, 80], logbook: [84, 76] }[look as string] ?? [120, 104];
  const size = Math.max(fit(l, shown, room, one!, 1), fit(l, shown, room, two!, 2));
  const title = <div style={{ ...l.size(size), lineHeight: lead(words, look === "gallery" ? 0.84 : 1), ...(centred ? { textAlign: "center" } : {}) }}>{words}</div>;
  const text = (
    <div style={{ display: "flex", flexDirection: "column", ...(centred ? { alignItems: "center" } : { flex: 1 }) }}>
      {look === "field" && <div style={{ ...l.size(46), marginBottom: 6 }}>Hi, I’m</div>}
      {look === "drawing" ? <Dimension colour={p.ink}>{title}</Dimension> : title}
      {headline && <div style={{ marginTop: look === "gallery" ? 30 : 20, fontSize: 34, lineHeight: 1.3, color: p.soft, ...(centred ? { textAlign: "center" } : {}) }}>{clip(headline, 90)}</div>}
      <div style={{ marginTop: 18, fontSize: 26, color: p.soft }}>Portfolio of checked project work</div>
    </div>
  );
  const picture = <Face l={l} name={name} photo={photo} size={face} />;
  return draw(
    l,
    <Card l={l} host={host}>
      <div style={{ display: "flex", flexDirection: centred ? "column" : "row", alignItems: "center", gap: centred ? 24 : gap, paddingTop: centred ? 24 : 0 }}>
        {!right && picture}
        {text}
        {right && picture}
      </div>
    </Card>,
  );
}

/** One project: whose it is, its title, the number it found and up to three skills. */
export function themedProjectCard(theme: PortfolioTheme, { name, photo, host, title, headline, skills }: ProjectCard) {
  const l = lookOf(theme);
  const { p, look } = l;
  const room = 1200 - 2 * ROOM.side;
  const shown = clip(title, 80);
  const run = nameRun(look, shown, l.tracking);
  const most = look === "logbook" ? 48 : look === "gallery" ? (headline ? 76 : 120) : look === "night2" ? 80 : look === "plate" ? 60 : 66;
  const size = Math.floor(Math.min(most, room / run.longest, (room * 1.8) / run.all));
  return draw(
    l,
    <Card l={l} host={host}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, paddingTop: look === "plate" ? 30 : 0, paddingLeft: look === "drawing" ? 8 : 0 }}>
        <Face l={l} name={name} photo={photo} size={64} scale={1.3} />
        <span style={{ fontSize: 30, color: p.ink, marginLeft: look === "drawing" ? 8 : 0 }}>{clip(name, 50)}</span>
      </div>
      <div style={{ ...l.size(size), marginTop: 28, lineHeight: lead(shown, look === "gallery" ? 0.96 : 1.06) }}>{shown}</div>
      {headline && (
        <div style={{ marginTop: look === "gallery" || look === "night2" ? 36 : 26, display: "flex", alignItems: "center", gap: 26 }}>
          <Figure l={l} value={clip(headline.value, 14)} />
          <span style={{ fontSize: 32, lineHeight: 1.25, color: p.soft, flex: 1 }}>{clip(headline.label, 48)}</span>
        </div>
      )}
      {skills.length > 0 && (
        <div style={{ marginTop: 28, display: "flex", gap: 12 }}>
          {skills.slice(0, 3).map((s) => (
            <span key={s} style={{ border: `2px solid ${p.pillEdge === p.pill ? p.line : p.pillEdge}`, background: p.pill, color: p.pillInk, borderRadius: Math.min(22, parseFloat(theme.shape.radiusPill) || 0), padding: "6px 16px", fontSize: 24 }}>
              {clip(s, 32)}
            </span>
          ))}
        </div>
      )}
    </Card>,
  );
}

/** The project's number, dressed as the theme dresses it on a page (`--pf-number-dress`). */
function Figure({ l, value }: { l: Look; value: string }) {
  const { p, vars } = l;
  const at = (px: number, more: React.CSSProperties = {}) => <span style={{ ...l.size(px), lineHeight: 1, ...more }}>{value}</span>;
  switch (vars["--pf-number-dress"]) {
    case "stroke":
      return at(96, { padding: "0 8px", backgroundImage: `linear-gradient(to top, transparent 8%, ${p.action} 8%, ${p.action} 40%, transparent 40%)` });
    case "tag":
      return at(74, { background: p.highlight, color: p.link, borderRadius: 999, padding: "8px 30px 12px" });
    case "dimension":
      return <Dimension colour={p.link}>{at(82, { color: p.link })}</Dimension>;
    case "double":
      return (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {at(86)}
          <div style={{ marginTop: 10, height: 10, borderTop: `3px solid ${p.rule}`, borderBottom: `3px solid ${p.rule}` }} />
        </div>
      );
    case "box":
      return at(62, { border: `4px solid ${p.link}`, padding: "14px 22px" });
    case "huge":
      return at(150, { lineHeight: 0.8 });
    default:
      return at(l.look === "night2" ? 104 : 84, { color: p.link });
  }
}
