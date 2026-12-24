import { expect, test } from "@playwright/test";
import { askForPick, type Candidate } from "../app/(app)/exhbts/new/figure";

// Asking which page of a file holds its figure (decision 0025), when Safari's engine sends a page picture with nothing in
// it: the route turns that away for its size (413) and counts nothing, so it is asked once more. No page is opened.

const PAGE: Candidate = { label: "report.pdf, page 2", image: new Blob([new Uint8Array(900)], { type: "image/jpeg" }), from: "report.pdf", page: 2, cut: async () => ({ file: new File([], "x") }) };
const PICK = { image: 1, kind: "graph", box: { x: 0, y: 0, w: 1, h: 1 }, alt: "", caption: "" };

/** Asks with a stand-in for the server that gives these answers in turn, and says what each request held. */
async function asked(...answers: number[]) {
  const was = globalThis.fetch, sent: { labels: number; bytes: number }[] = [];
  globalThis.fetch = (async (_: unknown, init: RequestInit) => {
    const form = init.body as FormData, status = answers[Math.min(sent.length, answers.length - 1)]!;
    sent.push({ labels: form.getAll("label").length, bytes: form.getAll("image").reduce((n, f) => n + (f as File).size, 0) });
    return new Response(JSON.stringify(status === 200 ? { pick: PICK } : { error: "no" }), { status });
  }) as typeof fetch;
  try {
    return { got: await askForPick([PAGE]), sent };
  } finally {
    globalThis.fetch = was;
  }
}

test("a page picture refused for its size is sent once more, whole, and the pick is used", async () => {
  const { got, sent } = await asked(413, 200);
  expect(got).toMatchObject({ status: "picked", http: 200 });
  expect(sent).toEqual([{ labels: 1, bytes: 900 }, { labels: 1, bytes: 900 }]);
});

test("refused twice, it says it couldn't look; any other answer is asked for once only", async () => {
  const twice = await asked(413);
  expect([twice.got.status, twice.sent.length]).toEqual(["failed", 2]);
  for (const status of [200, 401, 429, 502]) expect((await asked(status)).sent, String(status)).toHaveLength(1);
});
