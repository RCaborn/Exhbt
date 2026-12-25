/** The body, or null for one longer than our two beacons ever send (/api/pv and /api/opened). No more of it is read than shows that. */
export async function shortBody(req: Request): Promise<string | null> {
  const from = req.body?.getReader();
  const read = new TextDecoder();
  let text = "";
  for (;;) {
    const next = await from?.read();
    if (!next || next.done) return text;
    text += read.decode(next.value, { stream: true });
    if (text.length > 1_000) {
      void from!.cancel().catch(() => {});
      return null;
    }
  }
}
