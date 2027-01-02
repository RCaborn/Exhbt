import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { CONTACT_EMAIL } from "../lib/business";
import { planEndedEmail } from "../lib/email/templates/plan-notices";
import { planStartedEmail } from "../lib/email/templates/plan-started";
import { fullDetails, keyFacts, MOVE_FAILED, paySentence, STRIPE_AWAY, SUM_CHANGED, SUM_UNKNOWN, type Moving } from "../lib/plan-facts";
import { moveNote, readMove, whatIsLeft } from "../lib/plan-move";

/*
 * Moving from Premium to Max (decision 0068): what is left of Premium, and every sentence that says it. No page is opened. What goes
 * to Stripe and comes back is e2e/plan-move-sending.spec.ts, and the pages e2e/plan-move.spec.ts.
 */
const YEAR = { paid: 900, from: "2026-12-25T10:00:00Z", to: "2027-12-25T10:00:00Z" };
const at = (now: string, over: Partial<typeof YEAR> = {}) => {
  const { left, days, of } = whatIsLeft({ ...YEAR, ...over, now: Date.parse(now) });
  return [left, days, of];
};

test.describe("What is left of Premium", () => {
  test("on the day they bought it all of it is left, and two days later 363 days, rounded up to a whole penny", () => {
    expect(at("2026-12-25T10:00:05Z")).toEqual([900, 365, 365]);
    expect(at("2026-12-25T23:59:00Z")).toEqual([900, 365, 365]);
    // 900 × 363 ÷ 365 is 895.07.
    expect(at("2026-12-27T09:00:00Z")).toEqual([896, 363, 365]);
    // It comes out whole, so nothing is added.
    expect(at("2027-10-13T09:00:00Z", { paid: 365 })).toEqual([73, 73, 365]);
  });

  test("it counts whole days: the hour of the day changes nothing, today is one of them, and the last day before it renews is worth one", () => {
    expect(at("2027-06-25T00:00:00+01:00")).toEqual(at("2027-06-25T23:59:59+01:00"));
    expect(at("2027-12-24T23:00:00Z")).toEqual([3, 1, 365]);
    // The day it renews, or ends, belongs to the next year.
    expect(at("2027-12-25T08:00:00Z")).toEqual([0, 0, 365]);
  });

  test("a leap year has 366 days, and a year that began on 29 February ends on the 28th", () => {
    expect(at("2027-06-01T10:00:00Z", { from: "2027-06-01T10:00:00Z", to: "2028-06-01T10:00:00Z" })).toEqual([900, 366, 366]);
    expect(at("2028-03-01T10:00:00Z", { from: "2027-06-01T10:00:00Z", to: "2028-06-01T10:00:00Z" })).toEqual([Math.ceil((900 * 92) / 366), 92, 366]);
    const leapDay = { from: "2028-02-29T10:00:00Z", to: "2029-02-28T10:00:00Z" };
    expect(at("2028-02-29T12:00:00Z", leapDay)).toEqual([900, 365, 365]);
    expect(at("2028-03-01T12:00:00Z", leapDay)).toEqual([Math.ceil((900 * 364) / 365), 364, 365]);
  });

  test("the day changes at midnight in London: an hour before the server's in summer, with it in winter", () => {
    const summer = { from: "2027-07-01T10:00:00Z", to: "2028-07-01T10:00:00Z" };
    expect(at("2027-07-10T22:59:59Z", summer)[1]).toBe(357);
    expect(at("2027-07-10T23:00:00Z", summer)[1]).toBe(356);
    expect(at("2027-01-10T23:59:59Z")[1]).toBe(349);
    expect(at("2027-01-11T00:00:00Z")[1]).toBe(348);
    // Bought at half past midnight on 2 July in London, which is still 1 July for the server.
    expect(at("2027-07-01T23:31:00Z", { from: "2027-07-01T23:30:00Z", to: "2028-07-01T23:30:00Z" })).toEqual([900, 366, 366]);
  });

  test("it is a part of what they really paid, and never more than that, or less than nothing", () => {
    expect(at("2026-12-27T09:00:00Z", { paid: 450 })).toEqual([448, 363, 365]);
    expect(at("2026-12-27T09:00:00Z", { paid: 0 })).toEqual([0, 363, 365]);
    expect(at("2026-12-20T09:00:00Z")).toEqual([900, 365, 365]);
    expect(at("2028-12-20T09:00:00Z")).toEqual([0, 0, 365]);
    for (let day = 0; day <= 365; day++) {
      const [left] = at(new Date(Date.parse(YEAR.from) + day * 86_400_000).toISOString());
      expect(left).toBeGreaterThanOrEqual((900 * (365 - day)) / 365);
      expect(left).toBeLessThan((900 * (365 - day)) / 365 + 1);
    }
  });

  test("Stripe keeps it as words beside the order, and it comes back the same; anything else is no move", () => {
    const move = { left: 896, days: 363, of: 365, paid: 900, replaces: "sub_1" };
    expect(readMove(moveNote(move))).toEqual(move);
    expect(Object.values(moveNote(move)).every((v) => typeof v === "string")).toBe(true);
    for (const other of [null, undefined, {}, { user_id: "u", plan: "max" }, { replaces: "sub_1" }, { ...moveNote(move), left: "a lot" }]) expect(readMove(other)).toBeNull();
  });
});

