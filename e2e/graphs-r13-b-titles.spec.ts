import { test } from "@playwright/test";
import { is } from "./graphs";
import { figure } from "../components/graphs/draw/figure";
import { spoken } from "../lib/graphs/forms/family/shared";
import { needs, range, seen, to } from "./fixtures/graphs/cases/r13-b-kit";

/** The same picture under another title: what the title speaks of is what stands dark and has its number. Every file here is made up. */
test("the same picture under another title", async () => {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  /* names, in the order a title speaks of them */
  is("short names count", same(spoken(["K1", "K2", "K7"], "K7 cooled faster than K2"), ["K7", "K2"]));
  is("a lone letter only where it is large", same(spoken(["A", "B", "C"], "Half of B had a head start"), ["B"]));
  is("a name inside a longer one isn't spoken of", same(spoken(["Oak", "Red Oak", "Ash"], "Red Oak grew past Ash"), ["Red Oak", "Ash"]));
  is("a name that only starts a word isn't one", same(spoken(["Car", "Bus"], "Caravans and buses came back"), []));

  /* shares */
  const mix = (names: string[], from: number[], till: number[], n = 14) => [
    ["year", ...names],
    ...range(n).map((j) => [2001 + j, ...names.map((_, k) => to(((from[k]! + ((till[k]! - from[k]!) * j) / (n - 1)) / 100) * (500 + j * 10), 2))]),
  ];
  const goods = mix(["road", "rail", "barge", "air"], [20, 50, 26, 4], [58, 24, 8, 10]),
    told = "Road's share rose from 20% in 2001 to 58% in 2014, rail fell from 50% to 24%, barge from 26% to 8% and air rose from 4% to 10%.";
  for (const [title, want, never] of [
    ["Road took over from rail", /20%.*Road 58%|Road 58%.*20%/i, /78%|82%/],
    ["Road and air took over from rail", /24%.*68%|68%.*24%/, /74%/],
    ["Rail fell from 50% to 24% of goods", /50%.*Rail 24%|Rail 24%.*50%/i, /76%/],
    ["Rail and barge fell from 76% to 32% of goods", /76%.*32%|32%.*76%/, /96%/],
  ] as const) {
    const g = await needs(`goods: ${title}`, "parts", goods, told, title, {}),
      t = g ? seen(g) : "";
    is(`${title}: its own share stands`, want.test(t), t);
    is(`${title}: two that crossed aren't added up`, !never.test(t), t);
  }

  /* halving */
  const A = [40, 33, 26, 36],
    H = [3, 4, 5, 6],
    X = [0, 1, 2, 4, 6, 8, 10, 12],
    drug = [["Time (h)", "K1", "K2", "K3", "K4"], ...X.map((x) => [x, ...A.map((a, k) => to(a * 2 ** (-x / H[k]!), 2))])],
    drugs =
      "The dye was followed for twelve hours. The half-life was 3.0 h in K1, 4.0 h in K2, 5.0 h in K3 and 6.0 h in K4, so the mean half-life was 4.5 h.";
  for (const [title, want, never] of [
    ["K1 lost half its dye every 3 hours", /3\.0 h to fall by half/, /on average|4\.5 h/],
    ["The dye halved in 4.5 hours on average", /4\.5 h to fall by half, on average/, /at its highest/],
    ["K4 held its dye longest, halving in 6 hours", /6\.0 h to fall by half/, /on average|at its highest/],
    ["K1 reached the highest level, 40 units", /40 K1 at its highest/, /to fall by half/],
  ] as const) {
    const g = await needs(`dye: ${title}`, "halving", drug, drugs, title, {}),
      t = g ? seen(g) : "";
    is(`${title}: has its own number`, want.test(t), t);
    is(`${title}: and no other's`, !never.test(t), t);
  }

  /* before and after */
  const at = range(13).map((i) => i * 5),
    bump = (x: number, c: number, h: number) => h * Math.exp(-(((x - c) / 8) ** 2)),
    dune = [
      ["distance_m", "before_m", "after_m"],
      ...at.map((x) => [x, to(6 - x * 0.05, 2), to(6 - x * 0.05 - bump(x, 15, 0.8) + bump(x, 45, 0.5), 2)]),
    ],
    dunes = "The dune was cut by up to 0.80 m, 15 m from the path, and built up by 0.50 m at 45 m.";
  for (const [title, want, never] of [
    ["The dune built up by 0.50 m lower down", /Bold where it rose/, /m\u00b2/],
    ["The dune was cut back by 0.80 m", /Bold where it dropped/, /m\u00b2/],
    ["The dune rose at its seaward end", /Bold where it rose/, /m\u00b2/],
    ["Sand moved from the top of the dune to the foot", /m\u00b2 lost.*m\u00b2 gained/, /0\.80 m lower/],
    ["The top lost more than the foot gained", /m\u00b2 lost.*m\u00b2 gained/, /0\.80 m lower/],
  ] as const) {
    const g = await needs(`dune: ${title}`, "between", dune, dunes, title, {}),
      t = g
        ? seen(g) +
          " " +
          figure(g, [720], { id: "k" })
            .html.replace(/<[^>]+>/g, " ")
            .slice(0, 400)
        : "";
    is(`${title}: is led by what it speaks of`, want.test(t), t);
    is(`${title}: and by nothing else`, !never.test(t), t);
  }
});
