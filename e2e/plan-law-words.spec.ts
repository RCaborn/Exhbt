import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { CONTACT_EMAIL, SELLER, sellerSaid } from "../lib/business";
import { planEndedEmail, planReminderEmail, planRenewedEmail } from "../lib/email/templates/plan-notices";
import { planStartedEmail } from "../lib/email/templates/plan-started";
import { BILLING_PERIODS, ENTITLEMENTS, planFeatures, PRICE_PENCE, PRICES } from "../lib/entitlements";
import { APP_HOST } from "../lib/hosts";
import { CHANGE_OF_MIND_DAYS, dayLabel, LEGAL_UPDATED, PLAN_FACTS_UPDATED } from "../lib/legal";
import { fullDetails, keyFacts, lastDayToCancel, londonDay, money, paySentence, plusDays, plusYear, REMIND, REMIND_EARLY } from "../lib/plan-facts";

/*
 * What somebody is told about a paid plan (decision 0066), against Schedule 23 of the Digital Markets, Competition and Consumers
 * Act 2024: each paragraph that applies has its number in a test's name. No page is opened. What is sent and when is
 * e2e/plan-law-sending.spec.ts, and the page itself e2e/plan-order.spec.ts.
 */

const PLANS = ["premium", "max"] as const;
/** The seller of these tests. The real one is the founders' to give. */
const SOMEBODY = { name: "Test Seller", address: "1 Test Street" };
const links = { billingUrl: "https://app.test/account/billing", termsUrl: "https://app.test/legal/terms#cancelling", privacyUrl: "https://app.test/legal/privacy" };
const said = (plan: (typeof PLANS)[number], name: string, ...rest: [Parameters<typeof keyFacts>[1]?]) => keyFacts(plan, ...rest).find((f) => f.name === name)!.said;
const inDetail = (name: string, o: Partial<Parameters<typeof fullDetails>[1]> = {}, plan: (typeof PLANS)[number] = "premium") =>
  fullDetails(plan, { day: "2027-01-03", ...o }).find((d) => d.name === name)!.said.join(" ");