const TWO_DAYS: Moving = { left: 896, days: 363, of: 365, paid: 900 };
const said = (name: string, move: Moving, paid?: { day: string; pence: number }) => keyFacts("max", undefined, paid, move).find((f) => f.name === name)!.said;
const detail = (name: string, move: Moving, over: Partial<Parameters<typeof fullDetails>[1]> = {}) => fullDetails("max", { day: "2026-12-27", move, ...over }).find((d) => d.name === name)!.said;

test.describe("Check your order, for a move", () => {
  test("what they pay is today's sum, how it is made up, and £20 every year after it", () => {
    expect(said("What you pay", TWO_DAYS)).toBe("£11.04 today: £20 for a year of Max, less £8.96 for the 363 days you have left of Premium. Then £20 every year. That’s about £1.67 a month.");
    expect(said("The least you’ll pay in all", TWO_DAYS)).toBe("£11.04");
    expect(said("What you pay", { left: 900, days: 365, of: 365, paid: 900 })).toContain("£11 today: £20 for a year of Max, less £9 for the 365 days you have left of Premium.");
    expect(said("What you pay", { left: 224, days: 181, of: 365, paid: 450 })).toContain("£17.76 today: £20 for a year of Max, less £2.24 for the 181 days you have left of Premium.");
    expect(said("What you pay", { left: 3, days: 1, of: 365, paid: 900 })).toContain("£19.97 today: £20 for a year of Max, less 3p for the one day you have left of Premium.");
  });

  test("when nothing comes off, it says why, and offers nothing back for it", () => {
    const [lastDay, free]: Moving[] = [{ left: 0, days: 0, of: 365, paid: 900 }, { left: 0, days: 300, of: 365, paid: 0 }];
    expect(said("What you pay", lastDay!)).toBe("£20 today, for a year of Max. There’s nothing left of Premium to take off. Then £20 every year. That’s about £1.67 a month.");
    expect(said("What you pay", free!)).toBe("£20 today, for a year of Max. Premium cost you nothing, so nothing comes off. Then £20 every year. That’s about £1.67 a month.");
    for (const move of [lastDay!, free!]) {
      expect(said("The least you’ll pay in all", move)).toBe("£20");
      expect(JSON.stringify([keyFacts("max", undefined, undefined, move), fullDetails("max", { day: "2026-12-27", move })])).not.toMatch(/£0|came off|comes off is/);
    }
  });

  test("Premium stops as they pay and won't renew, and the other facts are the ones every order has", () => {
    expect(said("Your Premium plan", TWO_DAYS)).toBe("Premium stops as soon as your payment goes through. It won’t renew, and nothing more is taken for it.");
    const [move, first] = [keyFacts("max", undefined, undefined, TWO_DAYS), keyFacts("max")];
    expect(move.map((f) => f.name)).toEqual(["What you pay", "Your Premium plan", ...first.slice(1).map((f) => f.name)]);
    for (const name of ["How long it lasts", "Price changes", "How to end it", "Reminders"]) expect(said(name, TWO_DAYS)).toBe(first.find((f) => f.name === name)!.said);
  });

  test("changing their mind gives back today's payment and what came off, in the facts and in the details", () => {
    expect(said("Changing your mind", TWO_DAYS)).toBe("You can cancel within 14 days of paying and get back the £11.04 and the £8.96 that came off for Premium. After each renewal you have 14 days to get the whole renewal back. The full details below say how.");
    const days = detail("Your first 14 days", TWO_DAYS);
    expect(days[0]).toBe("You can cancel and get everything back. Your 14 days begin on the day you pay. Pay today and they end at the end of 10 January 2027.");
    expect(days.slice(2)).toEqual([
      "You keep this right although your plan starts straight away. We send back the £11.04 and the £8.96 that came off for Premium, the way you paid each, within 14 days of your message, with nothing kept back for the days you’ve used.",
      "Once Premium has stopped it doesn’t start again, so if you cancel, your account goes back to Free.",
    ]);
  });

  test("the details show how the sum was worked out, and the first renewal is a year from today", () => {
    expect(detail("Paying", TWO_DAYS)).toEqual([
      "You pay £11.04 on Stripe’s page, and your plan starts as soon as that goes through. Each year on the day it renews, Stripe takes £20 the same way. There’s nothing else to pay.",
      "The £8.96 that comes off is what is left of the £9 you paid for this year of Premium: 363 of its 365 days, counting today, rounded up to a whole penny.",
      "Premium stops as soon as your payment goes through. It won’t renew, and nothing more is taken for it.",
      "If a renewal payment fails, you keep your plan while Stripe tries again.",
    ]);
    expect(detail("After each renewal", TWO_DAYS)[0]).toContain("Pay today and it first renews on 27 December 2027");
  });

  test("the sentence beside Stripe's last button names today's sum and what is taken every year, and no code, because none can be typed", () => {
    expect(paySentence("max", undefined, TWO_DAYS)).toBe("When you press the button to pay, you agree to pay £11.04 now and £20 every year until you end your plan. Premium stops as soon as your payment goes through.");
  });

  test("a first order's words are what they were", () => {
    for (const plan of ["premium", "max"] as const) expect(JSON.stringify([keyFacts(plan), fullDetails(plan, { day: "2026-12-27" }), paySentence(plan)])).not.toMatch(/left of Premium|Premium stops|came off/);
  });

  test("the sentences for a sum that can't be shown or sent say that nothing was charged", () => {
    for (const s of [SUM_CHANGED, SUM_UNKNOWN.more, STRIPE_AWAY, MOVE_FAILED]) expect(s).toContain("Nothing was charged");
  });
});

