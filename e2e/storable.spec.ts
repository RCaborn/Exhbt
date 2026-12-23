import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { storable, storableFetch } from "../lib/storable";

/** The two things Postgres refuses, taken out of a request on its way there (lib/storable.ts). No browser. */

const through = (v: unknown) => JSON.parse(storable(JSON.stringify(v))) as unknown;

test("half an emoji and a null character go, and the rest stays as it was typed", () => {
  const cut = "Clinic data 📈".slice(0, -1);
  expect(JSON.stringify(cut)).toContain("\\ud83d");
  expect(through({ title: cut, lines: ["a\u0000b", { deep: `${"📈".slice(1)} next` }] })).toEqual({ title: "Clinic data ", lines: ["ab", { deep: " next" }] });
  // Somebody's own backslashes, and one with half an emoji after it.
  for (const text of ["Clinic data 📈", "👩🏽‍🔬 é 学", "\\ud83d typed by hand", "C:\\u0000\\new", "\\\\ud83d", '" \\ \n \t']) expect(through({ text })).toEqual({ text });
  expect(through({ text: `\\${"📈".slice(0, 1)}` })).toEqual({ text: "\\" });
});

test("only a body of text is read: a file goes as it is", async () => {
  const sent: unknown[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
    sent.push(init?.body);
    return new Response();
  }) as typeof fetch;
  try {
    const file = new Uint8Array([0, 0xd8, 0x3d]);
    await storableFetch("https://db.example", { method: "POST", body: file });
    await storableFetch("https://db.example", { method: "POST", body: '{"text":"a\\u0000"}' });
    await storableFetch("https://db.example");
    expect(sent).toEqual([file, '{"text":"a"}', undefined]);
  } finally {
    globalThis.fetch = real;
  }
});

test("the app's own database client sends every write that way, and a job link's change leaves alone what it doesn't name", () => {
  const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid", SUPABASE_SERVICE_ROLE_KEY: "not-a-key" };
  const out = execFileSync("node", ["--conditions=react-server", "--import", "tsx", "e2e/fixtures/store-bodies.mts"], { encoding: "utf8", env, timeout: 60_000 });
  const [profile, link] = JSON.parse(out) as Record<string, unknown>[];
  expect(profile).toEqual({ headline: "Clinic data ", about: { lines: ["ab"] } });
  expect(link).toMatchObject({ status: "off", intro: "The intro they have" });
});