test.describe("The key facts, Schedule 23 Part 1", () => {
  test("they are these seven, in this order, for both plans", () => {
    for (const plan of PLANS)
      expect(keyFacts(plan).map((f) => f.name)).toEqual(["What you pay", "How long it lasts", "The least you’ll pay in all", "Price changes", "How to end it", "Reminders", "Changing your mind"]);
  });

  test("paragraph 2: it goes on until they end it, they go on paying, and there's no minimum time", () => {
    for (const plan of PLANS) expect(said(plan, "How long it lasts")).toBe("It goes on, and you go on paying, until you end it. There’s no minimum time.");
  });

  test("paragraphs 4 and 5: how much, how often, and what it comes to a month", () => {
    expect(said("premium", "What you pay")).toBe("£9 today, then £9 every year. That’s 75p a month.");
    expect(said("max", "What you pay")).toBe("£20 today, then £20 every year. That’s about £1.67 a month.");
  });

  test("paragraph 6: the least they'll pay in all is one payment", () => {
    for (const plan of PLANS) expect(said(plan, "The least you’ll pay in all")).toBe(PRICES[plan]);
  });

  test("paragraph 7: the price can't change under the terms, and the terms say so too", () => {
    expect(said("premium", "Price changes")).toBe("Our terms don’t let us change your price, or how often you pay, while your plan goes on.");
    const terms = readFileSync("app/(marketing)/legal/[doc]/page.tsx", "utf8").replace(/\s+/g, " ");
    expect(terms).toContain("We can&rsquo;t change your price, or how often you pay, while your plan goes on.");
  });

  test("paragraphs 8 and 9: how to end it, with both addresses, and no notice", () => {
    expect(said("premium", "How to end it")).toBe(
      `In Billing at ${APP_HOST}/account/billing, or by an email to ${CONTACT_EMAIL}. You don’t have to give notice, and your plan stays on until the end of the year you’ve paid for.`,
    );
  });

  test("paragraph 10: when the reminders come, in the days the job reads", () => {
    expect([REMIND_EARLY, REMIND]).toEqual([{ from: 40, to: 30 }, { from: 14, to: 7 }]);
    expect(said("premium", "Reminders")).toBe("We’ll email you 30 to 40 days before each renewal, and again 7 to 14 days before it.");
  });

  test("paragraph 11: the days to cancel, at the start and at each renewal, and where the rest is", () => {
    expect(said("premium", "Changing your mind")).toBe(
      `You can cancel within ${CHANGE_OF_MIND_DAYS} days of paying, and within ${CHANGE_OF_MIND_DAYS} days of each renewal, and get everything back. The full details below say how.`,
    );
  });

  test("the figures are the plan's own: with another price every sentence follows it", () => {
    const dearer = { premium: 1250, max: 2400 };
    expect(said("premium", "What you pay", dearer)).toBe("£12.50 today, then £12.50 every year. That’s about £1.04 a month.");
    expect(said("premium", "The least you’ll pay in all", dearer)).toBe("£12.50");
    expect(said("max", "What you pay", dearer)).toBe("£24 today, then £24 every year. That’s £2 a month.");
    expect(paySentence("premium", dearer)).toContain("you agree to pay £12.50 now, less any discount shown here, and £12.50 every year until you end your plan.");
    // And nothing in the file types a price, a number of days or an address again.
    const code = readFileSync("lib/plan-facts.ts", "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    expect(code).not.toMatch(/£\d|\b14 days|exhbt\.co\.uk|@exhbt/);
  });

  test("money and days are written as people write them", () => {
    expect([900, 2000, 1650, 75, 0].map(money)).toEqual(["£9", "£20", "£16.50", "75p", "£0"]);
    for (const p of PLANS) expect(money(PRICE_PENCE[p])).toBe(PRICES[p]);
    // London's day, whatever the server's clock says: 23:30 UTC in summer is the next day.
    expect(londonDay("2027-07-01T23:30:00Z")).toBe("2027-07-02");
    expect(londonDay("2027-01-01T23:30:00Z")).toBe("2027-01-01");
    expect(plusDays("2028-02-28", 2)).toBe("2028-03-01");
    expect([plusYear("2027-12-27"), plusYear("2028-02-29"), plusYear("2027-02-28")]).toEqual(["2028-12-27", "2029-02-28", "2028-02-28"]);
    // Bought at 23:30 on 27 March 2027, the plan renews when it's 00:30 on the 28th in London: the clocks have changed by then.
    expect(londonDay(plusYear("2027-03-27T23:30:00.000Z"))).toBe("2028-03-28");
    // The 14 days end at the end of the 14th day after the one they pay on.
    expect(lastDayToCancel("2027-01-03")).toBe("2027-01-17");
  });
});

test("section 257(2): the sentence beside Stripe's last button says that pressing it means paying, how much, and that it renews", () => {
  expect(paySentence("premium")).toBe("When you press the button to pay, you agree to pay £9 now, less any discount shown here, and £9 every year until you end your plan.");
  expect(paySentence("max")).toContain("£20 now, less any discount shown here, and £20 every year");
  // Stripe takes 1,200 letters.
  expect(paySentence("max").length).toBeLessThan(1200);
});

test.describe("The full details, Schedule 23 Part 2", () => {
  test("paragraph 14: what the plan is, by the list every other page reads, and its limits", () => {
    for (const plan of PLANS) {
      const list = fullDetails(plan, { day: "2027-01-03", features: { opened: true } })[0]!;
      expect(list).toMatchObject({ name: "What you get", list: true });
      expect(list.said).toEqual([
        ...planFeatures(plan, { opened: true }),
        `${ENTITLEMENTS[plan].draftsPer30Days} AI drafts a month`,
        `${ENTITLEMENTS[plan].storageMbTotal} MB for your files, up to ${ENTITLEMENTS[plan].uploadMbPerFile} MB each`,
      ]);
    }
  });

  test("paragraphs 15 and 16: who sells it, by the name and address the founders give, and never one made up", () => {
    // Null until they do. When this fails because they have, take the line out: the rest of the test is the same.
    expect(SELLER).toBeNull();
    expect(inDetail("Who you’re buying from")).toBe(`Exhbt. Email us at ${CONTACT_EMAIL}.`);
    expect(inDetail("Who you’re buying from", { seller: SOMEBODY })).toBe(`Test Seller, trading as Exhbt, 1 Test Street. Email us at ${CONTACT_EMAIL}.`);
    // The terms ask the same function, and each email carries it.
    expect(sellerSaid(SOMEBODY)).toBe("Test Seller, trading as Exhbt, 1 Test Street.");
    expect(readFileSync("app/(marketing)/legal/[doc]/page.tsx", "utf8")).toContain("You buy a plan from {sellerSaid()}");
    const of = { plan: "premium", links, seller: SOMEBODY } as const;
    for (const mail of [
      planStartedEmail({ ...of, startedAt: "2027-01-03T10:00:00Z", renewsAt: null }),
      planReminderEmail({ ...of, renewsAt: "2028-01-03T10:00:00Z", pence: 900 }),
      planRenewedEmail({ ...of, renewedAt: "2028-01-03T10:00:00Z", pence: 900 }),
      planEndedEmail({ ...of, endsAt: "2028-01-03T10:00:00Z", stopped: false }),
    ])
      for (const words of [mail.text, mail.html]) expect(words, mail.subject).toContain("Test Seller, trading as Exhbt, 1 Test Street.");
  });

  test("paragraphs 18, 19 and 26: how they pay, when it starts, and nothing else to pay", () => {
    expect(inDetail("Paying")).toBe(
      "You pay £9 on Stripe’s page, and your plan starts as soon as that goes through. Each year on the day it renews, Stripe takes £9 the same way. There’s nothing else to pay. If a renewal payment fails, you keep your plan while Stripe tries again.",
    );
  });

  test("paragraph 20: where a complaint goes, and no more than we do", () => {
    expect(inDetail("If something’s wrong")).toBe(`Email ${CONTACT_EMAIL} and tell us what happened. Complaints and questions both go there.`);
  });

  test("paragraph 21: the first 14 days, when they begin and end, how to use them, that they can't be lost, and what comes back", () => {
    const before = inDetail("Your first 14 days");
    expect(before).toContain("Your 14 days begin on the day you pay. Pay today and they end at the end of 17 January 2027.");
    expect(before).toContain(`To cancel, email ${CONTACT_EMAIL} and say so. Any clear message will do, and you don’t need a reason.`);
    expect(before).toContain("You keep this right although your plan starts straight away.");
    expect(before).toContain("We send back all of it, the way you paid, within 14 days of your message, with nothing kept back for the days you’ve used.");
    expect(inDetail("Your first 14 days", { paid: true })).toContain("Your 14 days began on 3 January 2027, when you paid, and end at the end of 17 January 2027.");
  });

  test("paragraph 22: the same after each renewal, with the first one's dates and that there are more", () => {
    const after = inDetail("After each renewal");
    expect(after).toContain("You get the same 14 days again every time your plan renews. Pay today and it first renews on 3 January 2028, and those days end at the end of 17 January 2028.");
    expect(after).toContain("They come round every year after that, starting on the day it renews.");
    expect(after).toContain("You cancel in the same way, get the whole renewal back, and keep this right whatever you’ve used.");
    // Paid, by Stripe's own day. A plan begun on 29 February renews on the 28th.
    expect(inDetail("After each renewal", { paid: true, renews: "2028-01-04" })).toContain("It first renews on 4 January 2028, and those days end at the end of 18 January 2028.");
    expect(inDetail("After each renewal", { day: "2028-02-29" })).toContain("it first renews on 28 February 2029, and those days end at the end of 14 March 2029.");
  });

  test("paragraph 23: their rights under the Consumer Rights Act 2015", () => {
    expect(inDetail("Your rights")).toContain("Consumer Rights Act 2015");
  });

  test("paragraph 27: what it needs to work", () => {
    expect(inDetail("What you need")).toBe("An Exhbt account and an up-to-date web browser, on a phone or a computer. There’s nothing to install.");
  });

  test("paragraph 28 and the rest: nothing is claimed that we don't have, and nobody is said to have read it", () => {
    for (const plan of PLANS) {
      const all = JSON.stringify([keyFacts(plan), fullDetails(plan, { day: "2027-01-03" })]);
      expect(all).not.toMatch(/ombudsman|dispute resolution|arbitrat|solicitor|lawyer|code of practice|guarantee/i);
    }
  });
});

test.describe("The emails", () => {
  /** The words of the HTML, as a reader has them. */
  const read = (html: string) =>
    html.replace(/<div style="display:none[\s\S]*?<\/div>|<title>[\s\S]*?<\/title>/g, "").replace(/<[^>]+>/g, " ").replaceAll("&bull;", "-").replaceAll("&quot;", '"').replaceAll("&amp;", "&").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim();
  const of = { plan: "premium", links } as const;
  const began = "2027-01-03T10:00:00Z", first = "2028-01-03T10:00:00Z", second = "2029-01-03T10:00:00Z";

  test("section 257(9): the start's keeps everything the page said, facts first, with the days it began and renews", () => {
    for (const plan of PLANS) {
      const mail = planStartedEmail({ plan, links, startedAt: began, renewsAt: first, features: { opened: true } });
      expect(mail.subject).toBe(`Your ${plan === "max" ? "Max" : "Premium"} plan has started`);
      const parts = [...keyFacts(plan, undefined, { day: "2027-01-03", pence: PRICE_PENCE[plan] }).flatMap((f) => [f.name, f.said]), "THE FULL DETAILS", ...fullDetails(plan, { day: "2027-01-03", paid: true, renews: "2028-01-03", features: { opened: true } }).flatMap((d) => [d.name, ...d.said])];
      let at = 0;
      for (const part of parts) {
        const next = mail.text.indexOf(part, at);
        expect(next, part).toBeGreaterThanOrEqual(at);
        at = next + part.length;
      }
      expect(mail.text).toContain("The next renewal is on 3 January 2028.");
    }
  });

  test("the start's says what was paid and on which day, not \"today\", and a discount code changes every sum it changed", () => {
    const full = planStartedEmail({ ...of, startedAt: began, renewsAt: first, pence: 900 }).text;
    expect(full).toContain("What you pay\n£9 on 3 January 2027, then £9 every year. That’s 75p a month.");
    expect(full).toContain("You paid £9 on Stripe’s page, and your plan started as soon as that went through.");
    expect(full).not.toMatch(/\btoday\b|discount/i);
    const less = planStartedEmail({ ...of, startedAt: began, renewsAt: first, pence: 450 }).text;
    expect(less).toContain("What you pay\n£4.50 on 3 January 2027, with your discount. Then £9 every year, less any discount you still have.\n");
    expect(less).toContain("The least you’ll pay in all\n£4.50\n");
    expect(less).toContain("You paid £4.50 on Stripe’s page, and your plan started as soon as that went through. Each year on the day it renews, Stripe takes £9, less any discount you still have, the same way.");
    expect(planStartedEmail({ ...of, startedAt: began, renewsAt: first, pence: 0 }).text).toContain("What you pay\n£0 on 3 January 2027, with your discount.");
  });

  test("regulations 5 and 6: an email that goes on a later day gives the days again from then, and says so", () => {
    const start = planStartedEmail({ ...of, startedAt: began, renewsAt: first, told: "2027-01-06" }).text;
    expect(start).toContain("Your 14 days began on 3 January 2027, when you paid. We sent this on 6 January 2027, so they run on to the end of 20 January 2027.");
    const again = planRenewedEmail({ ...of, renewedAt: first, pence: 900, told: "2028-01-05" });
    expect(again.subject).toBe("Your Premium plan has renewed. You can cancel it until 19 January 2028");
    expect(again.text).toContain("They began on 3 January 2028. We sent this on 5 January 2028, so they run on to the end of 19 January 2028.");
    // On the day itself, as nearly always, nothing changes.
    expect(planRenewedEmail({ ...of, renewedAt: first, pence: 900, told: "2028-01-03" }).text).toBe(planRenewedEmail({ ...of, renewedAt: first, pence: 900 }).text);
  });

  test("the HTML and the text of each say the same", () => {
    const all = [
      planStartedEmail({ ...of, startedAt: began, renewsAt: first }),
      planReminderEmail({ ...of, renewsAt: second, pence: 900, last: { pence: 700, at: first } }),
      planRenewedEmail({ ...of, renewedAt: first, pence: 900 }),
      planRenewedEmail({ ...of, renewedAt: first, pence: 900, failed: true }),
      planEndedEmail({ ...of, endsAt: first, stopped: false, paidAt: began }),
      planEndedEmail({ ...of, endsAt: first, stopped: true, why: "unpaid" }),
    ];
    for (const mail of all) {
      const html = read(mail.html).toLowerCase();
      // Links are written out in the text, so its lines about them are left aside.
      for (const line of mail.text.split("\n").filter((l) => l && !/https?:|^Cancel by email/.test(l))) expect(html, `${mail.subject}: ${line}`).toContain(line.toLowerCase());
    }
  });

  test("none of them sells anything, or says cheap words", () => {
    for (const mail of [
      planReminderEmail({ ...of, renewsAt: first, pence: 900 }),
      planRenewedEmail({ ...of, renewedAt: first, pence: 900 }),
      planEndedEmail({ ...of, endsAt: first, stopped: false }),
      planEndedEmail({ ...of, endsAt: first, stopped: true }),
    ])
      expect(mail.text).not.toMatch(/upgrade|offer|discount|miss|sorry|come back|Max\b|stay with|—|!/i);
  });

  test.describe("The reminder, Schedule 23 Part 3", () => {
    const mail = planReminderEmail({ ...of, renewsAt: first, pence: 900 });

    test("regulation 34: its purpose is the subject and the first line", () => {
      expect(mail.subject).toBe("Your Premium plan renews on 3 January 2028 for £9");
      expect(mail.text.split("\n")[0]).toBe(mail.subject);
    });

    test("paragraph 30: they'll be charged unless they end it", () => {
      expect(mail.text.split("\n")[2]).toBe("You’ll be charged £9 on 3 January 2028, unless you end your plan before then.");
    });

    test("paragraph 31: the date and the amount, which is Stripe's and not our list's", () => {
      expect(planReminderEmail({ ...of, renewsAt: first, pence: 450 }).subject).toBe("Your Premium plan renews on 3 January 2028 for £4.50");
      // London's day.
      expect(planReminderEmail({ ...of, renewsAt: "2028-06-30T23:30:00Z", pence: 900 }).subject).toContain("1 July 2028");
    });

    test("paragraphs 32 and 33: what the last renewal cost, and by how much this one is more", () => {
      expect(mail.text).not.toContain("Last time");
      expect(planReminderEmail({ ...of, renewsAt: second, pence: 900, last: { pence: 700, at: first } }).text).toContain("Last time\nYour last renewal was £7, on 3 January 2028. This one is £2 more.");
      const same = planReminderEmail({ ...of, renewsAt: second, pence: 900, last: { pence: 900, at: first } }).text;
      expect(same).toContain("Your last renewal was £9, on 3 January 2028.\n");
      expect(same).not.toContain("more.");
    });

    test("paragraph 37: the least they'll pay if they do nothing", () => {
      expect(mail.text).toContain("The least you’ll pay if you do nothing\n£9.");
    });

    test("paragraph 38: when the renewal after it falls, a leap day too", () => {
      expect(mail.text).toContain("The renewal after that\n3 January 2029.");
      expect(planReminderEmail({ ...of, renewsAt: "2028-02-29T10:00:00Z", pence: 900 }).text).toContain("The renewal after that\n28 February 2029.");
      // Begun on the 29th, so the leap year gives it back. And a renewal at 23:30 UTC, with the clocks changed by the year after.
      expect(planReminderEmail({ ...of, renewsAt: "2031-02-28T10:00:00.000Z", began: "2028-02-29T10:00:00.000Z", pence: 900 }).text).toContain("The renewal after that\n29 February 2032.");
      expect(planReminderEmail({ ...of, renewsAt: "2027-03-27T23:30:00.000Z", pence: 900 }).text).toContain("The renewal after that\n28 March 2028.");
    });

    test("paragraph 39: how to end it, with the addresses, and the last day to do it", () => {
      expect(mail.text).toContain(`In Billing at ${APP_HOST}/account/billing, or by an email to ${CONTACT_EMAIL}. The last day to do it is 2 January 2028.`);
      expect(planReminderEmail({ ...of, renewsAt: "2028-03-01T10:00:00Z", pence: 900 }).text).toContain("The last day to do it is 29 February 2028.");
    });
  });

  test("section 266 and regulation 36: a renewal's says the plan goes on, the days, how to cancel, that the right can't be lost and what comes back, and nothing else", () => {
    const mail = planRenewedEmail({ ...of, renewedAt: first, pence: 900 });
    expect(mail.subject).toBe("Your Premium plan has renewed. You can cancel it until 17 January 2028");
    expect(mail.text.split("\n\n")).toEqual([
      mail.subject,
      "It renewed on 3 January 2028 and goes on for another year. If you don’t want it, you have 14 days to cancel it.",
      "Your 14 days\nThey began on 3 January 2028 and end at the end of 17 January 2028.",
      `How to cancel\nEmail ${CONTACT_EMAIL} and say so. Any clear message will do, and you don’t need a reason.`,
      "What you get back\nThe whole £9, the way you paid it, within 14 days of your message.",
      "Keeping this right\nNothing you do on Exhbt takes it away or makes the refund smaller.",
      `Cancel by email: ${CONTACT_EMAIL}`,
      "You’re getting this because your paid plan on Exhbt has renewed.",
    ]);
    expect(mail.html).toContain(`href="mailto:${CONTACT_EMAIL}?subject=Cancel%20my%20Premium%20plan`);
    // The card turned down that day, and a renewal that cost nothing.
    expect(planRenewedEmail({ ...of, renewedAt: first, pence: 900, failed: true }).text).toContain("Your payment of £9 was turned down, so there’s nothing to send back yet.");
    expect(planRenewedEmail({ ...of, renewedAt: first, pence: 0 }).text).toContain("This renewal cost you nothing");
    // Paid in part or in whole from credit, which a move to a smaller plan can leave: that is theirs too.
    expect(planRenewedEmail({ ...of, renewedAt: first, pence: 400, credit: 500 }).text).toContain("The whole £4, the way you paid it, within 14 days of your message. The £5 that came from credit on your account comes back too.");
    const credit = planRenewedEmail({ ...of, renewedAt: first, pence: 0, credit: 900 }).text;
    expect(credit).toContain("The whole £9, which came from credit on your account, within 14 days of your message.");
    expect(credit).not.toContain("nothing to send back");
  });

  test("section 261 and regulation 35: an ending's puts the day first, says nothing more is taken, and what becomes of their page", () => {
    const later = planEndedEmail({ ...of, endsAt: first, stopped: false });
    expect(later.subject).toBe("You’ve ended your Premium plan. It stops on 3 January 2028");
    expect(later.text.split("\n\n").slice(0, 3)).toEqual([
      "Your Premium plan stops on 3 January 2028",
      "You’ve ended it. Nothing more will be taken.",
      "You keep everything in it until then. After that your account goes back to Free, so your page isn’t public. Nothing is deleted.",
    ]);
    expect(later.text).not.toContain("You paid on");
    const paid = planEndedEmail({ ...of, endsAt: first, stopped: false, paidAt: began });
    expect(paid.text).toContain(`You paid on 3 January 2027, so you can still get all of that back. Email ${CONTACT_EMAIL} by the end of 17 January 2027 and say you’ve changed your mind.`);
    const now = planEndedEmail({ ...of, endsAt: "2027-01-08T10:00:00Z", stopped: true });
    expect(now.subject).toBe("You’ve ended your Premium plan. It stopped on 8 January 2027");
    const unpaid = planEndedEmail({ ...of, endsAt: "2028-01-24T10:00:00Z", stopped: true, why: "unpaid" });
    expect(unpaid.subject).toBe("Your Premium plan has ended. It stopped on 24 January 2028");
    expect(unpaid.text).toContain("Your renewal payment didn’t go through, so your plan has ended. Nothing more will be taken.");
    expect(planEndedEmail({ ...of, endsAt: "2027-05-08T10:00:00Z", stopped: true, why: "account" }).text).toContain("You deleted your account, which ended your plan. Nothing more will be taken.\n\nYour page and your projects go with your account.");
  });

  test("what comes after a plan is said as it will be: Free, the university's licence, or the other plan", () => {
    const after = (over: Partial<Parameters<typeof planEndedEmail>[0]>) => planEndedEmail({ ...of, endsAt: first, stopped: false, ...over }).text.split("\n\n")[2];
    expect(after({ next: "institutional" })).toBe("You keep everything in it until then. After that your university’s licence covers your account, so there’s nothing to pay. Your page and your projects stay as they are.");
    expect(after({ next: "institutional", stopped: true })).toBe("Your university’s licence covers your account now, so there’s nothing to pay. Your page and your projects stay as they are.");
    for (const stopped of [false, true]) expect(after({ next: "max", stopped })).toBe("This doesn’t change your other plan, Max. Nothing is deleted.");
    expect(after({ next: "institutional", why: "account" })).toBe("Your page and your projects go with your account.");
    expect(after({ next: "free" })).toBe(after({}));
  });

  test("an ending while a card that was turned down is still being tried doesn't say that nothing more is taken", () => {
    const owing = planEndedEmail({ ...of, endsAt: second, stopped: false, owed: { until: "2028-01-17" } });
    expect(owing.text.split("\n\n").slice(1, 3)).toEqual([
      "You’ve ended it. Your last payment was turned down, and Stripe may try it again. Nothing else will be taken.",
      `If you don’t want to pay it, email ${CONTACT_EMAIL} by the end of 17 January 2028 and say you’ve changed your mind. Your plan then ends straight away, and you won’t owe it.`,
    ]);
    expect(owing.html).not.toContain("Nothing more will be taken");
    expect(planEndedEmail({ ...of, endsAt: second, stopped: false, owed: { until: null } }).text).not.toContain("If you don’t want to pay it");
  });
});

test("the terms say when each email comes, and an ending's comes at once, not on the day the plan stops", () => {
  const terms = readFileSync("app/(marketing)/legal/[doc]/page.tsx", "utf8").replace(/\s+/g, " ");
  expect(terms).toContain("On the day it renews we email you to say that you can still change your mind, and when you end a plan we email you straight away to say which day it stops.");
});

test("both plans are yearly, which is what these words are written for: a monthly one needs its own reminders", () => {
  expect(BILLING_PERIODS).toEqual({ premium: "year", max: "year" });
});

test("the order page's words and the terms carry a date, so that each order can be matched to what was read", () => {
  expect(PLAN_FACTS_UPDATED).toMatch(/^\d{4}-\d\d-\d\d$/);
  expect(LEGAL_UPDATED.terms >= "2026-12-27").toBe(true);
  expect(dayLabel(PLAN_FACTS_UPDATED)).toContain("2026");
});
