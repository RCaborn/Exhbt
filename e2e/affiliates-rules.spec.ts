import { expect, test } from "@playwright/test";
import { DAYS_HELD, DAYS_TO_PAY, LEAST_PENCE, joinProblem, nameFrom, nameProblem, nameShown, nextPayment, notASale, ON_A_STUDENT_VISA, paymentsIn, standing, stateOf, TAKEN, voidReason, type Payment } from "../lib/affiliates";
import { affiliatesOn } from "../lib/affiliates-switch";
import { AFFILIATE_PENCE, AFFILIATE_REWARD, PRICE_PENCE } from "../lib/entitlements";
import type { Referral } from "../lib/store";
import { asSender, carry, dropSender, senderIn } from "../lib/with";

/*
 * Affiliates (decision 0062): the rules, each beside its opposite. It opens no page. What the stores, Stripe's event and the
 * founders' button do with them is e2e/affiliates-stores.spec.ts, and the way from a link to a sale is e2e/phase2-referrals.spec.ts.
 */

const DAY = 86_400_000;
const NOW = new Date("2027-03-01T09:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * DAY).toISOString();

test("only the word on turns it on, and the figure shown is the figure paid", () => {
  for (const v of [undefined, "", "off", "On", "1", "true"]) expect(affiliatesOn(v ?? ""), String(v)).toBe(false);
  expect(affiliatesOn("on")).toBe(true);
  expect(AFFILIATE_REWARD).toBe(`£${AFFILIATE_PENCE / 100}`);
});

test.describe("Who sent somebody, in the address", () => {
  test("it is added once, keeps what is there, and comes out again", () => {
    const cases: [from: string, to: string][] = [
      ["/", "/?with=maya"],
      ["/build", "/build?with=maya"],
      ["/build?step=make&for=1", "/build?step=make&for=1&with=maya"],
      ["/build#name=Alex", "/build?with=maya#name=Alex"],
      ["https://app.exhbt.co.uk/login?next=%2Fbuild", "https://app.exhbt.co.uk/login?next=%2Fbuild&with=maya"],
    ];
    for (const [from, to] of cases) {
      expect(carry(from, "maya"), from).toBe(to);
      expect(senderIn(to), to).toBe("maya");
      expect(dropSender(to), to).toBe(from);
      expect(carry(from, null), from).toBe(from);
      expect(dropSender(from), from).toBe(from);
    }
    expect(carry("/build?with=theo", "maya")).toBe("/build?with=theo");
    expect(dropSender("/build?with=maya&step=make")).toBe("/build?step=make");
  });

  test("nothing but a name is read", () => {
    for (const none of [null, undefined, "", "/", "?with=", "?with=ma", "?with=Maya", "?with=a%20b", "?with=maya/../x", `?with=${"a".repeat(31)}`, "?without=maya", "/with/maya", "?next=/build%3Fwith%3Dmaya", "#with=maya"]) expect(senderIn(none), String(none)).toBeNull();
    // A page whose address has none is given undefined, which is letters enough for a name once it is written out.
    expect([undefined, null, ["maya"], "", "ma"].map(asSender)).toEqual([null, null, null, null, null]);
    expect(asSender("maya")).toBe("maya");
    // The longest name somebody may have goes all the way (NAME_MAX).
    expect(senderIn(`/?with=${"a".repeat(30)}`)).toBe("a".repeat(30));
  });
});

test.describe("The name, and joining", () => {
  test("three to twenty of a to z, numbers and single hyphens, and none that passes for us or for somebody else", () => {
    for (const ok of ["maya", "leeds-physics", "abc", "a1b2", "physics2027", "durham-physics-society", "a".repeat(30)]) expect(nameProblem(ok), ok).toBeNull();
    for (const short of ["", "a", "ab"]) expect(nameProblem(short)).toBe("At least 3 letters");
    expect(nameProblem("a".repeat(31))).toBe("At most 30 letters");
    for (const bad of ["Maya", "ma ya", "maya!", "-maya", "maya-", "ma--ya", "zoë"]) expect(nameProblem(bad), bad).toBe("Letters, numbers and single hyphens only");
    for (const ours of ["exhbt", "admin", "alex", "rory", "exhbt-help", "support", "google", "affiliates", "example"]) expect(nameProblem(ours), ours).toBe(TAKEN);
  });

  test("no university's own name and no swear word, for Home prints it; a society's and a person's are free", () => {
    for (const no of ["leeds-uni", "uni-of-leeds", "leedsuni", "leeds-university", "kings-college", "university", "fuck", "xfuckx", "rapist-soc", "shit-club"]) expect(nameProblem(no), no).toBe("Use your own name, or your society’s");
    for (const ok of ["leeds-uni-chem-soc", "leeds-physics", "uni-chess-club", "akshita", "nazia", "scunthorpe", "therapist", "wankhede", "muni", "essex-maths", "eunice"]) expect(nameProblem(ok), ok).toBeNull();
  });

  test("a whole link, pasted, gives its name, and a name is shown as a person's", () => {
    for (const typed of ["maya", " Maya ", "@maya", "exhbt.co.uk/with/maya", "https://www.exhbt.co.uk/with/Maya?x=1", "exhbt.co.uk/with/maya/"]) expect(nameFrom(typed), typed).toBe("maya");
    expect(nameFrom(undefined)).toBe("");
    expect(nameShown("maya")).toBe("Maya");
    expect(nameShown("leeds-physics")).toBe("Leeds Physics");
  });

  test("only somebody of 18 or over who will say it's an ad, and isn't on a Student visa", () => {
    const said = { name: "maya", adult: true, ad: true, visa: false };
    expect(joinProblem(said)).toBeNull();
    expect(joinProblem({ ...said, adult: false })).toContain("18");
    expect(joinProblem({ ...said, ad: false })).toContain("ad");
    expect(joinProblem({ ...said, visa: true })).toBe(ON_A_STUDENT_VISA);
    expect(joinProblem({ ...said, name: "admin" })).toBe(TAKEN);
  });

  test("closed by themselves is left, and by anybody else is paused", () => {
    const a = { closedAt: null, paused: false };
    expect(stateOf(a)).toBe("open");
    expect(stateOf({ ...a, closedAt: ago(1) })).toBe("left");
    expect(stateOf({ ...a, closedAt: ago(1), paused: true })).toBe("paused");
  });
});

test.describe("What counts as a sale", () => {
  const open = { userId: "maya", closedAt: null, paused: false };
  const sale: Payment = { real: true, paid: true, currency: "gbp", pence: PRICE_PENCE.premium, plan: "premium", at: NOW, buyer: { userId: "sam", madeAt: new Date(ago(3)), paidBefore: false }, sender: open };
  const but = (p: Partial<Payment>, buyer: Partial<Payment["buyer"]> = {}) => notASale({ ...sale, ...p, buyer: { ...sale.buyer, ...buyer } });

  test("a first year at the full price, for either plan", () => {
    expect(but({})).toBeNull();
    expect(but({ plan: "max", pence: PRICE_PENCE.max })).toBeNull();
  });

  test("a pound off counts, and a penny more off doesn't: of the plan they bought", () => {
    for (const plan of ["premium", "max"] as const) {
      expect(but({ plan, pence: PRICE_PENCE[plan] - 100 }), plan).toBeNull();
      expect(but({ plan, pence: PRICE_PENCE[plan] - 101 }), plan).toBe("more than a pound off");
    }
    expect(but({ pence: 100 })).toBe("more than a pound off");
    expect(but({ plan: "max", pence: PRICE_PENCE.premium })).toBe("more than a pound off");
    expect(but({ pence: 0 })).not.toBeNull();
    expect(but({ currency: "usd" })).not.toBeNull();
  });

  test("not a test payment, one that hasn't gone through, a later year or somebody's own", () => {
    expect(but({ real: false })).toBe("not real money");
    expect(but({ paid: false })).toBe("nothing paid");
    expect(but({}, { paidBefore: true })).toBe("not their first year");
    expect(but({}, { userId: "maya" })).toBe("their own link");
  });

  test("within ninety days of making the account, to the second", () => {
    expect(but({}, { madeAt: new Date(NOW.getTime() - DAYS_TO_PAY * DAY) })).toBeNull();
    expect(but({}, { madeAt: new Date(NOW.getTime() - DAYS_TO_PAY * DAY - 1000) })).toBe("the account is too old");
  });

  test("not once the sender has left; while they are paused it is kept", () => {
    expect(but({ sender: { ...open, closedAt: ago(1) } })).toBe("the sender has left");
    // They paid while the link was open, and we hear of it after.
    expect(but({ at: new Date(ago(2)), sender: { ...open, closedAt: ago(1) } })).toBeNull();
    expect(but({ sender: { ...open, closedAt: ago(1), paused: true } })).toBeNull();
  });

  test("a refund or a dispute voids it, and a pound given back doesn't", () => {
    const charge = { pence: 900, refunded: 0, disputed: false, card: null };
    expect(voidReason(charge, "premium")).toBeNull();
    expect(voidReason({ ...charge, refunded: 100 }, "premium")).toBeNull();
    expect(voidReason({ ...charge, refunded: 101 }, "premium")).toBe("refunded");
    expect(voidReason({ ...charge, refunded: 900 }, "premium")).toBe("refunded");
    expect(voidReason({ ...charge, disputed: true }, "premium")).toBe("disputed");
    // The pound off was the code's. Nothing was given back.
    expect(voidReason({ ...charge, pence: 800 }, "premium")).toBeNull();
  });
});

test.describe("What it comes to", () => {
  let n = 0;
  const row = (over: Partial<Referral> = {}): Referral => ({ id: String(++n), referrerId: "maya", referredId: `s${n}`, status: "earned", createdAt: ago(50), earnedAt: ago(40), creditedAt: null, paidBy: null, creditRef: null, customerId: `cus_${n}`, pence: 900, reward: AFFILIATE_PENCE, plan: "premium", voidedAt: null, voidWhy: null, takenOff: null, ...over });
  const rows = (count: number, over: Partial<Referral> = {}) => Array.from({ length: count }, () => row(over));
  const five = LEAST_PENCE / AFFILIATE_PENCE;

  test("a sale waits thirty days from the payment, to the second", () => {
    const at = (ms: number) => standing([row({ earnedAt: new Date(NOW.getTime() - ms).toISOString() })], "open", NOW).pence;
    expect(at(DAYS_HELD * DAY)).toMatchObject({ waiting: 0, ready: AFFILIATE_PENCE });
    expect(at(DAYS_HELD * DAY - 1000)).toMatchObject({ waiting: AFFILIATE_PENCE, ready: 0 });
  });

  test("it is paid from twenty-five pounds, and whatever there is once they have left", () => {
    expect(standing(rows(five), "open", NOW).pence.due).toBe(LEAST_PENCE);
    expect(standing(rows(five - 1), "open", NOW).pence).toMatchObject({ ready: LEAST_PENCE - AFFILIATE_PENCE, due: 0 });
    expect(standing(rows(1), "left", NOW).pence.due).toBe(AFFILIATE_PENCE);
    expect(standing([], "left", NOW).pence.due).toBe(0);
    // Somebody who left is not paid before day thirty either.
    expect(standing(rows(1, { earnedAt: ago(2) }), "left", NOW).pence.due).toBe(0);
  });

  test("nothing is due to somebody who is paused", () => {
    expect(standing(rows(9), "paused", NOW).pence).toMatchObject({ ready: 9 * AFFILIATE_PENCE, due: 0 });
  });

  test("an account that hasn't paid, and a sale that was refunded, come to nothing", () => {
    const { pence } = standing([...rows(3, { status: "pending", earnedAt: null, reward: null }), ...rows(3, { voidedAt: ago(1), voidWhy: "refunded" })], "open", NOW);
    expect(pence).toEqual({ waiting: 0, ready: 0, off: 0, paid: 0, earned: 0, due: 0 });
  });

  test("a sale refunded after it was paid comes out of the next payment, once", () => {
    const paid = { status: "credited", creditedAt: ago(30), creditRef: "EXHBT ONE" } as const;
    const gone = row({ ...paid, voidedAt: ago(1), voidWhy: "disputed" });
    const was = [...rows(5, paid), gone];
    const next = [...was, ...rows(five)];
    expect(standing(next, "open", NOW).pence).toMatchObject({ ready: LEAST_PENCE - AFFILIATE_PENCE, due: 0 });
    const more = [...next, row()];
    expect(standing(more, "open", NOW)).toMatchObject({ off: [gone], pence: { due: LEAST_PENCE } });
    // Taken off, it is finished with, and the first payment is still what went out that day.
    const after = more.map((r) => (r === gone ? { ...r, takenOff: "EXHBT TWO" } : r.status === "earned" ? { ...r, status: "credited" as const, creditedAt: ago(0), creditRef: "EXHBT TWO" } : r));
    expect(standing([...after, ...rows(five)], "open", NOW).pence.due).toBe(LEAST_PENCE);
    expect(paymentsIn(after)).toEqual([
      { ref: "EXHBT TWO", at: ago(0), by: null, students: 6, off: { students: 1, pence: AFFILIATE_PENCE }, pence: 5 * AFFILIATE_PENCE },
      { ref: "EXHBT ONE", at: ago(30), by: null, students: 6, off: { students: 0, pence: 0 }, pence: 6 * AFFILIATE_PENCE },
    ]);
  });

  test("each sale keeps what it was worth on its day", () => {
    expect(standing([row({ reward: 400 }), row({ reward: 700 })], "left", NOW).pence.due).toBe(1100);
  });

  test("more than five sales in a month are marked, and five aren't", () => {
    expect(standing(rows(5, { earnedAt: "2026-12-10T10:00:00Z" }), "open", NOW).manyInAMonth).toBe(0);
    expect(standing(rows(6, { earnedAt: "2026-12-10T10:00:00Z" }), "open", NOW).manyInAMonth).toBe(6);
    expect(standing([...rows(3, { earnedAt: "2026-12-10T10:00:00Z" }), ...rows(3, { earnedAt: "2027-01-10T10:00:00Z" })], "open", NOW).manyInAMonth).toBe(0);
  });

  test("a payment belongs to the 1st its sales were ready by, and stays that day's until it is made", () => {
    const open = { closedAt: null, paused: false };
    const sales = [...rows(five, { earnedAt: "2027-01-30T00:00:00Z" }), row({ earnedAt: "2027-01-30T00:00:01Z" })];
    const at = (now: string, a = open as Parameters<typeof nextPayment>[1], of = sales) => {
      const { day, isDue, late, ready, pence } = nextPayment(of, a, new Date(now));
      return [day.toISOString().slice(0, 10), isDue, late, ready.length, pence.due];
    };
    expect(at("2027-02-26T12:00:00Z")).toEqual(["2027-03-01", false, false, five, LEAST_PENCE]);
    expect(at("2027-03-01T00:00:00Z")).toEqual(["2027-03-01", true, false, five, LEAST_PENCE]);
    for (const later of ["2027-03-02T00:00:00Z", "2027-03-31T23:59:59Z"]) expect(at(later)).toEqual(["2027-03-01", true, true, five, LEAST_PENCE]);
    // Nobody pressed Paid all month: it is April's now, with whatever has come since.
    expect(at("2027-04-01T09:00:00Z")).toEqual(["2027-04-01", true, false, five + 1, LEAST_PENCE + AFFILIATE_PENCE]);
    // Nothing was due then, so it is the next one.
    expect(at("2027-03-02T09:00:00Z", open, sales.slice(1))).toEqual(["2027-04-01", false, false, five, LEAST_PENCE]);
    // Leaving with a little: from the 1st after.
    const left = { closedAt: "2027-03-05T00:00:00Z", paused: false };
    expect(at("2027-03-06T00:00:00Z", left, sales.slice(0, 1))).toEqual(["2027-04-01", false, false, 1, AFFILIATE_PENCE]);
    expect(at("2027-04-02T00:00:00Z", left, sales.slice(0, 1))).toEqual(["2027-04-01", true, true, 1, AFFILIATE_PENCE]);
  });
});
