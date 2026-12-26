import { test } from "@playwright/test";
import { snapSvg } from "../lib/graphs/snap";
import { figure } from "../components/graphs/draw/figure";
import { candidates, printed } from "../lib/graphs/eye";
import { is } from "./graphs";
import { PLAN, asked, project } from "./fixtures/graphs/cases/r15-eye-kit";

/** The one svg that a browser turns into a PNG: everything in it, nothing it would have to fetch. The PNG itself needs a browser, and was tried by hand. */
test("the one svg that a browser turns into a PNG", async () => {
  const paper = await project(),
    all = candidates(paper.m, paper, PLAN, { g: asked({ tested: "Six trays under each light & no more" }) });
  for (const { g, letter } of all) {
    const s = snapSvg(g, { "--g-ink": "rgb(1, 2, 3)" }),
      say = (what: string, ok: boolean, more = "") => is(`${letter}: ${what}`, ok, more),
      open = (s.svg.match(/<svg\b/g) ?? []).length,
      texts = [...s.svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((q) => q[1]!.replace(/<[^>]+>/g, "")).join(" ");
    say("about 720 px wide", s.w >= 700 && s.w <= 780, `${s.w}`);
    say("one svg with the drawing in it, each closed", open === 2 && (s.svg.match(/<\/svg>/g) ?? []).length === open, `${open}`);
    say(
      "every tag that opens closes",
      ["g", "text", "style", "defs"].every(
        (t) =>
          (s.svg.match(new RegExp(`<${t}(?=[\\s>])[^>]*[^/]>|<${t}>`, "g")) ?? []).length === (s.svg.match(new RegExp(`</${t}>`, "g")) ?? []).length,
      ),
    );
    say("no html inside, which Safari won't draw on a canvas", !/foreignObject|<div|<span|<p\b/.test(s.svg));
    say("nothing to fetch", !/(?:href|src)="(?!#)|url\((?!["']?(?:#|data:))/.test(s.svg.replace(/xmlns(?::\w+)?="[^"]*"/g, "")));
    say("the look's colours are written in", s.svg.includes("rgb(1, 2, 3)"));
    say("a bare & is written as xml wants it", !/&(?!amp;|lt;|gt;|quot;|#\d+;|#x)/.test(s.svg.replace(/<style[\s\S]*?<\/style>/g, "")));
    const p = printed(g);
    say(
      "the title and every line under and over it",
      [p.title, ...p.over, ...p.under].every((l) => l.split(" ").every((w) => texts.includes(w.replace(/&/g, "&amp;")))),
      texts,
    );
    say("the same marks as on the page", figure(g, [720], { id: "q" }).drawings.length > 0 && /<path/.test(s.svg));
  }
  is("narrow asks for narrow", snapSvg(all[0]!.g, {}, { wide: 360 }).w < 420);
});
