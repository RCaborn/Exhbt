import JSZip from "jszip";
import { READ_LIMITS } from "./recipe";

/**
 * Opens an Office file as the hostile zip it may be: entries counted before anything is opened, and
 * each entry inflated through a counter that stops at its cap. In the app, `readCapped` and
 * `zipEntryCount` already exist in lib/figures/office.ts; use those and delete these two.
 */
function entryCount(b: Uint8Array): number | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65_535); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      const n = v.getUint16(i + 10, true);
      return n === 0xffff ? null : n;
    }
  return null;
}

export class TooBig extends Error {}
/** A file we can say something useful about. The message is what the student reads; % stands for the file's name. */
export class Refused extends Error {}

export type Zip = {
  names: string[];
  text: (name: string, cap?: number) => Promise<string>;
  /** A part as it is, such as the sheet kept behind a chart. */ bytes: (name: string, cap?: number) => Promise<Uint8Array>;
};
export async function openZip(bytes: Uint8Array): Promise<Zip> {
  const n = entryCount(bytes);
  if (n === null || n > READ_LIMITS.zipEntries) throw new TooBig("This file holds more parts than a real one does.");
  const zip = await JSZip.loadAsync(bytes);
  const parts = (name: string, cap: number) => {
    const e = zip.file(name);
    if (!e) return Promise.resolve([]);
    const said = (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
    if (typeof said === "number" && said > cap) return Promise.reject(new TooBig(name));
    return new Promise<Uint8Array[]>((resolve, reject) => {
      const got: Uint8Array[] = [];
      let size = 0,
        over = false;
      const s = (
        e as unknown as {
          internalStream: (t: "uint8array") => { on: (e: string, f: (c: Uint8Array) => void) => void; pause: () => void; resume: () => void };
        }
      ).internalStream("uint8array");
      s.on("data", (c) => {
        if (over) return;
        size += c.length;
        if (size > cap) {
          over = true;
          s.pause();
          reject(new TooBig(name));
          return;
        }
        got.push(c);
      });
      s.on("error", () => reject(new Error("unreadable")));
      s.on("end", () => {
        if (!over) resolve(got);
      });
      s.resume();
    });
  };
  return {
    names: Object.keys(zip.files),
    text: async (name, cap = READ_LIMITS.sheetBytes) => {
      const dec = new TextDecoder("utf-8");
      let out = "";
      for (const c of await parts(name, cap)) out += dec.decode(c, { stream: true });
      return out + dec.decode();
    },
    bytes: async (name, cap = READ_LIMITS.sheetBytes) => {
      const got = await parts(name, cap),
        out = new Uint8Array(got.reduce((a, c) => a + c.length, 0));
      let at = 0;
      for (const c of got) {
        out.set(c, at);
        at += c.length;
      }
      return out;
    },
  };
}

export const xmlText = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&amp;/g, "&");

/** Each `<tag …>…</tag>` in order, found by plain search so a file with thousands of open tags and no closing ones can't stall it. */
export function* elements(xml: string, tag: string): Generator<{ attrs: string; body: string }> {
  const open = `<${tag}`,
    close = `</${tag}>`;
  let at = 0,
    end = -2;
  while (at < xml.length) {
    const i = xml.indexOf(open, at);
    if (i < 0) return;
    const c = xml.charCodeAt(i + open.length);
    if (!(c === 32 || c === 62 || c === 47 || c === 10 || c === 13 || c === 9)) {
      at = i + open.length;
      continue;
    }
    const gt = xml.indexOf(">", i);
    if (gt < 0) return;
    const attrs = xml.slice(i + open.length, xml[gt - 1] === "/" ? gt - 1 : gt);
    if (xml[gt - 1] === "/") {
      at = gt + 1;
      yield { attrs, body: "" };
      continue;
    }
    if (end !== -1) end = xml.indexOf(close, gt);
    if (end < 0) return;
    at = end + close.length;
    yield { attrs, body: xml.slice(gt + 1, end) };
  }
}
export const attr = (attrs: string, name: string) => {
  const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs);
  return m ? xmlText(m[1]!) : undefined;
};
