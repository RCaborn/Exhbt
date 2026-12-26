"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { again } from "@/components/exhbt-editor/again";
import { held } from "@/lib/graphs/forms";
import { fetchForm } from "@/lib/graphs/forms/one";
import { MORE_FORMS } from "@/lib/graphs/limits";

/**
 * The code of a graph's form, for a page drawn in the browser (the editors). Each newer form's drawing is a file of its
 * own, fetched when a page first holds a graph in that form (lib/graphs/forms/one.ts), and asking to draw or check one
 * before its code is here is an error. So whatever draws waits for this first. The older forms are never waited for.
 */
const ownFile = (form: unknown): form is string => (MORE_FORMS as readonly unknown[]).includes(form);
const heard = new Set<() => void>();
const hear = (fn: () => void) => {
  heard.add(fn);
  return () => void heard.delete(fn);
};

/** "ready" to draw, "coming", or "gone" when the code couldn't be fetched in three tries. The next graph to need it asks again. */
export function useForms(...forms: (string | undefined)[]): "ready" | "coming" | "gone" {
  const wants = [...new Set(forms.filter(ownFile))].sort().join(" ");
  const ready = useSyncExternalStore(hear, () => wants === "" || wants.split(" ").every(held), () => wants === "");
  const [lost, setLost] = useState("");
  useEffect(() => {
    if (ready) return;
    let on = true;
    Promise.all(wants.split(" ").map((f) => again(async () => fetchForm(f)))).then(
      () => heard.forEach((fn) => fn()),
      () => on && setLost(wants),
    );
    return () => void (on = false);
  }, [wants, ready]);
  return ready ? "ready" : lost === wants ? "gone" : "coming";
}
