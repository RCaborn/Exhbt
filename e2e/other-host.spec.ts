import { expect, test, type Page } from "@playwright/test";
import { APP_HOST, MARKETING_HOST } from "../lib/hosts";
import { asItWas } from "./as-it-was";

/*
 * The live site keeps its information pages on www and the tool on app (docs/decisions/0001). A link from one to the
 * other can't be opened in place: Next asks this host for the page's data, is sent on to the other, and the browser
 * refuses the answer, so each press of "Log in" waited for a request that could only fail before the page began to load.
 * SiteLink goes straight to the other address (components/site/SiteLink.tsx, otherHostUrl in lib/hosts.ts, whose rules
 * phase2-portfolio.spec.ts tests). Next asks for no page ahead in development, so that half is not seen here.
 */

const WWW = `https://${MARKETING_HOST}`;
const APP = `https://${APP_HOST}`;

/** The test server's pages at the live site's two addresses, and a list of what the browser asked each for. `cookie`: the switches, as the test server is told them. */
async function atLiveAddresses(page: Page, baseURL: string | undefined, cookie = "") {
  const asked: string[] = [];
  await page.routeWebSocket(/_next\/webpack-hmr/, () => {});
  await page.route(
    (url) => url.origin === WWW || url.origin === APP,
    async (route) => {
      const url = new URL(route.request().url());
      asked.push(`${url.origin}${url.pathname}`);
      const headers = { ...route.request().headers() };
      delete headers.origin;
      delete headers.referer;
      if (cookie) headers.cookie = cookie;
      await route.fulfill({ response: await route.fetch({ url: new URL(`${url.pathname}${url.search}`, baseURL).href, headers }) });
    },
  );
  return asked;
}

test.describe("links between www and the app", () => {
  test("on www, Log in and a button into the tool go straight to the app's address", async ({ page, baseURL }) => {
    const asked = await atLiveAddresses(page, baseURL);
    await page.goto(`${WWW}/pricing`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Log in", exact: true }).click();
    await page.waitForURL(`${APP}/login`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.goto(`${WWW}/pricing`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Build your roadmap" }).first().click();
    await page.waitForURL(`${APP}/roadmap/new`);

    expect(asked.filter((a) => a === `${WWW}/login` || a === `${WWW}/roadmap/new`)).toEqual([]);
  });

  test("on www, the new pages' Build your exhbt goes straight to the start on the app", async ({ page, baseURL }) => {
    const asked = await atLiveAddresses(page, baseURL, "exhbt-home=on; exhbt-start=on; exhbt-portfolio-kind=page");
    for (const from of ["/", "/pricing"]) {
      await page.goto(`${WWW}${from}`, { waitUntil: "networkidle" });
      await page.locator(".front").getByRole("link", { name: "Build your exhbt", exact: true }).first().click();
      await page.waitForURL(`${APP}/build?step=name`);
      await expect(page.getByRole("heading", { level: 1, name: "What’s your name?" })).toBeVisible();
    }
    expect(asked.filter((a) => a === `${WWW}/build`)).toEqual([]);
  });

  test("on www, a link in the text does too, and a page www has opens in place", async ({ page, baseURL }) => {
    await asItWas(page);
    const asked = await atLiveAddresses(page, baseURL);
    await page.goto(`${WWW}/what-is-an-exhbt`, { waitUntil: "networkidle" });
    await page.evaluate(() => Object.assign(window, { samePage: true }));
    await page.getByRole("link", { name: "how to read an exhbt", exact: true }).click();
    await page.waitForURL(`${WWW}/how-to-read-an-exhbt`);
    expect(await page.evaluate(() => "samePage" in window)).toBe(true);

    await page.goto(`${WWW}/what-is-an-exhbt`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "build your roadmap", exact: true }).click();
    await page.waitForURL(`${APP}/roadmap/new`);
    expect(asked).not.toContain(`${WWW}/roadmap/new`);
  });

  test("in the app, the logo goes straight to the front page on www", async ({ page, baseURL }) => {
    const asked = await atLiveAddresses(page, baseURL);
    await page.goto(`${APP}/login`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Exhbt home" }).first().click();
    await page.waitForURL(`${WWW}/`);
    expect(asked).not.toContain(`${APP}/`);
  });
});
