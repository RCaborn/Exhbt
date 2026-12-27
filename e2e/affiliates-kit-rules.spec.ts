import { existsSync, readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { DAYS_HELD, LEAST_PENCE, NAME_MAX } from "../lib/affiliates";
import { AFFILIATE_PENCE, AFFILIATE_REWARD, ENTITLEMENTS, priceEach, PRICES } from "../lib/entitlements";
import { LIMITS } from "../lib/exhbt/blocks";
import { usernameClaimProblem } from "../lib/hosts";
import { coursesFor } from "../lib/kit/courses";
import { pdfOf } from "../lib/kit/pdf";
import { across, aFew, carries, fileName, FILMS, fullAt, fullWidth, HUNG, inSet, isPaper, letterSize, LINE, PICTURES_SAY, pieceOf, PIECES, placeOf, shapesOf, smallAt, swipes, written } from "../lib/kit/pieces";
import { hang, largeOf, widestFor } from "../lib/kit/wall";
import { kitWords, picturesIn } from "../lib/kit/words";
import { CHANGE_OF_MIND_DAYS } from "../lib/legal";

// The affiliate kit (decision 0063): what the pictures and the words have to be. It opens no page.

const words = kitWords(carries("maya"));
/** Everything somebody posts, sends or says as it stands. */
const POSTED = [...words.captions.map((c) => [c.id, c.words]), ...words.scripts.map((s) => [`${s.id}, to post with it`, s.caption]), ["the minute", words.talk.minute], ["ten seconds", words.talk.ten]] as [string, string][];
/** And everything else the page says. */
const said = (part: unknown): string[] => (typeof part === "string" ? [part] : part && typeof part === "object" ? Object.values(part).flatMap(said) : []);
const file = (at: string) => `public${at}`;
/** A webp's own width and height, from the start of the file. */
function sizeOf(at: string): [number, number] {
  const b = readFileSync(file(at)), kind = b.toString("latin1", 12, 16);
  if (kind === "VP8L") {
    const n = b.readUInt32LE(21);
    return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1];
  }
  return kind === "VP8X" ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

test("every picture has a name, words for somebody who can't see it, and its files at the size it says", () => {
  expect(PIECES.length).toBeGreaterThan(0);
  expect(new Set(PIECES.map((p) => p.id)).size, "each id once").toBe(PIECES.length);
  expect(HUNG, "each hangs in a part of the page").toHaveLength(PIECES.length);
  for (const p of PIECES) {
    expect(p.id).toMatch(/^[a-z0-9-]+$/);
    expect(p.name.trim(), p.id).not.toBe("");
    expect(p.alt.length, `${p.id}'s alt`).toBeGreaterThan(30);
    // The words printed on it are read off the drawing (scripts/kit/draw.ts), so they are text and not the script's own marks.
    for (const text of [p.did ?? "", p.says ?? ""]) expect(text, p.id).not.toMatch(/[<>&]/);
    if (p.set !== "swipe" && p.set !== "sticker") expect(p.did, `${p.id}'s headline`).toBeTruthy();
    expect(shapesOf(p).length, p.id).toBeGreaterThan(0);
    for (const [shape, { w, h }] of Object.entries(p.shapes)) {
      const [fw, fh] = sizeOf(fullAt(p.id, shape));
      expect(Math.abs(fw / fh - w / h), `${p.id}-${shape} keeps its shape`).toBeLessThan(0.004);
      expect(fw * fh, "a phone's canvas holds no more").toBeLessThan(16_000_000);
      expect(fw, `${p.id}-${shape} is as wide as a browser is told`).toBe(fullWidth(p, shape));
      if (shape !== "story") expect(sizeOf(smallAt(p.id, shape))[0], `${p.id}-${shape}, small`).toBe(540);
    }
  }
  // And no file is left that nothing shows.
  const shown = new Set(PIECES.flatMap((p) => Object.keys(p.shapes).map((s) => `${p.id}-${s}.webp`)));
  for (const at of ["public/kit", "public/kit/small"]) expect(readdirSync(at).filter((f) => f.endsWith(".webp") && !shown.has(f)), at).toEqual([]);
});

test("an address fits the room each picture has for it, from the shortest name to the longest, and stays on the picture", () => {
  for (const name of [null, "abc", "maya", "leeds-physics-society", "w".repeat(NAME_MAX)]) {
    const { address } = carries(name);
    for (const p of PIECES) for (const [shape, { w, h, slots }] of Object.entries(p.shapes)) for (const s of slots) {
      const what = `${address} on ${p.id}-${shape}`;
      expect(s.x >= 0 && s.y >= 0 && s.x + s.w <= w + 1 && s.y + s.h <= h + 1, what).toBe(true);
      if (s.is === "qr") continue;
      const { lines, size } = written(s, address);
      expect(lines.join(""), what).toBe(address);
      expect(size, what).toBeGreaterThan(0);
      expect(size, what).toBeLessThanOrEqual(s.size ?? 42);
      for (const line of lines) expect(size * line.length * 0.535, what).toBeLessThanOrEqual((s.room ?? 830) + 0.01);
    }
  }
});

test("on a strip of the notice a long address goes over two lines, in letters of a size somebody can read", () => {
  const strip = pieceOf("tearoff")!.shapes.a4!, { w, slots } = strip, slot = slots.find((s) => s.two)!;
  expect(slots.filter((s) => s.two)).toHaveLength(10);
  expect(written(slot, carries("maya").address).lines).toEqual(["exhbt.co.uk/with/maya"]);
  const long = written(slot, carries("w".repeat(NAME_MAX)).address);
  expect(long.lines).toEqual(["exhbt.co.uk/with/", "w".repeat(NAME_MAX)]);
  expect(written(slot, carries("university-of-leeds-geography").address).lines).toEqual(["exhbt.co.uk/with/", "university-of-leeds-geography"]);
  // Seven points, on a sheet 210 mm wide, for any name of ordinary letters.
  const points = (size: number) => ((size / w) * 210 * 72) / 25.4;
  for (const name of ["maya", "leeds-physics-society", "university-of-leeds-geography"]) expect(points(written(slot, carries(name).address).size), name).toBeGreaterThan(7);
  // Both lines stand in the strip, which is a tenth of the sheet, beside what it costs.
  expect(long.size * LINE * 2).toBeLessThan(36);
  expect(across("exhbt.co.uk/with/") * slot.two!).toBeLessThan(slot.room!);
});

test("a name of wide letters is written smaller than one of thin ones as long", () => {
  const strip = { room: 288, size: 25 };
  expect(letterSize(strip, carries("wmwmwmwmwmwmwmwm").address)).toBeLessThan(letterSize(strip, carries("ililililililitil").address));
  expect(letterSize({ room: 830, size: 42 }, carries("maya").address)).toBe(42);
});

test("the advice beside a picture is for where it goes", () => {
  const places = words.places.map((p) => p.where);
  for (const p of PIECES) for (const { id } of shapesOf(p)) if (placeOf(p, id)) expect(places, `${p.id}-${id}`).toContain(placeOf(p, id));
  const of = (id: string) => placeOf(pieceOf(id)!, shapesOf(pieceOf(id)!)[0]!.id);
  expect(["tearoff", "poster", "flyers", "standup", "header"].map(of), "flyers are handed out").toEqual(["A noticeboard", "A noticeboard", "A stall", "A stall", null]);
});

test("a picture is posted with an address on it, unless it is one of a swipe post that says so on its last", () => {
  for (const p of PIECES.filter((p) => p.set !== "swipe")) for (const [shape, { slots }] of Object.entries(p.shapes)) expect(slots.length, `${p.id}-${shape}`).toBeGreaterThan(0);
  for (const { of, slides } of swipes()) {
    expect(slides.map((s) => s.slide), of).toEqual(slides.map((_, i) => i + 1));
    expect(slides.at(-1)!.shapes.post!.slots.length, of).toBeGreaterThan(0);
  }
});

test("the prices and the plan's figures drawn into the pictures are today's", () => {
  const again = "A figure has changed, and the kit's pictures have the old one drawn into them. They must be made again: docs/decisions/0063-affiliate-kit.md says how.";
  expect(PICTURES_SAY, again).toEqual({ premium: priceEach("premium"), max: priceEach("max"), projects: ENTITLEMENTS.premium.exhbts, words: LIMITS.totalWords, days: CHANGE_OF_MIND_DAYS });
});

test("the made-up people's addresses in the pictures and films can never be somebody's", () => {
  for (const name of ["ella-marsh", "joshpenrose", "your-name"]) expect(usernameClaimProblem(name), name).not.toBeNull();
});

test("the address for the end of a film is one piece, see-through round its bar, with room for the longest name", () => {
  expect(inSet("sticker")).toHaveLength(1);
  const sticker = inSet("sticker")[0]!;
  expect(shapesOf(sticker)).toHaveLength(1);
  const { id } = shapesOf(sticker)[0]!, { w, h, slots } = sticker.shapes[id]!;
  expect(slots.map((s) => s.is)).toEqual(["link"]);
  expect(w / h, "wide and low, as the room a film leaves").toBeGreaterThan(5);
  // VP8X with its alpha bit set, or a lossless picture that says it uses alpha.
  const b = readFileSync(file(fullAt(sticker.id, id))), kind = b.toString("latin1", 12, 16);
  expect(kind === "VP8X" ? !!(b[20]! & 0x10) : kind === "VP8L" && !!((b.readUInt32LE(21) >>> 28) & 1), `${kind} is see-through`).toBe(true);
  expect(fileName(sticker, id)).toBe(`exhbt-${sticker.id}.png`);
  expect(placeOf(sticker, id)).toBe("TikTok or Reels");
});

test("what somebody saves is named for what it is", () => {
  const names = PIECES.flatMap((p) => shapesOf(p).map((s) => fileName(p, s.id)));
  expect(new Set(names).size, "no two alike").toBe(names.length);
  for (const n of names) expect(n).toMatch(/^exhbt-[a-z0-9-]+\.(png|pdf)$/);
  const one = inSet("course")[0]!;
  expect(fileName(one, "post")).toBe(`exhbt-${one.id}-post.png`);
  expect(fileName(one, "a4")).toBe(`exhbt-${one.id}-poster.pdf`);
});

// The smallest JPEG there is will do: a grey dot.
const DOT = Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z", "base64");
/** The sizes of a PDF's pages in points, read by a reader of its own, once every part of the file stands where its table says. */
async function pagesOf(pdf: Uint8Array): Promise<number[][]> {
  const text = Buffer.from(pdf).toString("latin1");
  const starts = [...text.matchAll(/(\d{10}) 00000 n /g)].map((m) => Number(m[1]));
  starts.forEach((at, i) => expect(text.slice(at, at + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
  expect(text.slice(Number(/startxref\n(\d+)/.exec(text)![1])).startsWith(`xref\n0 ${starts.length + 1}\n`)).toBe(true);
  const { getDocumentProxy } = await import("unpdf");
  const doc = await getDocumentProxy(new Uint8Array(pdf));
  expect(starts, "the file, its pages, and three things for each").toHaveLength(2 + 3 * doc.numPages);
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, i) => {
      const { width, height } = (await doc.getPage(i + 1)).getViewport({ scale: 1 });
      return [width, height].map((n) => Math.round(n * 100) / 100);
    }),
  );
}

test("a sheet is one page of A4 with the picture over all of it, upright or sideways", async () => {
  for (const [w, h, page] of [[1650, 2333, [595.28, 841.89]], [2333, 1650, [841.89, 595.28]]] as const) {
    const pdf = pdfOf([{ jpeg: DOT, w, h }], true);
    expect(Buffer.from(pdf).includes(DOT)).toBe(true);
    expect(await pagesOf(pdf)).toEqual([page]);
  }
});

test("a swipe post for LinkedIn is one file with a page for each picture, each in the picture's own shape", async () => {
  for (const { of, slides } of swipes()) {
    const { w, h } = slides[0]!.shapes.post!;
    expect(await pagesOf(pdfOf(slides.map(() => ({ jpeg: DOT, w, h })), false)), of).toEqual(slides.map(() => [w / 2, h / 2]));
  }
  // Past ten parts the numbers in the file grow a digit.
  expect(await pagesOf(pdfOf(Array.from({ length: 12 }, (_, i) => ({ jpeg: DOT, w: 200 + i, h: 100 })), false))).toEqual(Array.from({ length: 12 }, (_, i) => [100 + i / 2, 50]));
});

test("the walls end in a full row at every width, whatever the number of pictures, with some of them large", () => {
  for (let count = 8; count <= 60; count++) for (const n of [2, 4, widestFor(count)]) {
    const large = largeOf(count, n);
    expect(hang(count, large, n), `${count} pictures, ${n} across`).not.toBeNull();
    expect(large.size, `${count} pictures, ${n} across`).toBeLessThanOrEqual(count / 2);
    if (count >= 12) expect(large.size, `${count} pictures, ${n} across`).toBeGreaterThan(0);
  }
  expect(aFew(4)).toHaveLength(Math.min(4, PIECES.length));
  expect(new Set(aFew(4)).size).toBe(Math.min(4, PIECES.length));
});

test("a course is found by its own name, by what its students call it, and by half a word", () => {
  const all = inSet("course"), has = (id: string) => all.some((c) => c.id === id);
  expect(coursesFor("", all)).toEqual(all);
  expect(coursesFor("  ", all)).toEqual(all);
  for (const c of all) expect(coursesFor(c.name, all)[0]!.id, c.name).toBe(c.id);
  for (const [typed, id] of [["geog", "geography"], ["BSc Geography", "geography"], ["statistics", "maths"], ["geology", "geography"], ["Veterinary medicine", "nursing"], ["CS", "computer-science"], ["Performing arts", "film"], ["civil", "engineering"], ["zoology", "biology"], ["Mechanical Engineering", "engineering"]] as const)
    if (has(id)) expect(coursesFor(typed, all).map((c) => c.id), typed).toContain(id);
  // "Science" and "studies" stand in many names and pick out none; a course that answers both words comes before one that answers one.
  for (const [typed, id] of [["computer science", "computer-science"], ["Comp sci", "computer-science"], ["sport science", "sport"], ["vet med", "nursing"], ["film studies", "film"], ["political science", "politics"]] as const)
    expect(coursesFor(typed, all).map((c) => c.id), typed).toEqual([id]);
  expect(coursesFor("basket weaving underwater", all)).toEqual([]);
  // What people call themselves. Two words that only begin alike are two courses.
  for (const [typed, id] of [["nurse", "nursing"], ["Occupational therapy", "nursing"], ["ODP", "nursing"], ["lawyer", "law"], ["historian", "history"], ["economist", "economics"], ["mathematician", "maths"], ["programmer", "computer-science"], ["teacher", "education"], ["physiotherapist", "nursing"], ["archaeologist", "archaeology"], ["geologist", "geography"], ["sociologist", "psychology"], ["journalist", "film"], ["electronics", "engineering"], ["photographer", "film"], ["translator", "linguistics"]] as const)
    if (has(id)) expect(coursesFor(typed, all).map((c) => c.id), typed).toContain(id);
  for (const [typed, id] of [["international relations", "politics"], ["chemist", "chemistry"], ["historian", "history"]] as const) expect(coursesFor(typed, all).map((c) => c.id), typed).toEqual([id]);
  expect(coursesFor("physicist", all)[0]!.id, "before a course with physical in it").toBe("physics");
});

test.describe("The words", () => {
  test("nothing is left to fill in but what is theirs, and each picture they name is there", () => {
    for (const text of said(words)) {
      expect(text).not.toMatch(/[{}]|undefined/);
      expect(text.trim()).toBe(text);
    }
    const known = new Set([...PIECES.flatMap((p) => [p.id, p.of ?? p.id]), ...FILMS.map((f) => f.id)]);
    const named = new Set(words.captions.flatMap((c) => c.with));
    expect([...named].filter((id) => known.has(id)).length, "captions go with pictures that are there").toBeGreaterThan(0);
    expect(new Set(words.captions.map((c) => c.id)).size).toBe(words.captions.length);
    expect(words.months.map((m) => m.month).sort()).toEqual([..."January February March April May June July August September October November December".split(" ")].sort());
    for (const p of words.months.flatMap((m) => picturesIn(m.post))) expect(pieceOf(p.id)).toBe(p);
  });

  test("what they are told of the money is what the terms say", () => {
    const all = said(words).join("\n");
    expect(all).toContain(`${DAYS_HELD} days`);
    expect(all).toContain(`£${LEAST_PENCE / 100}`);
    expect(LEAST_PENCE % AFFILIATE_PENCE, "a whole number of sales").toBe(0);
  });

  test("a note says who a text is for, and is no part of what is copied", () => {
    const noted = words.captions.filter((c) => c.note);
    expect(noted.length).toBeGreaterThan(0);
    for (const c of noted) {
      expect(c.words, c.id).not.toContain(c.note!);
      expect(c.note!, c.id).toMatch(/\.$/);
      expect(c.note!.length, c.id).toBeLessThan(160);
    }
  });

  test("whatever is posted says it's an ad first, says once what they get, and never says free without the price", () => {
    for (const [what, text] of POSTED) {
      if (what === "the minute" || what === "ten seconds") expect(text, what).toMatch(/^This is an ad\b/);
      else expect(text, what).toMatch(/^\[?Ad\b/);
      expect(text.split(AFFILIATE_REWARD).length - 1, `${what} says ${AFFILIATE_REWARD} once`).toBe(1);
      if (/\bfree\b/i.test(text)) expect(text, what).toContain(PRICES.premium!);
      // "…until you cancel, and I get £5 if you do" says it of the wrong thing.
      expect(text, what).not.toMatch(/cancel[^.?]*\bif you do\b/i);
    }
  });

  test("no price stands without the word that it renews, and no two texts say the same about the money", () => {
    const renews = /\b(until|till) (you|I|you’ve) (cancel)|\brenews?\b/i, about = new Map<string, string>();
    for (const [what, text] of POSTED) {
      if (text.includes(PRICES.premium!)) expect(text, what).toMatch(renews);
      for (const sentence of text.split(/(?<=[.?])\s+|\n+/).filter((s) => s.includes(AFFILIATE_REWARD))) {
        expect(about.get(sentence), `${what} says it as another does: ${sentence}`).toBeUndefined();
        about.set(sentence, what);
      }
    }
    for (const p of PIECES) if (p.says?.includes(PRICES.premium!)) expect(p.says, p.id).toMatch(renews);
    // Nor in an answer, for either plan.
    for (const r of words.replies) for (const text of [r.you, r.short ?? ""]) if ([PRICES.premium!, PRICES.max!].some((p) => text.includes(p))) expect(text, r.they).toMatch(renews);
  });

  test("an answer that a TikTok comment would cut off has a short one, and neither says free of what is paid for", () => {
    const COMMENT = 150;
    for (const r of words.replies) {
      expect((r.short ?? r.you).length, `${r.they} ${r.short}`).toBeLessThanOrEqual(COMMENT);
      if (r.short) expect(r.you.length, `${r.they} needs none`).toBeGreaterThan(COMMENT);
    }
    // The roadmap is free for a job or so a month, and whoever says it's free says that.
    const month = /\bjobs? a month\b/;
    for (const [what, text] of [...POSTED, ...words.replies.map((r) => [r.they, r.you] as const)]) if (/(that’s|that bit’s|all of that is|missing,) free\b/i.test(text)) expect(text, what).toMatch(month);
  });

  test("an address somebody can press is a whole link, and one they have to type isn't", () => {
    const { link, address, advert } = carries("maya");
    for (const c of words.captions) {
      const typed = /Instagram|TikTok|stor/i.test(c.where);
      if (typed) expect(c.words, c.id).not.toContain("https://");
      else if (c.words.includes(address)) expect(c.words, c.id).toMatch(/https:\/\/exhbt\.co\.uk\/with\/maya/);
    }
    // The advert's own link ends where an advert is pasted.
    expect(advert).toBe(`${link}/advert`);
    expect(words.captions.some((c) => c.words.includes(advert))).toBe(true);
  });

  test("none of it promises a job, or sounds like an advert", () => {
    const banned = /\b(guarantee|dream job|game.?changer|unlock|elevate|supercharge|seamless|effortless|stand out from the crowd|cutting.edge|empower|revolution|leverage|delve|get hired|land (a|the|your) job|10x|boost your)\b/i;
    for (const text of [...said(words), ...PIECES.flatMap((p) => [p.name, p.alt, p.did ?? "", p.says ?? ""]), ...FILMS.flatMap((f) => [f.name, f.alt])]) {
      expect(text).not.toMatch(banned);
      expect(text, "no long dash").not.toMatch(/[—–]/);
      expect(text, "no shouting").not.toMatch(/!/);
      expect(text, "no emoji").not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});

test("each film shown is there with its cover", () => {
  for (const f of FILMS) for (const end of ["mp4", "jpg"]) expect(existsSync(`public/kit/film/${f.id}.${end}`), `${f.id}.${end}`).toBe(true);
  for (const f of FILMS) expect(f.alt.length, f.id).toBeGreaterThan(40);
});

test("paper is what is printed, and nothing else", () => {
  expect(["post", "story", "a4", "a4-wide", "wide"].filter(isPaper)).toEqual(["a4", "a4-wide"]);
});

test("no name of the kit's is also one of the affiliates' other pages, whose sheet is loaded with it", () => {
  const names = (sheet: string) => new Set([...readFileSync(`components/affiliates/${sheet}.css`, "utf8").matchAll(/\.(aff-[a-z0-9-]+)/g)].map((m) => m[1]!));
  const theirs = names("affiliates");
  // Two are meant: the buttons in a sheet, and the few pictures on the page for strangers.
  expect([...names("kit/kit")].filter((n) => theirs.has(n)).sort()).toEqual(["aff-do", "aff-part"]);
});
