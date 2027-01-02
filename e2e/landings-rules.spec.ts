import { expect, test } from "@playwright/test";
import { NEW_PAGES } from "../lib/home-switch";
import { adsPageFor, GO_PAGES, landingIn, LANDINGS, landingSender, pickLanding, SPLIT, splitTo } from "../lib/landings";
import { cleanPath } from "../lib/page-counts";
import { marketingSitemapPages } from "../lib/seo";
import { senderIn } from "../lib/with";

/* The landing pages (decision 0070), with no page open: the list, the split and the names in an address. */

test("each has a name that fits in an address, a path of its own, and no place in the sitemap", () => {
  for (const key of ["name", "path", "called"] as const) expect(new Set(LANDINGS.map((l) => l[key])).size, key).toBe(LANDINGS.length);
  for (const l of LANDINGS) {
    expect(senderIn(`?with=go-${l.name}`), l.name).toBe(`go-${l.name}`);
    expect(landingIn(`/build?step=make&with=go-${l.name}`)).toBe(l.name);
    expect(cleanPath(l.path, false)?.path).toBe(l.path);
    expect(marketingSitemapPages(true).some((p) => p.url.endsWith(l.path)), l.path).toBe(false);
  }
  for (const l of GO_PAGES) expect(l.path).toBe(`${SPLIT}/${l.name}`);
  // What isn't a page at /go is one the site has already.
  for (const l of LANDINGS.filter((x) => !x.path.startsWith(SPLIT))) expect(Object.keys(NEW_PAGES)).toContain(l.path);
});

test("the split gives every page in it the same chance, whatever the number", () => {
  const counts = new Map<string, number>();
  for (let i = 0; i < 1_000; i++) counts.set(pickLanding(i / 1_000).name, (counts.get(pickLanding(i / 1_000).name) ?? 0) + 1);
  expect(Object.fromEntries(counts)).toEqual({ roadmap: 250, video: 250, final: 250, start: 250 });
  expect([0, 0.9999999999, 1, -1].map((n) => pickLanding(n).name)).toEqual(["roadmap", "start", "start", "roadmap"]);
  const two = LANDINGS.slice(0, 2);
  expect([0, 0.49, 0.5, 0.99].map((n) => pickLanding(n, two).name)).toEqual(["roadmap", "roadmap", "cv", "cv"]);
});

test("the split keeps the words of the address, and only the ads page has its name put in", () => {
  expect(splitTo(0, "")).toBe("/go/roadmap");
  expect(splitTo(0.3, "?utm_source=x&via=poster-leeds")).toBe("/go/video?utm_source=x&via=poster-leeds");
  expect(splitTo(0.9, "")).toBe("/start?with=go-start");
  expect(splitTo(0.9, "?utm_source=x")).toBe("/start?utm_source=x&with=go-start");
  expect(splitTo(0.9, "?with=maya")).toBe("/start?with=maya");
});

test("an affiliate who sent them stays, and anything else is the page's own name", () => {
  expect(landingSender("cv", "maya")).toBe("maya");
  for (const said of [undefined, null, "", "ma", "Maya", ["maya"], "go-video", "go-nothing", "<b>"]) expect(landingSender("cv", said), String(said)).toBe("go-cv");
});

test("a landing page that isn't here sends people to the ads page, with the words of the address and its own name or an affiliate's", () => {
  expect(adsPageFor("trial", {})).toBe("/start?with=go-trial");
  expect(adsPageFor("trial", { utm_source: "x", via: ["a b", "c"], gone: undefined })).toBe("/start?utm_source=x&via=a+b&via=c&with=go-trial");
  expect(adsPageFor("trial", { with: "maya", utm_source: "x" })).toBe("/start?utm_source=x&with=maya");
  for (const said of ["go-cv", "Maya", ["maya", "leeds"]]) expect(adsPageFor("trial", { with: said }), String(said)).toBe("/start?with=go-trial");
});

test("only a page on the list is read out of an address", () => {
  for (const no of ["", "/build", "?with=maya", "?with=go-", "?with=go-nothing", "?with=go-cv-2", "?with=cv", "?next=/build%3Fwith%3Dgo-cv"]) expect(landingIn(no), no).toBeNull();
});
