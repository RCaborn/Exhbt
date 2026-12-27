import { headers } from "next/headers";
import { APP_HOST, parseHost } from "@/lib/hosts";

/**
 * What tells us that a person has this page on their screen: public/opened.js (decision 0059). A person's own address serves
 * no API, so there it comes from the app's host, and sends to where it came from. A script and no client component, because
 * Next would name that one's file in the pages that aren't counted too.
 */
export async function Opened() {
  const host = (await headers()).get("host") ?? "";
  const port = host.match(/:\d+$/)?.[0] ?? "";
  // On a developer's own machine the app answers at localhost itself, and a page there asks nothing of the live site.
  const app = /\.localhost(?::\d+)?$/i.test(host) ? "localhost" : APP_HOST;
  return <script async src={`${parseHost(host).kind === "portfolio" ? `//${app}${port}` : ""}/opened.js`} />;
}
