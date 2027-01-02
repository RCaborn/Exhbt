/** A sheet of A4 in points, upright. */
export const A4 = { w: 595.28, h: 841.89 } as const;

export type Drawn = { jpeg: Uint8Array; w: number; h: number };

/**
 * A page for each JPEG, with the picture over all of it and nothing else, so no package comes with it. For paper each is a sheet
 * of A4, upright or sideways as its picture is. For a screen it has the picture's own shape.
 */
export function pdfOf(pictures: Drawn[], paper: boolean): Uint8Array<ArrayBuffer> {
  const letters = (s: string) => new TextEncoder().encode(s);
  const parts: Uint8Array[] = [];
  const starts: number[] = [];
  let at = 0;
  const put = (part: Uint8Array) => {
    parts.push(part);
    at += part.length;
  };
  const object = (body: string, stream?: Uint8Array) => {
    starts.push(at);
    put(letters(`${starts.length} 0 obj\n${body}\n`));
    if (stream) for (const part of [letters("stream\n"), stream, letters("\nendstream\n")]) put(part);
    put(letters("endobj\n"));
  };
  put(letters("%PDF-1.4\n"));
  // Four letters past ASCII tell whatever carries the file that it isn't text.
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  object("<< /Type /Catalog /Pages 2 0 R >>");
  object(`<< /Type /Pages /Kids [${pictures.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] /Count ${pictures.length} >>`);
  for (const { jpeg, ...picture } of pictures) {
    const [w, h] = !paper ? [picture.w / 2, picture.h / 2] : picture.w > picture.h ? [A4.h, A4.w] : [A4.w, A4.h];
    const draw = `q ${w} 0 0 ${h} 0 0 cm /P Do Q`, page = starts.length + 1;
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${page + 2} 0 R >> >> /Contents ${page + 1} 0 R >>`);
    object(`<< /Length ${draw.length} >>`, letters(draw));
    object(`<< /Type /XObject /Subtype /Image /Width ${picture.w} /Height ${picture.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  }
  const table = at;
  put(letters(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${starts.length + 1} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`));
  const all = new Uint8Array(at);
  let from = 0;
  for (const part of parts) {
    all.set(part, from);
    from += part.length;
  }
  return all;
}
