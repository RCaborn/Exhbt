import { expect, test, type Request } from "@playwright/test";
import { uniqueEmail } from "./helpers";
import { connection, go, heading, open, PHONE, ready, said, switchOn } from "./start";

/**
 * Nothing leaves the browser before there is an account (decision 0045; the privacy page says so). The whole start is
 * walked signed out, with a real file, and any request but the two allowed fails this: whether a link is free, and the
 * count of a page's visit. The email they ask for is the start's own server action.
 */

test.beforeAll(async ({ request }) => {
  test.setTimeout(300_000);
  await ready(request);
});
test.use({ viewport: PHONE });

const ALLOWED = new Set(["/api/build/link", "/api/pv"]);
/** The development server's own talk with its page. */
const TOOLS = /^\/(_next|__nextjs)/;
const SECRET = "Kestrel Lane";
const WORK = `I timed how long people waited at the surgery on ${SECRET} for four weeks and logged 212 visits in a spreadsheet. The average wait fell from 23 minutes to 14 minutes after we moved the booking desk. I checked the times against the desk's own record, and wrote up what I would do next with another month.`;

test("before the account only the link and the visit are sent, and nothing they typed or added but the link", async ({ page }, info) => {
  test.setTimeout(180_000);
  await page.setExtraHTTPHeaders(connection(info));
  await switchOn(page.context());
  const sent: string[] = [];
  const bodies: string[] = [];
  let emailed = 0;
  const heard = (r: Request) => {
    const u = new URL(r.url());
    if (!/^https?:$/.test(u.protocol) || TOOLS.test(u.pathname)) return;
    const own = u.origin === new URL(page.url()).origin;
    // What a page is made of is fetched and tells nobody anything: the document, its scripts, styles, fonts and pictures.
    if (own && r.method() === "GET" && ["document", "script", "stylesheet", "font", "image", "manifest"].includes(r.resourceType())) return;
    bodies.push(`${u.pathname}${u.search} ${r.postData() ?? ""}`);
    // Next asks for the page itself again when the address changes while an action is on its way: the step they are on, and nothing else.
    if (own && r.method() === "GET" && u.pathname === "/build" && r.headers().rsc && [...u.searchParams.keys()].every((k) => k === "step" || k === "_rsc")) return;
    if (own && ALLOWED.has(u.pathname) && r.method() === "POST") return;
    if (own && u.pathname === "/build" && r.method() === "POST" && r.headers()["next-action"]) return void emailed++;
    sent.push(`${r.method()} ${r.url()} (${r.resourceType()})`);
  };
  await open(page);
  page.on("request", heard);
  await page.reload();
  await expect(page.locator(".start[data-ready]")).toBeAttached({ timeout: 60_000 });

  await page.locator("#start-name").fill("Zebedee Quillfeather");
  await go(page).click();
  await page.locator("#start-job").fill("Marmalade historian");
  await go(page).click();
  await page.locator("#start-subject").fill("Campanology");
  await page.locator("#start-place").fill("Leeds");
  await page.locator("[data-choice=year-finished]").click();
  await page.locator("#start-year").fill("2024");
  await go(page).click();
  await expect(page).toHaveURL(/step=work$/);
  await page.locator("input[type=file]").first().setInputFiles({ name: `${SECRET}.txt`, mimeType: "text/plain", buffer: Buffer.from(WORK) });
  await expect(go(page)).toHaveText("Continue", { timeout: 30_000 });
  await expect(async () => {
    await go(page).click();
    await expect(page).toHaveURL(/step=link$/, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect(said(page)).toContainText("Nobody has it yet.");
  await page.getByRole("button", { name: "Back" }).click();
  await page.goForward();
  await expect(said(page)).toContainText("Nobody has it yet.");
  await go(page).click();
  await expect(heading(page, /^Reserve /)).toBeVisible();
  await expect(page.getByText("We then store your file and write up your first project.")).toBeVisible();
  await page.reload();
  await expect(heading(page, /^Reserve /)).toBeVisible();
  await page.waitForTimeout(1_000);
  expect(emailed, "nothing is asked of the server's actions before the email is").toBe(0);

  const to = uniqueEmail("start-wire");
  await page.locator("#start-email").fill(to);
  await go(page).click();
  await expect(heading(page, "Open the link we emailed you")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Your answers and file are kept here, and nowhere else.")).toBeVisible();
  await page.waitForTimeout(500);
  expect(emailed).toBe(1);
  expect(sent).toEqual([]);

  // What did go: names for a link, and the address they asked us to write to, once. Nothing else they said.
  // The made-up address has the time in it, so it is taken out before the numbers are looked for.
  const all = decodeURIComponent(bodies.join("\n")).replaceAll(to, "their address");
  expect(all).toContain('"names":["');
  for (const theirs of ["Marmalade", "Leeds", SECRET, "Zebedee Quillfeather"]) expect(all, theirs).not.toContain(theirs);
  // A number is theirs where it stands alone. An id made at random may have the same digits in it.
  for (const theirs of ["2024", "212"]) expect(all, theirs).not.toMatch(new RegExp(`(?<![\\w-])${theirs}(?![\\w-])`));
  expect(bodies.filter((b) => b.includes(to))).toHaveLength(1);
});
