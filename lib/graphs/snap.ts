import { figure } from "@/components/graphs/draw/figure";
import { GRAPH_CSS } from "@/components/graphs/draw/css";
import { guess, wrap, type Measure } from "@/components/graphs/draw/text";
import { readLook, type Checked } from "@/components/graphs/draw/core";
import { fetchForm } from "./forms/one";
import { THEME_VARS } from "./limits";

/**
 * One finished graph as a PNG about 720 px wide, made in the reader's own browser for the last look (eye.ts).
 *
 * A browser can turn an svg into a picture, and it can't do that with a page. So the figure is written as one svg: the title and the lines over it, the drawings, and
 * the lines under them, with the look's colours written in and its typefaces inside, since a picture may fetch nothing. That svg is drawn on a canvas.
 * No HTML goes into it: Safari won't give the pixels of a canvas back once a foreignObject has been drawn on it.
 */

/** The words of a figure outside its drawings. */
export type Around = { title: string; over: string[]; minis: string[]; under: string[]; behind: string[] };
const plain = (html: string): string =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[\s\u00a0]+/g, " ")
    .trim();
/** The words between these marks, wherever they come. */
export const wordsIn = (html: string, re: RegExp): string[] => [...html.matchAll(re)].map((q) => plain(q[1]!)).filter((s) => /[\p{L}\p{N}]/u.test(s));
export const around = (html: string): Around => ({
  title: wordsIn(html, /<h3[^>]*>([\s\S]*?)<\/h3>/g)[0] ?? "",
  over: wordsIn(html, /<p class="gx-each"[^>]*>([\s\S]*?)<\/p>/g),
  minis: wordsIn(html, /<h4[^>]*>([\s\S]*?)<\/h4>/g),
  under: wordsIn(/<figcaption([\s\S]*?)<details/.exec(html)?.[1] ?? "", /<p\b[^>]*>([\s\S]*?)<\/p>/g),
  behind: wordsIn(html, /<li>([\s\S]*?)<\/li>/g),
});

const EDGE = 12,
  esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** The theme's variables by name, each with its value written out. */
