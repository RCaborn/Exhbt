import { AIFailure } from "./failure";

/**
 * Asks for the fuller answer, and for the plain one if the service turns the request itself down (a 400). The shapes that
 * stories, tiles and pages for a job ask for (decisions 0053, 0050 and 0049) are longer than the ones before them. If the
 * service ever stops taking one of them, people get what they had before and not an error. A refusal of the request costs
 * nothing and comes at once. Every other failure is passed on as it is.
 */
export async function plainerIfRefused<T>(fuller: () => Promise<T>, plain: () => Promise<T>): Promise<T> {
  try {
    return await fuller();
  } catch (e) {
    if (!(e instanceof AIFailure && e.reason === "service" && e.status === 400)) throw e;
    console.warn(`${e.feature}: the service turned down the fuller request, so the plain one was sent`);
    return plain();
  }
}
