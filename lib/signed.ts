/**
 * Short texts that only this server can have written: each is sent out with an HMAC of itself, in a cookie or a link, and
 * read back only if the two still match. lib/access.ts keeps a browser's roadmaps this way, and invites, affiliates and
 * unsubscribe links use it too. Web Crypto and nothing of Node's, so the middleware can read one (lib/try-first.ts).
 */

function secret() {
  const s = process.env.EXHBT_COOKIE_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("Set EXHBT_COOKIE_SECRET in production.");
  return s ?? "dev-only-secret-change-me";
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

export async function hmac(data: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, text.encode(data))));
}

/** Signs any short payload. */
export async function sign(payload: string): Promise<string> {
  return `${base64url(new TextEncoder().encode(payload))}.${await hmac(payload)}`;
}

/** Returns the payload if the signature is valid, otherwise null. */
export async function verify(token: string | undefined): Promise<string | null> {
  const [body, sig] = (token ?? "").split(".");
  if (!body || !sig) return null;
  let payload: string;
  try {
    payload = new TextDecoder().decode(Uint8Array.from(atob(body.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0)));
  } catch {
    // Not base64, so not one of ours.
    return null;
  }
  return (await hmac(payload)) === sig ? payload : null;
}