export type LookValues = Readonly<Record<string, string>>;
/** The whole figure as one svg that needs nothing else: `faces` holds the @font-face rules, with the files inside them. */
export function snapSvg(
  g: Checked,
  look: LookValues,
  o: { wide?: number; faces?: string; measure?: Measure } = {},
): { svg: string; w: number; h: number } {
  const w = o.wide ?? 720,
    room = w - 2 * EDGE,
    is = readLook((n) => look[n]),
    m = o.measure ?? guess(is.wide, is.one),
    { html, drawings } = figure(g, [room], { id: "snap", look: is, ...(o.measure ? { measure: o.measure } : {}) }),
    words = around(html),
    out: string[] = [];
  let y = EDGE;
  const text = (t: string, size: number, weight: "r" | "b" | "f", tall: number, shade: string, max = room, x = EDGE) => {
      for (const line of wrap(t, max, size, weight, m)) {
        out.push(
          `<text x="${x}" y="${(y + tall * 0.5 + size * 0.36).toFixed(1)}" class="snap-${weight}" font-size="${size}" fill="var(${shade})">${esc(line)}</text>`,
        );
        y += tall;
      }
    },
    /** A drawing keeps its own box: an svg inside another is placed by its corner and its size, which some browsers take from the attributes and some from the style. */ put =
      (d: (typeof drawings)[number], x: number) => {
        const size = /viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/.exec(d.svg)!;
        out.push(
          d.svg.replace(
            /^<svg\b([^>]*)>/,
            (_, a: string) =>
              `<svg${a.replace(/ (?:x|y|width|height|style)="[^"]*"/g, "")} x="${x}" y="${y}" width="${size[3]}" height="${size[4]}" style="width:${size[3]}px;height:${size[4]}px;max-width:none">`,
          ),
        );
        return Number(size[4]);
      };
  text(words.title, 32, "f", 34.6, "--g-ink");
  for (const t of words.over) {
    y += 8;
    text(t, 16, "r", 22, "--g-muted");
  }
  y += 20;
  y += put(drawings[0]!, EDGE);
  const minis = drawings.slice(1);
  if (minis.length) {
    y += 30;
    const each = minis.length > 1 ? (room + 30) / 2 : room;
    for (let k = 0; k < minis.length; k += 2) {
      const top = y,
        ends = [0, 1].slice(0, minis.length - k).map((c) => {
          y = top;
          if (words.minis[k + c]) text(words.minis[k + c]!, 17, "b", 21, "--g-ink", each - 30, EDGE + c * each);
          y += 12;
          return y + put(minis[k + c]!, EDGE + c * each);
        });
      y = Math.max(...ends) + 26;
    }
  }
  if (words.under.length) {
    y += 22;
    out.push(`<path d="M${EDGE} ${y}H${w - EDGE}" stroke="var(--g-grid)" fill="none"/>`);
    y += 13;
    for (const t of words.under) {
      text(t, 15, "r", 21.3, "--g-muted");
      y += 5;
    }
  }
  const h = Math.ceil(y + EDGE),
    css = [
      o.faces ?? "",
      `:root{${THEME_VARS.flatMap((v) => (look[v.name] ? [`${v.name}:${look[v.name]}`] : [])).join(";")}}`,
      GRAPH_CSS,
      `.snap-r,.snap-b{font-family:var(--g-font);font-weight:400}.snap-b{font-weight:600}.snap-f{font-family:var(--g-font-figures);font-weight:600;letter-spacing:-.03em}`,
    ].join("\n");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style><![CDATA[${css}]]></style><rect width="${w}" height="${h}" fill="var(--g-ground)"/>${out.join("")}</svg>`,
    w,
    h,
  };
}

/* ---------------- in a browser ---------------- */

/** The look a page has at this element, with every variable worked out. */
export function lookAt(el: Element): Record<string, string> {
  const probe = el.ownerDocument.createElement("i");
  el.append(probe);
  for (const v of THEME_VARS) probe.style.setProperty(`--snap${v.name.slice(1)}`, `var(${v.name}, ${v.fallback})`);
  const got = getComputedStyle(probe),
    look = Object.fromEntries(THEME_VARS.map((v) => [v.name, got.getPropertyValue(`--snap${v.name.slice(1)}`).trim()]));
  probe.remove();
  return look;
}
/** The page's own typefaces that this look uses, with their files inside the rules. A file that won't come is left out, and the words are set in the next face. */
export async function facesFor(look: LookValues, page: Document = document): Promise<string> {
  const used = `${look["--g-font"]},${look["--g-font-figures"]}`.split(",").map(name),
    rules = [...page.styleSheets].flatMap((s) => {
      // The rules of another site's sheet can't be read.
      try {
        return [...s.cssRules].map((r) => ({ r, base: s.href ?? page.baseURI }));
      } catch {
        return [];
      }
    });
  const made = await Promise.all(
    rules.map(async ({ r, base }) => {
      if (!(r instanceof CSSFontFaceRule) || !used.includes(name(r.style.getPropertyValue("font-family")))) return "";
      const range = r.style.getPropertyValue("unicode-range"),
        at = /url\((["']?)(.*?)\1\)/.exec(r.style.getPropertyValue("src"))?.[2];
      if (!at || r.style.getPropertyValue("font-style") === "italic" || (range && !/U\+0*0?-0*FF\b|U\+20\b/i.test(range))) return "";
      const file = await fetch(new URL(at, base))
        .then((q) => (q.ok ? q.blob() : null))
        .catch(() => null);
      return file
        ? `@font-face{font-family:"${name(r.style.getPropertyValue("font-family"))}";font-weight:${r.style.getPropertyValue("font-weight") || 400};src:url(${await dataOf(file)})}`
        : "";
    }),
  );
  return made.join("\n");
}
const name = (s: string) => s.trim().replace(/^["']|["']$/g, "");
const dataOf = (b: Blob): Promise<string> =>
  new Promise((done, not) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.onerror = () => not(r.error);
    r.readAsDataURL(b);
  });
/** The picture itself, in the look the page has at this element. */
export async function snap(g: Checked, at: Element, o: { wide?: number } = {}): Promise<Blob> {
  // The page may not have the code of this kind of graph yet.
  await fetchForm(g.recipe.form);
  const look = lookAt(at),
    { svg, w, h } = snapSvg(g, look, { ...o, faces: await facesFor(look, at.ownerDocument) }),
    img = new Image(w, h);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const board = document.createElement("canvas");
  board.width = w;
  board.height = h;
  const pen = board.getContext("2d")!;
  // Safari has a picture ready before the typefaces inside it are: the second drawing has them.
  pen.drawImage(img, 0, 0, w, h);
  await new Promise((r) => setTimeout(r, 60));
  pen.drawImage(img, 0, 0, w, h);
  return new Promise((done, not) => board.toBlob((b) => (b ? done(b) : not(new Error("no picture"))), "image/png"));
}
