import { headers } from "next/headers";
import { APP_HOST, parseHost } from "@/lib/hosts";
import { OpenedBeacon } from "./OpenedBeacon";

/** The beacon, told where to send: a person's own address serves no API, so from there it goes to the app's host (decision 0059). */
export async function Opened() {
  const host = (await headers()).get("host");
  const port = host?.match(/:\d+$/)?.[0] ?? "";
  return <OpenedBeacon to={`${parseHost(host).kind === "portfolio" ? `//${APP_HOST}${port}` : ""}/api/opened`} />;
}
