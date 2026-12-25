import type { JSZipObject } from "jszip";

/** Opening an Office file as the hostile zip it may be. The site has these two already, in lib/figures/office.ts, and its copy of zip.ts reads that instead of this file. */

/** How many parts the file says it holds, before anything is opened. */
export function zipEntryCount(b: Uint8Array): number | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65_535); i--)
    if (v.getUint32(i, true) === 0x06054b50) {
      const n = v.getUint16(i + 10, true);
      return n === 0xffff ? null : n;
    }
  return null;
}
/** One part, through a counter that stops at its cap: null when it is over. */
export function readCapped(e: JSZipObject, cap: number): Promise<Uint8Array | null> {
  const said = (e as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize;
  if (typeof said === "number" && said > cap) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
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
        resolve(null);
        return;
      }
      got.push(c);
    });
    s.on("error", () => reject(new Error("unreadable")));
    s.on("end", () => {
      if (over) return;
      const out = new Uint8Array(size);
      let at = 0;
      for (const c of got) {
        out.set(c, at);
        at += c.length;
      }
      resolve(out);
    });
    s.resume();
  });
}
