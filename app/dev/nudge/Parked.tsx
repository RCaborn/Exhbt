"use client";

import { startTransition, use, useState } from "react";

const after = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** A new page that is ready once `here` is, and never tells React so: what is left when the React inside Next 15 loses the word. */
function untold(here: Promise<unknown>) {
  const page = { status: "pending", value: "The new page", then() {} };
  void here.then(() => (page.status = "fulfilled"));
  return page as unknown as Promise<string>;
}

const Words = ({ page }: { page: Promise<string> | null }) => <p data-words>{page ? use(page) : "The old page"}</p>;

/** Each button asks for the new page, as a link does. It is ready soon after the press, with an answer from the server that has been read, as Next reads every one, or after Nudge's last look. */
export function Parked() {
  const [page, setPage] = useState<Promise<string> | null>(null);
  const ask = (here: Promise<unknown>) => startTransition(() => setPage(untold(here)));
  return (
    <main id="main" className="p-8">
      <h1>A page that is ready without React being told</h1>
      <Words page={page} />
      <button type="button" onClick={() => ask(after(30))}>
        At once
      </button>{" "}
      <button type="button" onClick={() => ask(fetch("/api/health?only=editor").then((r) => r.text()).then(() => after(30)))}>
        With an answer
      </button>{" "}
      <button type="button" onClick={() => ask(after(4500))}>
        After the last look
      </button>
    </main>
  );
}
