import { APP_HOST } from "./hosts";

/**
 * THE HOURLY CALL (decision 0066). Cloudflare calls the Worker's `scheduled` by the clock, and Next's server only answers
 * requests, so this makes one, straight to the server in the same Worker: nothing goes over the network. The request carries a
 * value made at random in this copy of the Worker and kept in its memory, and the route answers "not found" to any other, so
 * nobody outside can start the job and there is no secret to look after.
 *
 * Imported by worker.mjs outside Next, so it reaches its neighbours by "./" and touches nothing of the server's.
 */
export const REMINDERS_PATH = "/api/plan-reminders";
export const CLOCK_HEADER = "x-exhbt-clock";

const memory = globalThis as unknown as { __exhbtClock?: string };

type Site = { fetch(req: Request, env: unknown, ctx: unknown): Response | Promise<Response> };

/** A run that fails throws, so Cloudflare's own list of runs shows it as failed. */
export const onTheHour =
  (site: Site) =>
  async (_event: unknown, env: unknown, ctx: unknown): Promise<void> => {
    memory.__exhbtClock ??= crypto.randomUUID();
    const res = await site.fetch(
      new Request(`https://${APP_HOST}${REMINDERS_PATH}`, { method: "POST", headers: { host: APP_HOST, [CLOCK_HEADER]: memory.__exhbtClock } }),
      env,
      ctx,
    );
    if (!res.ok) throw new Error(`The reminders’ job answered ${res.status}`);
  };

/** Whether a request is the clock's. */
export function byTheClock(headers: Headers): boolean {
  const said = headers.get(CLOCK_HEADER);
  return Boolean(said && memory.__exhbtClock && said === memory.__exhbtClock);
}
