import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import { BRICOLAGE_600, BRICOLAGE_LETTERS_600, INTER_400, INTER_600, INTER_LETTERS_400, INTER_LETTERS_600, SIGNS_400, SIGNS_600 } from "./fonts";

/**
 * Link-preview images (Open Graph, 1200×630) for a portfolio and each project, drawn with
 * next/og. The brand band: ink ground, white and #C9CBCF text, mint only for the mark and the
 * result number (mint on ink is 12.4:1). Fonts are bundled (lib/og/fonts.ts) so this runs on the
 * Cloudflare Worker. Keep it light: no remote fonts, one optional photo fetch.
 */

export const OG_SIZE = { width: 1200, height: 630 };
/** How long a copy of a person's picture may be kept: ten minutes, so it goes soon after their page closes. */
export const CARD_KEPT = { "Cache-Control": "public, max-age=600" };
export const OG_TYPE = "image/png";

const INK = "#0E0F12";
const MINT = "#4FE9B4";
const SOFT = "#C9CBCF";
const EDGE = "rgba(255,255,255,0.25)";
const DISPLAY = "Bricolage, Bricolage letters";

/** The bytes of a bundled face. */
export const base64Bytes = (b64: string) => {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
};

let fonts: { name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" }[] | undefined;
/**
 * "Signs" is Inter's ≈, ≥, →, σ, ⁻¹ and their kind (scripts/og-fonts.mjs), which the files under it leave out. Without them the
 * renderer asks Google's font service while it draws, is refused, and "≈40%" goes out as an empty box and "40%".
 * It stays first: a word is drawn in the first face that holds its first letter, so the signs must come before a face
 * that also holds digits, and hold none themselves.
 */
export const loadFonts = () =>
  (fonts ??= [
    { name: "Signs", data: base64Bytes(SIGNS_400), weight: 400, style: "normal" },
    { name: "Signs", data: base64Bytes(SIGNS_600), weight: 600, style: "normal" },
    { name: "Inter", data: base64Bytes(INTER_400), weight: 400, style: "normal" },
    { name: "Inter", data: base64Bytes(INTER_600), weight: 600, style: "normal" },
    // The accented letters the package's files leave out, such as Ł, ş, ẹ and ễ, so a name keeps one face from end to end.
    { name: "Inter letters", data: base64Bytes(INTER_LETTERS_400), weight: 400, style: "normal" },
    { name: "Inter letters", data: base64Bytes(INTER_LETTERS_600), weight: 600, style: "normal" },
    { name: "Bricolage", data: base64Bytes(BRICOLAGE_600), weight: 600, style: "normal" },
    { name: "Bricolage letters", data: base64Bytes(BRICOLAGE_LETTERS_600), weight: 600, style: "normal" },
  ]);

/** The image types the renderer can draw, by their first bytes. WebP and others: null (initials instead). */
function imageType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  return null;
}

/**
 * The preview image, absolute on the host the page was asked for (alex.exhbt.co.uk, or /p/alex in
 * development), for generateMetadata's openGraph.images and twitter.images. `path` is the page's
 * own path, as links on it are built (loadPortfolio's `base`, plus "/<slug>" for a project).
 */
export async function previewImage(path: string, alt: string) {
  return { url: `${await origin()}${path}/preview.png`, ...OG_SIZE, type: OG_TYPE, alt };
}

/** This request's origin: for the preview's absolute address, and the relative /dev/files links used in development. */
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * The person's photo (its signed URL, from loadPortfolio) as a data URL, or null: no photo, a
 * type the renderer can't draw, or the fetch failed. Then the card shows initials.
 */
