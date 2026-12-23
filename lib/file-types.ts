import type { StoredFile } from "./store";

/** What may be stored, for the server that stores it (lib/uploads.ts) and for a page that says so before anything is sent. */

export type UploadKind = StoredFile["kind"];

/** The file types we store, by extension. Anything that could run in a browser (HTML, SVG) is refused. */
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  odt: "application/vnd.oasis.opendocument.text",
  rtf: "application/rtf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};
/** Extra types allowed as "the work" on an exhbt (kind evidence), not as project material or pictures. */
const EVIDENCE_ONLY_TYPES: Record<string, string> = {
  zip: "application/zip",
};
export const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/** The stored content type for a file, from its name (the browser's type is only a hint). Null if we don't store it. */
export function storedType(name: string, mime: string, kind?: UploadKind): string | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  const byExt = TYPES[ext] ?? (kind === "evidence" ? EVIDENCE_ONLY_TYPES[ext] : undefined);
  if (byExt) return byExt;
  return Object.values(TYPES).includes(mime) ? mime : null;
}

/** The longest name a file is stored by (app/api/files/upload-url/route.ts). */
export const FILE_NAME_MAX = 200;
