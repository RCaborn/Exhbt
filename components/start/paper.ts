import { numbersOnPage, type NumberPage, type Run } from "@/lib/start/numbers";

/*
 * The first pages of a Word file, a set of slides, a spreadsheet or plain text, drawn from the words in it, so what hangs
 * is their work and never an icon. A PDF's pages are the file's own (lib/figures/pdf.ts).
 */

export type Drawn = { picture: Blob; page: NumberPage };

const [W, H, SIDE] = [820, 1060, 74];
const INK = "#0e0f12";
const SOFT = "#3e4044";
const RULE = "#cfd1d5";
const DISPLAY = '"Bricolage Grotesque Variable", sans-serif';
const TEXT = '"Inter Variable", Inter, sans-serif';
const TITLE = { font: `600 44px ${DISPLAY}`, size: 44, line: 50 };
const BODY = { font: `400 23px ${TEXT}`, size: 23, line: 35 };
const [ROWS, COLS] = [15, 6];

type Style = typeof TITLE;
type Row = { t: string; style: Style; gap: number };

function wrapped(ctx: CanvasRenderingContext2D, t: string, width: number, style: Style, lines: number): string[] {
  ctx.font = style.font;
  const out: string[] = [];
  let line = "";
  for (const w of t.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${w}` : w;
    if (line && ctx.measureText(next).width > width) {
      out.push(line);
      if (out.length >= lines) return out;
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

const jpeg = (c: HTMLCanvasElement) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86));

/**
 * Page `at` (from 0) of a file's words. Null past its last page. The first line is the title, whole, on two lines if it
 * needs them, and the text starts on its own line.
 */
export async function drawnPage(name: string, text: string, at: number): Promise<Drawn | null> {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  const table = /\.(xlsx|csv)$/i.test(name);
  const runs = table ? tablePage(ctx, text, at) : wordsPage(ctx, text, at);
  if (!runs) return null;
  const page = numbersOnPage(runs.runs, W, H, (r, n) => {
    ctx.font = runs.fontOf(r);
    return ctx.measureText(r.t.slice(0, n)).width;
  });
  const picture = await jpeg(c);
  c.width = c.height = 0;
  return picture && { picture, page };
}

function wordsPage(ctx: CanvasRenderingContext2D, text: string, at: number): { runs: Run[]; fontOf: (r: Run) => string } | null {
  // A few pages' worth of words at most: a long file isn't laid out to its end to draw its first page.
  const paras = text.slice(0, (at + 2) * 3_000).split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const rows: Row[] = [];
  paras.forEach((p, i) => wrapped(ctx, p, W - 2 * SIDE, i ? BODY : TITLE, i ? 400 : 3).forEach((t, j) => rows.push({ t, style: i ? BODY : TITLE, gap: j ? 0 : i ? 14 : 0 })));
  let y = SIDE;
  let on = 0;
  const runs: Run[] = [];
  for (const r of rows) {
    if (y + r.gap + r.style.line > H - SIDE) {
      on++;
      y = SIDE;
      if (on > at) break;
    }
    const base = y + (y === SIDE ? 0 : r.gap) + r.style.size;
    if (on === at) {
      ctx.font = r.style.font;
      ctx.fillStyle = r.style === TITLE ? INK : SOFT;
      ctx.fillText(r.t, SIDE, base);
      runs.push({ t: r.t, x: SIDE, base, w: ctx.measureText(r.t).width, size: r.style.size });
    }
    y = base - r.style.size + r.style.line;
  }
  return runs.length ? { runs, fontOf: (r) => (r.size === TITLE.size ? TITLE.font : BODY.font) } : null;
}

/** A spreadsheet's first rows, as the reader gives them: cells between bars. */
function tablePage(ctx: CanvasRenderingContext2D, text: string, at: number): { runs: Run[]; fontOf: (r: Run) => string } | null {
  if (at) return null;
  const rows = text.split("\n").slice(0, ROWS).map((r) => r.split("|").slice(0, COLS).map((c) => c.trim()));
  const cols = Math.max(...rows.map((r) => r.length));
  const [width, line] = [(W - 2 * SIDE) / cols, (H - 2 * SIDE) / ROWS];
  const runs: Run[] = [];
  const heavy = new Set<Run>();
  const [bold, plain] = [`600 21px ${TEXT}`, `400 21px ${TEXT}`];
  rows.forEach((r, j) => {
    const top = SIDE + j * line;
    r.forEach((t, i) => {
      ctx.font = j ? plain : bold;
      ctx.fillStyle = j ? SOFT : INK;
      let shown = t;
      while (shown && ctx.measureText(shown).width > width - 14) shown = shown.slice(0, -1);
      if (!shown) return;
      const run = { t: shown, x: SIDE + i * width, base: top + line / 2 + 7, w: ctx.measureText(shown).width, size: 21 };
      ctx.fillText(shown, run.x, run.base);
      runs.push(run);
      if (!j) heavy.add(run);
    });
    ctx.fillStyle = RULE;
    ctx.fillRect(SIDE, top + line - 1, W - 2 * SIDE, 1);
  });
  return runs.length ? { runs, fontOf: (r) => (heavy.has(r) ? bold : plain) } : null;
}
