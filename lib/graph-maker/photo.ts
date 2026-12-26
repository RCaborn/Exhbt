import type { Checked } from "@/components/graphs/draw";
import { PICTURE, pngSize, sizeFits } from "../graph-wire";
import { snap } from "../graphs/snap";

/**
 * A finished graph as the PNG that is looked at before the graph is kept (decision 0046), made by the page, off the screen.
 * Browser only, and fetched when there is something to draw.
 *
 * A strict browser gives a canvas back empty or filled with noise, and says nothing. A picture like that would be judged as
 * the student's graph, so each one is read again here, and what isn't a drawing on white paper is an error.
 */

/** The light look every trial of these pictures was made in, whatever theme the page behind has. */
const LOOK: Record<string, string> = {
  "--g-ground": "#ffffff",
  "--g-ink": "#0e0f12",
  "--g-muted": "#3e4044",
  "--g-faint": "#6f7278",
  "--g-grid": "#e5e6e8",
  "--g-strong": "#00755d",
  "--g-soft": "#2fc797",
  "--g-quiet": "#a4a8ae",
  "--g-font": '"Inter", sans-serif',
  "--g-font-figures": '"Bricolage Grotesque Variable", "Inter", sans-serif',
  "--g-frame": "transparent",
};
const WIDE = 720;

/** The pictures of these graphs in base64, in the same order. One at a time: a phone has little room for canvases. */
export async function photos(graphs: readonly Checked[]): Promise<string[]> {
  const at = document.createElement("div");
  at.setAttribute("aria-hidden", "true");
  at.style.cssText = "position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;visibility:hidden";
  for (const [name, value] of Object.entries(LOOK)) at.style.setProperty(name, value);
  document.body.append(at);
  try {
    const all: string[] = [];
    for (const g of graphs) all.push(await fitted(await snap(g, at, { wide: WIDE })));
    return all;
  } finally {
    at.remove();
  }
}

/** The PNG as it came, or drawn again smaller where it is too tall to be read whole. */
async function fitted(png: Blob): Promise<string> {
  const bytes = new Uint8Array(await png.arrayBuffer()), size = pngSize(bytes);
  if (!size) throw new Error("The browser made no picture.");
  const picture = await shownIn(png);
  let by = 1;
  while (!sizeFits(Math.floor(size.w * by), Math.floor(size.h * by))) by -= 0.02;
  const w = Math.floor(size.w * by), h = Math.floor(size.h * by);
  const board = document.createElement("canvas");
  board.width = w;
  board.height = h;
  const pen = board.getContext("2d", { willReadFrequently: true });
  if (!pen) throw new Error("There is no canvas.");
  pen.drawImage(picture, 0, 0, w, h);
  if (!isDrawing(pen.getImageData(0, 0, w, h))) throw new Error("The canvas can't be read.");
  if (by === 1 && bytes.length <= PICTURE.bytes) return base64(bytes);
  const again = await new Promise<Blob | null>((done) => board.toBlob(done, "image/png"));
  const smaller = again && new Uint8Array(await again.arrayBuffer());
  if (!smaller || smaller.length > PICTURE.bytes) throw new Error("The picture is too big.");
  return base64(smaller);
}

async function shownIn(png: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(png), img = new Image();
  try {
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // The picture is decoded by now, so the address has done its work.
    URL.revokeObjectURL(url);
  }
}

/** White paper at the four corners, and something drawn on it that doesn't fill it. */
function isDrawing({ data, width: w, height: h }: ImageData): boolean {
  const white = (x: number, y: number) => [0, 1, 2].every((c) => data[(y * w + x) * 4 + c]! > 245);
  if (![[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]].every(([x, y]) => white(x!, y!))) return false;
  let ink = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i]! < 200) ink++;
  const share = ink / (w * h);
  return share > 0.001 && share < 0.8;
}

function base64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
