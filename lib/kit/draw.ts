import { QR_BOX, qrPath } from "../qr";
import { pdfOf, type Drawn } from "./pdf";
import { fileName, fullAt, isPaper, LINE, written, type Carries, type Piece, type Slot } from "./pieces";

/*
 * A picture of the kit as a file, with somebody's address and code drawn into it, all in their browser (decision 0063). A page
 * loads this once a picture has been pressed.
 */

const INK = "#0e0f12";
const TRACKING = -0.02;
/** From the middle of a line of Inter to its foot, against the size of the letters: half of its ascent less its descent. */
const TO_FOOT = 0.3637;

/**
 * The page's own letters, there before anything is drawn. Asked for face by face: the site has stand-ins that are fetched from
 * the machine itself (app/typeface-stand-ins.css), and document.fonts.load gives up on all of them when one isn't on it, so on a slow line a
 * picture was drawn in a stand-in.
 */
const lettersOf = (font: string) => {
  const first = font.split(",")[0]!.replace(/["']/g, "").trim();
  return Promise.all([...document.fonts].filter((f) => f.weight === "600" && f.family.replace(/["']/g, "") === first).map((f) => f.load().catch(() => {})));
};

/** Letter by letter, for no Safari spaces letters on a canvas before 2025. Each stands where the words up to it end, so pairs keep their fit. */
function write(on: CanvasRenderingContext2D, slot: Slot, address: string, font: string) {
  const { lines, size } = written(slot, address);
  on.save();
  if (slot.turned === "90") on.translate(slot.x + slot.w / 2, slot.y);
  else on.translate(slot.turned === "180" ? slot.x + slot.w : slot.x, slot.y + slot.h / 2);
  if (slot.turned) on.rotate((Number(slot.turned) * Math.PI) / 180);
  on.font = `600 ${size}px ${font}`;
  on.fillStyle = INK;
  on.textBaseline = "alphabetic";
  lines.forEach((line, n) => {
    const foot = size * (TO_FOOT + (n - (lines.length - 1) / 2) * LINE);
    [...line].forEach((letter, i) => on.fillText(letter, on.measureText(line.slice(0, i)).width + i * size * TRACKING, foot));
  });
  on.restore();
}

async function drawn(piece: Piece, shape: string, who: Carries): Promise<HTMLCanvasElement> {
  const { w, h, slots } = piece.shapes[shape]!;
  const picture = new Image();
  picture.src = fullAt(piece.id, shape);
  // The page's own letters, whatever the build calls them.
  const font = getComputedStyle(document.body).fontFamily;
  await Promise.all([picture.decode(), lettersOf(font)]);
  const canvas = document.createElement("canvas");
  canvas.width = picture.naturalWidth;
  canvas.height = picture.naturalHeight;
  const on = canvas.getContext("2d");
  if (!on) throw new Error("no canvas");
  on.drawImage(picture, 0, 0);
  on.scale(canvas.width / w, canvas.height / h);
  for (const slot of slots) {
    if (slot.is === "link") write(on, slot, who.address, font);
    else {
      on.save();
      on.translate(slot.x, slot.y);
      on.scale(slot.w / QR_BOX, slot.h / QR_BOX);
      on.fillStyle = INK;
      on.fill(new Path2D(qrPath(who.link)));
      on.restore();
    }
  }
  return canvas;
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), type, quality));

async function pictureOf(piece: Piece, shape: string, who: Carries, type: string) {
  const canvas = await drawn(piece, shape, who);
  const { width: w, height: h } = canvas, blob = await blobOf(canvas, type, 0.92);
  // Safari keeps a canvas's memory until it is told that nothing is on it.
  canvas.width = canvas.height = 0;
  return { blob, w, h };
}
async function jpegOf(piece: Piece, shape: string, who: Carries): Promise<Drawn> {
  const { blob, w, h } = await pictureOf(piece, shape, who, "image/jpeg");
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), w, h };
}

/** A PNG at its full size, or a PDF of A4 for paper. */
export async function fileOf(piece: Piece, shape: string, who: Carries): Promise<File> {
  const name = fileName(piece, shape);
  if (isPaper(shape)) return new File([pdfOf([await jpegOf(piece, shape, who)], true)], name, { type: "application/pdf" });
  return new File([(await pictureOf(piece, shape, who, "image/png")).blob], name, { type: "image/png" });
}

/** What the sheet shows: a picture also where the file is a PDF, so that one saved off the screen has the address on it. */
export const shown = async (piece: Piece, shape: string, who: Carries): Promise<Blob> =>
  (await pictureOf(piece, shape, who, isPaper(shape) ? "image/jpeg" : "image/png")).blob;

/** All of them as one PDF, a page each. LinkedIn shows such a file as pages to swipe, and six pictures as a collage. */
export async function pagesOf(pieces: Piece[], shape: string, who: Carries, name: string): Promise<File> {
  const pages: Drawn[] = [];
  for (const piece of pieces) pages.push(await jpegOf(piece, shape, who));
  return new File([pdfOf(pages, false)], name, { type: "application/pdf" });
}

/** One after another, so that only one is ever drawn at a time. */
export async function filesOf(pieces: Piece[], shape: string, who: Carries): Promise<File[]> {
  const files: File[] = [];
  for (const piece of pieces) files.push(await fileOf(piece, shape, who));
  return files;
}

export async function zipOf(files: File[], name: string): Promise<File> {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  for (const file of files) zip.file(file.name, file);
  // The pictures are packed already.
  return new File([await zip.generateAsync({ type: "blob", compression: "STORE" })], name, { type: "application/zip" });
}

export function save(file: File) {
  const at = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: at, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  // Safari reads the file after the press has been handled.
  setTimeout(() => URL.revokeObjectURL(at), 60_000);
}