export async function photoDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(new URL(url, await origin()), { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > 2 * 1024 * 1024) return null;
    const type = imageType(bytes);
    if (!type) return null;
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${type};base64,${btoa(bin)}`;
  } catch {
    return null;
  }
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";

export function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 220 220">
      <rect width="220" height="220" rx="55" fill={MINT} />
      <path d="M50 100V65a15 15 0 0 1 15-15h35M170 120v35a15 15 0 0 1-15 15h-35" fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" />
      <circle cx="110" cy="110" r="16" fill={INK} />
    </svg>
  );
}

function Face({ name, photo, size }: { name: string; photo: string | null; size: number }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>.
    return <img src={photo} width={size} height={size} alt="" style={{ borderRadius: size * 0.25, objectFit: "cover" }} />;
  }
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.25,
        background: MINT,
        color: INK,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Inter",
        fontWeight: 600,
        fontSize: size * 0.36,
      }}
    >
      {initialsOf(name)}
    </div>
  );
}

/** The accents the two "letters" faces hold, moved over the letter before them (scripts/og-fonts.mjs). */
const ACCENTS = "\u0300\u0301\u0302\u0303\u0304\u0306\u0307\u0308\u0309\u030a\u030c\u031b\u0323\u0326\u0327\u0328";
/**
 * Words out of a PDF or a word processor bring thin spaces, hyphens that don't break and marks nobody sees: none is in any
 * face here. An accent typed on its own joins its letter. Where no joined letter exists (Yoruba's ẹ̀ and ọ́) the renderer can't
 * place it, so it goes out under the code of the ready-placed one; over a capital there is no room, and it is left off.
 */
const plain = (s: string) =>
  s
    .normalize("NFC")
    .replace(/(\p{Lu})[\u0300-\u0315\u031a-\u031c\u0339-\u0344\u0346]+/gu, "$1")
    .replace(/[\u0300-\u036f]/g, (mark) => (ACCENTS.includes(mark) ? String.fromCharCode(0xe000 + mark.charCodeAt(0)) : ""))
    .replace(/[\u2007-\u200a\u202f]/g, "\u00a0")
    .replace(/\u2011/g, "-")
    .replace(/[\u00ad\u200b\ufeff]/g, "");

export const clip = (words: string, n: number) => {
  const s = plain(words);
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};

function Frame({ host, children }: { host: string; children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: INK, color: "white", padding: "64px 72px", fontFamily: "Inter" }}>
      {children}
      <div style={{ marginTop: "auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", border: `2px solid ${EDGE}`, borderRadius: 999, padding: "8px 22px", fontSize: 26, color: "white" }}>{host}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Mark size={44} />
          <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 40, letterSpacing: "-0.04em" }}>exhbt</span>
        </div>
      </div>
    </div>
  );
}

/** What a card says. A page in a new theme says the same in the theme's hand: ./themed-card.tsx. */
export type PortfolioCard = { name: string; headline: string | null; photo: string | null; host: string };
export type ProjectCard = { name: string; photo: string | null; host: string; title: string; headline: { value: string; label: string } | null; skills: string[] };

/** The glance page: photo (or initials), name, headline. */
export function portfolioCard({ name, headline, photo, host }: PortfolioCard) {
  return new ImageResponse(
    (
      <Frame host={host}>
        <div style={{ display: "flex", alignItems: "center", gap: 48, flex: 1, paddingBottom: 24 }}>
          <Face name={name} photo={photo} size={220} />
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 84, lineHeight: 1.02, letterSpacing: "-0.03em" }}>{clip(name, 40)}</div>
            {headline && <div style={{ marginTop: 20, fontSize: 36, lineHeight: 1.3, color: SOFT }}>{clip(headline, 90)}</div>}
            <div style={{ marginTop: 28, fontSize: 26, color: SOFT }}>Portfolio of checked project work</div>
          </div>
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts: loadFonts(), headers: CARD_KEPT },
  );
}

/** One project: whose it is, the title, the headline number and up to three skills. */
export function projectCard({ name, photo, host, title, headline, skills }: ProjectCard) {
  return new ImageResponse(
    (
      <Frame host={host}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Face name={name} photo={photo} size={64} />
          <span style={{ fontSize: 30, fontWeight: 600 }}>{clip(name, 50)}</span>
        </div>
        <div style={{ marginTop: 34, fontFamily: DISPLAY, fontWeight: 600, fontSize: title.length > 50 ? 56 : 66, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
          {clip(title, 80)}
        </div>
        {headline && (
          <div style={{ marginTop: 28, display: "flex", alignItems: "baseline", gap: 20 }}>
            <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: 96, lineHeight: 1, color: MINT, letterSpacing: "-0.03em" }}>{clip(headline.value, 14)}</span>
            <span style={{ fontSize: 32, color: SOFT }}>{clip(headline.label, 48)}</span>
          </div>
        )}
        {skills.length > 0 && (
          <div style={{ marginTop: 30, display: "flex", gap: 12 }}>
            {skills.slice(0, 3).map((s) => (
              <span key={s} style={{ border: `2px solid ${EDGE}`, borderRadius: 10, padding: "6px 16px", fontSize: 24, color: "white" }}>
                {clip(s, 32)}
              </span>
            ))}
          </div>
        )}
      </Frame>
    ),
    { ...OG_SIZE, fonts: loadFonts(), headers: CARD_KEPT },
  );
}

/**
 * A marketing page's preview: the page's headline and one line under it, on the brand band (the
 * same frame as the portfolio cards, so it draws with the same bundled fonts on the Worker).
 */
export function marketingCard({ host, headline, sub }: { host: string; headline: string; sub: string }) {
  return new ImageResponse(
    (
      <Frame host={host}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", paddingBottom: 24 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: headline.length > 28 ? 88 : 108, lineHeight: 1.02, letterSpacing: "-0.035em" }}>{clip(headline, 70)}</div>
          <div style={{ marginTop: 32, fontSize: 38, lineHeight: 1.3, color: SOFT }}>{clip(sub, 90)}</div>
        </div>
      </Frame>
    ),
    { ...OG_SIZE, fonts: loadFonts() },
  );
}
