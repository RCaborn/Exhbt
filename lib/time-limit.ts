/** How a task given a time limit by withinTime ended. */
export type TimeLimited<T> = { ok: true; value: T } | { ok: false; reason: "timeout" } | { ok: false; reason: "error"; error: unknown };

/**
 * Runs a task for at most `ms` milliseconds and says how it ended. It never throws: a task that throws, rejects or is
 * still running when the time is up comes back as `ok: false`. The task is not stopped at the limit (nothing here can
 * stop it), so give it work that does no harm if it finishes later. The timer is cleared either way.
 * Used where something must not hold up what comes after it, such as the plan confirmation email in the Stripe webhook.
 */
export async function withinTime<T>(task: () => Promise<T>, ms: number): Promise<TimeLimited<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<TimeLimited<T>>((resolve) => {
    timer = setTimeout(() => resolve({ ok: false, reason: "timeout" }), ms);
  });
  const run = (async (): Promise<TimeLimited<T>> => {
    try {
      return { ok: true, value: await task() };
    } catch (error) {
      return { ok: false, reason: "error", error };
    }
  })();
  try {
    return await Promise.race([run, late]);
  } finally {
    clearTimeout(timer);
  }
}