test.describe("The emails", () => {
  const links = { billingUrl: "https://app.test/account/billing", termsUrl: "https://app.test/legal/terms#cancelling", privacyUrl: "https://app.test/legal/privacy" };
  const started = (over: Partial<Parameters<typeof planStartedEmail>[0]> = {}) =>
    planStartedEmail({ plan: "max", links, startedAt: "2026-12-27T10:00:00Z", renewsAt: "2027-12-27T10:00:00Z", pence: 1104, move: TWO_DAYS, ...over });

  test("the start's has the page's facts, with what was paid, and says that Max has taken Premium's place", () => {
    const { subject, text, html } = started();
    expect(subject).toBe("Your Max plan has started");
    expect(text.split("\n\n").slice(1, 3)).toEqual([
      "Max is £20 a year, paid through Stripe. Your plan is on now. It renews automatically every year until you end it. The next renewal is on 27 December 2027.",
      "Max takes the place of Premium. Premium has stopped, and nothing more is taken for it.",
    ]);
    expect(text).toContain("What you pay\n£11.04 on 27 December 2026: £20 for a year of Max, less £8.96 for the 363 days you had left of Premium. Then £20 every year. That’s about £1.67 a month.");
    expect(text).toContain("The least you’ll pay in all\n£11.04\n");
    expect(text).toContain("You paid £11.04 on Stripe’s page, and your plan started as soon as that went through.");
    expect(text).toContain("The £8.96 that came off is what was left of the £9 you paid for that year of Premium: 363 of its 365 days, counting the day you ordered, rounded up to a whole penny.");
    expect(text).toContain("We send back the £11.04 and the £8.96 that came off for Premium, the way you paid each, within 14 days of your message");
    expect(text).not.toMatch(/\btoday\b|discount/i);
    expect(html).toContain("Premium has stopped, and nothing more is taken for it.");
  });

  test("while the money is on its way it says that Premium is still on, and that they keep it if the money never comes", () => {
    const text = started({ move: { ...TWO_DAYS, pending: true } }).text;
    const waits = "Premium stops when your payment goes through, and nothing more is taken for it after that. If the payment doesn’t go through, you keep Premium.";
    expect(text).toContain(`Max takes the place of Premium. ${waits}`);
    expect(text).toContain(`Your Premium plan\n${waits}`);
    expect(text).toContain("Your payment of £11.04 is on its way, and your plan is on already.");
    expect(text).not.toMatch(/has stopped, and|You paid £/);
  });

  test("ending Max while they can have their money back names what came off for Premium too, and only then", () => {
    const ended = (over: Partial<Parameters<typeof planEndedEmail>[0]> = {}) => planEndedEmail({ plan: "max", links, endsAt: "2027-12-27T10:00:00Z", stopped: false, paidAt: "2026-12-27T10:00:00Z", ...over }).text;
    expect(ended({ cameOff: 896 })).toContain(`You paid on 27 December 2026, so you can still get all of that back, and the £8.96 that came off for Premium. Email ${CONTACT_EMAIL} by the end of 10 January 2027`);
    expect(ended()).toContain("so you can still get all of that back. Email");
    expect(ended({ cameOff: 896, paidAt: null })).not.toContain("£8.96");
  });
});

test("the terms say how a move is paid for, what comes back, and how to go down", () => {
  const terms = readFileSync("app/(marketing)/legal/[doc]/page.tsx", "utf8").replace(/\s+/g, " ");
  expect(terms).toContain("what&rsquo;s left of the year you&rsquo;ve paid for comes off the price of {PLAN_NAMES.max}, counted in whole days");
  expect(terms).toContain("we also send back what came off the price for {PLAN_NAMES.premium}");
  expect(terms).toContain("To go from {PLAN_NAMES.max} to {PLAN_NAMES.premium}, end {PLAN_NAMES.max}");
  expect(terms).not.toContain("switch between them");
});
