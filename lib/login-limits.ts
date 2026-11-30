/**
 * The limits on log-ins and on the emails the log-in pages send, and what each refusal says. Pure, so the decisions are
 * tested directly (e2e/password-login.spec.ts); app/(app)/login/actions.ts counts, logs and asks these.
 *
 * Each is counted over the last hour two ways. Per connection: a hash of the network address, which a room of students
 * on one campus Wi-Fi, or one phone network, can share, so these numbers are generous. And per connection and address
 * (or name) typed, hashed together: that is what stops one inbox being flooded or one account being guessed at. It is
 * the pair that is counted, never the address alone, so nobody on another network can use up someone's emails or lock
 * them out of their account (usernames are public).
 *
 * Both counts are taken before anything looks the address up, and a try is counted whether or not the address is an
 * account's, so a refusal, and when it comes, says nothing about whether there is an account.
 */

export type Limits = {
  /** Emails from one connection in an hour: an email link, a password reset, a sign-up's confirmation. */
  emailsPerConnection: number;
  /** Emails to one address from one connection in an hour. */
  emailsPerAddress: number;
  /** Log-in tries from one connection in an hour. Sign-ups and new passwords count here too. */
  triesPerConnection: number;
  /** Log-in tries for one account (the email or username typed) from one connection in an hour. */
  triesPerAccount: number;
};

/** The live site's numbers. */
export const LIMITS: Limits = { emailsPerConnection: 30, emailsPerAddress: 3, triesPerConnection: 60, triesPerAccount: 10 };

/**
 * The numbers for this server. A test suite runs from one address, so it raises the two per-connection numbers with
 * EXHBT_LOGINS_PER_HOUR. The per-address and per-account numbers are never raised, so the specs test the live site's.
 * Production ignores the override. The caller passes NODE_ENV as `process.env.NODE_ENV`, which the build fixes.
 */
export function limitsFor(env: { NODE_ENV?: string; EXHBT_LOGINS_PER_HOUR?: string }): Limits {
  const raised = env.NODE_ENV === "production" ? 0 : Number(env.EXHBT_LOGINS_PER_HOUR) || 0;
  return raised > 0 ? { ...LIMITS, emailsPerConnection: raised, triesPerConnection: raised } : LIMITS;
}

/**
 * What is hashed (the HMAC in lib/access.ts) for a count per connection and address: the kind, the connection's own
 * hash and the address or name as typed, trimmed and lower-cased. The kind keeps the email and log-in counts apart, and
 * neither can equal a connection's own hash, which is of "ip:" and the network address (callerIpHash). The address is
 * never stored.
 */
export function pairInput(kind: "email" | "login", connection: string, typed: string): string {
  return `${kind}:${connection}:${typed.trim().toLowerCase()}`;
}

export const TOO_MANY_EMAILS = "Too many emails from this connection. Please try again in an hour.";
export const EMAILS_TO_ADDRESS =
  "We've sent a few emails to that address in the last hour. Check your inbox and spam folder, or try again in an hour.";
export const TOO_MANY_TRIES = "Too many attempts from this connection. Please try again in an hour.";
export const TRIES_FOR_ACCOUNT =
  "Too many tries for this account from this connection. Please try again in an hour, or log in with a link we email you.";

/** How many in the last hour: from this connection, and from it for this address or name. */
export type Counts = { connection: number; pair: number };

/**
 * Whether one more email may go: null, or which limit it meets and what the page says. The connection's limit is asked
 * first: its answer says nothing about the address.
 */
export function emailRefusal(counts: Counts, limits: Limits): { limit: "connection" | "address"; error: string } | null {
  if (counts.connection >= limits.emailsPerConnection) return { limit: "connection", error: TOO_MANY_EMAILS };
  if (counts.pair >= limits.emailsPerAddress) return { limit: "address", error: EMAILS_TO_ADDRESS };
  return null;
}

/** Whether one more log-in try may go: null, or which limit it meets and what the page says. The connection's first. */
export function logInRefusal(counts: Counts, limits: Limits): { limit: "connection" | "account"; error: string } | null {
  if (counts.connection >= limits.triesPerConnection) return { limit: "connection", error: TOO_MANY_TRIES };
  if (counts.pair >= limits.triesPerAccount) return { limit: "account", error: TRIES_FOR_ACCOUNT };
  return null;
}

/**
 * The address "Email me a link" is opened with after the per-account answer: the email typed, or none for a username.
 * A username is never turned into its account's address, which would tell a stranger what it is.
 */
export function addressToFill(typed: string): string | null {
  const s = typed.trim().toLowerCase();
  return s.includes("@") ? s : null;
}
