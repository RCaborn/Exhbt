/** Made-up prices day by day for test/form-prices.mts. No such company is traded. */
import type { Told } from "@/lib/graphs/forms/types";
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Bar = { date: string; o: number; h: number; l: number; c: number; v: number };
/** Weekdays from `from`, each day's drift out of `drift`, with a shaky step on top. */
function walk(seed: number, from: string, n: number, start: number, drift: (k: number) => number, shake = 0.012, every = 1): Bar[] {
  const r = rng(seed),
    out: Bar[] = [];
  let d = Date.parse(`${from}T00:00Z`) / 864e5,
    c = start;
  while (out.length < n) {
    const wd = new Date(d * 864e5).getUTCDay();
    if (every > 1 || (wd && wd < 6)) {
      const k = out.length,
        o = c * (1 + (r() - 0.5) * shake * 0.6),
        was = c,
        m = drift(k);
      c = Math.max(0.01, c * (1 + m + (r() - 0.5) * 2 * shake));
      out.push({
        date: new Date(d * 864e5).toISOString().slice(0, 10),
        o,
        c,
        h: Math.max(o, c) * (1 + r() * shake * 0.8),
        l: Math.min(o, c) * (1 - r() * shake * 0.8),
        v: Math.round((1 + 26 * Math.abs(c / was - 1) + r() * 0.5) * 3e6),
      });
    }
    d += every;
  }
  return out;
}
export type Case = { name: string; file: string; rows: (string | number)[][]; report: string; told: Partial<Told> & { title: string } };
const f2 = (v: number) => v.toFixed(2),
  full = (b: Bar[]) => b.map((q) => [q.date, f2(q.o), f2(q.h), f2(q.l), f2(q.c), q.v]),
  dmy = (d: string) => d.split("-").reverse().join("/");
const airline = walk(4, "2024-01-02", 128, 182, (k) => (k > 34 && k < 58 ? -0.018 : k > 80 ? 0.004 : 0.001)),
  shop = walk(9, "2023-09-04", 60, 41, () => 0.002, 0.016),
  coin = walk(12, "2021-01-01", 720, 29000, (k) => (k < 300 ? 0.0021 : -0.002), 0.03, 1.0001),
  oil = walk(20, "2022-01-03", 252, 78, (k) => (k > 35 && k < 46 ? 0.034 : k > 110 ? -0.0024 : 0.0012), 0.02),
  pair1 = walk(31, "2024-03-01", 45, 64, () => 0.004),
  pair2 = walk(32, "2024-03-01", 45, 120, (k) => (k > 15 ? -0.006 : 0)),
  weekly = walk(40, "2019-01-04", 150, 310, (k) => (k > 58 && k < 64 ? -0.06 : 0.002), 0.018, 7),
  pence = walk(51, "2024-10-01", 22, 88, (k) => (k === 12 ? -0.17 : 0), 0.008),
  decade = walk(66, "2012-01-02", 2600, 24, () => 0.0007, 0.014);
export const CASES: Case[] = [
  {
    name: "airline",
    file: "airline.csv",
    rows: [["Date", "Open", "High", "Low", "Close", "Volume"], ...full(airline)],
    report:
      "# An airline's share price around a strike\n\nDaily prices in dollars from January to June 2024. The strike was called on 19 February, and the shares fell from then to late March.\n",
    told: { title: "The airline's shares lost a third of their price in a month", measure: "Share price, $" },
  },
  {
    name: "shop",
    file: "shop.csv",
    rows: [["Date", "Open Price", "High Price", "Low Price", "Closing Price"], ...shop.map((q) => [dmy(q.date), f2(q.o), f2(q.h), f2(q.l), f2(q.c)])],
    report: "# A shop's shares after its results\n\nPrices are in pounds, September to November 2023.\n",
    told: { title: "The shop's shares rose through October", measure: "Share price, £" },
  },
  {
    name: "coin",
    file: "coin.csv",
    rows: [["Date", "Open", "High", "Low", "Close", "Volume"], ...full(coin)],
    report: "# A coin's two years\n\nDaily prices of the coin in dollars, 2021 and 2022.\n",
    told: { title: "The coin gave back most of what it gained", measure: "Price of a coin, $" },
  },
  {
    name: "oil",
    file: "oil.csv",
    rows: [["", "1. open", "2. high", "3. low", "4. close", "5. volume"], ...full(oil)],
    report: "# Oil in 2022\n\nFutures prices in dollars a barrel for each trading day.\n",
    told: { title: "Oil jumped by a third in two weeks at the start of March", measure: "Price of a barrel, $" },
  },
  {
    name: "two",
    file: "two.csv",
    rows: [
      ["Ticker", "Date", "Open", "High", "Low", "Close", "Volume"],
      ...full(pair1).map((r) => ["KELP", ...r]),
      ...full(pair2).map((r) => ["MOSS", ...r]),
    ],
    report: "# Two seaweed firms\n\nI followed two firms, KELP and MOSS, through the spring. Prices are in pence.\n",
    told: { title: "MOSS slid while the market rose", measure: "Share price, pence", strong: ["MOSS"] },
  },
  {
    name: "weekly",
    file: "weekly.csv",
    rows: [["Week", "High", "Low", "Open", "Close"], ...weekly.map((q) => [q.date, f2(q.h), f2(q.l), f2(q.o), f2(q.c)])],
    report: "# An index through the spring of 2020\n\nWeekly prices of an index fund, 2019 to 2021, in dollars.\n",
    told: { title: "The fund fell by more than a quarter in six weeks", measure: "Price of the fund, $" },
  },
  {
    name: "warning",
    file: "warning.csv",
    rows: [["Date", "Open (p)", "High (p)", "Low (p)", "Close (p)", "Volume"], ...full(pence)],
    report: "# A profit warning\n\nThe firm warned on profits on 17 October 2024. Its shares are priced in pence.\n",
    told: { title: "The shares dropped on 17 October and stayed down", measure: "Share price, pence" },
  },
  {
    name: "decade",
    file: "decade.csv",
    rows: [
      ["Date", "Open", "High", "Low", "Close", "Adj Close", "Volume"],
      ...decade.map((q) => [q.date, f2(q.o), f2(q.h), f2(q.l), f2(q.c), f2(q.c * 0.93), q.v]),
    ],
    report: "# Ten years of a rail firm\n\nDaily prices in euros from 2012 to 2021.\n",
    told: { title: "The rail firm's shares more than doubled over the ten years", measure: "Share price, €" },
  },
];
export const NOT: { name: string; file: string; rows: (string | number)[][]; report: string }[] = [
  {
    name: "the lowest and highest temperature of each day",
    file: "t.csv",
    rows: [["Date", "Low", "High", "Mean"], ...shop.map((q) => [q.date, f2(q.l), f2(q.h), f2(q.c)])],
    report: "# Weather\n\nDays.\n",
  },
  { name: "closing prices alone", file: "c.csv", rows: [["Date", "Close"], ...shop.map((q) => [q.date, f2(q.c)])], report: "# Closes\n\nCloses.\n" },
  {
    name: "opening and closing hours",
    file: "h.csv",
    rows: [["Shop", "Open", "Close", "High", "Low"], ...Array.from({ length: 12 }, (_, i) => [`Shop ${i}`, 9, 17, 3, 5])],
    report: "# Hours\n\nHours.\n",
  },
];
