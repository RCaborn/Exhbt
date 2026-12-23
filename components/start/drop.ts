/** Files taken from a dropped folder, however deep. A folder with more is read no further. */
export const MAX_ENTRIES = 300;

const fileOf = (e: FileSystemFileEntry) => new Promise<File | null>((r) => e.file(r, () => r(null)));
const some = (reader: FileSystemDirectoryReader) => new Promise<FileSystemEntry[]>((r) => reader.readEntries(r, () => r([])));

/** Every file in what was dropped, folders and all. A file keeps the way to it, so hidden folders can be told apart. */
export async function walkEntries(entries: FileSystemEntry[], max: number): Promise<File[]> {
  const out: File[] = [];
  const left = [...entries];
  while (left.length && out.length < max) {
    const e = left.shift()!;
    if (e.isFile) {
      const f = await fileOf(e as FileSystemFileEntry);
      if (!f) continue;
      try {
        // As a folder chosen by its button gives it (worthReading, lib/start/files.ts).
        if (!f.webkitRelativePath) Object.defineProperty(f, "webkitRelativePath", { value: e.fullPath.replace(/^\//, "") });
      } catch {
        // A browser that won't have it set: the name still says what kind it is.
      }
      out.push(f);
      continue;
    }
    const reader = (e as FileSystemDirectoryEntry).createReader();
    // Chrome gives a hundred at a time.
    for (let more = await some(reader); more.length && left.length < 5_000; more = await some(reader)) left.push(...more);
  }
  return out;
}
