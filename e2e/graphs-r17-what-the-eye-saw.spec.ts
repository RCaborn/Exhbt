import { test } from "@playwright/test";
import { layout } from "../components/graphs/draw";
import { figure } from "../components/graphs/draw/figure";
import { ask, withFile, wrote } from "./fixtures/graphs/cases/r15-asked-kit";
import { is } from "./graphs";

test("r17-what-the-eye-saw", async () => {
  /** What a reader of the finished pictures found: a number made large that isn't the finding's, codes for names, a name between two dots, and people who gave no answer in a share. */
  type Words = { text: string; size: number; x: number; y: number; big: boolean };
  const texts = (g: NonNullable<ReturnType<typeof ask>["g"]>, w: number): Words[] =>
      [
        ...figure(g, [w], { id: "q" }).html.matchAll(
          /<text class="([^"]*)" x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g,
        ),
      ].map((m) => ({
        text: m[5]!
          .replace(/<[^>]+>/g, " ")
          .replace(/[\s\u00a0]+/g, " ")
          .trim(),
        size: Number(m[4]),
        x: Number(m[2]),
        y: Number(m[3]),
        big: / gx-f\b/.test(m[1]!),
      })),
    one = (l: Words[], q: string) => l.find((t) => t.text === q);

  // A line that peaks half way: the title is about the peak, so the peak's number is the large one.
  const air = [["minute", "ppm"], ...[420, 900, 1500, 2066, 1400, 800, 430].map((v, i) => [i * 10, v])],
    room = await withFile("air.csv", air, "# Air\n\nCarbon dioxide reached 2,066 ppm half an hour in."),
    line = (title: string, strong: string[] = []) =>
      ask(room, {
        kind: "lines",
        title,
        measure: "Carbon dioxide, ppm",
        acrossName: "Minute",
        strong,
        file: { table: "air.csv", x: "minute", y: "ppm", how: "each" },
      });
  const peak = line("Carbon dioxide reached 2,066 ppm");
  for (const w of [720, 340]) {
    const l = texts(peak.g!, w);
    is(`the number in the title is the large one at ${w}`, one(l, "2,066 ppm")?.big === true, l.map((t) => t.text).join(" | "));
    is(`and the last reading is plain at ${w}`, one(l, "430 ppm")?.big === false);
  }
  const last = texts(line("Carbon dioxide ended at 430 ppm").g!, 720);
  is("a title about the end has its number large there", one(last, "430 ppm")?.big === true, last.map((t) => t.text).join(" | "));

  // Nought and one under a heading that names a thing.
  const club = [["Society", "Voted"], ...Array.from({ length: 40 }, (_, i) => [i % 2, i % 2 ? (i % 4 === 1 ? 1 : 0) : i % 10 ? 0 : 1])],
    votes = await withFile("votes.csv", club as (string | number)[][], "# Votes\n\nStudents in a society voted more often.");
  const shares = (strong: string[]) =>
    ask(votes, {
      kind: "shares",
      title: "Students in a society voted more often",
      measure: "Share who voted, %",
      strong,
      file: { table: "votes.csv", x: "Society", y: "Voted", how: "share", values: ["1"] },
    });
  const named = shares(["1"]);
  is(
    "nought and one are said in words",
    /No society/.test(named.words) && !/Society [01]\b/.test(named.words),
    named.cant || named.words.slice(0, 200),
  );
  is("a plan that says 1 still means the society", one(texts(named.g!, 720), "50%")?.big === true, named.words.slice(0, 200));
  is("and one that says it by name too", shares(["Society"]).words === named.words);

  // Two dots a hair apart: each name stands nearer to its own.
  const sites = [
      ["Site 1", "4", "5.0"],
      ["Site 2", "7", "6.1"],
      ["Site 3", "12", "8.4"],
      ["Site 4", "5", "3.1"],
      ["Site 5", "15", "11.6"],
      ["Site 6", "6", "3.0"],
      ["Site 7", "3", "4.1"],
      ["Site 8", "14", "10.8"],
      ["Site 9", "8", "5.7"],
      ["Site 10", "10", "8.3"],
    ],
    walk = await wrote(
      `# Path\n\n| Site | Slope (degrees) | Incision (cm) |\n|---|---|---|\n${sites.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n\nThe path was deeper where the ground was steeper.`,
    ),
    cloud = ask(walk, {
      kind: "cloud",
      title: "The path is deeper where the ground is steeper",
      measure: "Incision against slope",
      across: ["Slope (degrees)", "Incision (cm)"],
      oneIs: "site",
      rows: sites.map((r) => [r[0]!, r[1]!, r[2]!]) as [string, ...string[]][],
    });
  for (const w of [720, 340]) {
    const d = layout(cloud.g!, w, { id: "q" }),
      dots = d.hits!.x.map((x, i) => [x, d.hits!.y[i]!] as const),
      // Which site each dot is, by its place across: no two of them share a slope.
      order = sites.map((_, i) => i).sort((p, q) => Number(sites[p]![1]) - Number(sites[q]![1])),
      left = dots.map((_, i) => i).sort((p, q) => dots[p]![0] - dots[q]![0]),
      names = [...d.svg.matchAll(/<text class="[^"]*" x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)"([^>]*)>(Site \d+)<\/text>/g)].map((m) => {
        const wide = m[5]!.length * Number(m[3]) * 0.52,
          x = Number(m[1]) - (/anchor="end"/.test(m[4]!) ? wide : /anchor="middle"/.test(m[4]!) ? wide / 2 : 0);
        return { name: m[5]!, x, y: Number(m[2]) - Number(m[3]) * 0.72, w: wide, h: Number(m[3]) * 0.72 };
      }),
      near = (n: (typeof names)[number]) => {
        const off = dots.map(([x, y]) => Math.hypot(Math.max(n.x - x, 0, x - n.x - n.w), Math.max(n.y - y, 0, y - n.y - n.h)));
        return sites[order[left.indexOf(off.indexOf(Math.min(...off)))]!]![0];
      },
      wrong = names.filter((n) => near(n) !== n.name).map((n) => `${n.name} beside ${near(n)}`);
    // A phone has no room for ten names: there a press on a dot gives its name.
    is(`the sites are named at ${w}`, dots.length === 10 && (w < 400 || names.length >= 8), `${names.length} names, ${dots.length} dots`);
    is(`each name stands nearest to its own dot at ${w}`, !wrong.length, wrong.join(", "));
  }

  // 99 stands for no answer in the file's key, and "Prefer not to say" says so itself.
  const kinds = ["Halls", "Rented"],
    asked = [
      ["where", "lonely"],
      ...Array.from({ length: 60 }, (_, i) => [kinds[i % 2]!, i < 6 ? "Prefer not to say" : i % 4 < 2 ? "Often" : "Never"]),
    ];
  const share = async (text: string) =>
    ask(await withFile("survey.csv", asked, text), {
      kind: "shares",
      title: "Students in halls and rented houses were lonely as often",
      measure: "Share who often felt lonely, %",
      file: { table: "survey.csv", x: "where", y: "lonely", how: "share", values: ["Often"] },
    });
  const gave = await share("# Lonely\n\nI asked students how lonely they were.");
  is("a share is out of the people who answered", /of 27/.test(gave.words) && !/of 30/.test(gave.words), gave.cant || gave.words.slice(0, 260));
  is("and the picture's notes count the rest", /6 who gave no answer/.test(String(gave.g?.recipe.notes)), String(gave.g?.recipe.notes));
  const all = await share("# Lonely\n\nI asked 30 students in halls and 30 in rented houses, and give shares of all 30.");
  is("a write-up that counts everybody asked is followed", /of 30/.test(all.words), all.cant || all.words.slice(0, 260));
});
