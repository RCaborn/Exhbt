import { savePhotoAction } from "@/app/(app)/portfolio/actions";
import { finishUpload } from "@/components/team/finish-upload";

/** Longest side of the stored photo, as the portfolio's own photo field has it. */
const SIDE = 512;
const CANT_OPEN = "We couldn’t open that picture. Try a JPG or a PNG.";
const CANT_SAVE = "We couldn’t save that photo just now. Try again in a moment.";

/** A centred square, no larger than it needs to be, so little is sent. White under a clear picture, which would turn black as a JPEG. */
async function square(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const c = document.createElement("canvas");
  c.width = c.height = Math.min(side, SIDE);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.width);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, c.width, c.width);
  bitmap.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.86));
}

/** Puts a photo on their page. The picture's address in this browser, or the words for what went wrong. */
export async function addPhoto(file: File): Promise<{ url: string } | { error: string }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) return { error: "Use a JPEG, PNG or WebP picture." };
  let blob: Blob;
  try {
    blob = await square(file);
  } catch {
    return { error: CANT_OPEN };
  }
  let id: string | undefined;
  try {
    const res = await fetch("/api/files/upload-url", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "photo.jpg", mime: "image/jpeg", bytes: blob.size, kind: "photo" }) });
    const said = (await res.json().catch(() => ({}))) as { fileId?: string; uploadUrl?: string; headers?: Record<string, string>; error?: string };
    if (!res.ok || !said.fileId || !said.uploadUrl) return { error: said.error ?? CANT_SAVE };
    id = said.fileId;
    const put = await fetch(said.uploadUrl, { method: "PUT", headers: said.headers, body: blob });
    if (!put.ok) throw new Error("not stored");
    void finishUpload(id, "photo.jpg");
    const saved = await savePhotoAction(id);
    if (saved?.error) throw new Error(saved.error);
    return { url: URL.createObjectURL(blob) };
  } catch {
    if (id) void fetch(`/api/files/${id}`, { method: "DELETE" }).catch(() => undefined);
    return { error: CANT_SAVE };
  }
}
