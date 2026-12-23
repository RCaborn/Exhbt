/**
 * Postgres can't hold half an emoji or a null character, and refuses the whole row for one. Both reach us: a text cut to
 * its limit can end in the middle of an emoji, and text copied out of some PDFs has nulls in it. JSON writes each as an
 * escape, so they are taken out of a request's body here, on its way to the database, whichever part of the app wrote it.
 * Two backslashes are one that somebody typed, so what follows them is their own text.
 */
export const storable = (json: string): string => json.replace(/\\\\|\\u0000|\\ud[89a-f][0-9a-f]{2}/gi, (m) => (m === "\\\\" ? m : ""));

/** `fetch` for the database's client. Files go as they are. */
export const storableFetch: typeof fetch = (input, init) => fetch(input, typeof init?.body === "string" ? { ...init, body: storable(init.body) } : init);
