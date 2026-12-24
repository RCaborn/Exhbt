import { MAX_FOLDER_FILES } from "./limits";
import { isJunk, isJunkFolder } from "./names";
import type { Picked } from "./types";

/** Taking a folder, or files, from a person: the box, a drop, and whether this browser can pick a folder at all. */

export type PickFacts = {
  /** The input element has `webkitdirectory`. */
  hasFolderInput: boolean;
  /** (pointer: coarse) */
  touch: boolean;
  userAgent: string;
  /** navigator.maxTouchPoints */
  touchPoints: number;
};

/**
 * Older phone browsers have the folder property and then pick only files, or crash. So on a touch device it is yes only
 * for the versions known to work: Safari on iOS and iPadOS 18.4 (and the other browsers there, which are Safari inside),
 * Chrome for Android 132, Samsung Internet 29 and Firefox for Android 142.
 */
export function folderPickable({ hasFolderInput, touch, userAgent: ua, touchPoints }: PickFacts): boolean {
  if (!hasFolderInput) return false;
  // An iPad calls itself a Mac.
  const iPadAsMac = /Macintosh/.test(ua) && touchPoints > 1;
  const apple = /iPhone|iPad|iPod/.test(ua) || iPadAsMac;
  if (!touch && !apple) return true;
  const from = (re: RegExp, major: number, minor = 0) => {
    const m = re.exec(ua);
    if (!m) return false;
    const [a, b] = [Number(m[1]), Number(m[2] ?? 0)];
    return a > major || (a === major && b >= minor);
  };
  if (apple) return iPadAsMac ? from(/Version\/(\d+)(?:\.(\d+))?/, 18, 4) : from(/(?:CPU (?:iPhone )?OS) (\d+)(?:_(\d+))?/, 18, 4);
  if (/SamsungBrowser/.test(ua)) return from(/SamsungBrowser\/(\d+)/, 29);
  if (/Android/.test(ua) && /Firefox/.test(ua)) return from(/Firefox\/(\d+)/, 142);
  if (/Android/.test(ua)) return from(/Chrome\/(\d+)/, 132);
  // A laptop with a touch screen as its main pointer.
  return !/Mobile/.test(ua);
}

/** Whether this browser can pick a folder. In the browser only: on the server it says no. */
export function canPickFolder(): boolean {
  if (typeof document === "undefined") return false;
  return folderPickable({
    hasFolderInput: "webkitdirectory" in document.createElement("input"),
    touch: window.matchMedia("(pointer: coarse)").matches,
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
  });
}

export function fromInput(list: FileList | File[]): Picked[] {
  return Array.from(list, (file) => ({ file, path: file.webkitRelativePath || file.name }));
}

/** Takes the entries out before it returns its promise: they are gone after the event. */
export function fromDrop(items: DataTransferItemList): Promise<Picked[]> {
  const given = Array.from(items).flatMap((i) => (i.kind === "file" ? [{ entry: i.webkitGetAsEntry?.() ?? null, file: i.getAsFile() }] : []));
  return (async () => {
    const out: Picked[] = [];
    const count = { files: 0 };
    for (const { entry, file } of given) {
      const before = out.length;
      if (entry) await walk(entry, "", out, count);
      // Some browsers name a file dropped on its own and then won't open it that way. A folder has no such copy worth taking.
      if (file && out.length === before && !entry?.isDirectory) out.push({ file, path: file.name });
    }
    return out;
  })();
}

/** Goes through a dropped folder. It passes over the ones nobody's work is in, and stops once there are more files than we sort. */
async function walk(entry: FileSystemEntry, inside: string, out: Picked[], count: { files: number }): Promise<void> {
  const path = inside ? `${inside}/${entry.name}` : entry.name;
  if (count.files > MAX_FOLDER_FILES) return;
  // One the browser can't open is passed over, and the rest still come.
  if (entry.isFile) {
    const file = await new Promise<File>((done, no) => (entry as FileSystemFileEntry).file(done, no)).catch(() => null);
    if (!file) return;
    out.push({ file, path });
    if (!isJunk(path)) count.files++;
    return;
  }
  if (!entry.isDirectory || (inside && isJunkFolder(entry.name))) return;
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // A folder hands its entries over about 100 at a time, so it is asked until it gives none.
  for (;;) {
    const some = await new Promise<FileSystemEntry[]>((done, no) => reader.readEntries(done, no)).catch(() => []);
    if (!some.length) return;
    for (const e of some) await walk(e, path, out, count);
  }
}
